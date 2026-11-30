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
  status: {
    type: DataTypes.ENUM('RESERVED', 'WAITING_VERIFICATION', 'APPROVED', 'REJECTED', 'EXPIRED', 'CANCELLED'),
    defaultValue: 'RESERVED',
  },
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
  unique_code: { type: DataTypes.INTEGER, allowNull: false }, // 1..999
  total_amount: { type: DataTypes.INTEGER, allowNull: false },
  status: {
    type: DataTypes.ENUM('PENDING', 'WAITING_VERIFICATION', 'PAID', 'REJECTED', 'EXPIRED', 'REFUNDED'),
    defaultValue: 'PENDING',
  },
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
  decision: { type: DataTypes.ENUM('APPROVED', 'REJECTED', 'REFUNDED'), allowNull: false },
  notes: { type: DataTypes.TEXT, allowNull: true },
}, {
  tableName: 'payment_verifications',
  indexes: [{ fields: ['payment_id'] }],
});

module.exports = {
  ExamPeriod,
  ExamBatch,
  BatchRegistration,
  Payment,
  PaymentVerification,
};
