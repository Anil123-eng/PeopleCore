import { Request, Response, NextFunction } from 'express';
import { db } from '../db';
import { auditLogs } from '../db/schema';
import { logger } from '../utils/logger';

const sensitiveFields = ['password', 'passwordHash', 'token', 'refreshToken', 'secret', 'key'];

function sanitizeBody(body: Record<string, unknown>): Record<string, unknown> {
  const sanitized = { ...body };
  for (const key of Object.keys(sanitized)) {
    if (sensitiveFields.some(field => key.toLowerCase().includes(field))) {
      sanitized[key] = '[REDACTED]';
    }
  }
  return sanitized;
}

function sanitizeParams(params: Record<string, unknown>): Record<string, unknown> {
  return { ...params };
}

export async function auditMiddleware(req: Request, res: Response, next: NextFunction) {
  const requestId = req.headers['x-request-id'] as string;
  const startTime = Date.now();

  const originalSend = res.send;
  let responseBody: unknown;

  res.send = function (body: unknown): Response {
    responseBody = body;
    return originalSend.call(this, body);
  };

  res.on('finish', async () => {
    const duration = Date.now() - startTime;
    const userId = req.user?.id;
    
    if (!userId) return;

    const log = logger.child({ requestId });
    
    try {
      const entityType = extractEntityType(req.path);
      const entityId = extractEntityId(req.path, req.params);
      const safeEntityId = isUUID(entityId) ? entityId : extractResponseEntityId(responseBody);
      const action = mapMethodToAction(req.method);

      if (!entityType || action === 'view' && req.method === 'GET') {
        if (duration > 1000) {
          log.warn('Slow request', { path: req.path, method: req.method, duration });
        }
        return;
      }

      if (!safeEntityId) {
        log.debug('Skipping audit log because the request has no single entity UUID', {
          path: req.path,
          method: req.method
        });
        return;
      }

      await db.insert(auditLogs).values({
        entityType,
        entityId: safeEntityId,
        action,
        performedBy: userId,
        performedAt: new Date(),
        oldValues: req.method !== 'POST' ? sanitizeBody(req.body as Record<string, unknown>) : undefined,
        newValues: ['POST', 'PUT', 'PATCH'].includes(req.method) ? sanitizeBody(req.body as Record<string, unknown>) : undefined,
        ipAddress: req.ip,
        userAgent: req.get('user-agent'),
        requestId
      });
    } catch (error) {
      log.error('Failed to write audit log', { error });
    }
  });

  next();
}

function extractEntityType(path: string): string {
  const segments = path.split('/').filter(Boolean);
  if (segments.length >= 2 && segments[0] === 'api') {
    return segments[1].replace('s', '');
  }
  return 'unknown';
}

function extractEntityId(path: string, params: Record<string, string>): string {
  const idParam = params.id || params.employeeId || params.departmentId || params.payrollPeriodId || params.reviewId;
  if (idParam) return idParam;
  
  const segments = path.split('/').filter(Boolean);
  if (segments.length >= 3) {
    const potentialId = segments[2];
    if (isUUID(potentialId)) return potentialId;
  }
  return 'unknown';
}

function isUUID(str: string): boolean {
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  return uuidRegex.test(str);
}

function extractResponseEntityId(body: unknown): string | undefined {
  if (typeof body !== 'string') return undefined;

  try {
    const response = JSON.parse(body);
    const id = response?.data?.id;
    return typeof id === 'string' && isUUID(id) ? id : undefined;
  } catch {
    return undefined;
  }
}

function mapMethodToAction(method: string): 'create' | 'update' | 'delete' | 'view' | 'export' {
  switch (method) {
    case 'POST': return 'create';
    case 'PUT':
    case 'PATCH': return 'update';
    case 'DELETE': return 'delete';
    case 'GET': return 'view';
    default: return 'view';
  }
}