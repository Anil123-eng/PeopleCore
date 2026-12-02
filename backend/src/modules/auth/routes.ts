import { Router } from 'express';
import crypto from 'crypto';
import { z } from 'zod';
import { asyncHandler, ValidationError, UnauthorizedError, ConflictError } from '../../middleware/errorHandler';
import { authMiddleware } from '../../middleware/auth';
import { requirePermission } from '../../middleware/rbac';
import { db } from '../../db';
import { users, refreshTokens, passwordResetTokens } from '../../db/schema';
import { eq, and, gt, isNull } from 'drizzle-orm';
import { hashPassword, verifyPassword, generateRandomString, generateSecureToken, hashToken } from '../../utils/crypto';
import { generateAccessToken, generateRefreshToken, verifyRefreshToken } from '../../utils/jwt';
import { env } from '../../config/env';
import { logger } from '../../utils/logger';
import { loginSchema, refreshTokenSchema, changePasswordSchema, forgotPasswordSchema, resetPasswordSchema, UserRole } from '@peoplecore/shared';

const router = Router();

const registerSchema = z.object({
  firstName: z.string().min(1, 'First name is required').max(100),
  lastName: z.string().min(1, 'Last name is required').max(100),
  email: z.string().email('Invalid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
});

router.post('/register', asyncHandler(async (req, res) => {
  const requestId = req.headers['x-request-id'] as string;
  const log = logger.child({ requestId });

  const result = registerSchema.safeParse(req.body);
  if (!result.success) {
    throw new ValidationError('Invalid registration data', result.error.flatten().fieldErrors);
  }

  const { firstName, lastName, email, password } = result.data;

  const [existing] = await db.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1);
  if (existing) {
    throw new ConflictError('An account with this email already exists');
  }

  const passwordHash = await hashPassword(password);

  const [user] = await db.insert(users).values({
    email,
    passwordHash,
    firstName,
    lastName,
    role: UserRole.EMPLOYEE,
    isActive: true
  }).returning({
    id: users.id,
    email: users.email,
    firstName: users.firstName,
    lastName: users.lastName,
    role: users.role
  });

  log.info('User registered', { userId: user.id });

  res.status(201).json({
    success: true,
    data: user,
    requestId
  });
}));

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
    tokenId: generateSecureToken(32)
  });

  const tokenHash = hashToken(refreshTokenValue);
  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + (rememberMe ? 30 : 7));

  await db.insert(refreshTokens).values({
    userId: user.id,
    tokenHash,
    tokenFamily: crypto.randomUUID(),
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

  const tokenHash = hashToken(refreshToken);
  const now = new Date();

  // Locate the stored refresh token by hash (never compare raw tokens)
  const [storedToken] = await db.select()
    .from(refreshTokens)
    .where(and(
      eq(refreshTokens.tokenHash, tokenHash),
      eq(refreshTokens.userId, payload.sub)
    ))
    .limit(1);

  if (!storedToken) {
    log.warn('Refresh token not found', { userId: payload.sub });
    throw new UnauthorizedError('Invalid refresh token');
  }

  // Reuse detection: token already revoked or rotated -> invalidate the whole family
  if (storedToken.revokedAt || storedToken.replacedAt) {
    await db.update(refreshTokens)
      .set({ revokedAt: now })
      .where(and(
        eq(refreshTokens.tokenFamily, storedToken.tokenFamily),
        isNull(refreshTokens.revokedAt)
      ));
    log.warn('Refresh token reuse detected; token family revoked', {
      userId: payload.sub,
      tokenFamily: storedToken.tokenFamily
    });
    throw new UnauthorizedError('Refresh token reuse detected; session revoked');
  }

  // Expiration enforcement
  if (storedToken.expiresAt < now) {
    throw new UnauthorizedError('Refresh token expired');
  }

  const [user] = await db.select().from(users).where(eq(users.id, payload.sub)).limit(1);
  if (!user || !user.isActive) {
    throw new UnauthorizedError('User not found or inactive');
  }

  // Safe concurrent refresh: rotate inside a transaction with a row lock
  const rotated = await db.transaction(async (tx) => {
    const [current] = await tx.select()
      .from(refreshTokens)
      .where(eq(refreshTokens.id, storedToken.id))
      .for('update')
      .limit(1);

    if (!current || current.revokedAt || current.replacedAt || current.expiresAt < now) {
      throw new UnauthorizedError('Refresh token no longer valid');
    }

    const [freshUser] = await tx.select().from(users).where(eq(users.id, payload.sub)).limit(1);
    if (!freshUser || !freshUser.isActive) {
      throw new UnauthorizedError('User not found or inactive');
    }

    // Revoke the current token and mark it as replaced
    await tx.update(refreshTokens)
      .set({ revokedAt: now, replacedAt: now })
      .where(eq(refreshTokens.id, current.id));

    // Issue a new token in the same family (rotation)
    const newRefreshTokenValue = generateRefreshToken({
      sub: user.id,
      tokenId: generateSecureToken(32)
    });
    const newTokenHash = hashToken(newRefreshTokenValue);
    const newExpiresAt = new Date();
    newExpiresAt.setDate(newExpiresAt.getDate() + 7);

    await tx.insert(refreshTokens).values({
      userId: user.id,
      tokenHash: newTokenHash,
      tokenFamily: current.tokenFamily,
      parentTokenHash: tokenHash,
      expiresAt: newExpiresAt
    });

    const newAccessToken = generateAccessToken({
      sub: user.id,
      email: user.email,
      role: user.role,
      permissions: getPermissionsForRole(user.role)
    });

    return { newAccessToken, newRefreshToken: newRefreshTokenValue };
  });

  log.info('Token refreshed', { userId: user.id });

  res.json({
    success: true,
    data: {
      accessToken: rotated.newAccessToken,
      refreshToken: rotated.newRefreshToken,
      expiresIn: 7 * 24 * 60 * 60
    },
    requestId
  });
}));

