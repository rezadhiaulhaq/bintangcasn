const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const ExamPackage = sequelize.define('ExamPackage', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  batch_id: { type: DataTypes.UUID, allowNull: false },
  package_code: { type: DataTypes.STRING(50), allowNull: false, unique: true },
  total_questions: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 110 },
  is_active: { type: DataTypes.BOOLEAN, defaultValue: true },
}, {
  tableName: 'exam_packages',
  indexes: [{ fields: ['batch_id'] }],
});

const ExamPackageQuestion = sequelize.define('ExamPackageQuestion', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  package_id: { type: DataTypes.UUID, allowNull: false },
  question_id: { type: DataTypes.UUID, allowNull: false },
  question_order: { type: DataTypes.INTEGER, allowNull: false },
  option_order_json: { type: DataTypes.JSON, allowNull: true }, // e.g. ["C","A","E","B","D"]
}, {
  tableName: 'exam_package_questions',
  indexes: [
    { fields: ['package_id'] },
    { unique: true, fields: ['package_id', 'question_order'] },
    { unique: true, fields: ['package_id', 'question_id'] },
  ],
});

const ExamAttempt = sequelize.define('ExamAttempt', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  registration_id: { type: DataTypes.UUID, allowNull: false, unique: true },
  user_id: { type: DataTypes.UUID, allowNull: false },
  batch_id: { type: DataTypes.UUID, allowNull: false },
  package_id: { type: DataTypes.UUID, allowNull: false },
  exam_token: { type: DataTypes.STRING(128), allowNull: false },
  status: {
    type: DataTypes.ENUM('IN_PROGRESS', 'SUBMITTED', 'AUTO_SUBMITTED', 'FLAGGED'),
    defaultValue: 'IN_PROGRESS',
  },
  started_at: { type: DataTypes.DATE, allowNull: false },
  server_end_at: { type: DataTypes.DATE, allowNull: false },
  submitted_at: { type: DataTypes.DATE, allowNull: true },
  violation_count: { type: DataTypes.INTEGER, defaultValue: 0 },
  is_flagged: { type: DataTypes.BOOLEAN, defaultValue: false },
  last_heartbeat_at: { type: DataTypes.DATE, allowNull: true },
  connection_status: { type: DataTypes.ENUM('ONLINE', 'OFFLINE'), defaultValue: 'ONLINE' },
  question_order_snapshot: { type: DataTypes.JSON, allowNull: true },
}, {
  tableName: 'exam_attempts',
  indexes: [
    { fields: ['user_id'] },
    { fields: ['batch_id'] },
    { fields: ['status'] },
  ],
});

const ExamAnswer = sequelize.define('ExamAnswer', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  attempt_id: { type: DataTypes.UUID, allowNull: false },
  question_id: { type: DataTypes.UUID, allowNull: false },
  selected_option: { type: DataTypes.ENUM('A', 'B', 'C', 'D', 'E'), allowNull: true },
  is_doubtful: { type: DataTypes.BOOLEAN, defaultValue: false },
  score_awarded: { type: DataTypes.INTEGER, allowNull: true },
  time_spent_seconds: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  answered_at: { type: DataTypes.DATE, allowNull: true },
}, {
  tableName: 'exam_answers',
  indexes: [
    { unique: true, fields: ['attempt_id', 'question_id'] },
    { fields: ['attempt_id'] },
  ],
});

