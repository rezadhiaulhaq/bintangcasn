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

module.exports = {
  RankingSnapshot,
  Notification,
  SystemSetting,
  AuditLog,
};
