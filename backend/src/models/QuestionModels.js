const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const QuestionCategory = sequelize.define('QuestionCategory', {
  id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
  code: { type: DataTypes.ENUM('TWK', 'TIU', 'TKP'), allowNull: false, unique: true },
  name: { type: DataTypes.STRING(100), allowNull: false },
  description: { type: DataTypes.TEXT, allowNull: true },
}, { tableName: 'question_categories' });

const QuestionSubcategory = sequelize.define('QuestionSubcategory', {
  id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
  category_id: { type: DataTypes.INTEGER, allowNull: false },
  name: { type: DataTypes.STRING(120), allowNull: false },
  description: { type: DataTypes.TEXT, allowNull: true },
}, {
  tableName: 'question_subcategories',
  indexes: [{ unique: true, fields: ['category_id', 'name'] }],
});

const Question = sequelize.define('Question', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  category_id: { type: DataTypes.INTEGER, allowNull: false },
  subcategory_id: { type: DataTypes.INTEGER, allowNull: true },
  difficulty: { type: DataTypes.ENUM('EASY', 'MEDIUM', 'HARD'), defaultValue: 'MEDIUM' },
  question_text: { type: DataTypes.TEXT('long'), allowNull: false },
  explanation: { type: DataTypes.TEXT('long'), allowNull: true },
  reference_source: { type: DataTypes.STRING(255), allowNull: true },
  tags: { type: DataTypes.STRING(255), allowNull: true },
  is_active: { type: DataTypes.BOOLEAN, defaultValue: true },
  review_status: { type: DataTypes.ENUM('APPROVED', 'DRAFT', 'ARCHIVED'), defaultValue: 'APPROVED' },
  usage_count: { type: DataTypes.INTEGER, defaultValue: 0 },
  last_used_at: { type: DataTypes.DATE, allowNull: true },
  created_by: { type: DataTypes.UUID, allowNull: true },
  updated_by: { type: DataTypes.UUID, allowNull: true },
}, {
  tableName: 'questions',
  paranoid: true,
  deletedAt: 'deleted_at',
  indexes: [
    { fields: ['category_id'] },
    { fields: ['subcategory_id'] },
    { fields: ['difficulty'] },
    { fields: ['is_active'] },
    { fields: ['usage_count'] },
  ],
});

const QuestionOption = sequelize.define('QuestionOption', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  question_id: { type: DataTypes.UUID, allowNull: false },
  option_label: { type: DataTypes.ENUM('A', 'B', 'C', 'D', 'E'), allowNull: false },
  option_text: { type: DataTypes.TEXT, allowNull: false },
  is_correct: { type: DataTypes.BOOLEAN, defaultValue: false }, // Used for TWK/TIU
  weight: { type: DataTypes.INTEGER, defaultValue: 0 }, // 5 for TWK/TIU correct, 1..5 for TKP
}, {
  tableName: 'question_options',
  indexes: [
    { fields: ['question_id'] },
    { unique: true, fields: ['question_id', 'option_label'] },
  ],
});

module.exports = {
  QuestionCategory,
  QuestionSubcategory,
  Question,
  QuestionOption,
};
