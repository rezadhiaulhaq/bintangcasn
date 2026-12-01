const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const RankingSnapshot = sequelize.define('RankingSnapshot', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  scope: { type: DataTypes.ENUM('BATCH', 'PERIOD'), allowNull: false },
  batch_id: { type: DataTypes.UUID, allowNull: true },
  period_id: { type: DataTypes.UUID, allowNull: false },
  user_id: { type: DataTypes.UUID, allowNull: false },
  rank_position: { type: DataTypes.INTEGER, allowNull: false },
  twk_score: { type: DataTypes.INTEGER, allowNull: false },
  tiu_score: { type: DataTypes.INTEGER, allowNull: false },
  tkp_score: { type: DataTypes.INTEGER, allowNull: false },
  total_score: { type: DataTypes.INTEGER, allowNull: false },
  completion_seconds: { type: DataTypes.INTEGER, allowNull: false },
}, {
  tableName: 'ranking_snapshots',
  indexes: [{ fields: ['batch_id'] }, { fields: ['period_id'] }],
});

const Notification = sequelize.define('Notification', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  user_id: { type: DataTypes.UUID, allowNull: false },
  title: { type: DataTypes.STRING(150), allowNull: false },
  message: { type: DataTypes.TEXT, allowNull: false },
  type: { type: DataTypes.ENUM('INFO', 'SUCCESS', 'WARNING', 'ERROR'), defaultValue: 'INFO' },
  link_url: { type: DataTypes.STRING(255), allowNull: true },
  is_read: { type: DataTypes.BOOLEAN, defaultValue: false },
}, {
  tableName: 'notifications',
  indexes: [{ fields: ['user_id', 'is_read'] }],
});

const SystemSetting = sequelize.define('SystemSetting', {
  id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
  setting_key: { type: DataTypes.STRING(100), allowNull: false, unique: true },
  setting_value: { type: DataTypes.TEXT('long'), allowNull: true },
  description: { type: DataTypes.STRING(255), allowNull: true },
}, { tableName: 'system_settings' });

const AuditLog = sequelize.define('AuditLog', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  user_id: { type: DataTypes.UUID, allowNull: true },
  action: { type: DataTypes.STRING(120), allowNull: false },
  entity_type: { type: DataTypes.STRING(80), allowNull: true },
  entity_id: { type: DataTypes.STRING(80), allowNull: true },
  details: { type: DataTypes.JSON, allowNull: true },
  ip_address: { type: DataTypes.STRING(60), allowNull: true },
}, {
  tableName: 'audit_logs',
  indexes: [{ fields: ['user_id'] }, { fields: ['action'] }, { fields: ['created_at'] }],
});

const Voucher = sequelize.define('Voucher', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  code: { type: DataTypes.STRING(40), allowNull: false, unique: true },
  description: { type: DataTypes.STRING(255), allowNull: true },
  discount_type: { type: DataTypes.ENUM('FIXED', 'PERCENT'), allowNull: false, defaultValue: 'FIXED' },
  discount_value: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  max_uses: { type: DataTypes.INTEGER, allowNull: true },
  used_count: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  min_purchase: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  valid_from: { type: DataTypes.DATEONLY, allowNull: true },
  valid_until: { type: DataTypes.DATEONLY, allowNull: true },
  is_active: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
}, {
  tableName: 'vouchers',
  indexes: [{ unique: true, fields: ['code'] }, { fields: ['is_active'] }],
});

module.exports = {
  RankingSnapshot,
  Notification,
  SystemSetting,
  AuditLog,
  Voucher,
};
