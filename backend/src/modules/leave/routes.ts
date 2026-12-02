import { Router } from 'express';
import { asyncHandler, ValidationError, NotFoundError, ConflictError, ForbiddenError } from '../../middleware/errorHandler';
import { authMiddleware } from '../../middleware/auth';
import { requirePermission, requireRole, requireOwnershipOrPermission } from '../../middleware/rbac';
import { db } from '../../db';
import { leaveRequests, leaveBalances, employees, users, holidays } from '../../db/schema';
import { eq, and, ilike, or, desc, asc, count, gte, lte, sql, inArray } from 'drizzle-orm';
import { createLeaveRequestSchema, updateLeaveBalanceSchema, createLeaveBalanceSchema, approveLeaveRequestSchema, rejectLeaveRequestSchema, cancelLeaveRequestSchema, paginationParamsSchema } from '@peoplecore/shared';
import { logger } from '../../utils/logger';
import { UserRole } from '@peoplecore/shared';

const router = Router();

router.use(authMiddleware);

const APPROVAL_LEVELS = [UserRole.MANAGER, UserRole.HR_OFFICER];

function buildApprovalChain(employeeManagerId: string | undefined, requestedBy: string) {
  const chain: { level: number; role: string; approverId: string | null; status: string; actedAt: string | null; comment: string | null }[] = [];
  let approverId: string | null = employeeManagerId ?? null;
  for (let i = 0; i < APPROVAL_LEVELS.length; i++) {
    chain.push({ level: i + 1, role: APPROVAL_LEVELS[i], approverId, status: 'pending', actedAt: null, comment: null });
    approverId = null;
  }
  return chain;
}

async function getEmployeeManagerId(employeeId: string): Promise<string | undefined> {
  const [emp] = await db.select({ managerId: employees.managerId }).from(employees).where(eq(employees.id, employeeId)).limit(1);
  if (!emp?.managerId) return undefined;
  const [mgr] = await db.select({ userId: employees.userId }).from(employees).where(eq(employees.id, emp.managerId)).limit(1);
  return mgr?.userId ?? undefined;
}

async function isHoliday(dateStr: string): Promise<boolean> {
  const [h] = await db.select({ id: holidays.id }).from(holidays).where(and(eq(holidays.date, dateStr), eq(holidays.isActive, true))).limit(1);
  return !!h;
}

async function countWorkingDays(startDate: string, endDate: string): Promise<number> {
  const start = new Date(startDate);
  const end = new Date(endDate);
  let days = 0;
  const cursor = new Date(start);
  while (cursor <= end) {
    const day = cursor.getDay();
    if (day !== 0 && day !== 6) {
      const dateStr = cursor.toISOString().split('T')[0];
      if (!(await isHoliday(dateStr))) {
        days++;
      }
    }
    cursor.setDate(cursor.getDate() + 1);
  }
  return days;
}

