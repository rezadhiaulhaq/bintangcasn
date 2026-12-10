const sequelize = require('../config/database');
const UserModels = require('./UserModels');
const BatchPaymentModels = require('./BatchPaymentModels');
const QuestionModels = require('./QuestionModels');
const ExamModels = require('./ExamModels');
const SystemModels = require('./SystemModels');

const { User, Role, Permission, UserRole, RolePermission, EmailVerification, PasswordReset } = UserModels;
const { ExamPeriod, ExamBatch, BatchRegistration, Payment, PaymentVerification, DummyParticipant, BatchDummyEntry } = BatchPaymentModels;
const { QuestionCategory, QuestionSubcategory, Question, QuestionOption, QuestionReport } = QuestionModels;
const { ExamPackage, ExamPackageQuestion, ExamAttempt, ExamAnswer, ExamResult, ExamViolation, ExamActivityLog, ExamResultCategory, DrillingSession } = ExamModels;
const { RankingSnapshot, Notification, SystemSetting, AuditLog, Voucher, VisitorSession, Referral } = SystemModels;

// User & RBAC
User.belongsToMany(Role, { through: UserRole, foreignKey: 'user_id', otherKey: 'role_id', as: 'roles' });
Role.belongsToMany(User, { through: UserRole, foreignKey: 'role_id', otherKey: 'user_id', as: 'users' });

Role.belongsToMany(Permission, { through: RolePermission, foreignKey: 'role_id', otherKey: 'permission_id', as: 'permissions' });
Permission.belongsToMany(Role, { through: RolePermission, foreignKey: 'permission_id', otherKey: 'role_id', as: 'roles' });

User.hasMany(EmailVerification, { foreignKey: 'user_id' });
EmailVerification.belongsTo(User, { foreignKey: 'user_id' });

User.hasMany(PasswordReset, { foreignKey: 'user_id' });
PasswordReset.belongsTo(User, { foreignKey: 'user_id' });

// Period, Batch, Registration, Payment
ExamPeriod.hasMany(ExamBatch, { foreignKey: 'period_id', as: 'batches' });
ExamBatch.belongsTo(ExamPeriod, { foreignKey: 'period_id', as: 'period' });

ExamBatch.hasMany(BatchRegistration, { foreignKey: 'batch_id', as: 'registrations' });
BatchRegistration.belongsTo(ExamBatch, { foreignKey: 'batch_id', as: 'batch' });

ExamBatch.hasMany(BatchDummyEntry, { foreignKey: 'batch_id', as: 'dummyEntries', onDelete: 'CASCADE' });
BatchDummyEntry.belongsTo(ExamBatch, { foreignKey: 'batch_id', as: 'batch' });

DummyParticipant.hasMany(BatchDummyEntry, { foreignKey: 'dummy_participant_id', as: 'batchEntries' });
BatchDummyEntry.belongsTo(DummyParticipant, { foreignKey: 'dummy_participant_id', as: 'dummyParticipant' });

User.hasMany(BatchRegistration, { foreignKey: 'user_id', as: 'registrations' });
BatchRegistration.belongsTo(User, { foreignKey: 'user_id', as: 'user' });

BatchRegistration.hasOne(Payment, { foreignKey: 'registration_id', as: 'payment' });
Payment.belongsTo(BatchRegistration, { foreignKey: 'registration_id', as: 'registration' });

User.hasMany(Payment, { foreignKey: 'user_id', as: 'payments' });
Payment.belongsTo(User, { foreignKey: 'user_id', as: 'user' });

ExamBatch.hasMany(Payment, { foreignKey: 'batch_id', as: 'payments' });
Payment.belongsTo(ExamBatch, { foreignKey: 'batch_id', as: 'batch' });

Payment.hasMany(PaymentVerification, { foreignKey: 'payment_id', as: 'verifications' });
PaymentVerification.belongsTo(Payment, { foreignKey: 'payment_id', as: 'payment' });
PaymentVerification.belongsTo(User, { foreignKey: 'admin_id', as: 'admin' });

// Question Bank
QuestionCategory.hasMany(QuestionSubcategory, { foreignKey: 'category_id', as: 'subcategories' });
QuestionSubcategory.belongsTo(QuestionCategory, { foreignKey: 'category_id', as: 'category' });

QuestionCategory.hasMany(Question, { foreignKey: 'category_id', as: 'questions' });
Question.belongsTo(QuestionCategory, { foreignKey: 'category_id', as: 'category' });

QuestionSubcategory.hasMany(Question, { foreignKey: 'subcategory_id', as: 'questions' });
Question.belongsTo(QuestionSubcategory, { foreignKey: 'subcategory_id', as: 'subcategory' });

Question.hasMany(QuestionOption, { foreignKey: 'question_id', as: 'options', onDelete: 'CASCADE' });
QuestionOption.belongsTo(Question, { foreignKey: 'question_id', as: 'question' });

