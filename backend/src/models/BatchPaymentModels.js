const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const ExamPeriod = sequelize.define('ExamPeriod', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  name: { type: DataTypes.STRING(150), allowNull: false },
  year: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 2026 },
  start_date: { type: DataTypes.DATEONLY, allowNull: false },
  end_date: { type: DataTypes.DATEONLY, allowNull: false },
  twk_count: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 30 },
  tiu_count: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 35 },
  tkp_count: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 45 },
  duration_minutes: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 100 },
  passing_grade_twk: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 65 },
  passing_grade_tiu: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 80 },
  passing_grade_tkp: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 166 },
  price: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 25000 },
  is_free: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
  exam_type: { type: DataTypes.ENUM('CPNS_SKD', 'CPNS_SKB', 'PPPK'), allowNull: false, defaultValue: 'CPNS_SKD' },
  category_configs_json: { type: DataTypes.JSON, allowNull: true },
  formation_tracks_json: { type: DataTypes.JSON, allowNull: true },
  is_active: { type: DataTypes.BOOLEAN, defaultValue: true },
  ranking_method: {
    type: DataTypes.ENUM('BEST_SCORE', 'LATEST_SCORE', 'AVERAGE_SCORE'),
    defaultValue: 'BEST_SCORE',
  },
}, {
  tableName: 'exam_periods',
  paranoid: true,
  deletedAt: 'deleted_at',
});

const ExamBatch = sequelize.define('ExamBatch', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  period_id: { type: DataTypes.UUID, allowNull: false },
  name: { type: DataTypes.STRING(100), allowNull: false },
  batch_number: { type: DataTypes.INTEGER, allowNull: false }, // 1..7 per day
  exam_date: { type: DataTypes.DATEONLY, allowNull: false },
  start_time: { type: DataTypes.TIME, allowNull: false },
  end_time: { type: DataTypes.TIME, allowNull: false },
  duration_minutes: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 100 },
  max_participants: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 100 },
  dummy_seats: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  registered_count: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  registration_status: {
    type: DataTypes.ENUM('OPEN', 'FULL', 'CLOSED'),
    defaultValue: 'OPEN',
  },
  exam_status: {
    type: DataTypes.ENUM('SCHEDULED', 'ONGOING', 'COMPLETED', 'CANCELLED'),
    defaultValue: 'SCHEDULED',
  },
  price: { type: DataTypes.INTEGER, allowNull: true },
  is_free: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
  schedule_mode: { type: DataTypes.ENUM('FIXED', 'FLEXIBLE'), allowNull: false, defaultValue: 'FIXED' },
  access_code: { type: DataTypes.STRING(24), allowNull: true },
  rules_json: { type: DataTypes.JSON, allowNull: true },
  reminder_sent: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
}, {
  tableName: 'exam_batches',
  paranoid: true,
  deletedAt: 'deleted_at',
  indexes: [
    { fields: ['exam_date'] },
    { fields: ['period_id'] },
    { unique: true, fields: ['exam_date', 'batch_number'] },
  ],
});

const BatchRegistration = sequelize.define('BatchRegistration', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  user_id: { type: DataTypes.UUID, allowNull: false },
  batch_id: { type: DataTypes.UUID, allowNull: false },
  registration_code: { type: DataTypes.STRING(40), allowNull: false, unique: true },
  participant_token: { type: DataTypes.STRING(24), allowNull: true },
  status: {
    type: DataTypes.ENUM('RESERVED', 'WAITING_VERIFICATION', 'APPROVED', 'REJECTED', 'EXPIRED', 'CANCELLED'),
    defaultValue: 'RESERVED',
  },
  formation_track: { type: DataTypes.STRING(40), allowNull: false, defaultValue: 'UMUM' },
  package_plan: { type: DataTypes.STRING(40), allowNull: false, defaultValue: 'REGULER' },
  reserved_until: { type: DataTypes.DATE, allowNull: false },
}, {
  tableName: 'batch_registrations',
  paranoid: true,
  deletedAt: 'deleted_at',
  indexes: [
    { fields: ['user_id'] },
    { fields: ['batch_id'] },
    { fields: ['status'] },
    { fields: ['reserved_until'] },
  ],
});

