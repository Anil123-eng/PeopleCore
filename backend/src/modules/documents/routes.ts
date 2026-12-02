import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler, ValidationError, NotFoundError } from '../../middleware/errorHandler';
import { authMiddleware } from '../../middleware/auth';
import { requirePermission, requireRole } from '../../middleware/rbac';
import { db } from '../../db';
import { documents, employees, users } from '../../db/schema';
import { eq, and, ilike, or, desc, asc, count, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { createDocumentSchema, updateDocumentSchema, paginationParamsSchema } from '@peoplecore/shared';
import { logger } from '../../utils/logger';

const router = Router();
const uploader = alias(users, 'uploader');

router.use(authMiddleware);

router.get('/', requirePermission('documents:read'), asyncHandler(async (req, res) => {
  const requestId = req.headers['x-request-id'] as string;
  const log = logger.child({ requestId });

  const pagination = paginationParamsSchema.parse(req.query);
  const { page, limit, sortBy, sortOrder } = pagination;
  const { employeeId, type, isConfidential } = req.query;

  let query = db.select({
    id: documents.id,
    employeeId: documents.employeeId,
    employeeNumber: employees.employeeNumber,
    firstName: users.firstName,
    lastName: users.lastName,
    type: documents.type,
    name: documents.name,
    description: documents.description,
    fileUrl: documents.fileUrl,
    fileSize: documents.fileSize,
    mimeType: documents.mimeType,
    uploadedBy: documents.uploadedBy,
    uploaderName: sql<string>`uploader.first_name || ' ' || uploader.last_name`.as('uploader_name'),
    expiresAt: documents.expiresAt,
    isConfidential: documents.isConfidential,
    metadata: documents.metadata,
    createdAt: documents.createdAt,
    updatedAt: documents.updatedAt
  })
  .from(documents)
  .innerJoin(employees, eq(documents.employeeId, employees.id))
  .innerJoin(users, eq(employees.userId, users.id))
  .leftJoin(uploader, eq(documents.uploadedBy, uploader.id));

  const conditions = [];

  if (employeeId) {
    conditions.push(eq(documents.employeeId, employeeId as string));
  } else if (req.user?.role === 'employee') {
    const [emp] = await db.select({ id: employees.id }).from(employees).where(eq(employees.userId, req.user.id)).limit(1);
    if (emp) {
      conditions.push(eq(documents.employeeId, emp.id));
    }
  }

  if (type) {
    conditions.push(eq(documents.type, type as string));
  }

  if (isConfidential !== undefined) {
    if (req.user?.role === 'employee') {
      conditions.push(eq(documents.isConfidential, false));
    } else {
      conditions.push(eq(documents.isConfidential, isConfidential === 'true'));
    }
  } else if (req.user?.role === 'employee') {
    conditions.push(eq(documents.isConfidential, false));
  }

  if (conditions.length > 0) {
    query = query.where(and(...conditions));
  }

  const sortColumn = sortBy ? documents[sortBy as keyof typeof documents] : documents.createdAt;
  query = query.orderBy(sortOrder === 'asc' ? asc(sortColumn) : desc(sortColumn));

  const totalQuery = db.select({ count: count() }).from(documents);
  if (conditions.length > 0) {
    totalQuery.where(and(...conditions));
  }

  const [items, [{ count: total }]] = await Promise.all([
    query.limit(limit).offset((page - 1) * limit),
    totalQuery
  ]);

  log.info('Documents fetched', { count: items.length, total, page, limit });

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

router.get('/:id', requirePermission('documents:read'), asyncHandler(async (req, res) => {
  const requestId = req.headers['x-request-id'] as string;
  const log = logger.child({ requestId });

  const [document] = await db.select({
    id: documents.id,
    employeeId: documents.employeeId,
    employeeNumber: employees.employeeNumber,
    firstName: users.firstName,
    lastName: users.lastName,
    type: documents.type,
    name: documents.name,
    description: documents.description,
    fileUrl: documents.fileUrl,
    fileSize: documents.fileSize,
    mimeType: documents.mimeType,
    uploadedBy: documents.uploadedBy,
    uploaderName: sql<string>`uploader.first_name || ' ' || uploader.last_name`.as('uploader_name'),
    expiresAt: documents.expiresAt,
    isConfidential: documents.isConfidential,
    metadata: documents.metadata,
    createdAt: documents.createdAt,
    updatedAt: documents.updatedAt
  })
  .from(documents)
  .innerJoin(employees, eq(documents.employeeId, employees.id))
  .innerJoin(users, eq(employees.userId, users.id))
  .leftJoin(uploader, eq(documents.uploadedBy, uploader.id))
  .where(eq(documents.id, req.params.id))
  .limit(1);

  if (!document) {
    throw new NotFoundError('Document', req.params.id);
  }

  if (document.isConfidential && req.user?.role === 'employee') {
    throw new ValidationError('Access denied to confidential document');
  }

  log.info('Document fetched', { documentId: req.params.id });

  res.json({
    success: true,
    data: document,
    requestId
  });
}));

router.post('/', requirePermission('documents:write'), asyncHandler(async (req, res) => {
  const requestId = req.headers['x-request-id'] as string;
  const log = logger.child({ requestId });

  const result = createDocumentSchema.safeParse(req.body);
  if (!result.success) {
    throw new ValidationError('Invalid document data', result.error.flatten().fieldErrors);
  }

  if (req.user?.role === 'employee') {
    const [emp] = await db.select({ id: employees.id }).from(employees).where(eq(employees.userId, req.user.id)).limit(1);
    if (emp && emp.id !== result.data.employeeId) {
      throw new ValidationError('Employees can only upload their own documents');
    }
  }

  const [document] = await db.insert(documents)
    .values({ ...result.data, uploadedBy: req.user!.id, createdBy: req.user!.id, updatedBy: req.user!.id })
    .returning();

  log.info('Document created', { documentId: document.id });

  res.status(201).json({
    success: true,
    data: document,
    requestId
  });
}));

router.patch('/:id', requirePermission('documents:write'), asyncHandler(async (req, res) => {
  const requestId = req.headers['x-request-id'] as string;
  const log = logger.child({ requestId });

  const result = updateDocumentSchema.safeParse(req.body);
  if (!result.success) {
    throw new ValidationError('Invalid document data', result.error.flatten().fieldErrors);
  }

  const [existing] = await db.select().from(documents).where(eq(documents.id, req.params.id)).limit(1);
  if (!existing) {
    throw new NotFoundError('Document', req.params.id);
  }

  if (req.user?.role === 'employee' && existing.employeeId !== (await db.select({ id: employees.id }).from(employees).where(eq(employees.userId, req.user.id)).limit(1))[0]?.id) {
    throw new ValidationError('Not authorized to update this document');
  }

  const [document] = await db.update(documents)
    .set({ ...result.data, updatedBy: req.user!.id, updatedAt: new Date() })
    .where(eq(documents.id, req.params.id))
    .returning();

  log.info('Document updated', { documentId: req.params.id });

  res.json({
    success: true,
    data: document,
    requestId
  });
}));

router.delete('/:id', requirePermission('documents:delete'), requireRole('administrator', 'hr_officer'), asyncHandler(async (req, res) => {
  const requestId = req.headers['x-request-id'] as string;
  const log = logger.child({ requestId });

  const [existing] = await db.select().from(documents).where(eq(documents.id, req.params.id)).limit(1);
  if (!existing) {
    throw new NotFoundError('Document', req.params.id);
  }

  await db.delete(documents).where(eq(documents.id, req.params.id));

  log.info('Document deleted', { documentId: req.params.id });

  res.json({
    success: true,
    data: { message: 'Document deleted successfully' },
    requestId
  });
}));

export default router;