Question.hasMany(QuestionReport, { foreignKey: 'question_id', as: 'reports', onDelete: 'CASCADE' });
QuestionReport.belongsTo(Question, { foreignKey: 'question_id', as: 'question' });
QuestionReport.belongsTo(User, { foreignKey: 'user_id', as: 'reporter' });
QuestionReport.belongsTo(User, { foreignKey: 'reviewed_by', as: 'reviewer' });
QuestionReport.belongsTo(ExamAttempt, { foreignKey: 'attempt_id', as: 'attempt' });

Payment.belongsTo(Voucher, { foreignKey: 'voucher_id', as: 'voucher' });
Voucher.hasMany(Payment, { foreignKey: 'voucher_id', as: 'payments' });

Payment.belongsTo(Referral, { foreignKey: 'referral_id', as: 'referral' });
Referral.hasMany(Payment, { foreignKey: 'referral_id', as: 'payments' });

// Exam Packages & Attempts
ExamBatch.hasMany(ExamPackage, { foreignKey: 'batch_id', as: 'packages' });
ExamPackage.belongsTo(ExamBatch, { foreignKey: 'batch_id', as: 'batch' });

ExamPackage.hasMany(ExamPackageQuestion, { foreignKey: 'package_id', as: 'packageQuestions', onDelete: 'CASCADE' });
ExamPackageQuestion.belongsTo(ExamPackage, { foreignKey: 'package_id', as: 'package' });
ExamPackageQuestion.belongsTo(Question, { foreignKey: 'question_id', as: 'question' });

BatchRegistration.hasOne(ExamAttempt, { foreignKey: 'registration_id', as: 'attempt' });
ExamAttempt.belongsTo(BatchRegistration, { foreignKey: 'registration_id', as: 'registration' });
ExamAttempt.belongsTo(User, { foreignKey: 'user_id', as: 'user' });
ExamAttempt.belongsTo(ExamBatch, { foreignKey: 'batch_id', as: 'batch' });
ExamAttempt.belongsTo(ExamPackage, { foreignKey: 'package_id', as: 'package' });

ExamAttempt.hasMany(ExamAnswer, { foreignKey: 'attempt_id', as: 'answers', onDelete: 'CASCADE' });
ExamAnswer.belongsTo(ExamAttempt, { foreignKey: 'attempt_id', as: 'attempt' });
ExamAnswer.belongsTo(Question, { foreignKey: 'question_id', as: 'question' });

ExamAttempt.hasOne(ExamResult, { foreignKey: 'attempt_id', as: 'result', onDelete: 'CASCADE' });
ExamResult.belongsTo(ExamAttempt, { foreignKey: 'attempt_id', as: 'attempt' });
ExamResult.belongsTo(User, { foreignKey: 'user_id', as: 'user' });
ExamResult.belongsTo(ExamBatch, { foreignKey: 'batch_id', as: 'batch' });
ExamResult.belongsTo(ExamPeriod, { foreignKey: 'period_id', as: 'period' });

ExamAttempt.hasMany(ExamViolation, { foreignKey: 'attempt_id', as: 'violations', onDelete: 'CASCADE' });
ExamViolation.belongsTo(ExamAttempt, { foreignKey: 'attempt_id', as: 'attempt' });
ExamViolation.belongsTo(User, { foreignKey: 'user_id', as: 'user' });

ExamAttempt.hasMany(ExamActivityLog, { foreignKey: 'attempt_id', as: 'activityLogs', onDelete: 'CASCADE' });

ExamResult.hasMany(ExamResultCategory, { foreignKey: 'result_id', as: 'categoryScores', onDelete: 'CASCADE' });
ExamResultCategory.belongsTo(ExamResult, { foreignKey: 'result_id', as: 'result' });

DrillingSession.belongsTo(User, { foreignKey: 'user_id', as: 'user' });
DrillingSession.belongsTo(QuestionSubcategory, { foreignKey: 'subcategory_id', as: 'subcategory' });

// System
User.hasMany(Notification, { foreignKey: 'user_id', as: 'notifications' });
AuditLog.belongsTo(User, { foreignKey: 'user_id', as: 'user' });

module.exports = {
  sequelize,
  User,
  Role,
  Permission,
  UserRole,
  RolePermission,
  EmailVerification,
  PasswordReset,
  ExamPeriod,
  ExamBatch,
  BatchRegistration,
  Payment,
  PaymentVerification,
  DummyParticipant,
  BatchDummyEntry,
  QuestionCategory,
  QuestionSubcategory,
  Question,
  QuestionOption,
  QuestionReport,
  ExamPackage,
  ExamPackageQuestion,
  ExamAttempt,
  ExamAnswer,
  ExamResult,
  ExamViolation,
  ExamActivityLog,
  ExamResultCategory,
  DrillingSession,
  RankingSnapshot,
  Notification,
  SystemSetting,
  AuditLog,
  Voucher,
  VisitorSession,
  Referral,
};