const Payment = sequelize.define('Payment', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  registration_id: { type: DataTypes.UUID, allowNull: false, unique: true },
  user_id: { type: DataTypes.UUID, allowNull: false },
  batch_id: { type: DataTypes.UUID, allowNull: false },
  transaction_code: { type: DataTypes.STRING(50), allowNull: false, unique: true },
  base_amount: { type: DataTypes.INTEGER, allowNull: false },
  discount_amount: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  voucher_id: { type: DataTypes.UUID, allowNull: true },
  voucher_code: { type: DataTypes.STRING(40), allowNull: true },
  referral_id: { type: DataTypes.UUID, allowNull: true },
  referral_code: { type: DataTypes.STRING(40), allowNull: true },
  unique_code: { type: DataTypes.INTEGER, allowNull: false }, // 1..999
  total_amount: { type: DataTypes.INTEGER, allowNull: false },
  package_plan: { type: DataTypes.STRING(40), allowNull: false, defaultValue: 'REGULER' },
  status: {
    type: DataTypes.ENUM('PENDING', 'WAITING_VERIFICATION', 'PAID', 'REJECTED', 'EXPIRED', 'REFUNDED'),
    defaultValue: 'PENDING',
  },
  payment_method: { type: DataTypes.STRING(30), allowNull: false, defaultValue: 'MANUAL_QRIS' },
  gateway_provider: { type: DataTypes.STRING(30), allowNull: true },
  gateway_reference: { type: DataTypes.STRING(120), allowNull: true },
  gateway_checkout_url: { type: DataTypes.STRING(255), allowNull: true },
  gateway_raw_json: { type: DataTypes.JSON, allowNull: true },
  proof_image_url: { type: DataTypes.STRING(255), allowNull: true },
  payer_notes: { type: DataTypes.TEXT, allowNull: true },
  paid_at: { type: DataTypes.DATE, allowNull: true },
  expires_at: { type: DataTypes.DATE, allowNull: false },
}, {
  tableName: 'payments',
  paranoid: true,
  deletedAt: 'deleted_at',
  indexes: [
    { fields: ['transaction_code'] },
    { fields: ['status'] },
    { fields: ['user_id'] },
    { fields: ['total_amount'] },
  ],
});

const PaymentVerification = sequelize.define('PaymentVerification', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  payment_id: { type: DataTypes.UUID, allowNull: false },
  admin_id: { type: DataTypes.UUID, allowNull: false },
  decision: { type: DataTypes.STRING(40), allowNull: false },
  notes: { type: DataTypes.TEXT, allowNull: true },
}, {
  tableName: 'payment_verifications',
  indexes: [{ fields: ['payment_id'] }],
});

const DummyParticipant = sequelize.define('DummyParticipant', {
  id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
  slot_index: { type: DataTypes.INTEGER, allowNull: false, unique: true },
  full_name: { type: DataTypes.STRING(120), allowNull: false },
  formation_track: { type: DataTypes.STRING(40), allowNull: false, defaultValue: 'UMUM' },
  is_active: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
}, {
  tableName: 'dummy_participants',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: 'updated_at',
});

const BatchDummyEntry = sequelize.define('BatchDummyEntry', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  batch_id: { type: DataTypes.UUID, allowNull: false },
  dummy_participant_id: { type: DataTypes.INTEGER, allowNull: false },
  display_order: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 1 },
  status: {
    type: DataTypes.ENUM('WAITING', 'IN_PROGRESS', 'SUBMITTED'),
    allowNull: false,
    defaultValue: 'WAITING',
  },
  twk_score: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  tiu_score: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  tkp_score: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  total_score: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  passed_all: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
  completion_seconds: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  seeded_at: { type: DataTypes.DATE, allowNull: true },
}, {
  tableName: 'batch_dummy_entries',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: 'updated_at',
  indexes: [
    { fields: ['batch_id'] },
    { fields: ['batch_id', 'status'] },
    { unique: true, fields: ['batch_id', 'dummy_participant_id'] },
  ],
});

module.exports = {
  ExamPeriod,
  ExamBatch,
  BatchRegistration,
  Payment,
  PaymentVerification,
  DummyParticipant,
  BatchDummyEntry,
};
