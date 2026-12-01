import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler, ValidationError, NotFoundError } from '../../middleware/errorHandler';
import { authMiddleware } from '../../middleware/auth';
import { requirePermission, requireRole } from '../../middleware/rbac';
import { db } from '../../db';
import { leaveRequests, leaveBalances, employees, users } from '../../db/schema';
import { eq, and, ilike, or, desc, asc, count, gte, lte, sql } from 'drizzle-orm';
import { createLeaveRequestSchema, approveLeaveRequestSchema, rejectLeaveRequestSchema, cancelLeaveRequestSchema, paginationParamsSchema } from '@peoplecore/shared';
import { logger } from '../../utils/logger';

const router = Router();

router.use(authMiddleware);

router.get('/requests', requirePermission('leave:read'), asyncHandler(async (req, res) => {
  const requestId = req.headers['x-request-id'] as string;
  const log = logger.child({ requestId });

  const pagination = paginationParamsSchema.parse(req.query);
  const { page, limit, sortBy, sortOrder } = pagination;
  const { employeeId, status, leaveType, startDate, endDate } = req.query;

  let query = db.select({
    id: leaveRequests.id,
    employeeId: leaveRequests.employeeId,
    employeeNumber: employees.employeeNumber,
    firstName: users.firstName,
    lastName: users.lastName,
    leaveType: leaveRequests.leaveType,
    startDate: leaveRequests.startDate,
    endDate: leaveRequests.endDate,
    totalDays: leaveRequests.totalDays,
    reason: leaveRequests.reason,
    status: leaveRequests.status,
    requestedAt: leaveRequests.requestedAt,
    approvedBy: leaveRequests.approvedBy,
    approvedAt: leaveRequests.approvedAt,
    rejectedReason: leaveRequests.rejectedReason,
    cancelledAt: leaveRequests.cancelledAt,
    attachmentUrl: leaveRequests.attachmentUrl,
    createdAt: leaveRequests.createdAt,
    updatedAt: leaveRequests.updatedAt
  })
  .from(leaveRequests)
  .innerJoin(employees, eq(leaveRequests.employeeId, employees.id))
  .innerJoin(users, eq(employees.userId, users.id));

  const conditions = [];

  if (employeeId) {
    conditions.push(eq(leaveRequests.employeeId, employeeId as string));
  } else if (req.user?.role === 'employee') {
    const [emp] = await db.select({ id: employees.id }).from(employees).where(eq(employees.userId, req.user.id)).limit(1);
    if (emp) {
      conditions.push(eq(leaveRequests.employeeId, emp.id));
    }
  }

  if (status) {
    conditions.push(eq(leaveRequests.status, status as string));
  }

  if (leaveType) {
    conditions.push(eq(leaveRequests.leaveType, leaveType as string));
  }

  if (startDate) {
    conditions.push(gte(leaveRequests.startDate, startDate as string));
  }

  if (endDate) {
    conditions.push(lte(leaveRequests.endDate, endDate as string));
  }

  if (conditions.length > 0) {
    query = query.where(and(...conditions));
  }

  const sortColumn = sortBy ? leaveRequests[sortBy as keyof typeof leaveRequests] : leaveRequests.requestedAt;
  query = query.orderBy(sortOrder === 'asc' ? asc(sortColumn) : desc(sortColumn));

  const totalQuery = db.select({ count: count() }).from(leaveRequests);
  if (conditions.length > 0) {
    totalQuery.where(and(...conditions));
  }

  const [items, [{ count: total }]] = await Promise.all([
    query.limit(limit).offset((page - 1) * limit),
    totalQuery
  ]);

  log.info('Leave requests fetched', { count: items.length, total, page, limit });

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

router.get('/requests/:id', requirePermission('leave:read'), asyncHandler(async (req, res) => {
  const requestId = req.headers['x-request-id'] as string;
  const log = logger.child({ requestId });

  const [leaveRequest] = await db.select({
    id: leaveRequests.id,
    employeeId: leaveRequests.employeeId,
    employeeNumber: employees.employeeNumber,
    firstName: users.firstName,
    lastName: users.lastName,
    leaveType: leaveRequests.leaveType,
    startDate: leaveRequests.startDate,
    endDate: leaveRequests.endDate,
    totalDays: leaveRequests.totalDays,
    reason: leaveRequests.reason,
    status: leaveRequests.status,
    requestedAt: leaveRequests.requestedAt,
    approvedBy: leaveRequests.approvedBy,
    approvedAt: leaveRequests.approvedAt,
    rejectedReason: leaveRequests.rejectedReason,
    cancelledAt: leaveRequests.cancelledAt,
    attachmentUrl: leaveRequests.attachmentUrl,
    createdAt: leaveRequests.createdAt,
    updatedAt: leaveRequests.updatedAt
  })
  .from(leaveRequests)
  .innerJoin(employees, eq(leaveRequests.employeeId, employees.id))
  .innerJoin(users, eq(employees.userId, users.id))
  .where(eq(leaveRequests.id, req.params.id))
  .limit(1);

  if (!leaveRequest) {
    throw new NotFoundError('Leave request', req.params.id);
  }

  log.info('Leave request fetched', { requestId: req.params.id });

  res.json({
    success: true,
    data: leaveRequest,
    requestId
  });
}));

router.post('/requests', requirePermission('leave:write'), asyncHandler(async (req, res) => {
  const requestId = req.headers['x-request-id'] as string;
  const log = logger.child({ requestId });

  const result = createLeaveRequestSchema.safeParse(req.body);
  if (!result.success) {
    throw new ValidationError('Invalid leave request data', result.error.flatten().fieldErrors);
  }

  let employeeId = result.data.employeeId;
  
  if (req.user?.role === 'employee') {
    const [emp] = await db.select({ id: employees.id }).from(employees).where(eq(employees.userId, req.user.id)).limit(1);
    if (!emp) {
      throw new ValidationError('Employee record not found');
    }
    employeeId = emp.id;
  }

  const [balance] = await db.select()
    .from(leaveBalances)
    .where(and(
      eq(leaveBalances.employeeId, employeeId),
      eq(leaveBalances.leaveType, result.data.leaveType),
      eq(leaveBalances.year, new Date(result.data.startDate).getFullYear())
    ))
    .limit(1);

  if (!balance) {
    throw new ValidationError('Leave balance not found for this leave type and year');
  }

  const available = Number(balance.totalEntitled) - Number(balance.totalUsed) - Number(balance.totalPending);
  if (available < Number(result.data.totalDays)) {
    throw new ValidationError(`Insufficient leave balance. Available: ${available} days`);
  }

  const overlapping = await db.select({ count: count() })
    .from(leaveRequests)
    .where(and(
      eq(leaveRequests.employeeId, employeeId),
      eq(leaveRequests.status, 'approved'),
      gte(leaveRequests.endDate, result.data.startDate),
      lte(leaveRequests.startDate, result.data.endDate)
    ));

  if (Number(overlapping[0].count) > 0) {
    throw new ValidationError('Leave request overlaps with existing approved leave');
  }

  const [leaveRequest] = await db.insert(leaveRequests)
    .values({ ...result.data, employeeId, createdBy: req.user!.id, updatedBy: req.user!.id })
    .returning();

  await db.update(leaveBalances)
    .set({ totalPending: sql`${leaveBalances.totalPending} + ${result.data.totalDays}`, updatedAt: new Date() })
    .where(eq(leaveBalances.id, balance.id));

  log.info('Leave request created', { requestId: leaveRequest.id });

  res.status(201).json({
    success: true,
    data: leaveRequest,
    requestId
  });
}));

router.patch('/requests/:id/approve', requirePermission('leave:approve'), requireRole('manager', 'hr_officer', 'administrator'), asyncHandler(async (req, res) => {
  const requestId = req.headers['x-request-id'] as string;
  const log = logger.child({ requestId });

  const result = approveLeaveRequestSchema.safeParse(req.body);
  if (!result.success) {
    throw new ValidationError('Invalid approval data', result.error.flatten().fieldErrors);
  }

  const [leaveRequest] = await db.select().from(leaveRequests).where(eq(leaveRequests.id, req.params.id)).limit(1);
  if (!leaveRequest) {
    throw new NotFoundError('Leave request', req.params.id);
  }

  if (leaveRequest.status !== 'pending') {
    throw new ValidationError('Only pending leave requests can be approved');
  }

  const [balance] = await db.select()
    .from(leaveBalances)
    .where(and(
      eq(leaveBalances.employeeId, leaveRequest.employeeId),
      eq(leaveBalances.leaveType, leaveRequest.leaveType),
      eq(leaveBalances.year, new Date(leaveRequest.startDate).getFullYear())
    ))
    .limit(1);

  if (!balance) {
    throw new ValidationError('Leave balance not found');
  }

  const [updated] = await db.update(leaveRequests)
    .set({ 
      status: 'approved', 
      approvedBy: result.data.approvedBy, 
      approvedAt: result.data.approvedAt || new Date(),
      updatedBy: req.user!.id,
      updatedAt: new Date()
    })
    .where(eq(leaveRequests.id, req.params.id))
    .returning();

  await db.update(leaveBalances)
    .set({ 
      totalUsed: sql`${leaveBalances.totalUsed} + ${leaveRequest.totalDays}`,
      totalPending: sql`${leaveBalances.totalPending} - ${leaveRequest.totalDays}`,
      updatedAt: new Date()
    })
    .where(eq(leaveBalances.id, balance.id));

  log.info('Leave request approved', { requestId: req.params.id });

  res.json({
    success: true,
    data: updated,
    requestId
  });
}));

router.patch('/requests/:id/reject', requirePermission('leave:approve'), requireRole('manager', 'hr_officer', 'administrator'), asyncHandler(async (req, res) => {
  const requestId = req.headers['x-request-id'] as string;
  const log = logger.child({ requestId });

  const result = rejectLeaveRequestSchema.safeParse(req.body);
  if (!result.success) {
    throw new ValidationError('Invalid rejection data', result.error.flatten().fieldErrors);
  }

  const [leaveRequest] = await db.select().from(leaveRequests).where(eq(leaveRequests.id, req.params.id)).limit(1);
  if (!leaveRequest) {
    throw new NotFoundError('Leave request', req.params.id);
  }

  if (leaveRequest.status !== 'pending') {
    throw new ValidationError('Only pending leave requests can be rejected');
  }

  const [balance] = await db.select()
    .from(leaveBalances)
    .where(and(
      eq(leaveBalances.employeeId, leaveRequest.employeeId),
      eq(leaveBalances.leaveType, leaveRequest.leaveType),
      eq(leaveBalances.year, new Date(leaveRequest.startDate).getFullYear())
    ))
    .limit(1);

  const [updated] = await db.update(leaveRequests)
    .set({ 
      status: 'rejected', 
      rejectedReason: result.data.rejectedReason,
      approvedBy: result.data.approvedBy, 
      approvedAt: result.data.approvedAt || new Date(),
      updatedBy: req.user!.id,
      updatedAt: new Date()
    })
    .where(eq(leaveRequests.id, req.params.id))
    .returning();

  if (balance) {
    await db.update(leaveBalances)
      .set({ 
        totalPending: sql`${leaveBalances.totalPending} - ${leaveRequest.totalDays}`,
        updatedAt: new Date()
      })
      .where(eq(leaveBalances.id, balance.id));
  }

  log.info('Leave request rejected', { requestId: req.params.id });

  res.json({
    success: true,
    data: updated,
    requestId
  });
}));

router.patch('/requests/:id/cancel', requirePermission('leave:write'), asyncHandler(async (req, res) => {
  const requestId = req.headers['x-request-id'] as string;
  const log = logger.child({ requestId });

  const result = cancelLeaveRequestSchema.safeParse(req.body);
  if (!result.success) {
    throw new ValidationError('Invalid cancellation data', result.error.flatten().fieldErrors);
  }

  const [leaveRequest] = await db.select().from(leaveRequests).where(eq(leaveRequests.id, req.params.id)).limit(1);
  if (!leaveRequest) {
    throw new NotFoundError('Leave request', req.params.id);
  }

  if (!['pending', 'approved'].includes(leaveRequest.status)) {
    throw new ValidationError('Only pending or approved leave requests can be cancelled');
  }

  const [balance] = await db.select()
    .from(leaveBalances)
    .where(and(
      eq(leaveBalances.employeeId, leaveRequest.employeeId),
      eq(leaveBalances.leaveType, leaveRequest.leaveType),
      eq(leaveBalances.year, new Date(leaveRequest.startDate).getFullYear())
    ))
    .limit(1);

  const [updated] = await db.update(leaveRequests)
    .set({ 
      status: 'cancelled', 
      cancelledAt: result.data.cancelledAt || new Date(),
      updatedBy: req.user!.id,
      updatedAt: new Date()
    })
    .where(eq(leaveRequests.id, req.params.id))
    .returning();

  if (balance) {
    if (leaveRequest.status === 'pending') {
      await db.update(leaveBalances)
        .set({ 
          totalPending: sql`${leaveBalances.totalPending} - ${leaveRequest.totalDays}`,
          updatedAt: new Date()
        })
        .where(eq(leaveBalances.id, balance.id));
    } else {
      await db.update(leaveBalances)
        .set({ 
          totalUsed: sql`${leaveBalances.totalUsed} - ${leaveRequest.totalDays}`,
          updatedAt: new Date()
        })
        .where(eq(leaveBalances.id, balance.id));
    }
  }

  log.info('Leave request cancelled', { requestId: req.params.id });

  res.json({
    success: true,
    data: updated,
    requestId
  });
}));

router.get('/balances/:employeeId', requirePermission('leave:read'), asyncHandler(async (req, res) => {
  const requestId = req.headers['x-request-id'] as string;
  const log = logger.child({ requestId });

  const { year } = req.query;
  const targetYear = year ? parseInt(year as string) : new Date().getFullYear();

  const balances = await db.select({
    id: leaveBalances.id,
    leaveType: leaveBalances.leaveType,
    year: leaveBalances.year,
    totalEntitled: leaveBalances.totalEntitled,
    totalUsed: leaveBalances.totalUsed,
    totalPending: leaveBalances.totalPending,
    carriedForward: leaveBalances.carriedForward,
    expiresAt: leaveBalances.expiresAt,
    available: sql<number>`${leaveBalances.totalEntitled} - ${leaveBalances.totalUsed} - ${leaveBalances.totalPending}`.as('available')
  })
  .from(leaveBalances)
  .where(and(
    eq(leaveBalances.employeeId, req.params.employeeId),
    eq(leaveBalances.year, targetYear)
  ));

  log.info('Leave balances fetched', { employeeId: req.params.employeeId, year: targetYear });

  res.json({
    success: true,
    data: balances,
    requestId
  });
}));

router.post('/balances', requirePermission('leave:write'), requireRole('hr_officer', 'administrator'), asyncHandler(async (req, res) => {
  const requestId = req.headers['x-request-id'] as string;
  const log = logger.child({ requestId });

  const { employeeId, leaveType, year, totalEntitled, carriedForward } = req.body;

  const [existing] = await db.select()
    .from(leaveBalances)
    .where(and(
      eq(leaveBalances.employeeId, employeeId),
      eq(leaveBalances.leaveType, leaveType),
      eq(leaveBalances.year, year)
    ))
    .limit(1);

  if (existing) {
    throw new ValidationError('Leave balance already exists for this employee, leave type, and year');
  }

  const [balance] = await db.insert(leaveBalances)
    .values({
      employeeId,
      leaveType,
      year,
      totalEntitled: totalEntitled.toString(),
      carriedForward: carriedForward?.toString() || '0',
      totalUsed: '0',
      totalPending: '0',
      createdBy: req.user!.id,
      updatedBy: req.user!.id
    })
    .returning();

  log.info('Leave balance created', { balanceId: balance.id });

  res.status(201).json({
    success: true,
    data: balance,
    requestId
  });
}));

export default router;