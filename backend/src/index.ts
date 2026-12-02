import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import compression from 'compression';
import rateLimit from 'express-rate-limit';
import swaggerUi from 'swagger-ui-express';
import YAML from 'yamljs';
import path from 'path';

import { env } from './config/env';
import { logger, createRequestLogger } from './utils/logger';
import { testConnection, closePool } from './db';
import { errorHandler } from './middleware/errorHandler';
import { requestIdMiddleware } from './middleware/requestId';
import { authMiddleware } from './middleware/auth';
import { rbacMiddleware } from './middleware/rbac';
import { auditMiddleware } from './middleware/audit';
import { metricsMiddleware, getMetrics } from './middleware/metrics';

import authRoutes from './modules/auth/routes';
import employeeRoutes from './modules/employees/routes';
import departmentRoutes from './modules/departments/routes';
import attendanceRoutes from './modules/attendance/routes';
import leaveRoutes from './modules/leave/routes';
import shiftRoutes from './modules/shifts/routes';
import holidayRoutes from './modules/holidays/routes';
import payrollRoutes from './modules/payroll/routes';
import performanceRoutes from './modules/performance/routes';
import documentRoutes from './modules/documents/routes';
import auditRoutes from './modules/audit/routes';

const app = express();

app.use(helmet({
  contentSecurityPolicy: false,
  crossOriginEmbedderPolicy: false,
  crossOriginResourcePolicy: { policy: "same-origin" },
  crossOriginOpenerPolicy: { policy: "same-origin-allow-popups" },
  frameguard: { action: "sameorigin" }
}));

app.use(cors({
  origin: env.CORS_ORIGIN,
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-ID']
}));

app.use(compression());

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

app.use(requestIdMiddleware);
app.use(metricsMiddleware);

app.use(morgan('combined', {
  stream: {
    write: (message) => logger.http(message.trim())
  }
}));

const rateLimitHandler = (req: any, res: any) => {
  const resetTime = req.rateLimit?.resetTime?.getTime?.() ?? Date.now() + env.RATE_LIMIT_WINDOW_MS;
  const retryAfter = Math.max(1, Math.ceil((resetTime - Date.now()) / 1000));
  res.set('Retry-After', String(retryAfter));
  res.status(429).json({
    success: false,
    error: {
      code: 'RATE_LIMIT_EXCEEDED',
      message: 'Too many requests, please try again later'
    },
    retryAfter
  });
};

const authLimiter = rateLimit({
  windowMs: env.RATE_LIMIT_WINDOW_MS,
  max: env.RATE_LIMIT_AUTH_MAX || 50,
  message: {
    success: false,
    error: {
      code: 'RATE_LIMIT_EXCEEDED',
      message: 'Too many authentication attempts, please try again later'
    }
  },
  handler: rateLimitHandler,
  standardHeaders: true,
  legacyHeaders: false
});

const generalLimiter = rateLimit({
  windowMs: env.RATE_LIMIT_WINDOW_MS,
  max: env.RATE_LIMIT_MAX_REQUESTS || 1500,
  message: {
    success: false,
    error: {
      code: 'RATE_LIMIT_EXCEEDED',
      message: 'Too many requests, please try again later'
    }
  },
  handler: rateLimitHandler,
  standardHeaders: true,
  legacyHeaders: false
});

app.use('/api/auth', authLimiter);
app.use('/api', generalLimiter);

app.get('/health', async (req, res) => {
  const dbConnected = await testConnection();
  res.json({
    status: dbConnected ? 'healthy' : 'unhealthy',
    timestamp: new Date().toISOString(),
    services: {
      database: dbConnected ? 'up' : 'down'
    }
  });
});

app.get('/ready', async (req, res) => {
  const dbConnected = await testConnection();
  if (dbConnected) {
    res.json({ status: 'ready', timestamp: new Date().toISOString() });
  } else {
    res.status(503).json({ status: 'not ready', timestamp: new Date().toISOString() });
  }
});

app.get('/metrics', getMetrics);

try {
  const swaggerDocument = YAML.load(path.join(__dirname, '../swagger.yaml'));
  app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(swaggerDocument));
} catch {
  logger.warn('Swagger documentation not found');
}

app.use('/api/auth', authRoutes);

app.use('/api', authMiddleware);
app.use('/api', auditMiddleware);

app.use('/api/employees', employeeRoutes);
app.use('/api/departments', departmentRoutes);
app.use('/api/attendance', attendanceRoutes);
app.use('/api/leave', leaveRoutes);
app.use('/api/shifts', shiftRoutes);
app.use('/api/holidays', holidayRoutes);
app.use('/api/payroll', payrollRoutes);
app.use('/api/performance', performanceRoutes);
app.use('/api/documents', documentRoutes);
app.use('/api/audit', auditRoutes);

app.use((req, res) => {
  res.status(404).json({
    success: false,
    error: {
      code: 'NOT_FOUND',
      message: `Route ${req.method} ${req.path} not found`
    },
    requestId: req.headers['x-request-id'] as string || 'unknown'
  });
});

app.use(errorHandler);

if (require.main === module) {
  const server = app.listen(env.PORT, env.HOST, () => {
    logger.info(`Server started on ${env.HOST}:${env.PORT} in ${env.NODE_ENV} mode`);
  });

  const gracefulShutdown = async (signal: string) => {
    logger.info(`${signal} received, starting graceful shutdown...`);
    server.close(async () => {
      logger.info('HTTP server closed');
      await closePool();
      logger.info('Database pool closed');
      process.exit(0);
    });

    setTimeout(() => {
      logger.error('Forced shutdown after timeout');
      process.exit(1);
    }, 30000);
  };

  process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
  process.on('SIGINT', () => gracefulShutdown('SIGINT'));
}

export { app };