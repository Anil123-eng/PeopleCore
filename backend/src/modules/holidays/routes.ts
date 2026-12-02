import { Router } from 'express';
import { asyncHandler, ValidationError, NotFoundError, ConflictError } from '../../middleware/errorHandler';
import { authMiddleware } from '../../middleware/auth';
import { requirePermission, requireRole } from '../../middleware/rbac';
import { db } from '../../db';
import { holidays } from '../../db/schema';
import { eq, and, ilike, or, desc, asc, count, gte, lte } from 'drizzle-orm';
import { createHolidaySchema, updateHolidaySchema, paginationParamsSchema } from '@peoplecore/shared';
import { logger } from '../../utils/logger';

const router = Router();

router.use(authMiddleware);

router.get('/', requirePermission('holidays:read'), asyncHandler(async (req, res) => {
  const requestId = req.headers['x-request-id'] as string;
  const log = logger.child({ requestId });

  const pagination = paginationParamsSchema.parse(req.query);
  const { page, limit, sortBy, sortOrder } = pagination;
  const { search, isActive, startDate, endDate } = req.query;

  let query = db.select().from(holidays);

  const conditions = [];

  if (search) {
    conditions.push(or(
      ilike(holidays.name, `%${search}%`),
      ilike(holidays.description, `%${search}%`)
    ));
  }

  if (isActive !== undefined) {
    conditions.push(eq(holidays.isActive, isActive === 'true'));
  }

  if (startDate) {
    conditions.push(gte(holidays.date, startDate as string));
  }

  if (endDate) {
    conditions.push(lte(holidays.date, endDate as string));
  }

  if (conditions.length > 0) {
    query = query.where(and(...conditions)) as typeof query;
  }

  const sortColumn = sortBy && sortBy in holidays ? holidays[sortBy as keyof typeof holidays] : holidays.date;
  query = query.orderBy(sortOrder === 'asc' ? asc(sortColumn) : desc(sortColumn)) as typeof query;

  const totalQuery = db.select({ count: count() }).from(holidays);
  if (conditions.length > 0) {
    totalQuery.where(and(...conditions));
  }

  const [items, [{ count: total }]] = await Promise.all([
    query.limit(limit).offset((page - 1) * limit),
    totalQuery
  ]);

  log.info('Holidays fetched', { count: items.length, total, page, limit });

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

router.get('/:id', requirePermission('holidays:read'), asyncHandler(async (req, res) => {
  const requestId = req.headers['x-request-id'] as string;
  const log = logger.child({ requestId });

  const [holiday] = await db.select().from(holidays).where(eq(holidays.id, req.params.id)).limit(1);

  if (!holiday) {
    throw new NotFoundError('Holiday', req.params.id);
  }

  log.info('Holiday fetched', { holidayId: req.params.id });

  res.json({
    success: true,
    data: holiday,
    requestId
  });
}));

router.post('/', requirePermission('holidays:write'), requireRole('hr_officer', 'administrator'), asyncHandler(async (req, res) => {
  const requestId = req.headers['x-request-id'] as string;
  const log = logger.child({ requestId });

  const result = createHolidaySchema.safeParse(req.body);
  if (!result.success) {
    throw new ValidationError('Invalid holiday data', result.error.flatten().fieldErrors);
  }

  const dateStr = result.data.date.toISOString().split('T')[0];
  const [existing] = await db.select().from(holidays).where(eq(holidays.date, dateStr)).limit(1);
  if (existing) {
    throw new ConflictError('A holiday already exists on this date');
  }

  const [holiday] = await db.insert(holidays)
    .values({
      ...result.data,
      date: dateStr,
      createdBy: req.user!.id,
      updatedBy: req.user!.id
    })
    .returning();

  log.info('Holiday created', { holidayId: holiday.id });

  res.status(201).json({
    success: true,
    data: holiday,
    requestId
  });
}));

router.patch('/:id', requirePermission('holidays:write'), requireRole('hr_officer', 'administrator'), asyncHandler(async (req, res) => {
  const requestId = req.headers['x-request-id'] as string;
  const log = logger.child({ requestId });

  const result = updateHolidaySchema.safeParse(req.body);
  if (!result.success) {
    throw new ValidationError('Invalid holiday data', result.error.flatten().fieldErrors);
  }

  const [existing] = await db.select().from(holidays).where(eq(holidays.id, req.params.id)).limit(1);
  if (!existing) {
    throw new NotFoundError('Holiday', req.params.id);
  }

  const updateData: Record<string, unknown> = { updatedBy: req.user!.id, updatedAt: new Date() };
  if (result.data.name !== undefined) updateData.name = result.data.name;
  if (result.data.date !== undefined) updateData.date = result.data.date.toISOString().split('T')[0];
  if (result.data.isRecurring !== undefined) updateData.isRecurring = result.data.isRecurring;
  if (result.data.description !== undefined) updateData.description = result.data.description;
  if (result.data.locations !== undefined) updateData.locations = result.data.locations;

  const [holiday] = await db.update(holidays)
    .set(updateData)
    .where(eq(holidays.id, req.params.id))
    .returning();

  log.info('Holiday updated', { holidayId: req.params.id });

  res.json({
    success: true,
    data: holiday,
    requestId
  });
}));

router.delete('/:id', requirePermission('holidays:delete'), requireRole('administrator'), asyncHandler(async (req, res) => {
  const requestId = req.headers['x-request-id'] as string;
  const log = logger.child({ requestId });

  const [existing] = await db.select().from(holidays).where(eq(holidays.id, req.params.id)).limit(1);
  if (!existing) {
    throw new NotFoundError('Holiday', req.params.id);
  }

  await db.delete(holidays).where(eq(holidays.id, req.params.id));

  log.info('Holiday deleted', { holidayId: req.params.id });

  res.json({
    success: true,
    data: { message: 'Holiday deleted successfully' },
    requestId
  });
}));

export default router;