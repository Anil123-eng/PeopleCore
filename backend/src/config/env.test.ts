import { describe, it, expect } from '@jest/globals';
import { spawnSync } from 'child_process';
import path from 'path';

const ROOT = path.resolve(__dirname, '../../..');
const TSX_CLI = path.join(ROOT, 'node_modules', 'tsx', 'dist', 'cli.mjs');
const ENV_SCRIPT = path.resolve(__dirname, 'env.ts');

interface RunResult {
  status: number;
  stdout: string;
  stderr: string;
}

function runEnv(envOverrides: Record<string, string>): RunResult {
  const baseEnv: Record<string, string> = {
    PATH: process.env.PATH || '',
    SystemRoot: process.env.SystemRoot || '',
    windir: process.env.windir || '',
    ...envOverrides,
  };

  const result = spawnSync(process.execPath, [TSX_CLI, ENV_SCRIPT], {
    cwd: ROOT,
    env: baseEnv,
    encoding: 'utf-8',
    timeout: 60000,
  });

  return {
    status: result.status ?? -1,
    stdout: result.stdout || '',
    stderr: result.stderr || '',
  };
}

const VALID_64_A = 'a'.repeat(64);
const VALID_64_B = 'b'.repeat(64);

describe('Phase 3 - Production secret validation', () => {
  describe('development/test environments', () => {
    it('allows short secrets in development', () => {
      const r = runEnv({
        NODE_ENV: 'development',
        JWT_SECRET: 'dev-secret'.padEnd(40, 'x'),
        JWT_REFRESH_SECRET: 'dev-refresh'.padEnd(40, 'y'),
      });
      expect(r.status).toBe(0);
    });

    it('allows short secrets in test', () => {
      const r = runEnv({
        NODE_ENV: 'test',
        JWT_SECRET: 'test-secret'.padEnd(40, 'x'),
        JWT_REFRESH_SECRET: 'test-refresh'.padEnd(40, 'y'),
      });
      expect(r.status).toBe(0);
    });
  });

  describe('production environment', () => {
    it('exits when secrets are shorter than 64 characters', () => {
      const r = runEnv({
        NODE_ENV: 'production',
        JWT_SECRET: 'a'.repeat(40),
        JWT_REFRESH_SECRET: 'b'.repeat(40),
      });
      expect(r.status).toBe(1);
      expect(r.stderr).toContain('at least 64 characters');
    });

    it('exits when a secret matches a known weak/default pattern', () => {
      const r = runEnv({
        NODE_ENV: 'production',
        JWT_SECRET: 'change-in-production-' + 'x'.repeat(40),
        JWT_REFRESH_SECRET: VALID_64_B,
      });
      expect(r.status).toBe(1);
      expect(r.stderr).toContain('must not be a default/weak secret');
    });

    it('exits when JWT_REFRESH_SECRET is weak even if JWT_SECRET is strong', () => {
      const r = runEnv({
        NODE_ENV: 'production',
        JWT_SECRET: VALID_64_A,
        JWT_REFRESH_SECRET: 'your-super-secret-' + 'y'.repeat(40),
      });
      expect(r.status).toBe(1);
      expect(r.stderr).toContain('JWT_REFRESH_SECRET must not be a default/weak secret');
    });

    it('starts successfully with strong, non-weak 64+ char secrets', () => {
      const r = runEnv({
        NODE_ENV: 'production',
        JWT_SECRET: VALID_64_A,
        JWT_REFRESH_SECRET: VALID_64_B,
      });
      expect(r.status).toBe(0);
    });

    it('exits when secrets are missing entirely (schema min 32)', () => {
      const r = runEnv({ NODE_ENV: 'production' });
      expect(r.status).toBe(1);
      expect(r.stderr).toContain('Invalid environment variables');
    });
  });
});