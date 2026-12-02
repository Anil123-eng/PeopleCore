import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().default(3001),
  HOST: z.string().default('0.0.0.0'),
  
  DB_HOST: z.string().default('localhost'),
  DB_PORT: z.coerce.number().default(5432),
  DB_NAME: z.string().default('peoplecore'),
  DB_USER: z.string().default('postgres'),
  DB_PASSWORD: z.string().default('postgres'),
  DB_POOL_SIZE: z.coerce.number().default(10),
  
  REDIS_HOST: z.string().default('localhost'),
  REDIS_PORT: z.coerce.number().default(6379),
  REDIS_PASSWORD: z.string().optional(),
  REDIS_DB: z.coerce.number().default(0),
  
  JWT_SECRET: z.string().min(32),
  JWT_EXPIRES_IN: z.string().default('15m'),
  JWT_REFRESH_SECRET: z.string().min(32),
  JWT_REFRESH_EXPIRES_IN: z.string().default('7d'),
  
  BCRYPT_ROUNDS: z.coerce.number().default(12),
  
  RATE_LIMIT_WINDOW_MS: z.coerce.number().default(900000),
  RATE_LIMIT_MAX_REQUESTS: z.coerce.number().default(1500),
  RATE_LIMIT_AUTH_MAX: z.coerce.number().default(50),
  
  CORS_ORIGIN: z.string().default('http://localhost:3000'),
  
  LOG_LEVEL: z.enum(['error', 'warn', 'info', 'http', 'verbose', 'debug', 'silly']).default('info'),
  
  PAYROLL_SERVICE_URL: z.string().url().default('http://localhost:8001'),
  ANALYTICS_SERVICE_URL: z.string().url().default('http://localhost:8002'),
  
  FRONTEND_URL: z.string().url().default('http://localhost:3000'),
  
  EMAIL_HOST: z.string().optional(),
  EMAIL_PORT: z.coerce.number().optional(),
  EMAIL_USER: z.string().optional(),
  EMAIL_PASSWORD: z.string().optional(),
  EMAIL_FROM: z.string().optional(),
  
  STORAGE_TYPE: z.enum(['local', 's3']).default('local'),
  STORAGE_LOCAL_PATH: z.string().default('./uploads'),
  STORAGE_S3_BUCKET: z.string().optional(),
  STORAGE_S3_REGION: z.string().optional(),
  STORAGE_S3_ACCESS_KEY: z.string().optional(),
  STORAGE_S3_SECRET_KEY: z.string().optional(),
  
  BACKUP_SCHEDULE: z.string().default('0 2 * * *'),
  BACKUP_RETENTION_DAYS: z.coerce.number().default(30),
  
  METRICS_ENABLED: z.coerce.boolean().default(true),
  METRICS_PORT: z.coerce.number().default(9090)
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment variables:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;

// Production secret validation: missing or weak production secrets must prevent startup.
// Development/test environments are intentionally allowed to use weaker default secrets.
const NODE_ENV = env.NODE_ENV;

if (NODE_ENV === 'production') {
  const WEAK_SECRET_PATTERNS = [
    'change-in-production',
    'dev-secret',
    'dev-refresh',
    'test-secret',
    'test-refresh',
    'your-super-secret',
    'default-secret',
    'placeholder',
    'example',
  ];

  function isWeakSecret(value: string): boolean {
    const lower = value.toLowerCase();
    return WEAK_SECRET_PATTERNS.some((pattern) => lower.includes(pattern));
  }

  const productionSecrets: Record<string, string> = {
    JWT_SECRET: env.JWT_SECRET,
    JWT_REFRESH_SECRET: env.JWT_REFRESH_SECRET,
  };

  const invalidSecrets: string[] = [];

  for (const [name, value] of Object.entries(productionSecrets)) {
    if (!value || value.length < 64) {
      invalidSecrets.push(`${name} must be at least 64 characters in production`);
    }
    if (isWeakSecret(value)) {
      invalidSecrets.push(`${name} must not be a default/weak secret in production`);
    }
  }

  if (invalidSecrets.length > 0) {
    console.error('Production secret validation failed:');
    for (const message of invalidSecrets) {
      console.error(` - ${message}`);
    }
    process.exit(1);
  }
}