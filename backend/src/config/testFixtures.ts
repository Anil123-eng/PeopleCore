const testUserPassword = process.env.TEST_USER_PASSWORD;

if (!testUserPassword) {
  throw new Error('TEST_USER_PASSWORD must be set in backend/.env.test');
}

export const TEST_USER_PASSWORD = testUserPassword;

export const TEST_ADMIN_EMAIL = 'integration.admin@peoplecore.test';
export const TEST_EMPLOYEE_EMAIL = 'integration.employee@peoplecore.test';
export const TEST_SECOND_EMPLOYEE_EMAIL = 'integration.employee2@peoplecore.test';

export const TEST_EMPLOYEE_ID = '123e4567-e89b-12d3-a456-426614174000';
export const TEST_SECOND_EMPLOYEE_ID = '123e4567-e89b-12d3-a456-426614174001';
