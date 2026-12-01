import 'dotenv/config';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { db, pool } from './index';
import { env } from '../config/env';

async function runMigrations() {
  console.log('Running migrations...');
  console.log(`Database: ${env.DB_HOST}:${env.DB_PORT}/${env.DB_NAME}`);
  
  try {
    await migrate(db, { migrationsFolder: './drizzle' });
    console.log('Migrations completed successfully');
  } catch (error) {
    console.error('Migration failed:', error);
    throw error;
  } finally {
    await pool.end();
  }
}

runMigrations().catch(() => process.exit(1));