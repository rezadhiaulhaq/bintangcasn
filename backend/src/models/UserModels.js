const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const User = sequelize.define('User', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  full_name: { type: DataTypes.STRING(120), allowNull: false },
  email: { type: DataTypes.STRING(150), allowNull: false, unique: true },
  whatsapp: { type: DataTypes.STRING(25), allowNull: false },
  password_hash: { type: DataTypes.STRING(255), allowNull: false },
  email_verified_at: { type: DataTypes.DATE, allowNull: true },
  is_active: { type: DataTypes.BOOLEAN, defaultValue: true },
  last_login_at: { type: DataTypes.DATE, allowNull: true },
  refresh_token_hash: { type: DataTypes.STRING(255), allowNull: true },
  referred_by_code: { type: DataTypes.STRING(40), allowNull: true },
}, {
  tableName: 'users',
  paranoid: true,
  deletedAt: 'deleted_at',
  defaultScope: {
    attributes: { exclude: ['password_hash', 'refresh_token_hash'] },
  },
  scopes: {
    withSecrets: { attributes: {} },
  },
  indexes: [{ fields: ['email'] }, { fields: ['whatsapp'] }],
});

const Role = sequelize.define('Role', {
  id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
  name: { type: DataTypes.STRING(50), allowNull: false, unique: true },
  description: { type: DataTypes.STRING(255), allowNull: true },
}, { tableName: 'roles' });

const Permission = sequelize.define('Permission', {
  id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
  code: { type: DataTypes.STRING(80), allowNull: false, unique: true },
  description: { type: DataTypes.STRING(255), allowNull: true },
}, { tableName: 'permissions' });

const UserRole = sequelize.define('UserRole', {
  id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
  user_id: { type: DataTypes.UUID, allowNull: false },
  role_id: { type: DataTypes.INTEGER, allowNull: false },
}, {
  tableName: 'user_roles',
  indexes: [{ unique: true, fields: ['user_id', 'role_id'] }],
});

const RolePermission = sequelize.define('RolePermission', {
  id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
  role_id: { type: DataTypes.INTEGER, allowNull: false },
  permission_id: { type: DataTypes.INTEGER, allowNull: false },
}, {
  tableName: 'role_permissions',
  indexes: [{ unique: true, fields: ['role_id', 'permission_id'] }],
});

const EmailVerification = sequelize.define('EmailVerification', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  user_id: { type: DataTypes.UUID, allowNull: false },
  token: { type: DataTypes.STRING(128), allowNull: false, unique: true },
  expires_at: { type: DataTypes.DATE, allowNull: false },
  used_at: { type: DataTypes.DATE, allowNull: true },
}, {
  tableName: 'email_verifications',
  indexes: [{ fields: ['token'] }, { fields: ['user_id'] }],
});

const PasswordReset = sequelize.define('PasswordReset', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  user_id: { type: DataTypes.UUID, allowNull: false },
  token: { type: DataTypes.STRING(128), allowNull: false, unique: true },
  expires_at: { type: DataTypes.DATE, allowNull: false },
  used_at: { type: DataTypes.DATE, allowNull: true },
}, {
  tableName: 'password_resets',
  indexes: [{ fields: ['token'] }, { fields: ['user_id'] }],
});

module.exports = {
  User,
  Role,
  Permission,
  UserRole,
  RolePermission,
  EmailVerification,
  PasswordReset,
};
