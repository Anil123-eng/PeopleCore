import { Request, Response, NextFunction } from 'express';
import { Registry, Counter, Histogram, Gauge, collectDefaultMetrics } from 'prom-client';
import { logger } from '../utils/logger';
import { db, testConnection } from '../db';
import { pool } from '../db';

const register = new Registry();

collectDefaultMetrics({ register, prefix: 'peoplecore_' });

export const httpRequestsTotal = new Counter({
  name: 'peoplecore_http_requests_total',
  help: 'Total number of HTTP requests',
  labelNames: ['method', 'path', 'status_code'],
  registers: [register]
});

export const httpRequestDuration = new Histogram({
  name: 'peoplecore_http_request_duration_seconds',
  help: 'Duration of HTTP requests in seconds',
  labelNames: ['method', 'path', 'status_code'],
  buckets: [0.01, 0.05, 0.1, 0.5, 1, 2, 5, 10],
  registers: [register]
});

export const activeConnections = new Gauge({
  name: 'peoplecore_active_connections',
  help: 'Number of active database connections',
  registers: [register]
});

export const dbQueryDuration = new Histogram({
  name: 'peoplecore_db_query_duration_seconds',
  help: 'Duration of database queries in seconds',
  labelNames: ['query_type', 'table'],
  buckets: [0.001, 0.005, 0.01, 0.05, 0.1, 0.5, 1],
  registers: [register]
});

export const payrollRunsTotal = new Counter({
  name: 'peoplecore_payroll_runs_total',
  help: 'Total number of payroll runs',
  labelNames: ['status'],
  registers: [register]
});

export const leaveRequestsTotal = new Counter({
  name: 'peoplecore_leave_requests_total',
  help: 'Total number of leave requests',
  labelNames: ['status', 'leave_type'],
  registers: [register]
});

export const activeUsers = new Gauge({
  name: 'peoplecore_active_users',
  help: 'Number of currently active users',
  registers: [register]
});

export function metricsMiddleware(req: Request, res: Response, next: NextFunction) {
  const startTime = process.hrtime.bigint();
  
  res.on('finish', () => {
    const endTime = process.hrtime.bigint();
    const duration = Number(endTime - startTime) / 1e9;
    
    const route = req.route?.path ? `${req.baseUrl || ''}${req.route.path}` : 'unmatched';
    const statusCode = res.statusCode.toString();
    
    httpRequestsTotal.inc({ method: req.method, path: route, status_code: statusCode });
    httpRequestDuration.observe({ method: req.method, path: route, status_code: statusCode }, duration);
  });
  
  next();
}

export async function getMetrics(req: Request, res: Response) {
  try {
    res.set('Content-Type', register.contentType);
    const metrics = await register.metrics();
    res.send(metrics);
  } catch (error) {
    logger.error('Failed to generate metrics', { error });
    res.status(500).send('Failed to generate metrics');
  }
}

export async function detailedHealthCheck(req: Request, res: Response) {
  const checks = {
    database: false,
    redis: false,
    disk_space: false,
    memory: false
  };
  
  const details: Record<string, any> = {};
  
  try {
    const dbConnected = await testConnection();
    checks.database = dbConnected;
    details.database = { status: dbConnected ? 'healthy' : 'unhealthy' };
    
    if (dbConnected) {
      const poolStatus = {
        totalCount: pool.totalCount,
        idleCount: pool.idleCount,
        waitingCount: pool.waitingCount
      };
      details.database.pool = poolStatus;
      activeConnections.set(poolStatus.totalCount);
    }
  } catch (error) {
    details.database = { status: 'unhealthy', error: String(error) };
  }
  
  try {
    const redis = await import('redis');
    const client = redis.createClient({ url: process.env.REDIS_URL || 'redis://localhost:6379' });
    await client.connect();
    await client.ping();
    await client.quit();
    checks.redis = true;
    details.redis = { status: 'healthy' };
  } catch (error) {
    details.redis = { status: 'unhealthy', error: String(error) };
  }
  
  try {
    const fs = await import('fs/promises');
    const stats = await fs.stat('/');
    const freeSpaceGB = stats.blocks * stats.blksize / (1024 * 1024 * 1024);
    checks.disk_space = freeSpaceGB > 1;
    details.disk_space = { 
      status: freeSpaceGB > 1 ? 'healthy' : 'warning',
      free_space_gb: Math.round(freeSpaceGB * 100) / 100
    };
  } catch (error) {
    details.disk_space = { status: 'unknown', error: String(error) };
  }
  
  try {
    const memUsage = process.memoryUsage();
    const heapUsedMB = memUsage.heapUsed / (1024 * 1024);
    const heapTotalMB = memUsage.heapTotal / (1024 * 1024);
    const usagePercent = (heapUsedMB / heapTotalMB) * 100;
    
    checks.memory = usagePercent < 90;
    details.memory = {
      status: usagePercent < 90 ? 'healthy' : 'warning',
      heap_used_mb: Math.round(heapUsedMB * 100) / 100,
      heap_total_mb: Math.round(heapTotalMB * 100) / 100,
      usage_percent: Math.round(usagePercent * 100) / 100
    };
  } catch (error) {
    details.memory = { status: 'unknown', error: String(error) };
  }
  
  const allHealthy = Object.values(checks).every(v => v);
  const statusCode = allHealthy ? 200 : 503;
  
  res.status(statusCode).json({
    status: allHealthy ? 'healthy' : 'degraded',
    timestamp: new Date().toISOString(),
    checks,
    details,
    uptime: process.uptime(),
    version: process.env.npm_package_version || '1.0.0'
  });
}

export function recordPayrollRun(status: string) {
  payrollRunsTotal.inc({ status });
}

export function recordLeaveRequest(status: string, leaveType: string) {
  leaveRequestsTotal.inc({ status, leave_type: leaveType });
}

export function setActiveUsers(count: number) {
  activeUsers.set(count);
}