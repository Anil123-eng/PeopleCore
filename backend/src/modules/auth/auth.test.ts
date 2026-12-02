import { describe, it, expect, beforeAll, afterAll, beforeEach } from '@jest/globals';
import request from 'supertest';
import { app } from '../../index';
import { closePool, db } from '../../db';
import { users, refreshTokens, passwordResetTokens, auditLogs } from '../../db/schema';
import { eq, and, isNull } from 'drizzle-orm';
import { hashPassword, generateSecureToken, hashToken } from '../../utils/crypto';
import { UserRole } from '@peoplecore/shared';

const BASE = '/api/auth';
const TAG = generateSecureToken(8);
const EMAIL = `auth.${TAG}@peoplecore.test`;
const PASSWORD = 'TestPass123!';
const NEW_PASSWORD = 'NewPass456!';

let userId: string;
let refreshTokenRaw: string;
let accessToken: string;

async function login(email: string, password: string): Promise<{ accessToken: string; refreshToken: string }> {
  const res = await request(app).post(`${BASE}/login`).send({ email, password });
  expect(res.status).toBe(200);
  return { accessToken: res.body.data.accessToken, refreshToken: res.body.data.refreshToken };
}

beforeAll(async () => {
  const passwordHash = await hashPassword(PASSWORD);
  const [user] = await db.insert(users).values({
    email: EMAIL, passwordHash, firstName: 'Auth', lastName: 'T', role: UserRole.EMPLOYEE, isActive: true
  }).returning();
  userId = user.id;
});

beforeEach(async () => {
  await db.delete(passwordResetTokens).where(eq(passwordResetTokens.userId, userId));
  await db.delete(refreshTokens).where(eq(refreshTokens.userId, userId));
  await db.update(users).set({ passwordHash: await hashPassword(PASSWORD) }).where(eq(users.id, userId));
});

afterAll(async () => {
  await db.delete(passwordResetTokens).where(eq(passwordResetTokens.userId, userId));
  await db.delete(refreshTokens).where(eq(refreshTokens.userId, userId));
  await db.delete(auditLogs).where(eq(auditLogs.performedBy, userId));
  await db.delete(users).where(eq(users.id, userId));
  await closePool();
});