const ExamResult = sequelize.define('ExamResult', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  attempt_id: { type: DataTypes.UUID, allowNull: false, unique: true },
  user_id: { type: DataTypes.UUID, allowNull: false },
  batch_id: { type: DataTypes.UUID, allowNull: false },
  period_id: { type: DataTypes.UUID, allowNull: false },
  twk_score: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  tiu_score: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  tkp_score: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  total_score: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  correct_count: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  wrong_count: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  unanswered_count: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  completion_seconds: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  passed_twk: { type: DataTypes.BOOLEAN, defaultValue: false },
  passed_tiu: { type: DataTypes.BOOLEAN, defaultValue: false },
  passed_tkp: { type: DataTypes.BOOLEAN, defaultValue: false },
  passed_all: { type: DataTypes.BOOLEAN, defaultValue: false },
}, {
  tableName: 'exam_results',
  indexes: [
    { fields: ['batch_id', 'total_score'] },
    { fields: ['period_id', 'total_score'] },
    { fields: ['user_id'] },
  ],
});

const ExamViolation = sequelize.define('ExamViolation', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  attempt_id: { type: DataTypes.UUID, allowNull: false },
  user_id: { type: DataTypes.UUID, allowNull: false },
  batch_id: { type: DataTypes.UUID, allowNull: false },
  violation_type: {
    type: DataTypes.ENUM('FULLSCREEN_EXIT', 'TAB_SWITCH', 'WINDOW_BLUR', 'COPY_PASTE', 'CONTEXT_MENU', 'PRINT_ATTEMPT', 'DEVTOOLS'),
    allowNull: false,
  },
  details: { type: DataTypes.TEXT, allowNull: true },
  violation_number: { type: DataTypes.INTEGER, allowNull: false },
  severity: { type: DataTypes.ENUM('LOW', 'MEDIUM', 'HIGH', 'CRITICAL'), defaultValue: 'MEDIUM' },
  system_action: { type: DataTypes.STRING(100), allowNull: false },
}, {
  tableName: 'exam_violations',
  indexes: [{ fields: ['attempt_id'] }, { fields: ['batch_id'] }],
});

const ExamActivityLog = sequelize.define('ExamActivityLog', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  attempt_id: { type: DataTypes.UUID, allowNull: false },
  user_id: { type: DataTypes.UUID, allowNull: false },
  action: { type: DataTypes.STRING(100), allowNull: false },
  metadata: { type: DataTypes.JSON, allowNull: true },
}, {
  tableName: 'exam_activity_logs',
  indexes: [{ fields: ['attempt_id'] }],
});

const ExamResultCategory = sequelize.define('ExamResultCategory', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  result_id: { type: DataTypes.UUID, allowNull: false },
  category_code: { type: DataTypes.STRING(30), allowNull: false },
  category_name: { type: DataTypes.STRING(100), allowNull: false },
  question_count: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  score: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  max_score: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  passing_grade: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  passed: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
}, {
  tableName: 'exam_result_categories',
  indexes: [{ fields: ['result_id'] }, { unique: true, fields: ['result_id', 'category_code'] }],
});

const DrillingSession = sequelize.define('DrillingSession', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  user_id: { type: DataTypes.UUID, allowNull: false },
  category_code: { type: DataTypes.STRING(30), allowNull: false },
  subcategory_id: { type: DataTypes.INTEGER, allowNull: true },
  difficulty: { type: DataTypes.STRING(20), allowNull: true },
  question_count: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 15 },
  duration_minutes: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 15 },
  question_ids_json: { type: DataTypes.JSON, allowNull: false },
  answers_json: { type: DataTypes.JSON, allowNull: true },
  score: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  max_score: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  correct_count: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  status: { type: DataTypes.ENUM('IN_PROGRESS', 'COMPLETED'), allowNull: false, defaultValue: 'IN_PROGRESS' },
  started_at: { type: DataTypes.DATE, allowNull: false },
  completed_at: { type: DataTypes.DATE, allowNull: true },
}, {
  tableName: 'drilling_sessions',
  indexes: [{ fields: ['user_id'] }, { fields: ['status'] }],
});

module.exports = {
  ExamPackage,
  ExamPackageQuestion,
  ExamAttempt,
  ExamAnswer,
  ExamResult,
  ExamViolation,
  ExamActivityLog,
  ExamResultCategory,
  DrillingSession,
};
