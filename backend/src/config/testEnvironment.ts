import path from 'path';
import { config } from 'dotenv';

export function loadTestEnvironment(): void {
  const result = config({
    path: path.resolve(__dirname, '../../.env.test'),
    override: true
  });

  if (result.error) {
    throw result.error;
  }

  process.env.NODE_ENV = 'test';
  process.env.DB_HOST = 'localhost';
  process.env.DB_PORT = '5432';
  process.env.DB_NAME = 'peoplecore_test';
  process.env.DB_USER = 'postgres';
  process.env.DB_PASSWORD = 'postgres';

  if (!process.env.TEST_USER_PASSWORD) {
    throw new Error('TEST_USER_PASSWORD must be set in backend/.env.test');
  }
}
