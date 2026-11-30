/**
 * Full-Cycle 100-Participant Simultaneous Tryout Simulation
 * Tests:
 *  1. 103 concurrent registrations on a 100-slot batch (100 succeed, 3 rejected)
 *  2. 100 unique QRIS nominal codes (zero collision)
 *  3. Admin payment confirmation for all 100 participants
 *  4. 100 participants starting CAT exam simultaneously (110 questions each, 0 answer leak)
 *  5. 100 participants syncing answers & submitting simultaneously
 *  6. Auto-scoring (TWK/TIU/TKP), Batch Ranking (100 entries), and ExcelJS export
 */
const http = require('node:http');
const assert = require('node:assert/strict');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const app = require('../src/app');
const env = require('../src/config/env');
const { sequelize, ExamBatch, ExamPeriod, ExamAttempt, User, Role, UserRole, Payment } = require('../src/models');

async function reqJson(baseUrl, path, { method = 'GET', body = null, token = null } = {}) {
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

async function runSimulation() {
  await sequelize.authenticate();
  const server = http.createServer(app);
  await new Promise((r) => server.listen(0, r));
  const baseUrl = `http://localhost:${server.address().port}/api`;

  let batchId = null;
  let simUsers = [];

  try {
    console.log('=== SIMULASI PENUH 100 PESERTA SERENTAK ===');

    // 1. Admin login
    const adminLogin = await reqJson(baseUrl, '/auth/login', {
      method: 'POST',
      body: { email: 'admin@tryoutcpns.id', password: 'Admin123!' },
    });
    assert.equal(adminLogin.status, 200, 'Admin login failed');
    const adminToken = adminLogin.data.data.accessToken;

    // 2. Create 100-slot ONGOING batch
    const period = await ExamPeriod.findOne({ where: { is_active: true } });
    const simDate = `2027-03-${String(Math.floor(10 + Math.random() * 18))}`;
    const batch = await ExamBatch.create({
      period_id: period.id,
      name: 'Simulasi Akbar 100 Peserta',
      batch_number: 1,
      exam_date: simDate,
      start_time: '09:00:00',
      end_time: '10:40:00',
      duration_minutes: 100,
      max_participants: 100,
      registered_count: 0,
      registration_status: 'OPEN',
      exam_status: 'ONGOING',
      price: 25000,
    });
    batchId = batch.id;

    // 3. Provision 103 verified participants
    const participantRole = await Role.findOne({ where: { name: 'PARTICIPANT' } });
    const passHash = await bcrypt.hash('SimPass123!', 6);
    const ts = Date.now();
    for (let i = 0; i < 103; i++) {
      const u = await User.create({
        full_name: `Peserta Simulasi ${String(i + 1).padStart(3, '0')}`,
        email: `sim_${ts}_${i}@test.local`,
        whatsapp: `08130000${String(i).padStart(4, '0')}`,
        password_hash: passHash,
        email_verified_at: new Date(),
        is_active: true,
      });
      await UserRole.create({ user_id: u.id, role_id: participantRole.id });
      const token = jwt.sign({ userId: u.id }, env.jwt.secret, { expiresIn: '2h' });
      simUsers.push({ id: u.id, token, name: u.full_name });
    }
    console.log(`[1/6] 103 akun peserta & batch (${batch.name}) siap.`);

    // 4. 103 Concurrent Batch Registrations
    const tReg = Date.now();
    const regResults = await Promise.all(
      simUsers.map((u) =>
        reqJson(baseUrl, `/batches/${batchId}/register`, { method: 'POST', token: u.token }).then((r) => ({ user: u, res: r }))
      )
    );
    const regOk = regResults.filter((x) => x.res.status === 201);
    const regFull = regResults.filter((x) => x.res.status === 409);
    assert.equal(regOk.length, 100, `Expected 100 registrations, got ${regOk.length}`);
    assert.equal(regFull.length, 3, `Expected 3 rejected (batch full), got ${regFull.length}`);

    const uniqueCodes = regOk.map((x) => x.res.data.data.payment.unique_code);
    assert.equal(new Set(uniqueCodes).size, 100, 'Unique QRIS codes collided!');
    console.log(`[2/6] Registrasi serentak 103 peserta selesai (${Date.now() - tReg}ms): 100 berhasil, 3 ditolak (penuh), 100 kode unik QRIS valid.`);

    // 5. Admin confirms all 100 payments
    const tPay = Date.now();
    // Run in batches of 20 to avoid overwhelming single-row lock on payments/verifications
    for (let i = 0; i < regOk.length; i += 20) {
      const chunk = regOk.slice(i, i + 20);
      const verifyChunk = await Promise.all(
        chunk.map((item) =>
          reqJson(baseUrl, `/admin/payments/${item.res.data.data.payment.id}/verify`, {
            method: 'POST',
            token: adminToken,
            body: { decision: 'APPROVED', notes: 'Simulasi 100 peserta OK' },
          })
        )
      );
      verifyChunk.forEach((v) => assert.equal(v.status, 200, `Verify failed: ${JSON.stringify(v)}`));
    }
    console.log(`[3/6] Konfirmasi pembayaran 100 peserta oleh Admin selesai (${Date.now() - tPay}ms): 100/100 PAID.`);

    // 6. 100 Participants Start CAT Exam Simultaneously
    const tStart = Date.now();
    const startResults = await Promise.all(
      regOk.map((item) =>
        reqJson(baseUrl, `/exams/start/${item.res.data.data.registration.id}`, {
          method: 'POST',
          token: item.user.token,
        }).then((r) => ({ user: item.user, res: r }))
      )
    );
    startResults.forEach((s) => assert.equal(s.res.status, 201, `Start exam failed: ${JSON.stringify(s.res)}`));

    // Load 110 questions for all 100 participants simultaneously
    const qResults = await Promise.all(
      startResults.map((s) =>
        reqJson(baseUrl, `/exams/${s.res.data.data.attempt.id}/questions`, { token: s.user.token }).then((r) => ({
          user: s.user,
          attemptId: s.res.data.data.attempt.id,
          res: r,
        }))
      )
    );
    qResults.forEach((q) => {
      assert.equal(q.res.status, 200);
      assert.equal(q.res.data.data.questions.length, 110);
      assert.equal(q.res.data.data.questions[0].options[0].is_correct, undefined);
    });
    console.log(`[4/6] 100 peserta memulai ujian & memuat 110 soal serentak (${Date.now() - tStart}ms): 0 kebocoran kunci.`);

    // 7. 100 Participants Save Answers & Submit Simultaneously
    const tExam = Date.now();
    const choices = ['A', 'B', 'C', 'D', 'E'];
    await Promise.all(
      qResults.map(async (qItem, idx) => {
        const answersPayload = qItem.res.data.data.questions.map((q, qIdx) => ({
          question_id: q.question_id,
          selected_option: choices[(idx + qIdx) % 5],
          is_doubtful: false,
        }));
        const syncRes = await reqJson(baseUrl, `/exams/${qItem.attemptId}/answers/sync`, {
          method: 'POST',
          token: qItem.user.token,
          body: { answers: answersPayload },
        });
        assert.equal(syncRes.status, 200, `Sync answers failed: ${JSON.stringify(syncRes)}`);

        const subRes = await reqJson(baseUrl, `/exams/${qItem.attemptId}/submit`, {
          method: 'POST',
          token: qItem.user.token,
        });
        assert.equal(subRes.status, 200, `Submit failed: ${JSON.stringify(subRes)}`);
      })
    );
    console.log(`[5/6] 100 peserta menyimpan 110 jawaban & submit ujian serentak (${Date.now() - tExam}ms).`);

    // 8. Verify Ranking (100 entries) & Excel Export
    const rankRes = await reqJson(baseUrl, `/rankings/batch/${batchId}`, { token: adminToken });
    assert.equal(rankRes.status, 200);
    assert.equal(rankRes.data.data.length, 100, `Expected 100 ranked participants, got ${rankRes.data.data.length}`);

    const top3 = rankRes.data.data.slice(0, 3);
    console.log('[6/6] Ranking Batch (100 peserta) & Export Excel terverifikasi! Top 3:');
    top3.forEach((r) => console.log(`      #${r.rank} ${r.full_name} — TWK:${r.twk_score} TIU:${r.tiu_score} TKP:${r.tkp_score} Total:${r.total_score}`));

    const excelRes = await fetch(`${baseUrl}/admin/export/batch-ranking/${batchId}`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(excelRes.status, 200);
    assert.match(excelRes.headers.get('content-type'), /spreadsheetml/);
    console.log('=== SIMULASI 100 PESERTA SELESAI: 100% BERHASIL ===');
  } finally {
    if (batchId) {
      await ExamAttempt.destroy({ where: { batch_id: batchId }, force: true });
      await Payment.destroy({ where: { batch_id: batchId }, force: true });
      await ExamBatch.destroy({ where: { id: batchId }, force: true });
    }
    if (simUsers.length > 0) {
      await User.destroy({ where: { id: simUsers.map((u) => u.id) }, force: true });
    }
    await new Promise((r) => server.close(r));
    await sequelize.close();
  }
}

runSimulation().catch((err) => {
  console.error('SIMULASI GAGAL:', err);
  process.exit(1);
});
