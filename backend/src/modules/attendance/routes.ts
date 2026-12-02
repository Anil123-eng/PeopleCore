import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler, ValidationError, NotFoundError } from '../../middleware/errorHandler';
import { authMiddleware } from '../../middleware/auth';
import { requirePermission, requireRole, requireOwnershipOrPermission } from '../../middleware/rbac';
import { db } from '../../db';
import { attendances, employees, users, shifts, attendanceCorrectionRequests, auditLogs } from '../../db/schema';
import { eq, and, ilike, or, desc, asc, count, gte, lte, sql } from 'drizzle-orm';
import { createAttendanceSchema, updateAttendanceSchema, paginationParamsSchema } from '@peoplecore/shared';
import { logger } from '../../utils/logger';
import { attendanceStatusEnum } from '../../db/schema';
import { UserRole } from '@peoplecore/shared';

const router = Router();

router.use(authMiddleware);

router.get('/', requirePermission('attendance:read'), asyncHandler(async (req, res) => {
  const requestId = req.headers['x-request-id'] as string;
  const log = logger.child({ requestId });

  const pagination = paginationParamsSchema.parse(req.query);
  const { page, limit, sortBy, sortOrder } = pagination;
  const { employeeId, startDate, endDate, status, shiftId } = req.query;

  let query = db.select({
    id: attendances.id,
    employeeId: attendances.employeeId,
    employeeNumber: employees.employeeNumber,
    firstName: users.firstName,
    lastName: users.lastName,
    date: attendances.date,
    shiftId: attendances.shiftId,
    shiftName: shifts.name,
    status: attendances.status,
    checkInTime: attendances.checkInTime,
    checkOutTime: attendances.checkOutTime,
    scheduledStartTime: attendances.scheduledStartTime,
    scheduledEndTime: attendances.scheduledEndTime,
    overtimeMinutes: attendances.overtimeMinutes,
    lateMinutes: attendances.lateMinutes,
    earlyDepartureMinutes: attendances.earlyDepartureMinutes,
    notes: attendances.notes,
    approvedBy: attendances.approvedBy,
    approvedAt: attendances.approvedAt,
    createdAt: attendances.createdAt,
    updatedAt: attendances.updatedAt
  })
  .from(attendances)
  .innerJoin(employees, eq(attendances.employeeId, employees.id))
  .innerJoin(users, eq(employees.userId, users.id))
  .leftJoin(shifts, eq(attendances.shiftId, shifts.id));

  const conditions = [];

  if (employeeId) {
    conditions.push(eq(attendances.employeeId, employeeId as string));
  }

  if (startDate) {
    conditions.push(gte(attendances.date, startDate as string));
  }

  if (endDate) {
    conditions.push(lte(attendances.date, endDate as string));
  }

  if (status) {
    conditions.push(eq(attendances.status, status as typeof attendanceStatusEnum.enumValues[number]));
  }

  if (shiftId) {
    conditions.push(eq(attendances.shiftId, shiftId as string));
  }

  if (req.user?.role === UserRole.EMPLOYEE) {
    const [emp] = await db.select({ id: employees.id }).from(employees).where(eq(employees.userId, req.user.id)).limit(1);
    if (emp) {
      conditions.push(eq(attendances.employeeId, emp.id));
    }
  }

  if (conditions.length > 0) {
    query = query.where(and(...conditions)) as typeof query;
  }

  const sortColumn = sortBy && sortBy in attendances ? attendances[sortBy as keyof typeof attendances] : attendances.date;
  query = query.orderBy(sortOrder === 'asc' ? asc(sortColumn) : desc(sortColumn)) as typeof query;

  const totalQuery = db.select({ count: count() }).from(attendances);
  if (conditions.length > 0) {
    totalQuery.where(and(...conditions));
  }

  const [items, [{ count: total }]] = await Promise.all([
    query.limit(limit).offset((page - 1) * limit),
    totalQuery
  ]);

  log.info('Attendance records fetched', { count: items.length, total, page, limit });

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

router.get('/:id', requirePermission('attendance:read'), asyncHandler(async (req, res) => {
  const requestId = req.headers['x-request-id'] as string;
  const log = logger.child({ requestId });

  const [attendance] = await db.select({
    id: attendances.id,
    employeeId: attendances.employeeId,
    employeeNumber: employees.employeeNumber,
    firstName: users.firstName,
    lastName: users.lastName,
    date: attendances.date,
    shiftId: attendances.shiftId,
    shiftName: shifts.name,
    status: attendances.status,
    checkInTime: attendances.checkInTime,
    checkOutTime: attendances.checkOutTime,
    scheduledStartTime: attendances.scheduledStartTime,
    scheduledEndTime: attendances.scheduledEndTime,
    breakStartTime: attendances.breakStartTime,
    breakEndTime: attendances.breakEndTime,
    overtimeMinutes: attendances.overtimeMinutes,
    lateMinutes: attendances.lateMinutes,
    earlyDepartureMinutes: attendances.earlyDepartureMinutes,
    notes: attendances.notes,
    approvedBy: attendances.approvedBy,
    approvedAt: attendances.approvedAt,
    createdAt: attendances.createdAt,
    updatedAt: attendances.updatedAt
  })
  .from(attendances)
  .innerJoin(employees, eq(attendances.employeeId, employees.id))
  .innerJoin(users, eq(employees.userId, users.id))
  .leftJoin(shifts, eq(attendances.shiftId, shifts.id))
  .where(eq(attendances.id, req.params.id))
  .limit(1);

  if (!attendance) {
    throw new NotFoundError('Attendance record', req.params.id);
  }

  log.info('Attendance record fetched', { attendanceId: req.params.id });

  res.json({
    success: true,
    data: attendance,
    requestId
  });
}));

router.post('/', requirePermission('attendance:write'), requireRole(UserRole.MANAGER, UserRole.HR_OFFICER, UserRole.ADMINISTRATOR), asyncHandler(async (req, res) => {
  const requestId = req.headers['x-request-id'] as string;
  const log = logger.child({ requestId });

  const result = createAttendanceSchema.safeParse(req.body);
  if (!result.success) {
    throw new ValidationError('Invalid attendance data', result.error.flatten().fieldErrors);
  }

  const [existing] = await db.select()
    .from(attendances)
    .where(and(
      eq(attendances.employeeId, result.data.employeeId),
      eq(attendances.date, result.data.date.toISOString().split('T')[0])
    ))
    .limit(1);

  if (existing) {
    throw new ValidationError('Attendance record already exists for this employee and date');
  }

  const insertData = {
    ...result.data,
    date: result.data.date.toISOString().split('T')[0],
    checkInTime: result.data.checkInTime?.toISOString(),
    checkOutTime: result.data.checkOutTime?.toISOString(),
    scheduledStartTime: result.data.scheduledStartTime?.toISOString(),
    scheduledEndTime: result.data.scheduledEndTime?.toISOString(),
    breakStartTime: result.data.breakStartTime?.toISOString(),
    breakEndTime: result.data.breakEndTime?.toISOString(),
    createdBy: req.user!.id,
    updatedBy: req.user!.id
  };

  const [attendance] = await db.insert(attendances)
    .values(insertData)
    .returning();

  log.info('Attendance record created', { attendanceId: attendance.id });

  res.status(201).json({
    success: true,
    data: attendance,
    requestId
  });
}));

router.patch('/:id', requirePermission('attendance:write'), requireRole(UserRole.MANAGER, UserRole.HR_OFFICER, UserRole.ADMINISTRATOR), asyncHandler(async (req, res) => {
  const requestId = req.headers['x-request-id'] as string;
  const log = logger.child({ requestId });

  const result = updateAttendanceSchema.safeParse(req.body);
  if (!result.success) {
    throw new ValidationError('Invalid attendance data', result.error.flatten().fieldErrors);
  }

  const [existing] = await db.select().from(attendances).where(eq(attendances.id, req.params.id)).limit(1);
  if (!existing) {
    throw new NotFoundError('Attendance record', req.params.id);
  }

  const updateData: Record<string, unknown> = { updatedBy: req.user!.id, updatedAt: new Date() };
  
  if (result.data.status !== undefined) {
    updateData.status = result.data.status;
  }
  if (result.data.employeeId !== undefined) {
    updateData.employeeId = result.data.employeeId;
  }
  if (result.data.date !== undefined) {
    updateData.date = result.data.date.toISOString().split('T')[0];
  }
  if (result.data.shiftId !== undefined) {
    updateData.shiftId = result.data.shiftId;
  }
  if (result.data.checkInTime !== undefined) {
    updateData.checkInTime = result.data.checkInTime.toISOString();
  }
  if (result.data.checkOutTime !== undefined) {
    updateData.checkOutTime = result.data.checkOutTime.toISOString();
  }
  if (result.data.scheduledStartTime !== undefined) {
    updateData.scheduledStartTime = result.data.scheduledStartTime.toISOString();
  }
  if (result.data.scheduledEndTime !== undefined) {
    updateData.scheduledEndTime = result.data.scheduledEndTime.toISOString();
  }
  if (result.data.breakStartTime !== undefined) {
    updateData.breakStartTime = result.data.breakStartTime.toISOString();
  }
  if (result.data.breakEndTime !== undefined) {
    updateData.breakEndTime = result.data.breakEndTime.toISOString();
  }
  if (result.data.overtimeMinutes !== undefined) {
    updateData.overtimeMinutes = result.data.overtimeMinutes;
  }
  if (result.data.lateMinutes !== undefined) {
    updateData.lateMinutes = result.data.lateMinutes;
  }
  if (result.data.earlyDepartureMinutes !== undefined) {
    updateData.earlyDepartureMinutes = result.data.earlyDepartureMinutes;
  }
  if (result.data.notes !== undefined) {
    updateData.notes = result.data.notes;
  }
  
  if (result.data.status && result.data.status !== existing.status) {
    updateData.approvedBy = req.user!.id;
    updateData.approvedAt = new Date();
  }

  const [attendance] = await db.update(attendances)
    .set(updateData)
    .where(eq(attendances.id, req.params.id))
    .returning();

  log.info('Attendance record updated', { attendanceId: req.params.id });

  res.json({
    success: true,
    data: attendance,
    requestId
  });
}));

router.post('/bulk', requirePermission('attendance:write'), requireRole(UserRole.MANAGER, UserRole.HR_OFFICER, UserRole.ADMINISTRATOR), asyncHandler(async (req, res) => {
  const requestId = req.headers['x-request-id'] as string;
  const log = logger.child({ requestId });

  const { records } = req.body;
  if (!Array.isArray(records) || records.length === 0) {
    throw new ValidationError('Records array is required');
  }

  const results = [];
  const errors = [];

  for (const record of records) {
    const result = createAttendanceSchema.safeParse(record);
    if (!result.success) {
      errors.push({ record, errors: result.error.flatten().fieldErrors });
      continue;
    }

    const [employee] = await db.select({ id: employees.id })
      .from(employees)
      .where(eq(employees.id, result.data.employeeId))
      .limit(1);

    if (!employee) {
      errors.push({ record, errors: { employeeId: 'Employee not found' } });
      continue;
    }

    const [existing] = await db.select()
      .from(attendances)
      .where(and(
        eq(attendances.employeeId, result.data.employeeId),
        eq(attendances.date, result.data.date.toISOString().split('T')[0])
      ))
      .limit(1);

    if (existing) {
      errors.push({ record, errors: { _form: 'Attendance record already exists for this employee and date' } });
      continue;
    }

    const insertData = {
      ...result.data,
      date: result.data.date.toISOString().split('T')[0],
      checkInTime: result.data.checkInTime?.toISOString(),
      checkOutTime: result.data.checkOutTime?.toISOString(),
      scheduledStartTime: result.data.scheduledStartTime?.toISOString(),
      scheduledEndTime: result.data.scheduledEndTime?.toISOString(),
      breakStartTime: result.data.breakStartTime?.toISOString(),
      breakEndTime: result.data.breakEndTime?.toISOString(),
      createdBy: req.user!.id,
      updatedBy: req.user!.id
    };

    const [attendance] = await db.insert(attendances)
      .values(insertData)
      .returning();

    results.push(attendance);
  }

  log.info('Bulk attendance processed', { success: results.length, errors: errors.length });

  res.json({
    success: true,
    data: { created: results, errors },
    requestId
  });
}));

router.get('/summary/:employeeId', requirePermission('attendance:read'), asyncHandler(async (req, res) => {
  const requestId = req.headers['x-request-id'] as string;
  const log = logger.child({ requestId });

  const { startDate, endDate } = req.query;
  if (!startDate || !endDate) {
    throw new ValidationError('startDate and endDate are required');
  }

  const summary = await db.select({
    totalDays: count(),
    presentDays: sql<number>`COUNT(*) FILTER (WHERE ${attendances.status} = 'present')`.as('present_days'),
    absentDays: sql<number>`COUNT(*) FILTER (WHERE ${attendances.status} = 'absent')`.as('absent_days'),
    lateDays: sql<number>`COUNT(*) FILTER (WHERE ${attendances.status} = 'late')`.as('late_days'),
    overtimeMinutes: sql<number>`SUM(${attendances.overtimeMinutes})`.as('overtime_minutes'),
    lateMinutes: sql<number>`SUM(${attendances.lateMinutes})`.as('late_minutes'),
    earlyDepartureMinutes: sql<number>`SUM(${attendances.earlyDepartureMinutes})`.as('early_departure_minutes')
  })
  .from(attendances)
  .where(and(
    eq(attendances.employeeId, req.params.employeeId),
    gte(attendances.date, startDate as string),
    lte(attendances.date, endDate as string)
  ));

  log.info('Attendance summary fetched', { employeeId: req.params.employeeId });

  res.json({
    success: true,
    data: summary[0],
    requestId
  });
}));

router.post('/:id/correction-requests', requirePermission('attendance:correction:write'), asyncHandler(async (req, res) => {
  const requestId = req.headers['x-request-id'] as string;
  const log = logger.child({ requestId });

  const { requestedCheckInTime, requestedCheckOutTime, requestedStatus, reason } = req.body;
  if (!reason || typeof reason !== 'string' || reason.trim().length === 0) {
    throw new ValidationError('Correction reason is required');
  }

  const [attendance] = await db.select().from(attendances).where(eq(attendances.id, req.params.id)).limit(1);
  if (!attendance) {
    throw new NotFoundError('Attendance record', req.params.id);
  }

  const [employee] = await db.select({ userId: employees.userId }).from(employees).where(eq(employees.id, attendance.employeeId)).limit(1);
  if (req.user?.role === UserRole.EMPLOYEE && employee?.userId !== req.user.id) {
    throw new ValidationError('You can only request corrections for your own attendance');
  }

  const [correction] = await db.insert(attendanceCorrectionRequests).values({
    attendanceId: attendance.id,
    employeeId: attendance.employeeId,
    requestedBy: req.user!.id,
    originalCheckInTime: attendance.checkInTime,
    originalCheckOutTime: attendance.checkOutTime,
    requestedCheckInTime: requestedCheckInTime ? new Date(requestedCheckInTime) : null,
    requestedCheckOutTime: requestedCheckOutTime ? new Date(requestedCheckOutTime) : null,
    originalStatus: attendance.status,
    requestedStatus: requestedStatus ?? null,
    reason: reason.trim(),
    status: 'pending'
  }).returning();

  log.info('Attendance correction requested', { correctionId: correction.id, attendanceId: attendance.id });

  res.status(201).json({ success: true, data: correction, requestId });
}));

router.get('/correction-requests', requirePermission('attendance:read'), asyncHandler(async (req, res) => {
  const requestId = req.headers['x-request-id'] as string;
  const log = logger.child({ requestId });

  const { status, employeeId } = req.query;
  const conditions = [];
  if (status) conditions.push(eq(attendanceCorrectionRequests.status, status as string));
  if (employeeId) conditions.push(eq(attendanceCorrectionRequests.employeeId, employeeId as string));

  let query = db.select().from(attendanceCorrectionRequests);
  if (conditions.length > 0) {
    query = query.where(and(...conditions)) as typeof query;
  }
  const items = await query.orderBy(desc(attendanceCorrectionRequests.createdAt));

  log.info('Attendance correction requests fetched', { count: items.length });

  res.json({ success: true, data: items, requestId });
}));

router.post('/correction-requests/:id/review', requirePermission('attendance:write'), asyncHandler(async (req, res) => {
  const requestId = req.headers['x-request-id'] as string;
  const log = logger.child({ requestId });

  const { decision, comment } = req.body;
  if (decision !== 'approve' && decision !== 'reject') {
    throw new ValidationError('Decision must be "approve" or "reject"');
  }

  const result = await db.transaction(async (tx) => {
    const [correction] = await tx.select().from(attendanceCorrectionRequests).where(eq(attendanceCorrectionRequests.id, req.params.id)).limit(1);
    if (!correction) {
      throw new NotFoundError('Correction request', req.params.id);
    }
    if (correction.status !== 'pending') {
      throw new ValidationError('Correction request has already been reviewed');
    }

    if (decision === 'approve') {
      const updateData: Record<string, unknown> = { updatedAt: new Date() };
      if (correction.requestedCheckInTime !== null) updateData.checkInTime = correction.requestedCheckInTime;
      if (correction.requestedCheckOutTime !== null) updateData.checkOutTime = correction.requestedCheckOutTime;
      if (correction.requestedStatus !== null) updateData.status = correction.requestedStatus;
      updateData.approvedBy = req.user!.id;
      updateData.approvedAt = new Date();
      await tx.update(attendances).set(updateData).where(eq(attendances.id, correction.attendanceId));

      await tx.insert(auditLogs).values({
        entityType: 'attendance',
        entityId: correction.attendanceId,
        action: 'update',
        performedBy: req.user!.id,
        oldValues: { checkInTime: correction.originalCheckInTime, checkOutTime: correction.originalCheckOutTime, status: correction.originalStatus },
        newValues: { checkInTime: correction.requestedCheckInTime, checkOutTime: correction.requestedCheckOutTime, status: correction.requestedStatus },
        requestId
      });
    }

    const [reviewed] = await tx.update(attendanceCorrectionRequests)
      .set({
        status: decision === 'approve' ? 'approved' : 'rejected',
        reviewedBy: req.user!.id,
        reviewedAt: new Date(),
        reviewComment: comment ?? null,
        updatedAt: new Date()
      })
      .where(eq(attendanceCorrectionRequests.id, req.params.id))
      .returning();
    return reviewed;
  });

  log.info('Attendance correction reviewed', { correctionId: req.params.id, decision });

  res.json({ success: true, data: result, requestId });
}));

export default router;