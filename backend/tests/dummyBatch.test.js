const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const bcrypt = require('bcryptjs');
const {
  sequelize,
  User,
  ExamPeriod,
  ExamBatch,
  BatchRegistration,
  Payment,
  DummyParticipant,
  BatchDummyEntry,
} = require('../src/models');
const { ensureMasterDummyParticipants } = require('../src/utils/dummyParticipants');
const batchService = require('../src/services/batchService');
const { computeBatchOccupancy, syncDummyProgressForBatch } = require('../src/services/dummyBatchService');
const rankingController = require('../src/controllers/rankingController');

function createMockRes() {
  const res = {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
  return res;
}

test('Static 100 dummy master table, dummy seat occupancy, progressive seeding, and varied per-batch ranking', async (t) => {
  await sequelize.authenticate();

  const masterCount1 = await ensureMasterDummyParticipants(DummyParticipant);
  const masterCount2 = await ensureMasterDummyParticipants(DummyParticipant);
  assert.equal(masterCount1, 100);
  assert.equal(masterCount2, 100);

  const suffix = Date.now().toString(36).toUpperCase();
  const passwordHash = await bcrypt.hash('TestPass123!', 4);
  const userReal = await User.create({
    full_name: `Peserta Asli ${suffix}`,
    email: `dummytest_real_${suffix}@example.com`,
    whatsapp: '081234567890',
    password_hash: passwordHash,
  });

  const period = await ExamPeriod.create({
    name: `Dummy Test Period ${suffix}`,
    year: 2027,
    start_date: '2027-07-01',
    end_date: '2027-07-31',
    price: 25000,
    is_free: true,
    is_active: true,
  });

  const batch1 = await ExamBatch.create({
    period_id: period.id,
    name: `Dummy Batch A ${suffix}`,
    batch_number: 1,
    exam_date: '2027-07-15',
    start_time: '09:00:00',
    end_time: '10:40:00',
    duration_minutes: 100,
    max_participants: 100,
    dummy_seats: 68,
    registered_count: 68,
    schedule_mode: 'FIXED',
    registration_status: 'OPEN',
    exam_status: 'SCHEDULED',
  });

  const batch2 = await ExamBatch.create({
    period_id: period.id,
    name: `Dummy Batch B ${suffix}`,
    batch_number: 2,
    exam_date: '2027-07-16',
    start_time: '09:00:00',
    end_time: '10:40:00',
    duration_minutes: 100,
    max_participants: 100,
    dummy_seats: 55,
    registered_count: 55,
    schedule_mode: 'FIXED',
    registration_status: 'OPEN',
    exam_status: 'COMPLETED',
  });

  t.after(async () => {
    await BatchDummyEntry.destroy({ where: { batch_id: [batch1.id, batch2.id] } });
    await Payment.destroy({ where: { batch_id: [batch1.id, batch2.id] }, force: true });
    await BatchRegistration.destroy({ where: { batch_id: [batch1.id, batch2.id] }, force: true });
    await ExamBatch.destroy({ where: { id: [batch1.id, batch2.id] }, force: true });
    await ExamPeriod.destroy({ where: { id: period.id }, force: true });
    await User.destroy({ where: { id: userReal.id }, force: true });
  });

  // 1. Remaining seats with 68 dummy seats -> 32 remaining; adding 1 real -> 69 occupied (31 remaining)
  const regRes = await batchService.registerForBatch({
    userId: userReal.id,
    batchId: batch1.id,
  });
  assert.equal(regRes.batch.registered_count, 69);

  // Full boundary check
  const fullOcc = computeBatchOccupancy({ max_participants: 100, dummy_seats: 99 }, 1);
  assert.equal(fullOcc.isFull, true);
  assert.equal(fullOcc.totalOccupied, 100);

  // 2. When batch1 is COMPLETED, dummy seeding fills remaining 100 slots (100 total on leaderboard if 0 submitted ExamResults)
  await batch1.update({ exam_status: 'COMPLETED', registration_status: 'CLOSED' });
  await syncDummyProgressForBatch(batch1);
  await syncDummyProgressForBatch(batch2);

  // Master count remains 100 (no new dummy users created)
  assert.equal(await DummyParticipant.count(), 100);

  const entries1 = await BatchDummyEntry.findAll({ where: { batch_id: batch1.id, status: 'SUBMITTED' }, order: [['display_order', 'ASC']] });
  const entries2 = await BatchDummyEntry.findAll({ where: { batch_id: batch2.id, status: 'SUBMITTED' }, order: [['display_order', 'ASC']] });
  assert.equal(entries1.length, 100);
  assert.equal(entries2.length, 100);

  // Order and scores should vary between batches
  const order1 = entries1.slice(0, 15).map((e) => e.dummy_participant_id).join(',');
  const order2 = entries2.slice(0, 15).map((e) => e.dummy_participant_id).join(',');
  assert.notEqual(order1, order2);

  const scores1 = entries1.slice(0, 15).map((e) => e.total_score).join(',');
  const scores2 = entries2.slice(0, 15).map((e) => e.total_score).join(',');
  assert.notEqual(scores1, scores2);

  // 3. Leaderboard endpoint omits is_dummy for participant and includes is_dummy for admin
  const participantRes = createMockRes();
  await rankingController.getBatchRanking(
    { params: { batchId: batch1.id }, user: { id: userReal.id, roles: ['PARTICIPANT'] } },
    participantRes
  );
  assert.equal(participantRes.statusCode, 200);
  assert.equal(participantRes.body.data.length, 100);
  assert.equal(participantRes.body.data[0].is_dummy, undefined);

  const adminRes = createMockRes();
  await rankingController.getBatchRanking(
    { params: { batchId: batch1.id }, user: { id: userReal.id, roles: ['SUPER_ADMIN'] } },
    adminRes
  );
  assert.equal(adminRes.statusCode, 200);
  assert.equal(adminRes.body.data.length, 100);
  assert.equal(adminRes.body.data[0].is_dummy, true);
});

after(async () => {
  await sequelize.close();
});
