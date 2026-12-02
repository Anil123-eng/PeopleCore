import { Router } from 'express';
import { asyncHandler, ValidationError, NotFoundError, ConflictError } from '../../middleware/errorHandler';
import { authMiddleware } from '../../middleware/auth';
import { requirePermission, requireRole } from '../../middleware/rbac';
import { db } from '../../db';
import { shifts, departments } from '../../db/schema';
import { eq, and, ilike, or, desc, asc, count } from 'drizzle-orm';
import { createShiftSchema, updateShiftSchema, paginationParamsSchema } from '@peoplecore/shared';
import { logger } from '../../utils/logger';

const router = Router();

router.use(authMiddleware);

function toMinutes(time: string): number {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
}

function withOvernight<T extends { startTime: string; endTime: string }>(shift: T) {
  return { ...shift, isOvernight: toMinutes(shift.endTime) < toMinutes(shift.startTime) };
}

router.get('/', requirePermission('shifts:read'), asyncHandler(async (req, res) => {
  const requestId = req.headers['x-request-id'] as string;
  const log = logger.child({ requestId });

  const pagination = paginationParamsSchema.parse(req.query);
  const { page, limit, sortBy, sortOrder } = pagination;
  const { search, isActive, departmentId, type } = req.query;

  let query = db.select({
    id: shifts.id,
    name: shifts.name,
    code: shifts.code,
    departmentId: shifts.departmentId,
    departmentName: departments.name,
    startTime: shifts.startTime,
    endTime: shifts.endTime,
    breakDuration: shifts.breakDuration,
    type: shifts.type,
    timezone: shifts.timezone,
    daysOfWeek: shifts.daysOfWeek,
    isActive: shifts.isActive,
    gracePeriodMinutes: shifts.gracePeriodMinutes,
    overtimeThresholdMinutes: shifts.overtimeThresholdMinutes,
    createdAt: shifts.createdAt,
    updatedAt: shifts.updatedAt
  })
  .from(shifts)
  .leftJoin(departments, eq(shifts.departmentId, departments.id));

  const conditions = [];

  if (search) {
    conditions.push(or(
      ilike(shifts.name, `%${search}%`),
      ilike(shifts.code, `%${search}%`)
    ));
  }

  if (isActive !== undefined) {
    conditions.push(eq(shifts.isActive, isActive === 'true'));
  }

  if (departmentId) {
    conditions.push(eq(shifts.departmentId, departmentId as string));
  }

  if (type) {
    conditions.push(eq(shifts.type, type as string));
  }

  if (conditions.length > 0) {
    query = query.where(and(...conditions)) as typeof query;
  }

  const sortColumn = sortBy && sortBy in shifts ? shifts[sortBy as keyof typeof shifts] : shifts.createdAt;
  query = query.orderBy(sortOrder === 'asc' ? asc(sortColumn) : desc(sortColumn)) as typeof query;

  const totalQuery = db.select({ count: count() }).from(shifts);
  if (conditions.length > 0) {
    totalQuery.where(and(...conditions));
  }

  const [items, [{ count: total }]] = await Promise.all([
    query.limit(limit).offset((page - 1) * limit),
    totalQuery
  ]);

  log.info('Shifts fetched', { count: items.length, total, page, limit });

  res.json({
    success: true,
    data: items.map(withOvernight),
    meta: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit)
    },
    requestId
  });
}));

