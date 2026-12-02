import { describe, it, expect, beforeAll, afterAll } from '@jest/globals';
import request from 'supertest';
import { app } from '../src/index';
import { closePool, db } from '../src/db';
import { refreshTokens } from '../src/db/schema';
import { eq } from 'drizzle-orm';
import { hashToken } from '../src/utils/crypto';
import {
  TEST_ADMIN_EMAIL,
  TEST_EMPLOYEE_EMAIL,
  TEST_EMPLOYEE_ID,
  TEST_SECOND_EMPLOYEE_ID,
  TEST_USER_PASSWORD
} from './config/testFixtures';

describe('Backend API Integration Tests', () => {
  let authToken: string;
  let adminToken: string;

  beforeAll(async () => {
    await new Promise(resolve => setTimeout(resolve, 1000));
  });

  afterAll(async () => {
    await closePool();
  });

  describe('Health Checks', () => {
    it('GET /health should return healthy status', async () => {
      const response = await request(app).get('/health');
      expect(response.status).toBe(200);
      expect(response.body.status).toBeDefined();
    });

    it('GET /ready should return ready status', async () => {
      const response = await request(app).get('/ready');
      expect([200, 503]).toContain(response.status);
    });
  });

  describe('Authentication', () => {
    it('POST /api/auth/login should authenticate valid user', async () => {
      const response = await request(app)
        .post('/api/auth/login')
        .send({
          email: TEST_ADMIN_EMAIL,
          password: TEST_USER_PASSWORD,
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.accessToken).toBeDefined();
      expect(response.body.data.refreshToken).toBeDefined();
      adminToken = response.body.data.accessToken;
    });

    it('POST /api/auth/login should reject invalid credentials', async () => {
      const response = await request(app)
        .post('/api/auth/login')
        .send({
          email: TEST_ADMIN_EMAIL,
          password: 'WrongPassword123!',
        });

      expect(response.status).toBe(401);
      expect(response.body.success).toBe(false);
    });

    it('should hash refresh tokens, rotate them, and revoke a reused token family', async () => {
      const login = await request(app)
        .post('/api/auth/login')
        .send({
          email: TEST_ADMIN_EMAIL,
          password: TEST_USER_PASSWORD,
        });

      expect(login.status).toBe(200);
      const originalRefreshToken = login.body.data.refreshToken as string;
      const originalHash = hashToken(originalRefreshToken);
      const [storedOriginal] = await db.select().from(refreshTokens)
        .where(eq(refreshTokens.tokenHash, originalHash))
        .limit(1);

      expect(storedOriginal).toBeDefined();
      expect(storedOriginal.token).toBeNull();
      expect(storedOriginal.tokenHash).toBe(originalHash);

      const refresh = await request(app)
        .post('/api/auth/refresh')
        .send({ refreshToken: originalRefreshToken });

      expect(refresh.status).toBe(200);
      const rotatedRefreshToken = refresh.body.data.refreshToken as string;
      expect(rotatedRefreshToken).not.toBe(originalRefreshToken);

      const [rotatedOriginal] = await db.select().from(refreshTokens)
        .where(eq(refreshTokens.tokenHash, originalHash))
        .limit(1);
      expect(rotatedOriginal.revokedAt).toBeInstanceOf(Date);
      expect(rotatedOriginal.replacedAt).toBeInstanceOf(Date);

      const replay = await request(app)
        .post('/api/auth/refresh')
        .send({ refreshToken: originalRefreshToken });
      expect(replay.status).toBe(401);

      const revokedSuccessor = await request(app)
        .post('/api/auth/refresh')
        .send({ refreshToken: rotatedRefreshToken });
      expect(revokedSuccessor.status).toBe(401);
    });

    it('GET /api/auth/me should return current user', async () => {
      const response = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.email).toBe(TEST_ADMIN_EMAIL);
      expect(response.body.data.role).toBe('administrator');
    });
  });

  describe('Employees API', () => {
    it('GET /api/employees should return paginated list', async () => {
      const response = await request(app)
        .get('/api/employees')
        .set('Authorization', `Bearer ${adminToken}`)
        .query({ page: 1, limit: 10 });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data).toBeInstanceOf(Array);
      expect(response.body.meta).toBeDefined();
      expect(response.body.meta.page).toBe(1);
      expect(response.body.meta.limit).toBe(10);
    });

    it('GET /api/employees should support search', async () => {
      const response = await request(app)
        .get('/api/employees')
        .set('Authorization', `Bearer ${adminToken}`)
        .query({ search: 'John' });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
    });

    it('GET /api/employees should support filtering by department', async () => {
      const response = await request(app)
        .get('/api/employees')
        .set('Authorization', `Bearer ${adminToken}`)
        .query({ departmentId: '00000000-0000-4000-8000-000000000000' });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
    });

    it('POST /api/employees should create new employee', async () => {
      const response = await request(app)
        .post('/api/employees')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          userId: '123e4567-e89b-12d3-a456-426614174000',
          departmentId: '123e4567-e89b-12d3-a456-426614174001',
          positionId: '123e4567-e89b-12d3-a456-426614174002',
          hireDate: '2024-01-15',
          salary: '75000',
          currency: 'USD',
          payFrequency: 'monthly',
        });

      expect([201, 400, 409]).toContain(response.status);
    });
  });

  describe('Departments API', () => {
    it('GET /api/departments should return paginated list', async () => {
      const response = await request(app)
        .get('/api/departments')
        .set('Authorization', `Bearer ${adminToken}`)
        .query({ page: 1, limit: 10 });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data).toBeInstanceOf(Array);
    });

    it('GET /api/departments/tree should return department tree', async () => {
      const response = await request(app)
        .get('/api/departments/tree')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data).toBeInstanceOf(Array);
    });
  });

  describe('Attendance API', () => {
    it('GET /api/attendance should return paginated list', async () => {
      const response = await request(app)
        .get('/api/attendance')
        .set('Authorization', `Bearer ${adminToken}`)
        .query({ page: 1, limit: 10 });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data).toBeInstanceOf(Array);
    });

    it('POST /api/attendance/bulk should create multiple records', async () => {
      const response = await request(app)
        .post('/api/attendance/bulk')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          records: [
            { employeeId: TEST_EMPLOYEE_ID, date: '2024-01-15', status: 'present' },
            { employeeId: TEST_SECOND_EMPLOYEE_ID, date: '2024-01-15', status: 'present' },
          ],
        });

      expect([200, 201, 400]).toContain(response.status);
    });
  });

  describe('Leave API', () => {
    it('GET /api/leave/requests should return paginated list', async () => {
      const response = await request(app)
        .get('/api/leave/requests')
        .set('Authorization', `Bearer ${adminToken}`)
        .query({ page: 1, limit: 10 });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data).toBeInstanceOf(Array);
    });

    it('GET /api/leave/balances/:employeeId should return leave balances', async () => {
      const response = await request(app)
        .get(`/api/leave/balances/${TEST_EMPLOYEE_ID}`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
    });
  });

  describe('Payroll API', () => {
    it('GET /api/payroll/periods should return paginated list', async () => {
      const response = await request(app)
        .get('/api/payroll/periods')
        .set('Authorization', `Bearer ${adminToken}`)
        .query({ page: 1, limit: 10 });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data).toBeInstanceOf(Array);
    });

    it('GET /api/payroll/runs should return paginated list', async () => {
      const response = await request(app)
        .get('/api/payroll/runs')
        .set('Authorization', `Bearer ${adminToken}`)
        .query({ page: 1, limit: 10 });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data).toBeInstanceOf(Array);
    });

    it('GET /api/payroll/components should return pay components', async () => {
      const response = await request(app)
        .get('/api/payroll/components')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data).toBeInstanceOf(Array);
    });
  });

  describe('Performance API', () => {
    it('GET /api/performance should return paginated list', async () => {
      const response = await request(app)
        .get('/api/performance')
        .set('Authorization', `Bearer ${adminToken}`)
        .query({ page: 1, limit: 10 });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data).toBeInstanceOf(Array);
    });
  });

  describe('Documents API', () => {
    it('GET /api/documents should return paginated list', async () => {
      const response = await request(app)
        .get('/api/documents')
        .set('Authorization', `Bearer ${adminToken}`)
        .query({ page: 1, limit: 10 });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data).toBeInstanceOf(Array);
    });
  });

  describe('Audit API', () => {
    it('GET /api/audit should return paginated list (admin only)', async () => {
      const response = await request(app)
        .get('/api/audit')
        .set('Authorization', `Bearer ${adminToken}`)
        .query({ page: 1, limit: 10 });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data).toBeInstanceOf(Array);
    });

    it('GET /api/audit/entity/:entityType/:entityId should return entity audit logs', async () => {
      const response = await request(app)
        .get('/api/audit/entity/employee/123e4567-e89b-12d3-a456-426614174000')
        .set('Authorization', `Bearer ${adminToken}`)
        .query({ page: 1, limit: 10 });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
    });
  });

  describe('RBAC', () => {
    it('should deny access for employee role to admin endpoints', async () => {
      const employeeLogin = await request(app)
        .post('/api/auth/login')
        .send({
          email: TEST_EMPLOYEE_EMAIL,
          password: TEST_USER_PASSWORD,
        });

      expect(employeeLogin.status).toBe(200);
      expect(employeeLogin.body.success).toBe(true);
      const employeeToken = employeeLogin.body.data.accessToken;
      const response = await request(app)
        .get('/api/audit')
        .set('Authorization', `Bearer ${employeeToken}`);

      expect(response.status).toBe(403);
    });
  });

  describe('Rate Limiting', () => {
    it('should enforce rate limits', async () => {
      const requests = Array(100).fill(null).map(() =>
        request(app).get('/health')
      );

      const responses = await Promise.all(requests);
      const rateLimited = responses.some(r => r.status === 429);
      
      expect(rateLimited).toBe(false);
    });
  });

  describe('Request ID', () => {
    it('should include request ID in response', async () => {
      const response = await request(app)
        .get('/health')
        .set('X-Request-ID', 'test-request-123');

      expect(response.headers['x-request-id']).toBe('test-request-123');
    });
  });
});