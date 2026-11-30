const { Sequelize } = require('sequelize');
const env = require('./env');

const sequelize = new Sequelize(env.db.name, env.db.user, env.db.password, {
  host: env.db.host,
  port: env.db.port,
  dialect: 'mysql',
  dialectOptions: {
    allowPublicKeyRetrieval: true,
  },
  logging: env.nodeEnv === 'development' ? false : false,
  timezone: '+07:00',
  pool: {
    max: 120,
    min: 5,
    acquire: 60000,
    idle: 10000,
  },
  define: {
    underscored: true,
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at',
  },
});

module.exports = sequelize;