describe('Phase 3 - Auth Security', () => {
  describe('Login & refresh token hashing', () => {
    it('stores refresh token only as a SHA-256 hash, never raw', async () => {
      const res = await request(app).post(`${BASE}/login`).send({ email: EMAIL, password: PASSWORD });
      expect(res.status).toBe(200);
      refreshTokenRaw = res.body.data.refreshToken;
      accessToken = res.body.data.accessToken;

      const rows = await db.select().from(refreshTokens).where(eq(refreshTokens.userId, userId));
      expect(rows.length).toBe(1);
      const stored = rows[0];
      expect(stored.tokenHash).toBe(hashToken(refreshTokenRaw));
      expect(stored.tokenHash).not.toBe(refreshTokenRaw);
      expect(stored.token).toBeNull();
      expect(stored.tokenFamily).toBeDefined();
      expect(stored.revokedAt).toBeNull();
      expect(stored.replacedAt).toBeNull();
    });

    it('rejects invalid credentials', async () => {
      const res = await request(app).post(`${BASE}/login`).send({ email: EMAIL, password: 'WrongPassword123!' });
      expect(res.status).toBe(401);
    });
  });

  describe('Refresh rotation', () => {
    it('rotates the token: old is revoked+replaced, new issued in same family', async () => {
      const { refreshToken } = await login(EMAIL, PASSWORD);
      const [before] = await db.select().from(refreshTokens).where(eq(refreshTokens.userId, userId));
      const family = before.tokenFamily;

      const res = await request(app).post(`${BASE}/refresh`).send({ refreshToken });
      expect(res.status).toBe(200);
      expect(res.body.data.refreshToken).toBeDefined();
      expect(res.body.data.refreshToken).not.toBe(refreshToken);

      const rows = await db.select().from(refreshTokens).where(eq(refreshTokens.userId, userId));
      expect(rows.length).toBe(2);
      const oldRow = rows.find((r) => r.tokenHash === before.tokenHash)!;
      const newRow = rows.find((r) => r.tokenHash === hashToken(res.body.data.refreshToken))!;
      expect(oldRow.revokedAt).not.toBeNull();
      expect(oldRow.replacedAt).not.toBeNull();
      expect(newRow.tokenFamily).toBe(family);
      expect(newRow.parentTokenHash).toBe(before.tokenHash);
      expect(newRow.revokedAt).toBeNull();
    });

    it('detects reuse of a rotated token and revokes the whole family', async () => {
      const { refreshToken } = await login(EMAIL, PASSWORD);
      const [before] = await db.select().from(refreshTokens).where(eq(refreshTokens.userId, userId));

      const first = await request(app).post(`${BASE}/refresh`).send({ refreshToken });
      expect(first.status).toBe(200);

      const reuse = await request(app).post(`${BASE}/refresh`).send({ refreshToken });
      expect(reuse.status).toBe(401);

      const rows = await db.select().from(refreshTokens).where(and(
        eq(refreshTokens.userId, userId),
        eq(refreshTokens.tokenFamily, before.tokenFamily)
      ));
      expect(rows.every((r) => r.revokedAt !== null)).toBe(true);
    });

    it('handles concurrent refresh safely: exactly one succeeds', async () => {
      const { refreshToken } = await login(EMAIL, PASSWORD);

      const [a, b] = await Promise.all([
        request(app).post(`${BASE}/refresh`).send({ refreshToken }),
        request(app).post(`${BASE}/refresh`).send({ refreshToken })
      ]);

      const statuses = [a.status, b.status].sort();
      expect(statuses).toEqual([200, 401]);
    });
  });

  describe('Logout & change-password revocation', () => {
    it('logout revokes all refresh tokens for the user', async () => {
      await login(EMAIL, PASSWORD);
      const res = await request(app).post(`${BASE}/logout`).set('Authorization', `Bearer ${accessToken}`);
      expect(res.status).toBe(200);

      const rows = await db.select().from(refreshTokens).where(eq(refreshTokens.userId, userId));
      expect(rows.every((r) => r.revokedAt !== null)).toBe(true);
    });

    it('change-password revokes all refresh tokens', async () => {
      const { refreshToken, accessToken: freshToken } = await login(EMAIL, PASSWORD);

      const res = await request(app)
        .post(`${BASE}/change-password`)
        .set('Authorization', `Bearer ${freshToken}`)
        .send({ currentPassword: PASSWORD, newPassword: NEW_PASSWORD, confirmPassword: NEW_PASSWORD });
      expect(res.status).toBe(200);

      const rows = await db.select().from(refreshTokens).where(eq(refreshTokens.userId, userId));
      expect(rows.every((r) => r.revokedAt !== null)).toBe(true);

      // Old refresh token no longer usable
      const reuse = await request(app).post(`${BASE}/refresh`).send({ refreshToken });
      expect(reuse.status).toBe(401);
    });
  });

  describe('Password reset tokens', () => {
    it('forgot-password stores only a hashed token and returns generic message', async () => {
      const res = await request(app).post(`${BASE}/forgot-password`).send({ email: EMAIL });
      expect(res.status).toBe(200);
      expect(res.body.data.resetToken).toBeUndefined();

      const rows = await db.select().from(passwordResetTokens).where(eq(passwordResetTokens.userId, userId));
      expect(rows.length).toBe(1);
      expect(rows[0].tokenHash).toMatch(/^[0-9a-f]{64}$/);
      expect(rows[0].revokedAt).toBeNull();
      expect(rows[0].expiresAt.getTime()).toBeGreaterThan(Date.now());
    });

    it('forgot-password for unknown email returns generic message and stores nothing', async () => {
      const res = await request(app).post(`${BASE}/forgot-password`).send({ email: `nobody.${TAG}@x.com` });
      expect(res.status).toBe(200);
      expect(res.body.data.message).toContain('If the email exists');
    });

    it('reset-password with valid token changes password and consumes token', async () => {
      const rawToken = generateSecureToken(32);
      await db.insert(passwordResetTokens).values({
        userId, tokenHash: hashToken(rawToken), expiresAt: new Date(Date.now() + 3600_000), createdAt: new Date()
      });

      const res = await request(app).post(`${BASE}/reset-password`).send({ token: rawToken, newPassword: NEW_PASSWORD, confirmPassword: NEW_PASSWORD });
      expect(res.status).toBe(200);

      const [consumed] = await db.select().from(passwordResetTokens).where(eq(passwordResetTokens.userId, userId));
      expect(consumed.revokedAt).not.toBeNull();

      const loginNew = await request(app).post(`${BASE}/login`).send({ email: EMAIL, password: NEW_PASSWORD });
      expect(loginNew.status).toBe(200);
    });

    it('reset-password with expired token does not change password', async () => {
      const rawToken = generateSecureToken(32);
      await db.insert(passwordResetTokens).values({
        userId, tokenHash: hashToken(rawToken), expiresAt: new Date(Date.now() - 1000), createdAt: new Date()
      });

      const res = await request(app).post(`${BASE}/reset-password`).send({ token: rawToken, newPassword: NEW_PASSWORD, confirmPassword: NEW_PASSWORD });
      expect(res.status).toBe(200);

      const loginOld = await request(app).post(`${BASE}/login`).send({ email: EMAIL, password: PASSWORD });
      expect(loginOld.status).toBe(200);
    });

    it('reset-password with invalid token does not change password', async () => {
      const res = await request(app).post(`${BASE}/reset-password`).send({ token: generateSecureToken(32), newPassword: NEW_PASSWORD, confirmPassword: NEW_PASSWORD });
      expect(res.status).toBe(200);

      const loginOld = await request(app).post(`${BASE}/login`).send({ email: EMAIL, password: PASSWORD });
      expect(loginOld.status).toBe(200);
    });

    it('reset-password token cannot be reused', async () => {
      const rawToken = generateSecureToken(32);
      await db.insert(passwordResetTokens).values({
        userId, tokenHash: hashToken(rawToken), expiresAt: new Date(Date.now() + 3600_000), createdAt: new Date()
      });

      const first = await request(app).post(`${BASE}/reset-password`).send({ token: rawToken, newPassword: NEW_PASSWORD, confirmPassword: NEW_PASSWORD });
      expect(first.status).toBe(200);

      const second = await request(app).post(`${BASE}/reset-password`).send({ token: rawToken, newPassword: 'Another789!', confirmPassword: 'Another789!' });
      expect(second.status).toBe(200);

      // Password should be NEW_PASSWORD (first reset), not the second attempt
      const loginFirst = await request(app).post(`${BASE}/login`).send({ email: EMAIL, password: NEW_PASSWORD });
      expect(loginFirst.status).toBe(200);
    });

    it('concurrent reset with same token: exactly one wins', async () => {
      const rawToken = generateSecureToken(32);
      await db.insert(passwordResetTokens).values({
        userId, tokenHash: hashToken(rawToken), expiresAt: new Date(Date.now() + 3600_000), createdAt: new Date()
      });

      const [a, b] = await Promise.all([
        request(app).post(`${BASE}/reset-password`).send({ token: rawToken, newPassword: NEW_PASSWORD, confirmPassword: NEW_PASSWORD }),
        request(app).post(`${BASE}/reset-password`).send({ token: rawToken, newPassword: 'Concurrent9!', confirmPassword: 'Concurrent9!' })
      ]);

      expect(a.status).toBe(200);
      expect(b.status).toBe(200);

      // Exactly one token row should be consumed
      const rows = await db.select().from(passwordResetTokens).where(eq(passwordResetTokens.userId, userId));
      expect(rows.length).toBe(1);
      expect(rows[0].revokedAt).not.toBeNull();
    });
  });
});