const test = require('node:test');
const assert = require('node:assert/strict');
const bcrypt = require('bcryptjs');
const {
  sequelize,
  ExamBatch,
  ExamPeriod,
  User,
  Role,
  UserRole,
  Voucher,
  Payment,
  BatchRegistration,
} = require('../src/models');
const { registerForBatch } = require('../src/services/batchService');

const createdUserIds = [];
const createdBatchIds = [];
let createdVoucherId = null;

test.before(async () => {
  await sequelize.authenticate();
});

test.after(async () => {
  if (createdBatchIds.length > 0) {
    await Payment.destroy({ where: { batch_id: createdBatchIds }, force: true });
    await BatchRegistration.destroy({ where: { batch_id: createdBatchIds }, force: true });
    await ExamBatch.destroy({ where: { id: createdBatchIds }, force: true });
  }
  if (createdVoucherId) {
    await Voucher.destroy({ where: { id: createdVoucherId }, force: true });
  }
  if (createdUserIds.length > 0) {
    await UserRole.destroy({ where: { user_id: createdUserIds } });
    await User.destroy({ where: { id: createdUserIds }, force: true });
  }
  await sequelize.close();
});

test('Concurrent orders across different batches and vouchers never produce duplicate total_amount', async () => {
  const period = await ExamPeriod.findOne({ where: { is_active: true } });
  assert.ok(period, 'Active ExamPeriod must exist');

  const baseBatchNumber = Math.floor(2000 + Math.random() * 6000);
  const today = new Date().toISOString().slice(0, 10);

  const batchA = await ExamBatch.create({
    period_id: period.id,
    name: 'Unique Amount Test Batch A',
    batch_number: baseBatchNumber,
    exam_date: today,
    start_time: '09:00:00',
    end_time: '10:40:00',
    duration_minutes: 100,
    max_participants: 100,
    registered_count: 0,
    registration_status: 'OPEN',
    exam_status: 'SCHEDULED',
    price: 25000,
  });
  createdBatchIds.push(batchA.id);

  const batchB = await ExamBatch.create({
    period_id: period.id,
    name: 'Unique Amount Test Batch B (Voucher)',
    batch_number: baseBatchNumber + 1,
    exam_date: today,
    start_time: '11:00:00',
    end_time: '12:40:00',
    duration_minutes: 100,
    max_participants: 100,
    registered_count: 0,
    registration_status: 'OPEN',
    exam_status: 'SCHEDULED',
    price: 30000,
  });
  createdBatchIds.push(batchB.id);

  const voucherCode = `TESTUNIQ${Date.now().toString(36).toUpperCase()}`;
  const voucher = await Voucher.create({
    code: voucherCode,
    discount_type: 'FIXED',
    discount_value: 5000, // 30000 - 5000 = 25000 netAmount (same as batchA!)
    min_purchase: 0,
    max_uses: 100,
    used_count: 0,
    is_active: true,
  });
  createdVoucherId = voucher.id;

  const participantRole = await Role.findOne({ where: { name: 'PARTICIPANT' } });
  const passHash = await bcrypt.hash('Test1234!', 4);

  const totalUsers = 24;
  const users = [];
  for (let i = 0; i < totalUsers; i++) {
    const u = await User.create({
      full_name: `Uniq Pay User ${i}`,
      email: `uniq_pay_${Date.now()}_${i}@test.local`,
      whatsapp: `08139999${String(i).padStart(4, '0')}`,
      password_hash: passHash,
      email_verified_at: new Date(),
      is_active: true,
    });
    await UserRole.create({ user_id: u.id, role_id: participantRole.id });
    createdUserIds.push(u.id);
    users.push(u);
  }

  // Half register to batchA (price 25000), half register to batchB with voucher (30000 - 5000 = 25000)
  const results = await Promise.all(
    users.map((u, idx) =>
      registerForBatch({
        userId: u.id,
        batchId: idx % 2 === 0 ? batchA.id : batchB.id,
        voucherCode: idx % 2 === 0 ? null : voucherCode,
      })
    )
  );

  const totalAmounts = results.map((r) => Number(r.payment.total_amount));
  const uniqueCodes = results.map((r) => Number(r.payment.unique_code));

  assert.equal(totalAmounts.length, totalUsers);
  assert.equal(new Set(totalAmounts).size, totalUsers, 'All concurrent total_amount values must be unique');
  assert.equal(new Set(uniqueCodes).size, totalUsers, 'All concurrent unique_code values for same netAmount must be unique');
  for (const code of uniqueCodes) {
    assert.ok(code >= 1 && code <= 999, `unique_code ${code} must be 1..999`);
  }
});
