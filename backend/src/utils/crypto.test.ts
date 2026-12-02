import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import { UserRole } from '@peoplecore/shared';
import { hashPassword, verifyPassword, generateSecureToken, hashToken } from '../utils/crypto';
import { generateAccessToken, verifyAccessToken, generateRefreshToken, verifyRefreshToken } from '../utils/jwt';

describe('Crypto Utilities', () => {
  describe('hashPassword', () => {
    it('should hash a password', async () => {
      const password = 'TestPassword123!';
      const hash = await hashPassword(password);
      
      expect(hash).toBeDefined();
      expect(hash).not.toBe(password);
      expect(hash.length).toBeGreaterThan(50);
    });

    it('should produce different hashes for same password', async () => {
      const password = 'TestPassword123!';
      const hash1 = await hashPassword(password);
      const hash2 = await hashPassword(password);
      
      expect(hash1).not.toBe(hash2);
    });
  });

  describe('verifyPassword', () => {
    it('should verify correct password', async () => {
      const password = 'TestPassword123!';
      const hash = await hashPassword(password);
      const result = await verifyPassword(password, hash);
      
      expect(result).toBe(true);
    });

    it('should reject incorrect password', async () => {
      const password = 'TestPassword123!';
      const wrongPassword = 'WrongPassword123!';
      const hash = await hashPassword(password);
      const result = await verifyPassword(wrongPassword, hash);
      
      expect(result).toBe(false);
    });
  });
});

describe('Secure Token Utilities', () => {
  describe('generateSecureToken', () => {
    it('should generate a cryptographically random token of requested length', () => {
      const token = generateSecureToken(32);
      
      expect(typeof token).toBe('string');
      expect(token.length).toBe(64); // 32 bytes -> 64 hex chars
      expect(/^[0-9a-f]+$/.test(token)).toBe(true);
    });

    it('should not generate predictable tokens', () => {
      const tokens = new Set();
      for (let i = 0; i < 100; i++) {
        tokens.add(generateSecureToken(16));
      }
      expect(tokens.size).toBe(100);
    });
  });

  describe('hashToken', () => {
    it('should hash a token deterministically with SHA-256', () => {
      const token = 'abc123';
      const hash1 = hashToken(token);
      const hash2 = hashToken(token);
      
      expect(hash1).toBe(hash2);
      expect(hash1.length).toBe(64); // SHA-256 hex
      expect(/^[0-9a-f]+$/.test(hash1)).toBe(true);
      expect(hash1).not.toBe(token);
    });

    it('should produce different hashes for different tokens', () => {
      expect(hashToken('token-a')).not.toBe(hashToken('token-b'));
    });

    it('should never store raw tokens - hash differs from input', () => {
      const token = generateSecureToken(32);
      const hash = hashToken(token);
      
      expect(hash).not.toBe(token);
      expect(hashToken(token)).toBe(hash);
    });
  });
});

describe('JWT Utilities', () => {
  const testPayload = {
    sub: '123e4567-e89b-12d3-a456-426614174000',
    email: 'test@example.com',
    role: UserRole.EMPLOYEE,
    permissions: ['employees:read']
  };

  describe('generateAccessToken', () => {
    it('should generate a valid access token', () => {
      const token = generateAccessToken(testPayload);
      
      expect(token).toBeDefined();
      expect(typeof token).toBe('string');
      expect(token.split('.').length).toBe(3);
    });
  });

  describe('verifyAccessToken', () => {
    it('should verify a valid token', () => {
      const token = generateAccessToken(testPayload);
      const payload = verifyAccessToken(token);
      
      expect(payload).not.toBeNull();
      expect(payload?.sub).toBe(testPayload.sub);
      expect(payload?.email).toBe(testPayload.email);
      expect(payload?.role).toBe(testPayload.role);
    });

    it('should return null for invalid token', () => {
      const payload = verifyAccessToken('invalid.token.here');
      
      expect(payload).toBeNull();
    });

    it('should return null for tampered token', () => {
      const token = generateAccessToken(testPayload);
      const tamperedToken = token.slice(0, -5) + 'xxxxx';
      const payload = verifyAccessToken(tamperedToken);
      
      expect(payload).toBeNull();
    });
  });

  describe('generateRefreshToken', () => {
    it('should generate a valid refresh token', () => {
      const token = generateRefreshToken({
        sub: testPayload.sub,
        tokenId: 'test-token-id'
      });
      
      expect(token).toBeDefined();
      expect(typeof token).toBe('string');
      expect(token.split('.').length).toBe(3);
    });
  });

  describe('verifyRefreshToken', () => {
    it('should verify a valid refresh token', () => {
      const token = generateRefreshToken({
        sub: testPayload.sub,
        tokenId: 'test-token-id'
      });
      const payload = verifyRefreshToken(token);
      
      expect(payload).not.toBeNull();
      expect(payload?.sub).toBe(testPayload.sub);
    });
  });
});

