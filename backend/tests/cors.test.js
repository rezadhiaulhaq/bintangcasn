const { test } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const express = require('express');
const cors = require('cors');
const { isOriginAllowed, createExpressCorsDelegate, createSocketCorsConfig } = require('../src/utils/corsConfig');

test('isOriginAllowed handles trailing slash, comma lists, www/apex variants, and same-host proxy requests', () => {
  const prodMisconfiguredEnv = {
    nodeEnv: 'production',
    corsOrigin: 'http://localhost:5173',
    appUrl: 'https://www.bintangcasn.com/',
    apiUrl: 'https://bintangcasn.com',
  };

  assert.equal(isOriginAllowed('https://bintangcasn.com', null, prodMisconfiguredEnv), true);
  assert.equal(isOriginAllowed('https://www.bintangcasn.com', null, prodMisconfiguredEnv), true);
  assert.equal(isOriginAllowed('http://bintangcasn.com', null, prodMisconfiguredEnv), true);

  const commaEnv = {
    nodeEnv: 'production',
    corsOrigin: 'https://custom-tryout.id/ , https://portal.custom-tryout.id',
    appUrl: 'https://custom-tryout.id',
    apiUrl: '',
  };
  assert.equal(isOriginAllowed('https://custom-tryout.id', null, commaEnv), true);
  assert.equal(isOriginAllowed('https://www.custom-tryout.id', null, commaEnv), true);
  assert.equal(isOriginAllowed('https://portal.custom-tryout.id', null, commaEnv), true);

  // Same-host forwarded by Nginx allows even a brand new domain when Host matches Origin
  const sameHostReq = { headers: { host: 'newdomain.id', origin: 'https://newdomain.id' } };
  assert.equal(isOriginAllowed('https://newdomain.id', sameHostReq, commaEnv), true);
  assert.equal(isOriginAllowed('https://www.newdomain.id', sameHostReq, commaEnv), true);

  // Unknown third-party origin must be blocked
  assert.equal(isOriginAllowed('https://evil-phishing.example', sameHostReq, prodMisconfiguredEnv), false);
  assert.equal(isOriginAllowed('null', sameHostReq, prodMisconfiguredEnv), false);
});

test('Express CORS middleware allows mobile/desktop POST & OPTIONS from apex and www even with strict single CORS_ORIGIN', async (t) => {
  const testApp = express();
  const mockEnv = {
    nodeEnv: 'production',
    corsOrigin: 'https://www.bintangcasn.com/',
    appUrl: 'https://bintangcasn.com',
    apiUrl: 'https://bintangcasn.com',
  };
  testApp.use(cors(createExpressCorsDelegate(mockEnv)));
  testApp.use(express.json());
  testApp.post('/api/auth/login', (req, res) => res.json({ ok: true }));
  testApp.use((err, req, res, next) => res.status(err.status || 500).json({ success: false, message: err.message }));

  const server = http.createServer(testApp);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => server.close());
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  // 1. Mobile Samsung Internet POST from https://bintangcasn.com
  const resApex = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Origin: 'https://bintangcasn.com',
      Host: 'bintangcasn.com',
    },
    body: JSON.stringify({}),
  });
  assert.equal(resApex.status, 200);
  assert.equal(resApex.headers.get('access-control-allow-origin'), 'https://bintangcasn.com');

  // 2. Mobile/Desktop OPTIONS preflight + POST from https://www.bintangcasn.com
  const resPreflight = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'OPTIONS',
    headers: {
      Origin: 'https://www.bintangcasn.com',
      'Access-Control-Request-Method': 'POST',
      'Access-Control-Request-Headers': 'content-type,authorization',
    },
  });
  assert.equal(resPreflight.status, 204);
  assert.equal(resPreflight.headers.get('access-control-allow-origin'), 'https://www.bintangcasn.com');

  // 3. Disallowed external origin is rejected with 403
  const resBlocked = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Origin: 'https://attacker.example',
      Host: 'bintangcasn.com',
    },
    body: JSON.stringify({}),
  });
  assert.equal(resBlocked.status, 403);
  const blockedBody = await resBlocked.json();
  assert.equal(blockedBody.message, 'Not allowed by CORS');

  // 4. Socket.IO cors callback permits both apex & www
  const sockCors = createSocketCorsConfig(mockEnv);
  await new Promise((resolve, reject) => {
    sockCors.origin('https://bintangcasn.com', (err, ok) => (err ? reject(err) : (assert.equal(ok, true), resolve())));
  });
  await new Promise((resolve, reject) => {
    sockCors.origin('https://www.bintangcasn.com', (err, ok) => (err ? reject(err) : (assert.equal(ok, true), resolve())));
  });
});
