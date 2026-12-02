import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler, ValidationError } from '../../middleware/errorHandler';
import { authMiddleware } from '../../middleware/auth';
import { requirePermission, requireRole } from '../../middleware/rbac';
import { db } from '../../db';
import { auditLogs, users } from '../../db/schema';
import { eq, and, ilike, or, desc, asc, count, gte, lte, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { paginationParamsSchema } from '@peoplecore/shared';
import { logger } from '../../utils/logger';
import { UserRole } from '@peoplecore/shared';

const router = Router();
const auditUser = alias(users, 'u');

router.use(authMiddleware);
router.use(requirePermission('audit:read'));
router.use(requireRole(UserRole.HR_OFFICER, UserRole.ADMINISTRATOR));

router.get('/', asyncHandler(async (req, res) => {
  const requestId = req.headers['x-request-id'] as string;
  const log = logger.child({ requestId });

  const pagination = paginationParamsSchema.parse(req.query);
  const { page, limit, sortBy, sortOrder } = pagination;
  const { entityType, entityId, action, performedBy, startDate, endDate } = req.query;

  let query = db.select({
    id: auditLogs.id,
    entityType: auditLogs.entityType,
    entityId: auditLogs.entityId,
    action: auditLogs.action,
    performedBy: auditLogs.performedBy,
    performedByName: sql<string>`u.first_name || ' ' || u.last_name`.as('performed_by_name'),
    performedByEmail: auditUser.email,
    performedAt: auditLogs.performedAt,
    oldValues: auditLogs.oldValues,
    newValues: auditLogs.newValues,
    ipAddress: auditLogs.ipAddress,
    userAgent: auditLogs.userAgent,
    requestId: auditLogs.requestId
  })
  .from(auditLogs)
  .leftJoin(auditUser, eq(auditLogs.performedBy, auditUser.id));

  const conditions = [];

  if (entityType) {
    conditions.push(eq(auditLogs.entityType, entityType as string));
  }

  if (entityId) {
    conditions.push(eq(auditLogs.entityId, entityId as string));
  }

  if (action) {
    conditions.push(eq(auditLogs.action, action as string));
  }

  if (performedBy) {
    conditions.push(eq(auditLogs.performedBy, performedBy as string));
  }

  if (startDate) {
    conditions.push(gte(auditLogs.performedAt, startDate as string));
  }

  if (endDate) {
    conditions.push(lte(auditLogs.performedAt, endDate as string));
  }

  if (conditions.length > 0) {
    query = query.where(and(...conditions));
  }

  const sortColumn = sortBy ? auditLogs[sortBy as keyof typeof auditLogs] : auditLogs.performedAt;
  query = query.orderBy(sortOrder === 'asc' ? asc(sortColumn) : desc(sortColumn));

  const totalQuery = db.select({ count: count() }).from(auditLogs);
  if (conditions.length > 0) {
    totalQuery.where(and(...conditions));
  }

  const [items, [{ count: total }]] = await Promise.all([
    query.limit(limit).offset((page - 1) * limit),
    totalQuery
  ]);

  log.info('Audit logs fetched', { count: items.length, total, page, limit });

  res.json({
    success: true,
    data: items,
    meta: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit)
    },
    requestId
  });
}));

router.get('/:id', asyncHandler(async (req, res) => {
  const requestId = req.headers['x-request-id'] as string;
  const log = logger.child({ requestId });

  const [auditLog] = await db.select({
    id: auditLogs.id,
    entityType: auditLogs.entityType,
    entityId: auditLogs.entityId,
    action: auditLogs.action,
    performedBy: auditLogs.performedBy,
    performedByName: sql<string>`u.first_name || ' ' || u.last_name`.as('performed_by_name'),
    performedByEmail: users.email,
    performedAt: auditLogs.performedAt,
    oldValues: auditLogs.oldValues,
    newValues: auditLogs.newValues,
    ipAddress: auditLogs.ipAddress,
    userAgent: auditLogs.userAgent,
    requestId: auditLogs.requestId
  })
  .from(auditLogs)
  .leftJoin(auditUser, eq(auditLogs.performedBy, auditUser.id))
  .where(eq(auditLogs.id, req.params.id))
  .limit(1);

  if (!auditLog) {
    throw new ValidationError('Audit log not found');
  }

  log.info('Audit log fetched', { logId: req.params.id });

  res.json({
    success: true,
    data: auditLog,
    requestId
  });
}));

router.get('/entity/:entityType/:entityId', asyncHandler(async (req, res) => {
  const requestId = req.headers['x-request-id'] as string;
  const log = logger.child({ requestId });

  const { entityType, entityId } = req.params;
  const pagination = paginationParamsSchema.parse(req.query);
  const { page, limit, sortBy, sortOrder } = pagination;

  let query = db.select({
    id: auditLogs.id,
    entityType: auditLogs.entityType,
    entityId: auditLogs.entityId,
    action: auditLogs.action,
    performedBy: auditLogs.performedBy,
    performedByName: sql<string>`u.first_name || ' ' || u.last_name`.as('performed_by_name'),
    performedAt: auditLogs.performedAt,
    oldValues: auditLogs.oldValues,
    newValues: auditLogs.newValues,
    ipAddress: auditLogs.ipAddress,
    userAgent: auditLogs.userAgent,
    requestId: auditLogs.requestId
  })
  .from(auditLogs)
  .leftJoin(auditUser, eq(auditLogs.performedBy, auditUser.id))
  .where(and(eq(auditLogs.entityType, entityType), eq(auditLogs.entityId, entityId)));

  const sortColumn = sortBy ? auditLogs[sortBy as keyof typeof auditLogs] : auditLogs.performedAt;
  query = query.orderBy(sortOrder === 'asc' ? asc(sortColumn) : desc(sortColumn));

  const totalQuery = db.select({ count: count() }).from(auditLogs)
    .where(and(eq(auditLogs.entityType, entityType), eq(auditLogs.entityId, entityId)));

  const [items, [{ count: total }]] = await Promise.all([
    query.limit(limit).offset((page - 1) * limit),
    totalQuery
  ]);

  log.info('Entity audit logs fetched', { entityType, entityId, count: items.length });

  res.json({
    success: true,
    data: items,
    meta: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit)
    },
    requestId
  });
}));

export default router;