router.post('/logout', authMiddleware, asyncHandler(async (req, res) => {
  const requestId = req.headers['x-request-id'] as string;
  const log = logger.child({ requestId });

  const now = new Date();
  await db.update(refreshTokens)
    .set({ revokedAt: now })
    .where(and(
      eq(refreshTokens.userId, req.user!.id),
      isNull(refreshTokens.revokedAt)
    ));

  log.info('User logged out; all sessions revoked', { userId: req.user!.id });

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

  // Password-change revocation: invalidate all refresh tokens for the user
  await db.update(refreshTokens).set({ revokedAt: new Date() }).where(and(
    eq(refreshTokens.userId, user.id),
    isNull(refreshTokens.revokedAt)
  ));

  log.info('Password changed; all sessions revoked', { userId: user.id });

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

  // Cryptographically secure random token; only the hash is ever stored
  const resetToken = generateSecureToken(32);
  const tokenHash = hashToken(resetToken);
  const expiresAt = new Date();
  expiresAt.setHours(expiresAt.getHours() + 1); // 1 hour expiry

  await db.insert(passwordResetTokens).values({
    userId: user.id,
    tokenHash,
    expiresAt,
    createdAt: new Date()
  });

  log.info('Password reset requested', { userId: user.id });

  if (env.NODE_ENV === 'development') {
    res.json({
      success: true,
      data: {
        message: 'If the email exists, a reset link has been sent',
        resetToken // Development only - do not use in production
      },
      requestId
    });
  } else {
    res.json({
      success: true,
      data: { message: 'If the email exists, a reset link has been sent' },
      requestId
    });
  }
}));

router.post('/reset-password', asyncHandler(async (req, res) => {
  const requestId = req.headers['x-request-id'] as string;
  const log = logger.child({ requestId });

  const result = resetPasswordSchema.safeParse(req.body);
  if (!result.success) {
    throw new ValidationError('Invalid reset data', result.error.flatten().fieldErrors);
  }

  const { token, newPassword } = result.data;

  // Hash the presented token before lookup; never store or compare raw tokens
  const tokenHash = hashToken(token);
  const now = new Date();

  // Atomic token consumption: mark revoked only if not expired and not already consumed.
  // Exactly one concurrent caller succeeds; the rest observe no row and get a generic response.
  const [consumed] = await db.update(passwordResetTokens)
    .set({ revokedAt: now })
    .where(and(
      eq(passwordResetTokens.tokenHash, tokenHash),
      gt(passwordResetTokens.expiresAt, now),
      isNull(passwordResetTokens.revokedAt)
    ))
    .returning({ id: passwordResetTokens.id, userId: passwordResetTokens.userId });

  if (!consumed) {
    // Invalid, expired, or already-used token: generic response to prevent enumeration
    log.info('Password reset attempted with invalid/expired/used token');
    return res.json({
      success: true,
      data: { message: 'Password reset successfully' },
      requestId
    });
  }

  // Hash the new password using the existing secure mechanism (bcrypt)
  const newPasswordHash = await hashPassword(newPassword);

  // Update the user's password
  await db.update(users).set({ passwordHash: newPasswordHash, updatedAt: new Date() }).where(eq(users.id, consumed.userId));

  // Invalidate existing refresh tokens on password change
  await db.update(refreshTokens).set({ revokedAt: now }).where(and(
    eq(refreshTokens.userId, consumed.userId),
    isNull(refreshTokens.revokedAt)
  ));

  log.info('Password reset completed', { userId: consumed.userId });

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