router.get('/requests', requirePermission('leave:read'), asyncHandler(async (req, res) => {
  const requestId = req.headers['x-request-id'] as string;
  const log = logger.child({ requestId });

  const pagination = paginationParamsSchema.parse(req.query);
  const { page, limit, sortBy, sortOrder } = pagination;
  const { employeeId, leaveType, status, startDate, endDate } = req.query;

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
    approvalLevel: leaveRequests.approvalLevel,
    approvalChain: leaveRequests.approvalChain,
    nextApproverId: leaveRequests.nextApproverId,
    createdAt: leaveRequests.createdAt,
    updatedAt: leaveRequests.updatedAt
  })
  .from(leaveRequests)
  .innerJoin(employees, eq(leaveRequests.employeeId, employees.id))
  .innerJoin(users, eq(employees.userId, users.id));

  const conditions = [];

  if (employeeId) {
    conditions.push(eq(leaveRequests.employeeId, employeeId as string));
  }

  if (leaveType) {
    conditions.push(eq(leaveRequests.leaveType, leaveType as string));
  }

  if (status) {
    conditions.push(eq(leaveRequests.status, status as string));
  }

  if (startDate) {
    conditions.push(gte(leaveRequests.startDate, startDate as string));
  }

  if (endDate) {
    conditions.push(lte(leaveRequests.endDate, endDate as string));
  }

  if (req.user?.role === UserRole.EMPLOYEE) {
    const [emp] = await db.select({ id: employees.id }).from(employees).where(eq(employees.userId, req.user.id)).limit(1);
    if (emp) {
      conditions.push(eq(leaveRequests.employeeId, emp.id));
    } else {
      conditions.push(sql`false`);
    }
  } else if (req.user?.role === UserRole.MANAGER) {
    const [mgrEmp] = await db.select({ id: employees.id }).from(employees).where(eq(employees.userId, req.user.id)).limit(1);
    if (mgrEmp) {
      const teamIds = await db.select({ id: employees.id }).from(employees).where(eq(employees.managerId, mgrEmp.id));
      const ids = [mgrEmp.id, ...teamIds.map(t => t.id)];
      conditions.push(inArray(leaveRequests.employeeId, ids));
    }
  }

  if (conditions.length > 0) {
    query = query.where(and(...conditions)) as typeof query;
  }

  const sortColumn = sortBy && sortBy in leaveRequests ? leaveRequests[sortBy as keyof typeof leaveRequests] : leaveRequests.requestedAt;
  query = query.orderBy(sortOrder === 'asc' ? asc(sortColumn) : desc(sortColumn)) as typeof query;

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
    meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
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
    approvalLevel: leaveRequests.approvalLevel,
    approvalChain: leaveRequests.approvalChain,
    nextApproverId: leaveRequests.nextApproverId,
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

  if (req.user?.role === UserRole.EMPLOYEE) {
    const [emp] = await db.select({ id: employees.id }).from(employees).where(eq(employees.userId, req.user.id)).limit(1);
    if (!emp || emp.id !== leaveRequest.employeeId) {
      throw new ForbiddenError('You can only view your own leave requests');
    }
  }

  log.info('Leave request fetched', { leaveRequestId: req.params.id });

  res.json({ success: true, data: leaveRequest, requestId });
}));

router.post('/requests', requirePermission('leave:write'), asyncHandler(async (req, res) => {
  const requestId = req.headers['x-request-id'] as string;
  const log = logger.child({ requestId });

  const result = createLeaveRequestSchema.safeParse(req.body);
  if (!result.success) {
    throw new ValidationError('Invalid leave request data', result.error.flatten().fieldErrors);
  }

  if (req.user?.role === UserRole.EMPLOYEE) {
    const [emp] = await db.select({ id: employees.id }).from(employees).where(eq(employees.userId, req.user.id)).limit(1);
    if (!emp || emp.id !== result.data.employeeId) {
      throw new ForbiddenError('You can only request leave for yourself');
    }
  }

  const startDate = result.data.startDate.toISOString().split('T')[0];
  const endDate = result.data.endDate.toISOString().split('T')[0];

  const leaveRequest = await db.transaction(async (tx) => {
    // Overlap prevention: check both pending and approved leaves
    const overlapping = await tx.select({ id: leaveRequests.id })
      .from(leaveRequests)
      .where(and(
        eq(leaveRequests.employeeId, result.data.employeeId),
        inArray(leaveRequests.status, ['pending', 'approved']),
        lte(leaveRequests.startDate, endDate),
        gte(leaveRequests.endDate, startDate)
      ))
      .limit(1);

    if (overlapping.length > 0) {
      throw new ConflictError('Overlapping leave request exists for this date range');
    }

    const totalDays = await countWorkingDays(startDate, endDate);
    if (totalDays <= 0) {
      throw new ValidationError('Leave request must span at least one working day');
    }

    const year = result.data.startDate.getFullYear();
    const [balance] = await tx.select().from(leaveBalances)
      .where(and(
        eq(leaveBalances.employeeId, result.data.employeeId),
        eq(leaveBalances.leaveType, result.data.leaveType),
        eq(leaveBalances.year, year)
      )).limit(1);

    if (balance) {
      const available = Number(balance.totalEntitled) + Number(balance.carriedForward) - Number(balance.totalUsed) - Number(balance.totalPending);
      if (totalDays > available) {
        throw new ValidationError(`Insufficient leave balance. Available: ${available} days, requested: ${totalDays} days`);
      }
      const newPending = Number(balance.totalPending) + totalDays;
      await tx.update(leaveBalances)
        .set({ totalPending: String(newPending), updatedBy: req.user!.id, updatedAt: new Date() })
        .where(eq(leaveBalances.id, balance.id));
    }

    const managerId = await getEmployeeManagerId(result.data.employeeId);
    const approvalChain = buildApprovalChain(managerId, req.user!.id);
    const firstApprover = approvalChain[0]?.approverId ?? null;

    const [created] = await tx.insert(leaveRequests)
      .values({
        employeeId: result.data.employeeId,
        leaveType: result.data.leaveType,
        startDate,
        endDate,
        totalDays: String(totalDays),
        reason: result.data.reason,
        status: 'pending',
        attachmentUrl: result.data.attachmentUrl,
        approvalLevel: 1,
        approvalChain,
        nextApproverId: firstApprover,
        createdBy: req.user!.id,
        updatedBy: req.user!.id
      })
      .returning();

    return created;
  });

  log.info('Leave request created', { leaveRequestId: leaveRequest.id, totalDays: leaveRequest.totalDays });

  res.status(201).json({ success: true, data: leaveRequest, requestId });
}));

