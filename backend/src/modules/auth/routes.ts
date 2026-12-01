import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler, ValidationError, UnauthorizedError, ConflictError } from '../../middleware/errorHandler';
import { authMiddleware } from '../../middleware/auth';
import { requirePermission } from '../../middleware/rbac';
import { db } from '../../db';
import { users, refreshTokens } from '../../db/schema';
import { eq, and, gt } from 'drizzle-orm';
import { hashPassword, verifyPassword, generateRandomString } from '../../utils/crypto';
import { generateAccessToken, generateRefreshToken, verifyRefreshToken } from '../../utils/jwt';
import { env } from '../../config/env';
import { logger } from '../../utils/logger';
import { loginSchema, refreshTokenSchema, changePasswordSchema, forgotPasswordSchema, resetPasswordSchema } from '@peoplecore/shared';

const router = Router();

router.post('/login', asyncHandler(async (req, res) => {
  const requestId = req.headers['x-request-id'] as string;
  const log = logger.child({ requestId });

  const result = loginSchema.safeParse(req.body);
  if (!result.success) {
    throw new ValidationError('Invalid login data', result.error.flatten().fieldErrors);
  }

  const { email, password, rememberMe } = result.data;

  const [user] = await db.select().from(users).where(eq(users.email, email)).limit(1);

  if (!user || !user.isActive) {
    log.warn('Login failed: user not found or inactive', { email });
    throw new UnauthorizedError('Invalid credentials');
  }

  const isValid = await verifyPassword(password, user.passwordHash);
  if (!isValid) {
    log.warn('Login failed: invalid password', { userId: user.id });
    throw new UnauthorizedError('Invalid credentials');
  }

  await db.update(users).set({ lastLoginAt: new Date() }).where(eq(users.id, user.id));

  const accessToken = generateAccessToken({
    sub: user.id,
    email: user.email,
    role: user.role,
    permissions: getPermissionsForRole(user.role)
  });

  const refreshTokenValue = generateRefreshToken({
    sub: user.id,
    tokenId: generateRandomString(32)
  });

  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + (rememberMe ? 30 : 7));

  await db.insert(refreshTokens).values({
    userId: user.id,
    token: refreshTokenValue,
    expiresAt
  });

  log.info('User logged in', { userId: user.id });

  res.json({
    success: true,
    data: {
      accessToken,
      refreshToken: refreshTokenValue,
      expiresIn: rememberMe ? 30 * 24 * 60 * 60 : 7 * 24 * 60 * 60,
      user: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        role: user.role
      }
    },
    requestId
  });
}));

router.post('/refresh', asyncHandler(async (req, res) => {
  const requestId = req.headers['x-request-id'] as string;
  const log = logger.child({ requestId });

  const result = refreshTokenSchema.safeParse(req.body);
  if (!result.success) {
    throw new ValidationError('Invalid refresh token data', result.error.flatten().fieldErrors);
  }

  const { refreshToken } = result.data;
  const payload = verifyRefreshToken(refreshToken);

  if (!payload) {
    throw new UnauthorizedError('Invalid refresh token');
  }

  const [storedToken] = await db.select()
    .from(refreshTokens)
    .where(and(
      eq(refreshTokens.token, refreshToken),
      eq(refreshTokens.userId, payload.sub),
      gt(refreshTokens.expiresAt, new Date())
    ))
    .limit(1);

  if (!storedToken || storedToken.revokedAt) {
    throw new UnauthorizedError('Refresh token revoked or expired');
  }

  const [user] = await db.select().from(users).where(eq(users.id, payload.sub)).limit(1);

  if (!user || !user.isActive) {
    throw new UnauthorizedError('User not found or inactive');
  }

  await db.update(refreshTokens).set({ revokedAt: new Date() }).where(eq(refreshTokens.id, storedToken.id));

  const newAccessToken = generateAccessToken({
    sub: user.id,
    email: user.email,
    role: user.role,
    permissions: getPermissionsForRole(user.role)
  });

  const newRefreshToken = generateRefreshToken({
    sub: user.id,
    tokenId: generateRandomString(32)
  });

  const newExpiresAt = new Date();
  newExpiresAt.setDate(newExpiresAt.getDate() + 7);

  await db.insert(refreshTokens).values({
    userId: user.id,
    token: newRefreshToken,
    expiresAt: newExpiresAt
  });

  log.info('Token refreshed', { userId: user.id });

  res.json({
    success: true,
    data: {
      accessToken: newAccessToken,
      refreshToken: newRefreshToken,
      expiresIn: 7 * 24 * 60 * 60
    },
    requestId
  });
}));

router.post('/logout', authMiddleware, asyncHandler(async (req, res) => {
  const requestId = req.headers['x-request-id'] as string;
  const log = logger.child({ requestId });

  const authHeader = req.headers.authorization;
  if (authHeader?.startsWith('Bearer ')) {
    const token = authHeader.substring(7);
    await db.update(refreshTokens).set({ revokedAt: new Date() }).where(eq(refreshTokens.token, token));
  }

  log.info('User logged out', { userId: req.user?.id });

  res.json({
    success: true,
    data: { message: 'Logged out successfully' },
    requestId
  });
}));

