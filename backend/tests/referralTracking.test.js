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
  Referral,
} = require('../src/models');
const batchService = require('../src/services/batchService');

test('Active referral attribution records referral_code on Payment with pure price and ignores unknown codes', async (t) => {
  await sequelize.authenticate();

  const suffix = Date.now().toString(36).toUpperCase();
  const activeRefCode = `REF_${suffix}`;
  const inactiveRefCode = `OFF_${suffix}`;

  const activeRef = await Referral.create({
    code: activeRefCode,
    owner_name: 'Test Partner',
    is_active: true,
  });
  const inactiveRef = await Referral.create({
    code: inactiveRefCode,
    owner_name: 'Inactive Partner',
    is_active: false,
  });

  const passwordHash = await bcrypt.hash('TestPass123!', 4);
  const user1 = await User.create({
    full_name: 'Referral Buyer 1',
    email: `refbuyer1_${suffix}@example.com`,
    whatsapp: '081234567890',
    password_hash: passwordHash,
  });
  const user2 = await User.create({
    full_name: 'Organic Buyer 2',
    email: `refbuyer2_${suffix}@example.com`,
    whatsapp: '081234567891',
    password_hash: passwordHash,
  });

  const period = await ExamPeriod.create({
    name: `Ref Test Period ${suffix}`,
    year: 2027,
    start_date: '2027-06-01',
    end_date: '2027-06-30',
    price: 25000,
    is_free: false,
    is_active: true,
  });

  const batch = await ExamBatch.create({
    period_id: period.id,
    name: `Ref Test Batch ${suffix}`,
    batch_number: 1,
    exam_date: '2027-06-15',
    start_time: '09:00:00',
    end_time: '10:40:00',
    duration_minutes: 100,
    max_participants: 100,
    price: 25000,
    is_free: false,
    schedule_mode: 'FIXED',
    registration_status: 'OPEN',
    exam_status: 'SCHEDULED',
  });

  t.after(async () => {
    await Payment.destroy({ where: { batch_id: batch.id }, force: true });
    await BatchRegistration.destroy({ where: { batch_id: batch.id }, force: true });
    await ExamBatch.destroy({ where: { id: batch.id }, force: true });
    await ExamPeriod.destroy({ where: { id: period.id }, force: true });
    await User.destroy({ where: { id: [user1.id, user2.id] }, force: true });
    await Referral.destroy({ where: { id: [activeRef.id, inactiveRef.id] }, force: true });
  });

  // 1. Active referral should be recorded cleanly with pure price (discount_amount === 0)
  const res1 = await batchService.registerForBatch({
    userId: user1.id,
    batchId: batch.id,
    referralCode: `  ${activeRefCode.toLowerCase()}  `,
  });
  assert.equal(res1.payment.referral_id, activeRef.id);
  assert.equal(res1.payment.referral_code, activeRefCode);
  assert.equal(res1.payment.discount_amount, 0);
  assert.equal(res1.payment.base_amount, 25000);

  // 2. Inactive or non-existent referral keeps referral_id = null (not counted in referrals)
  //    while preserving referral_code as plain source text in payments
  const res2 = await batchService.registerForBatch({
    userId: user2.id,
    batchId: batch.id,
    referralCode: inactiveRefCode,
  });
  assert.equal(res2.payment.referral_id, null);
  assert.equal(res2.payment.referral_code, inactiveRefCode);
});

after(async () => {
  await sequelize.close();
});
