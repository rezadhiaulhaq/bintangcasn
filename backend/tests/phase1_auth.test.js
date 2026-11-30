const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const app = require('../src/app');
const { sequelize, User, EmailVerification } = require('../src/models');

let server;
let baseUrl;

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
  baseUrl = `http://localhost:${server.address().port}/api`;
});

test.after(async () => {
  await new Promise((resolve) => server.close(resolve));
  await sequelize.close();
});

test('Phase 1: Registration, Email Verification, Login, Me, and RBAC Authorization', async () => {
  const email = `phase1_${Date.now()}@test.local`;

  // 1. Register
  const regRes = await reqJson('/auth/register', {
    method: 'POST',
    body: {
      full_name: 'Phase One Tester',
      email,
      whatsapp: '081234500001',
      password: 'Password123!',
      confirm_password: 'Password123!',
    },
  });
  assert.equal(regRes.status, 201);
  const userId = regRes.data.data.id;

  // 2. Login before verification succeeds, but /me shows email_verified_at = null
  const loginRes = await reqJson('/auth/login', {
    method: 'POST',
    body: { email, password: 'Password123!' },
  });
  assert.equal(loginRes.status, 200);
  const token = loginRes.data.data.accessToken;
  assert.equal(loginRes.data.data.user.email_verified_at, null);

  // 3. RBAC: Participant cannot access /api/admin/dashboard
  const adminRes = await reqJson('/admin/dashboard', { token });
  assert.equal(adminRes.status, 403);

  // 4. Verify Email using token from DB
  const ev = await EmailVerification.findOne({ where: { user_id: userId } });
  assert.ok(ev && ev.token);
  const verifyRes = await reqJson(`/auth/verify-email?token=${ev.token}`);
  assert.equal(verifyRes.status, 200);

  // 5. /auth/me now shows verified email
  const meRes = await reqJson('/auth/me', { token });
  assert.equal(meRes.status, 200);
  assert.ok(meRes.data.data.email_verified_at);

  // Cleanup
  await User.destroy({ where: { id: userId }, force: true });
});