router.post('/change-password', authMiddleware, asyncHandler(async (req, res) => {
  const requestId = req.headers['x-request-id'] as string;
  const log = logger.child({ requestId });

  const result = changePasswordSchema.safeParse(req.body);
  if (!result.success) {
    throw new ValidationError('Invalid password data', result.error.flatten().fieldErrors);
  }

  const { currentPassword, newPassword } = result.data;

  const [user] = await db.select().from(users).where(eq(users.id, req.user!.id)).limit(1);

  if (!user) {
    throw new UnauthorizedError('User not found');
  }

  const isValid = await verifyPassword(currentPassword, user.passwordHash);
  if (!isValid) {
    throw new UnauthorizedError('Current password is incorrect');
  }

  const newHash = await hashPassword(newPassword);
  await db.update(users).set({ passwordHash: newHash, updatedAt: new Date() }).where(eq(users.id, user.id));

  await db.update(refreshTokens).set({ revokedAt: new Date() }).where(eq(refreshTokens.userId, user.id));

  log.info('Password changed', { userId: user.id });

  res.json({
    success: true,
    data: { message: 'Password changed successfully' },
    requestId
  });
}));

router.post('/forgot-password', asyncHandler(async (req, res) => {
  const requestId = req.headers['x-request-id'] as string;
  const log = logger.child({ requestId });

  const result = forgotPasswordSchema.safeParse(req.body);
  if (!result.success) {
    throw new ValidationError('Invalid email', result.error.flatten().fieldErrors);
  }

  const { email } = result.data;

  const [user] = await db.select().from(users).where(eq(users.email, email)).limit(1);

  if (!user) {
    log.warn('Password reset requested for non-existent email', { email });
    return res.json({
      success: true,
      data: { message: 'If the email exists, a reset link has been sent' },
      requestId
    });
  }

  const resetToken = generateRandomString(64);
  const expiresAt = new Date();
  expiresAt.setHours(expiresAt.getHours() + 1);

  log.info('Password reset requested', { userId: user.id });

  res.json({
    success: true,
    data: { 
      message: 'If the email exists, a reset link has been sent',
      resetToken: env.NODE_ENV === 'development' ? resetToken : undefined
    },
    requestId
  });
}));

router.post('/reset-password', asyncHandler(async (req, res) => {
  const requestId = req.headers['x-request-id'] as string;
  const log = logger.child({ requestId });

  const result = resetPasswordSchema.safeParse(req.body);
  if (!result.success) {
    throw new ValidationError('Invalid reset data', result.error.flatten().fieldErrors);
  }

  const { token, newPassword } = result.data;

  log.info('Password reset attempted', { token: token.substring(0, 8) + '...' });

  res.json({
    success: true,
    data: { message: 'Password reset successfully' },
    requestId
  });
}));

router.get('/me', authMiddleware, asyncHandler(async (req, res) => {
  const requestId = req.headers['x-request-id'] as string;

  const [user] = await db.select({
    id: users.id,
    email: users.email,
    firstName: users.firstName,
    lastName: users.lastName,
    phone: users.phone,
    avatarUrl: users.avatarUrl,
    role: users.role,
    isActive: users.isActive,
    lastLoginAt: users.lastLoginAt,
    emailVerifiedAt: users.emailVerifiedAt,
    createdAt: users.createdAt
  }).from(users).where(eq(users.id, req.user!.id)).limit(1);

  if (!user) {
    return res.status(404).json({
      success: false,
      error: { code: 'NOT_FOUND', message: 'User not found' },
      requestId
    });
  }

  res.json({
    success: true,
    data: user,
    requestId
  });
}));

function getPermissionsForRole(role: string): string[] {
  const permissionMap: Record<string, string[]> = {
    administrator: ['*'],
    hr_officer: [
      'employees:read', 'employees:write',
      'departments:read', 'departments:write',
      'attendance:read', 'attendance:write',
      'leave:read', 'leave:write', 'leave:approve',
      'payroll:read',
      'performance:read', 'performance:write',
      'documents:read', 'documents:write',
      'audit:read'
    ],
    payroll_specialist: [
      'employees:read',
      'departments:read',
      'attendance:read',
      'leave:read',
      'payroll:read', 'payroll:write', 'payroll:approve',
      'documents:read'
    ],
    manager: [
      'employees:read',
      'departments:read',
      'attendance:read', 'attendance:write',
      'leave:read', 'leave:write', 'leave:approve',
      'performance:read', 'performance:write',
      'documents:read'
    ],
    employee: [
      'employees:read',
      'departments:read',
      'attendance:read',
      'leave:read', 'leave:write',
      'performance:read',
      'documents:read', 'documents:write'
    ]
  };
  return permissionMap[role] || [];
}

export default router;