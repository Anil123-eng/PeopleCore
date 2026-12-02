require('tsx/cjs');

const path = require('path');
const { migrate } = require('drizzle-orm/node-postgres/migrator');
const { loadTestEnvironment } = require('./src/config/testEnvironment.ts');

module.exports = async function globalSetup() {
  loadTestEnvironment();

  if (process.env.NODE_ENV !== 'test' || process.env.DB_NAME !== 'peoplecore_test') {
    throw new Error('Backend tests may only connect to peoplecore_test');
  }

  const { db, pool } = require('./src/db/index.ts');
  const { seedTestDatabase } = require('./src/db/testSeed.ts');

  try {
    const result = await pool.query('SELECT current_database() AS database_name');
    if (result.rows[0]?.database_name !== 'peoplecore_test') {
      throw new Error('Refusing to seed a database other than peoplecore_test');
    }

    await migrate(db, { migrationsFolder: path.resolve(__dirname, 'drizzle') });
    await seedTestDatabase();
  } finally {
    await pool.end();
  }
};
