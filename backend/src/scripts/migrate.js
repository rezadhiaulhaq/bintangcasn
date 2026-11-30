const { sequelize } = require('../models');

async function migrate() {
  try {
    console.log('Connecting to MySQL...');
    await sequelize.authenticate();
    console.log('Syncing all models to database...');
    await sequelize.sync({ alter: false });
    console.log('Migration completed successfully (all tables created/verified).');
    process.exit(0);
  } catch (err) {
    console.error('Migration failed:', err);
    process.exit(1);
  }
}

migrate();
