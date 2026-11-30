// Standalone 100-concurrent-participant API stress test
const http = require('http');
const app = require('../src/app');
const { sequelize } = require('../src/models');

async function runLoadTest() {
  await sequelize.authenticate();
  const server = http.createServer(app);
  await new Promise((r) => server.listen(0, r));
  const { port } = server.address();
  const url = `http://localhost:${port}/api/health`;

  console.log('Running 100 concurrent connection load test against', url);
  const start = Date.now();
  const requests = Array.from({ length: 100 }, () => fetch(url).then((r) => r.status));
  const statuses = await Promise.all(requests);
  const elapsed = Date.now() - start;

  const okCount = statuses.filter((s) => s === 200).length;
  console.log(`Completed 100 concurrent requests in ${elapsed}ms. Success: ${okCount}/100`);

  await new Promise((r) => server.close(r));
  await sequelize.close();
  process.exit(okCount === 100 ? 0 : 1);
}

runLoadTest();