router.post('/requests/:id/approve', requirePermission('leave:approve'), asyncHandler(async (req, res) => {
  const requestId = req.headers['x-request-id'] as string;
  const log = logger.child({ requestId });

  const result = approveLeaveRequestSchema.safeParse({ ...req.body, approvedBy: req.user!.id });
  if (!result.success) {
    throw new ValidationError('Invalid approval data', result.error.flatten().fieldErrors);
  }

  const leaveRequest = await db.transaction(async (tx) => {
    const [existing] = await tx.select().from(leaveRequests).where(eq(leaveRequests.id, req.params.id)).limit(1);
    if (!existing) {
      throw new NotFoundError('Leave request', req.params.id);
    }
    if (existing.status !== 'pending') {
      throw new ConflictError('Only pending leave requests can be approved');
    }

    const chain = Array.isArray(existing.approvalChain) ? [...existing.approvalChain as any[]] : [];
    const currentLevel = existing.approvalLevel ?? 1;
    const currentStep = chain[currentLevel - 1];

    if (currentStep && currentStep.approverId && currentStep.approverId !== req.user!.id) {
      throw new ForbiddenError('You are not the designated approver for this level');
    }

    if (currentStep) {
      currentStep.status = 'approved';
      currentStep.actedAt = new Date().toISOString();
      currentStep.comment = req.body.comment ?? null;
    }

    if (currentLevel < chain.length) {
      const nextLevel = currentLevel + 1;
      const nextStep = chain[nextLevel - 1];
      if (nextStep && !nextStep.approverId) {
        const mgrId = await getEmployeeManagerId(existing.employeeId);
        nextStep.approverId = nextLevel === 1 ? (mgrId ?? null) : null;
      }
      const [updated] = await tx.update(leaveRequests)
        .set({
          approvalLevel: nextLevel,
          approvalChain: chain,
          nextApproverId: nextStep?.approverId ?? null,
          updatedBy: req.user!.id,
          updatedAt: new Date()
        })
        .where(eq(leaveRequests.id, req.params.id))
        .returning();
      return updated;
    }

    // Final approval: move pending -> used
    const year = new Date(existing.startDate).getFullYear();
    const [balance] = await tx.select().from(leaveBalances)
      .where(and(
        eq(leaveBalances.employeeId, existing.employeeId),
        eq(leaveBalances.leaveType, existing.leaveType),
        eq(leaveBalances.year, year)
      )).limit(1);

    if (balance) {
      const newUsed = Number(balance.totalUsed) + Number(existing.totalDays);
      const newPending = Math.max(0, Number(balance.totalPending) - Number(existing.totalDays));
      await tx.update(leaveBalances)
        .set({ totalUsed: String(newUsed), totalPending: String(newPending), updatedBy: req.user!.id, updatedAt: new Date() })
        .where(eq(leaveBalances.id, balance.id));
    }

    const [approved] = await tx.update(leaveRequests)
      .set({
        status: 'approved',
        approvedBy: req.user!.id,
        approvedAt: new Date(),
        approvalChain: chain,
        nextApproverId: null,
        updatedBy: req.user!.id,
        updatedAt: new Date()
      })
      .where(eq(leaveRequests.id, req.params.id))
      .returning();
    return approved;
  });

  log.info('Leave request approved', { leaveRequestId: req.params.id, status: leaveRequest.status, level: leaveRequest.approvalLevel });

  res.json({ success: true, data: leaveRequest, requestId });
}));