describe('Shared Utilities', () => {
  describe('generateId', () => {
    it('should generate a valid UUID', () => {
      const { generateId } = require('@peoplecore/shared');
      const id = generateId();
      
      expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);
    });

    it('should generate unique IDs', () => {
      const { generateId } = require('@peoplecore/shared');
      const ids = new Set();
      
      for (let i = 0; i < 100; i++) {
        ids.add(generateId());
      }
      
      expect(ids.size).toBe(100);
    });
  });

  describe('generateRequestId', () => {
    it('should generate a request ID with prefix', () => {
      const { generateRequestId } = require('@peoplecore/shared');
      const id = generateRequestId();
      
      expect(id).toMatch(/^req_\d+_[a-z0-9]+$/);
    });
  });

  describe('formatDate', () => {
    it('should format date as ISO string', () => {
      const { formatDate } = require('@peoplecore/shared');
      const date = new Date('2024-01-15T10:30:00Z');
      
      expect(formatDate(date, 'iso')).toBe('2024-01-15T10:30:00.000Z');
    });

    it('should format date as date only', () => {
      const { formatDate } = require('@peoplecore/shared');
      const date = new Date('2024-01-15T10:30:00Z');
      
      expect(formatDate(date, 'date')).toBe('2024-01-15');
    });
  });

  describe('roundToDecimal', () => {
    it('should round to specified decimal places', () => {
      const { roundToDecimal } = require('@peoplecore/shared');
      
      expect(roundToDecimal(10.12345, 2)).toBe(10.12);
      expect(roundToDecimal(10.12645, 2)).toBe(10.13);
      expect(roundToDecimal(10.1, 2)).toBe(10.1);
    });
  });

  describe('calculatePercentage', () => {
    it('should calculate percentage correctly', () => {
      const { calculatePercentage } = require('@peoplecore/shared');
      
      expect(calculatePercentage(1000, 10)).toBe(100);
      expect(calculatePercentage(5000, 5.5)).toBe(275);
    });
  });

  describe('daysBetween', () => {
    it('should calculate days between dates', () => {
      const { daysBetween } = require('@peoplecore/shared');
      const start = new Date('2024-01-01');
      const end = new Date('2024-01-10');
      
      expect(daysBetween(start, end)).toBe(9);
    });
  });

  describe('businessDaysBetween', () => {
    it('should calculate business days excluding weekends', () => {
      const { businessDaysBetween } = require('@peoplecore/shared');
      const start = new Date('2024-01-01'); // Monday
      const end = new Date('2024-01-07');   // Sunday
      
      expect(businessDaysBetween(start, end)).toBe(5);
    });

    it('should exclude holidays', () => {
      const { businessDaysBetween } = require('@peoplecore/shared');
      const start = new Date('2024-01-01');
      const end = new Date('2024-01-03');
      const holidays = [new Date('2024-01-02')];
      
      expect(businessDaysBetween(start, end, holidays)).toBe(2);
    });
  });
});