router.get('/:id', requirePermission('shifts:read'), asyncHandler(async (req, res) => {
  const requestId = req.headers['x-request-id'] as string;
  const log = logger.child({ requestId });

  const [shift] = await db.select({
    id: shifts.id,
    name: shifts.name,
    code: shifts.code,
    departmentId: shifts.departmentId,
    departmentName: departments.name,
    startTime: shifts.startTime,
    endTime: shifts.endTime,
    breakDuration: shifts.breakDuration,
    type: shifts.type,
    timezone: shifts.timezone,
    daysOfWeek: shifts.daysOfWeek,
    isActive: shifts.isActive,
    gracePeriodMinutes: shifts.gracePeriodMinutes,
    overtimeThresholdMinutes: shifts.overtimeThresholdMinutes,
    createdAt: shifts.createdAt,
    updatedAt: shifts.updatedAt
  })
  .from(shifts)
  .leftJoin(departments, eq(shifts.departmentId, departments.id))
  .where(eq(shifts.id, req.params.id))
  .limit(1);

  if (!shift) {
    throw new NotFoundError('Shift', req.params.id);
  }

  log.info('Shift fetched', { shiftId: req.params.id });

  res.json({
    success: true,
    data: withOvernight(shift),
    requestId
  });
}));

router.post('/', requirePermission('shifts:write'), requireRole('hr_officer', 'administrator'), asyncHandler(async (req, res) => {
  const requestId = req.headers['x-request-id'] as string;
  const log = logger.child({ requestId });

  const result = createShiftSchema.safeParse(req.body);
  if (!result.success) {
    throw new ValidationError('Invalid shift data', result.error.flatten().fieldErrors);
  }

  const [existing] = await db.select().from(shifts).where(eq(shifts.code, result.data.code)).limit(1);
  if (existing) {
    throw new ConflictError('Shift code already exists');
  }

  if (result.data.departmentId) {
    const [dept] = await db.select({ id: departments.id }).from(departments).where(eq(departments.id, result.data.departmentId)).limit(1);
    if (!dept) {
      throw new ValidationError('Department not found');
    }
  }

  const [shift] = await db.insert(shifts)
    .values({ ...result.data, createdBy: req.user!.id, updatedBy: req.user!.id })
    .returning();

  log.info('Shift created', { shiftId: shift.id, isOvernight: toMinutes(shift.endTime) < toMinutes(shift.startTime) });

  res.status(201).json({
    success: true,
    data: withOvernight(shift),
    requestId
  });
}));

router.patch('/:id', requirePermission('shifts:write'), requireRole('hr_officer', 'administrator'), asyncHandler(async (req, res) => {
  const requestId = req.headers['x-request-id'] as string;
  const log = logger.child({ requestId });

  const result = updateShiftSchema.safeParse(req.body);
  if (!result.success) {
    throw new ValidationError('Invalid shift data', result.error.flatten().fieldErrors);
  }

  const [existing] = await db.select().from(shifts).where(eq(shifts.id, req.params.id)).limit(1);
  if (!existing) {
    throw new NotFoundError('Shift', req.params.id);
  }

  if (result.data.code) {
    const [codeExists] = await db.select()
      .from(shifts)
      .where(and(eq(shifts.code, result.data.code), eq(shifts.id, req.params.id)))
      .limit(1);
    if (codeExists && codeExists.id !== req.params.id) {
      throw new ConflictError('Shift code already exists');
    }
  }

  const [shift] = await db.update(shifts)
    .set({ ...result.data, updatedBy: req.user!.id, updatedAt: new Date() })
    .where(eq(shifts.id, req.params.id))
    .returning();

  log.info('Shift updated', { shiftId: req.params.id });

  res.json({
    success: true,
    data: withOvernight(shift),
    requestId
  });
}));

router.delete('/:id', requirePermission('shifts:write'), requireRole('administrator'), asyncHandler(async (req, res) => {
  const requestId = req.headers['x-request-id'] as string;
  const log = logger.child({ requestId });

  const [existing] = await db.select().from(shifts).where(eq(shifts.id, req.params.id)).limit(1);
  if (!existing) {
    throw new NotFoundError('Shift', req.params.id);
  }

  await db.update(shifts)
    .set({ isActive: false, updatedBy: req.user!.id, updatedAt: new Date() })
    .where(eq(shifts.id, req.params.id));

  log.info('Shift deactivated', { shiftId: req.params.id });

  res.json({
    success: true,
    data: { message: 'Shift deactivated successfully' },
    requestId
  });
}));

export default router;