router.post('/requests/:id/reject', requirePermission('leave:approve'), asyncHandler(async (req, res) => {
  const requestId = req.headers['x-request-id'] as string;
  const log = logger.child({ requestId });

  const result = rejectLeaveRequestSchema.safeParse({ ...req.body, approvedBy: req.user!.id });
  if (!result.success) {
    throw new ValidationError('Invalid rejection data', result.error.flatten().fieldErrors);
  }

  const leaveRequest = await db.transaction(async (tx) => {
    const [existing] = await tx.select().from(leaveRequests).where(eq(leaveRequests.id, req.params.id)).limit(1);
    if (!existing) {
      throw new NotFoundError('Leave request', req.params.id);
    }
    if (existing.status !== 'pending') {
      throw new ConflictError('Only pending leave requests can be rejected');
    }

    const chain = Array.isArray(existing.approvalChain) ? [...existing.approvalChain as any[]] : [];
    const currentLevel = existing.approvalLevel ?? 1;
    const currentStep = chain[currentLevel - 1];
    if (currentStep && currentStep.approverId && currentStep.approverId !== req.user!.id) {
      throw new ForbiddenError('You are not the designated approver for this level');
    }
    if (currentStep) {
      currentStep.status = 'rejected';
      currentStep.actedAt = new Date().toISOString();
      currentStep.comment = result.data.rejectedReason;
    }

    // Release pending balance
    const year = new Date(existing.startDate).getFullYear();
    const [balance] = await tx.select().from(leaveBalances)
      .where(and(
        eq(leaveBalances.employeeId, existing.employeeId),
        eq(leaveBalances.leaveType, existing.leaveType),
        eq(leaveBalances.year, year)
      )).limit(1);
    if (balance) {
      const newPending = Math.max(0, Number(balance.totalPending) - Number(existing.totalDays));
      await tx.update(leaveBalances)
        .set({ totalPending: String(newPending), updatedBy: req.user!.id, updatedAt: new Date() })
        .where(eq(leaveBalances.id, balance.id));
    }

    const [rejected] = await tx.update(leaveRequests)
      .set({
        status: 'rejected',
        rejectedReason: result.data.rejectedReason,
        approvedBy: req.user!.id,
        approvedAt: new Date(),
        approvalChain: chain,
        nextApproverId: null,
        updatedBy: req.user!.id,
        updatedAt: new Date()
      })
      .where(eq(leaveRequests.id, req.params.id))
      .returning();
    return rejected;
  });

  log.info('Leave request rejected', { leaveRequestId: req.params.id });

  res.json({ success: true, data: leaveRequest, requestId });
}));

router.post('/requests/:id/cancel', requirePermission('leave:write'), asyncHandler(async (req, res) => {
  const requestId = req.headers['x-request-id'] as string;
  const log = logger.child({ requestId });

  const leaveRequest = await db.transaction(async (tx) => {
    const [existing] = await tx.select().from(leaveRequests).where(eq(leaveRequests.id, req.params.id)).limit(1);
    if (!existing) {
      throw new NotFoundError('Leave request', req.params.id);
    }
    if (existing.status !== 'pending') {
      throw new ConflictError('Only pending leave requests can be cancelled');
    }

    const [emp] = await tx.select({ userId: employees.userId }).from(employees).where(eq(employees.id, existing.employeeId)).limit(1);
    if (req.user?.role === UserRole.EMPLOYEE && emp?.userId !== req.user.id) {
      throw new ForbiddenError('You can only cancel your own leave requests');
    }

    const year = new Date(existing.startDate).getFullYear();
    const [balance] = await tx.select().from(leaveBalances)
      .where(and(
        eq(leaveBalances.employeeId, existing.employeeId),
        eq(leaveBalances.leaveType, existing.leaveType),
        eq(leaveBalances.year, year)
      )).limit(1);
    if (balance) {
      const newPending = Math.max(0, Number(balance.totalPending) - Number(existing.totalDays));
      await tx.update(leaveBalances)
        .set({ totalPending: String(newPending), updatedBy: req.user!.id, updatedAt: new Date() })
        .where(eq(leaveBalances.id, balance.id));
    }

    const [cancelled] = await tx.update(leaveRequests)
      .set({ status: 'cancelled', cancelledAt: new Date(), nextApproverId: null, updatedBy: req.user!.id, updatedAt: new Date() })
      .where(eq(leaveRequests.id, req.params.id))
      .returning();
    return cancelled;
  });

  log.info('Leave request cancelled', { leaveRequestId: req.params.id });

  res.json({ success: true, data: leaveRequest, requestId });
}));

