const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const app = require('../src/app');
const { sequelize, ExamBatch, ExamPeriod, User, Role, UserRole, Payment, BatchRegistration } = require('../src/models');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const env = require('../src/config/env');

let server;
let baseUrl;
let adminToken;
let testBatchId;
let testPeriodId;

async function reqJson(path, { method = 'GET', body = null, token = null } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => null);
  return { status: res.status, data };
}

test.before(async () => {
  await sequelize.authenticate();
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, resolve));
  const { port } = server.address();
  baseUrl = `http://localhost:${port}/api`;

  // Login as seeded super admin
  const loginRes = await reqJson('/auth/login', {
    method: 'POST',
    body: { email: 'admin@tryoutcpns.id', password: process.env.ADMIN_TEST_PASSWORD || 'bintangjaya12&&#' },
  });
  assert.equal(loginRes.status, 200);
  adminToken = loginRes.data.data.accessToken;

  const period = await ExamPeriod.findOne({ where: { is_active: true } });
  testPeriodId = period.id;

  // Create a dedicated test batch that is ONGOING for automated exam & concurrency testing
  const batch = await ExamBatch.create({
    period_id: testPeriodId,
    name: 'Test Concurrency Batch',
    batch_number: Math.floor(100 + Math.random() * 9000),
    exam_date: new Date().toISOString().slice(0, 10),
    start_time: '07:00:00',
    end_time: '08:40:00',
    duration_minutes: 100,
    max_participants: 100,
    registered_count: 0,
    registration_status: 'OPEN',
    exam_status: 'ONGOING',
    price: 25000,
    access_code: 'TESTCODE',
  });
  testBatchId = batch.id;
});

test.after(async () => {
  if (testBatchId) {
    await ExamBatch.destroy({ where: { id: testBatchId }, force: true });
  }
  await new Promise((resolve) => server.close(resolve));
  await sequelize.close();
});

test('1. Health endpoint returns OK', async () => {
  const res = await reqJson('/health');
  assert.equal(res.status, 200);
  assert.equal(res.data.status, 'OK');
});

test('2. Concurrency & Anti-Double-Booking: 105 simultaneous registrations for 100-slot batch', async () => {
  const participantRole = await Role.findOne({ where: { name: 'PARTICIPANT' } });
  const passHash = await bcrypt.hash('TestPass123!', 6);

  // Create 105 verified test users
  const users = [];
  for (let i = 0; i < 105; i++) {
    const email = `load_user_${Date.now()}_${i}@test.local`;
    const u = await User.create({
      full_name: `Load User ${i}`,
      email,
      whatsapp: `08120000${String(i).padStart(4, '0')}`,
      password_hash: passHash,
      email_verified_at: new Date(),
      is_active: true,
    });
    await UserRole.create({ user_id: u.id, role_id: participantRole.id });
    const token = jwt.sign({ userId: u.id }, env.jwt.secret, { expiresIn: '1h' });
    users.push({ id: u.id, token });
  }

  // Fire 105 concurrent batch registration requests
  const results = await Promise.all(
    users.map((u) => reqJson(`/batches/${testBatchId}/register`, { method: 'POST', token: u.token }))
  );

  const succeeded = results.filter((r) => r.status === 201);
  const rejected = results.filter((r) => r.status === 409);

  assert.equal(succeeded.length, 100, `Expected exactly 100 registrations, got ${succeeded.length}`);
  assert.equal(rejected.length, 5, `Expected 5 rejections, got ${rejected.length}`);

  // Verify unique payment codes have zero collisions
  const uniqueCodes = succeeded.map((r) => r.data.data.payment.unique_code);
  assert.equal(new Set(uniqueCodes).size, 100, 'Unique payment codes must not collide');

  // Verify first participant can get approved, start CAT exam, save answers, and score properly
  const firstPayment = succeeded[0].data.data.payment;
  const firstReg = succeeded[0].data.data.registration;
  const firstToken = users.find((u) => u.id === firstReg.user_id).token;

  const verifyRes = await reqJson(`/admin/payments/${firstPayment.id}/verify`, {
    method: 'POST',
    token: adminToken,
    body: { decision: 'APPROVED', notes: 'Auto test' },
  });
  assert.equal(verifyRes.status, 200);

  const updatedReg = await BatchRegistration.findByPk(firstReg.id);
  const startRes = await reqJson(`/exams/start/${firstReg.id}`, {
    method: 'POST',
    token: firstToken,
    body: {
      participant_token: updatedReg?.participant_token || 'TESTTOKEN',
      access_code: 'TESTCODE',
    },
  });
  assert.equal(startRes.status, 201);
  const attemptId = startRes.data.data.attempt.id;

  const qRes = await reqJson(`/exams/${attemptId}/questions`, { token: firstToken });
  assert.equal(qRes.status, 200);
  const questions = qRes.data.data.questions;
  assert.equal(questions.length, 110, 'SKD exam must contain 110 questions (30 TWK + 35 TIU + 45 TKP)');

  // Zero answer leak check
  assert.equal(questions[0].options[0].is_correct, undefined, 'Must NOT leak is_correct');
  assert.equal(questions[0].options[0].weight, undefined, 'Must NOT leak weight');

  // Answer first 5 questions & submit
  for (let i = 0; i < 5; i++) {
    const ansRes = await reqJson(`/exams/${attemptId}/answer`, {
      method: 'POST',
      token: firstToken,
      body: { question_id: questions[i].question_id, selected_option: 'A', is_doubtful: false },
    });
    assert.equal(ansRes.status, 200);
  }

  const submitRes = await reqJson(`/exams/${attemptId}/submit`, { method: 'POST', token: firstToken });
  assert.equal(submitRes.status, 200);
  assert.ok(typeof submitRes.data.data.total_score === 'number');

  // Ranking & Excel export check
  const rankRes = await reqJson(`/rankings/batch/${testBatchId}`, { token: adminToken });
  assert.equal(rankRes.status, 200);
  assert.ok(rankRes.data.data.length >= 1);

  const excelRes = await fetch(`${baseUrl}/admin/export/batch-ranking/${testBatchId}`, {
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  assert.equal(excelRes.status, 200);
  assert.match(excelRes.headers.get('content-type'), /spreadsheetml/);

  // Cleanup test users
  await Payment.destroy({ where: { batch_id: testBatchId }, force: true });
  await User.destroy({ where: { id: users.map((u) => u.id) }, force: true });
});