router.get('/balances/:employeeId', requirePermission('leave:read'), asyncHandler(async (req, res) => {
  const requestId = req.headers['x-request-id'] as string;
  const log = logger.child({ requestId });

  const { year } = req.query;
  const targetYear = year ? parseInt(year as string) : new Date().getFullYear();

  const balances = await db.select().from(leaveBalances)
    .where(and(
      eq(leaveBalances.employeeId, req.params.employeeId),
      eq(leaveBalances.year, targetYear)
    ));

  log.info('Leave balances fetched', { employeeId: req.params.employeeId, year: targetYear });

  res.json({ success: true, data: balances, requestId });
}));

router.post('/balances', requirePermission('leave:write'), requireRole('hr_officer', 'administrator'), asyncHandler(async (req, res) => {
  const requestId = req.headers['x-request-id'] as string;
  const log = logger.child({ requestId });

  const result = createLeaveBalanceSchema.safeParse(req.body);
  if (!result.success) {
    throw new ValidationError('Invalid leave balance data', result.error.flatten().fieldErrors);
  }

  const [existing] = await db.select().from(leaveBalances)
    .where(and(
      eq(leaveBalances.employeeId, result.data.employeeId),
      eq(leaveBalances.leaveType, result.data.leaveType),
      eq(leaveBalances.year, result.data.year)
    )).limit(1);
  if (existing) {
    throw new ConflictError('Leave balance already exists for this employee, type and year');
  }

  const [balance] = await db.insert(leaveBalances)
    .values({
      ...result.data,
      totalEntitled: String(result.data.totalEntitled),
      carriedForward: String(result.data.carriedForward),
      expiresAt: result.data.expiresAt?.toISOString().split('T')[0],
      createdBy: req.user!.id,
      updatedBy: req.user!.id
    })
    .returning();

  log.info('Leave balance created', { balanceId: balance.id });

  res.status(201).json({ success: true, data: balance, requestId });
}));

router.patch('/balances/:id', requirePermission('leave:write'), requireRole('hr_officer', 'administrator'), asyncHandler(async (req, res) => {
  const requestId = req.headers['x-request-id'] as string;
  const log = logger.child({ requestId });

  const result = updateLeaveBalanceSchema.safeParse(req.body);
  if (!result.success) {
    throw new ValidationError('Invalid leave balance data', result.error.flatten().fieldErrors);
  }

  const [existing] = await db.select().from(leaveBalances).where(eq(leaveBalances.id, req.params.id)).limit(1);
  if (!existing) {
    throw new NotFoundError('Leave balance', req.params.id);
  }

  const updateData: Record<string, unknown> = { updatedBy: req.user!.id, updatedAt: new Date() };
  if (result.data.employeeId !== undefined) updateData.employeeId = result.data.employeeId;
  if (result.data.leaveType !== undefined) updateData.leaveType = result.data.leaveType;
  if (result.data.year !== undefined) updateData.year = result.data.year;
  if (result.data.totalEntitled !== undefined) updateData.totalEntitled = String(result.data.totalEntitled);
  if (result.data.carriedForward !== undefined) updateData.carriedForward = String(result.data.carriedForward);
  if (result.data.expiresAt !== undefined) updateData.expiresAt = result.data.expiresAt ? result.data.expiresAt.toISOString().split('T')[0] : null;

  const [balance] = await db.update(leaveBalances)
    .set(updateData)
    .where(eq(leaveBalances.id, req.params.id))
    .returning();

  log.info('Leave balance updated', { balanceId: req.params.id });

  res.json({ success: true, data: balance, requestId });
}));

export default router;