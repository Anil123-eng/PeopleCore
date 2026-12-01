import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler, ValidationError, NotFoundError } from '../../middleware/errorHandler';
import { authMiddleware } from '../../middleware/auth';
import { requirePermission, requireRole } from '../../middleware/rbac';
import { db } from '../../db';
import { 
  payrollPeriods, 
  payrollRuns, 
  payslips, 
  salaryStructures, 
  payComponents,
  salaryComponents,
  employees,
  users
} from '../../db/schema';
import { eq, and, ilike, or, desc, asc, count, gte, lte, sql } from 'drizzle-orm';
import { createPayrollPeriodSchema, updatePayrollPeriodSchema, createPayrollRunSchema, paginationParamsSchema } from '@peoplecore/shared';
import { generatePayrollRunNumber } from '@peoplecore/shared';
import { logger } from '../../utils/logger';

const router = Router();

router.use(authMiddleware);

router.get('/periods', requirePermission('payroll:read'), asyncHandler(async (req, res) => {
  const requestId = req.headers['x-request-id'] as string;
  const log = logger.child({ requestId });

  const pagination = paginationParamsSchema.parse(req.query);
  const { page, limit, sortBy, sortOrder } = pagination;
  const { status, startDate, endDate } = req.query;

  let query = db.select({
    id: payrollPeriods.id,
    name: payrollPeriods.name,
    code: payrollPeriods.code,
    startDate: payrollPeriods.startDate,
    endDate: payrollPeriods.endDate,
    payDate: payrollPeriods.payDate,
    frequency: payrollPeriods.frequency,
    status: payrollPeriods.status,
    isLocked: payrollPeriods.isLocked,
    processedAt: payrollPeriods.processedAt,
    processedBy: payrollPeriods.processedBy,
    runCount: sql<number>`(
      SELECT COUNT(*) FROM ${payrollRuns} WHERE ${payrollRuns.payrollPeriodId} = ${payrollPeriods.id}
    )`.as('run_count'),
    createdAt: payrollPeriods.createdAt,
    updatedAt: payrollPeriods.updatedAt
  })
  .from(payrollPeriods);

  const conditions = [];

  if (status) {
    conditions.push(eq(payrollPeriods.status, status as string));
  }

  if (startDate) {
    conditions.push(gte(payrollPeriods.startDate, startDate as string));
  }

  if (endDate) {
    conditions.push(lte(payrollPeriods.endDate, endDate as string));
  }

  if (conditions.length > 0) {
    query = query.where(and(...conditions));
  }

  const sortColumn = sortBy ? payrollPeriods[sortBy as keyof typeof payrollPeriods] : payrollPeriods.startDate;
  query = query.orderBy(sortOrder === 'asc' ? asc(sortColumn) : desc(sortColumn));

  const totalQuery = db.select({ count: count() }).from(payrollPeriods);
  if (conditions.length > 0) {
    totalQuery.where(and(...conditions));
  }

  const [items, [{ count: total }]] = await Promise.all([
    query.limit(limit).offset((page - 1) * limit),
    totalQuery
  ]);

  log.info('Payroll periods fetched', { count: items.length, total, page, limit });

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

router.get('/periods/:id', requirePermission('payroll:read'), asyncHandler(async (req, res) => {
  const requestId = req.headers['x-request-id'] as string;
  const log = logger.child({ requestId });

  const [period] = await db.select().from(payrollPeriods).where(eq(payrollPeriods.id, req.params.id)).limit(1);
  if (!period) {
    throw new NotFoundError('Payroll period', req.params.id);
  }

  log.info('Payroll period fetched', { periodId: req.params.id });

  res.json({
    success: true,
    data: period,
    requestId
  });
}));

router.post('/periods', requirePermission('payroll:write'), requireRole('payroll_specialist', 'administrator'), asyncHandler(async (req, res) => {
  const requestId = req.headers['x-request-id'] as string;
  const log = logger.child({ requestId });

  const result = createPayrollPeriodSchema.safeParse(req.body);
  if (!result.success) {
    throw new ValidationError('Invalid payroll period data', result.error.flatten().fieldErrors);
  }

  const [existing] = await db.select().from(payrollPeriods).where(eq(payrollPeriods.code, result.data.code)).limit(1);
  if (existing) {
    throw new ValidationError('Payroll period code already exists');
  }

  const [period] = await db.insert(payrollPeriods)
    .values({ ...result.data, createdBy: req.user!.id, updatedBy: req.user!.id })
    .returning();

  log.info('Payroll period created', { periodId: period.id });

  res.status(201).json({
    success: true,
    data: period,
    requestId
  });
}));

router.patch('/periods/:id', requirePermission('payroll:write'), requireRole('payroll_specialist', 'administrator'), asyncHandler(async (req, res) => {
  const requestId = req.headers['x-request-id'] as string;
  const log = logger.child({ requestId });

  const result = updatePayrollPeriodSchema.safeParse(req.body);
  if (!result.success) {
    throw new ValidationError('Invalid payroll period data', result.error.flatten().fieldErrors);
  }

  const [existing] = await db.select().from(payrollPeriods).where(eq(payrollPeriods.id, req.params.id)).limit(1);
  if (!existing) {
    throw new NotFoundError('Payroll period', req.params.id);
  }

  if (existing.isLocked) {
    throw new ValidationError('Cannot modify locked payroll period');
  }

  if (result.data.code) {
    const [codeExists] = await db.select()
      .from(payrollPeriods)
      .where(and(eq(payrollPeriods.code, result.data.code), sql`${payrollPeriods.id} != ${req.params.id}`))
      .limit(1);
    if (codeExists) {
      throw new ValidationError('Payroll period code already exists');
    }
  }

  const [period] = await db.update(payrollPeriods)
    .set({ ...result.data, updatedBy: req.user!.id, updatedAt: new Date() })
    .where(eq(payrollPeriods.id, req.params.id))
    .returning();

  log.info('Payroll period updated', { periodId: req.params.id });

  res.json({
    success: true,
    data: period,
    requestId
  });
}));

router.post('/periods/:id/lock', requirePermission('payroll:write'), requireRole('payroll_specialist', 'administrator'), asyncHandler(async (req, res) => {
  const requestId = req.headers['x-request-id'] as string;
  const log = logger.child({ requestId });

  const [existing] = await db.select().from(payrollPeriods).where(eq(payrollPeriods.id, req.params.id)).limit(1);
  if (!existing) {
    throw new NotFoundError('Payroll period', req.params.id);
  }

  const [period] = await db.update(payrollPeriods)
    .set({ isLocked: true, updatedBy: req.user!.id, updatedAt: new Date() })
    .where(eq(payrollPeriods.id, req.params.id))
    .returning();

  log.info('Payroll period locked', { periodId: req.params.id });

  res.json({
    success: true,
    data: period,
    requestId
  });
}));

router.post('/runs', requirePermission('payroll:write'), requireRole('payroll_specialist', 'administrator'), asyncHandler(async (req, res) => {
  const requestId = req.headers['x-request-id'] as string;
  const log = logger.child({ requestId });

  const result = createPayrollRunSchema.safeParse(req.body);
  if (!result.success) {
    throw new ValidationError('Invalid payroll run data', result.error.flatten().fieldErrors);
  }

  const { payrollPeriodId, employeeId } = result.data;

  const [period] = await db.select().from(payrollPeriods).where(eq(payrollPeriods.id, payrollPeriodId)).limit(1);
  if (!period) {
    throw new NotFoundError('Payroll period', payrollPeriodId);
  }

  if (period.isLocked) {
    throw new ValidationError('Cannot run payroll for locked period');
  }

  const [employee] = await db.select().from(employees).where(eq(employees.id, employeeId)).limit(1);
  if (!employee) {
    throw new NotFoundError('Employee', employeeId);
  }

  const [existingRun] = await db.select()
    .from(payrollRuns)
    .where(and(eq(payrollRuns.payrollPeriodId, payrollPeriodId), eq(payrollRuns.employeeId, employeeId)))
    .limit(1);

  if (existingRun) {
    throw new ValidationError('Payroll run already exists for this employee and period');
  }

  const [salaryStructure] = await db.select()
    .from(salaryStructures)
    .where(and(
      eq(salaryStructures.employeeId, employeeId),
      lte(salaryStructures.effectiveDate, period.endDate),
      or(
        sql`${salaryStructures.endDate} IS NULL`,
        gte(salaryStructures.endDate, period.startDate)
      )
    ))
    .orderBy(desc(salaryStructures.effectiveDate))
    .limit(1);

  if (!salaryStructure) {
    throw new ValidationError('No active salary structure found for employee');
  }

  const components = await db.select({
    payComponentId: salaryComponents.payComponentId,
    code: payComponents.code,
    name: payComponents.name,
    type: payComponents.type,
    amount: salaryComponents.amount,
    isTaxable: payComponents.isTaxable
  })
  .from(salaryComponents)
  .innerJoin(payComponents, eq(salaryComponents.payComponentId, payComponents.id))
  .where(eq(salaryComponents.salaryStructureId, salaryStructure.id));

  const componentArray = components.map(c => ({
    payComponentId: c.payComponentId,
    code: c.code,
    name: c.name,
    type: c.type,
    amount: Number(c.amount),
    isTaxable: c.isTaxable
  }));

  const grossPay = componentArray
    .filter(c => c.type === 'earning')
    .reduce((sum, c) => sum + c.amount, 0);
  
  const totalDeductions = componentArray
    .filter(c => c.type === 'deduction' || c.type === 'tax')
    .reduce((sum, c) => sum + c.amount, 0);

  const netPay = grossPay - totalDeductions;

  const [payrollRun] = await db.insert(payrollRuns)
    .values({
      payrollPeriodId,
      employeeId,
      status: 'calculated',
      grossPay: grossPay.toString(),
      totalDeductions: totalDeductions.toString(),
      netPay: netPay.toString(),
      components: componentArray,
      calculatedAt: new Date(),
      createdBy: req.user!.id,
      updatedBy: req.user!.id
    })
    .returning();

  log.info('Payroll run calculated', { runId: payrollRun.id });

  res.status(201).json({
    success: true,
    data: payrollRun,
    requestId
  });
}));

router.get('/runs', requirePermission('payroll:read'), asyncHandler(async (req, res) => {
  const requestId = req.headers['x-request-id'] as string;
  const log = logger.child({ requestId });

  const pagination = paginationParamsSchema.parse(req.query);
  const { page, limit, sortBy, sortOrder } = pagination;
  const { payrollPeriodId, employeeId, status } = req.query;

  let query = db.select({
    id: payrollRuns.id,
    payrollPeriodId: payrollRuns.payrollPeriodId,
    periodName: payrollPeriods.name,
    employeeId: payrollRuns.employeeId,
    employeeNumber: employees.employeeNumber,
    firstName: users.firstName,
    lastName: users.lastName,
    status: payrollRuns.status,
    grossPay: payrollRuns.grossPay,
    totalDeductions: payrollRuns.totalDeductions,
    netPay: payrollRuns.netPay,
    calculatedAt: payrollRuns.calculatedAt,
    approvedBy: payrollRuns.approvedBy,
    approvedAt: payrollRuns.approvedAt,
    paidAt: payrollRuns.paidAt,
    bankReference: payrollRuns.bankReference,
    createdAt: payrollRuns.createdAt,
    updatedAt: payrollRuns.updatedAt
  })
  .from(payrollRuns)
  .innerJoin(payrollPeriods, eq(payrollRuns.payrollPeriodId, payrollPeriods.id))
  .innerJoin(employees, eq(payrollRuns.employeeId, employees.id))
  .innerJoin(users, eq(employees.userId, users.id));

  const conditions = [];

  if (payrollPeriodId) {
    conditions.push(eq(payrollRuns.payrollPeriodId, payrollPeriodId as string));
  }

  if (employeeId) {
    conditions.push(eq(payrollRuns.employeeId, employeeId as string));
  } else if (req.user?.role === 'employee') {
    const [emp] = await db.select({ id: employees.id }).from(employees).where(eq(employees.userId, req.user.id)).limit(1);
    if (emp) {
      conditions.push(eq(payrollRuns.employeeId, emp.id));
    }
  }

  if (status) {
    conditions.push(eq(payrollRuns.status, status as string));
  }

  if (conditions.length > 0) {
    query = query.where(and(...conditions));
  }

  const sortColumn = sortBy ? payrollRuns[sortBy as keyof typeof payrollRuns] : payrollRuns.createdAt;
  query = query.orderBy(sortOrder === 'asc' ? asc(sortColumn) : desc(sortColumn));

  const totalQuery = db.select({ count: count() }).from(payrollRuns);
  if (conditions.length > 0) {
    totalQuery.where(and(...conditions));
  }

  const [items, [{ count: total }]] = await Promise.all([
    query.limit(limit).offset((page - 1) * limit),
    totalQuery
  ]);

  log.info('Payroll runs fetched', { count: items.length, total, page, limit });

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

router.get('/runs/:id', requirePermission('payroll:read'), asyncHandler(async (req, res) => {
  const requestId = req.headers['x-request-id'] as string;
  const log = logger.child({ requestId });

  const [run] = await db.select({
    id: payrollRuns.id,
    payrollPeriodId: payrollRuns.payrollPeriodId,
    periodName: payrollPeriods.name,
    periodStartDate: payrollPeriods.startDate,
    periodEndDate: payrollPeriods.endDate,
    payDate: payrollPeriods.payDate,
    employeeId: payrollRuns.employeeId,
    employeeNumber: employees.employeeNumber,
    firstName: users.firstName,
    lastName: users.lastName,
    email: users.email,
    status: payrollRuns.status,
    grossPay: payrollRuns.grossPay,
    totalDeductions: payrollRuns.totalDeductions,
    netPay: payrollRuns.netPay,
    components: payrollRuns.components,
    calculatedAt: payrollRuns.calculatedAt,
    approvedBy: payrollRuns.approvedBy,
    approvedAt: payrollRuns.approvedAt,
    paidAt: payrollRuns.paidAt,
    paidBy: payrollRuns.paidBy,
    bankReference: payrollRuns.bankReference,
    notes: payrollRuns.notes,
    createdAt: payrollRuns.createdAt,
    updatedAt: payrollRuns.updatedAt
  })
  .from(payrollRuns)
  .innerJoin(payrollPeriods, eq(payrollRuns.payrollPeriodId, payrollPeriods.id))
  .innerJoin(employees, eq(payrollRuns.employeeId, employees.id))
  .innerJoin(users, eq(employees.userId, users.id))
  .where(eq(payrollRuns.id, req.params.id))
  .limit(1);

  if (!run) {
    throw new NotFoundError('Payroll run', req.params.id);
  }

  log.info('Payroll run fetched', { runId: req.params.id });

  res.json({
    success: true,
    data: run,
    requestId
  });
}));

router.patch('/runs/:id/approve', requirePermission('payroll:approve'), requireRole('payroll_specialist', 'administrator'), asyncHandler(async (req, res) => {
  const requestId = req.headers['x-request-id'] as string;
  const log = logger.child({ requestId });

  const [existing] = await db.select().from(payrollRuns).where(eq(payrollRuns.id, req.params.id)).limit(1);
  if (!existing) {
    throw new NotFoundError('Payroll run', req.params.id);
  }

  if (existing.status !== 'calculated') {
    throw new ValidationError('Only calculated payroll runs can be approved');
  }

  const [run] = await db.update(payrollRuns)
    .set({ 
      status: 'approved', 
      approvedBy: req.user!.id, 
      approvedAt: new Date(),
      updatedBy: req.user!.id,
      updatedAt: new Date()
    })
    .where(eq(payrollRuns.id, req.params.id))
    .returning();

  log.info('Payroll run approved', { runId: req.params.id });

  res.json({
    success: true,
    data: run,
    requestId
  });
}));

router.patch('/runs/:id/pay', requirePermission('payroll:write'), requireRole('payroll_specialist', 'administrator'), asyncHandler(async (req, res) => {
  const requestId = req.headers['x-request-id'] as string;
  const log = logger.child({ requestId });

  const { bankReference, notes } = req.body;

  const [existing] = await db.select().from(payrollRuns).where(eq(payrollRuns.id, req.params.id)).limit(1);
  if (!existing) {
    throw new NotFoundError('Payroll run', req.params.id);
  }

  if (existing.status !== 'approved') {
    throw new ValidationError('Only approved payroll runs can be marked as paid');
  }

  const [run] = await db.update(payrollRuns)
    .set({ 
      status: 'paid', 
      paidBy: req.user!.id, 
      paidAt: new Date(),
      bankReference,
      notes,
      updatedBy: req.user!.id,
      updatedAt: new Date()
    })
    .where(eq(payrollRuns.id, req.params.id))
    .returning();

  log.info('Payroll run marked as paid', { runId: req.params.id });

  res.json({
    success: true,
    data: run,
    requestId
  });
}));

router.post('/runs/:id/payslip', requirePermission('payroll:write'), requireRole('payroll_specialist', 'administrator'), asyncHandler(async (req, res) => {
  const requestId = req.headers['x-request-id'] as string;
  const log = logger.child({ requestId });

  const [run] = await db.select().from(payrollRuns).where(eq(payrollRuns.id, req.params.id)).limit(1);
  if (!run) {
    throw new NotFoundError('Payroll run', req.params.id);
  }

  if (run.status !== 'approved' && run.status !== 'paid') {
    throw new ValidationError('Payslip can only be generated for approved or paid payroll runs');
  }

  const [existingPayslip] = await db.select().from(payslips).where(eq(payslips.payrollRunId, req.params.id)).limit(1);
  if (existingPayslip) {
    throw new ValidationError('Payslip already exists for this payroll run');
  }

  const [period] = await db.select().from(payrollPeriods).where(eq(payrollPeriods.id, run.payrollPeriodId)).limit(1);
  const [employee] = await db.select().from(employees).where(eq(employees.id, run.employeeId)).limit(1);

  const ytdRuns = await db.select({
    grossPay: payrollRuns.grossPay,
    totalDeductions: payrollRuns.totalDeductions,
    netPay: payrollRuns.netPay
  })
  .from(payrollRuns)
  .innerJoin(payrollPeriods, eq(payrollRuns.payrollPeriodId, payrollPeriods.id))
  .where(and(
    eq(payrollRuns.employeeId, run.employeeId),
    eq(payrollRuns.status, 'paid'),
    lte(payrollPeriods.endDate, period!.endDate)
  ));

  const ytdGross = ytdRuns.reduce((sum, r) => sum + Number(r.grossPay), 0);
  const ytdDeductions = ytdRuns.reduce((sum, r) => sum + Number(r.totalDeductions), 0);
  const ytdNet = ytdRuns.reduce((sum, r) => sum + Number(r.netPay), 0);

  const documentNumber = generatePayrollRunNumber('PS');

  const [payslip] = await db.insert(payslips)
    .values({
      payrollRunId: run.id,
      employeeId: run.employeeId,
      payrollPeriodId: run.payrollPeriodId,
      documentNumber,
      grossPay: run.grossPay,
      totalDeductions: run.totalDeductions,
      netPay: run.netPay,
      components: run.components,
      ytdGross: ytdGross.toString(),
      ytdDeductions: ytdDeductions.toString(),
      ytdNet: ytdNet.toString(),
      generatedBy: req.user!.id,
      createdBy: req.user!.id,
      updatedBy: req.user!.id
    })
    .returning();

  log.info('Payslip generated', { payslipId: payslip.id, documentNumber });

  res.status(201).json({
    success: true,
    data: payslip,
    requestId
  });
}));

router.get('/payslips', requirePermission('payroll:read'), asyncHandler(async (req, res) => {
  const requestId = req.headers['x-request-id'] as string;
  const log = logger.child({ requestId });

  const pagination = paginationParamsSchema.parse(req.query);
  const { page, limit, sortBy, sortOrder } = pagination;
  const { employeeId, payrollPeriodId } = req.query;

  let query = db.select({
    id: payslips.id,
    documentNumber: payslips.documentNumber,
    payrollRunId: payslips.payrollRunId,
    employeeId: payslips.employeeId,
    employeeNumber: employees.employeeNumber,
    firstName: users.firstName,
    lastName: users.lastName,
    payrollPeriodId: payslips.payrollPeriodId,
    periodName: payrollPeriods.name,
    grossPay: payslips.grossPay,
    totalDeductions: payslips.totalDeductions,
    netPay: payslips.netPay,
    ytdGross: payslips.ytdGross,
    ytdDeductions: payslips.ytdDeductions,
    ytdNet: payslips.ytdNet,
    generatedAt: payslips.generatedAt,
    downloadUrl: payslips.downloadUrl,
    createdAt: payslips.createdAt
  })
  .from(payslips)
  .innerJoin(employees, eq(payslips.employeeId, employees.id))
  .innerJoin(users, eq(employees.userId, users.id))
  .innerJoin(payrollPeriods, eq(payslips.payrollPeriodId, payrollPeriods.id));

  const conditions = [];

  if (employeeId) {
    conditions.push(eq(payslips.employeeId, employeeId as string));
  } else if (req.user?.role === 'employee') {
    const [emp] = await db.select({ id: employees.id }).from(employees).where(eq(employees.userId, req.user.id)).limit(1);
    if (emp) {
      conditions.push(eq(payslips.employeeId, emp.id));
    }
  }

  if (payrollPeriodId) {
    conditions.push(eq(payslips.payrollPeriodId, payrollPeriodId as string));
  }

  if (conditions.length > 0) {
    query = query.where(and(...conditions));
  }

  const sortColumn = sortBy ? payslips[sortBy as keyof typeof payslips] : payslips.generatedAt;
  query = query.orderBy(sortOrder === 'asc' ? asc(sortColumn) : desc(sortColumn));

  const totalQuery = db.select({ count: count() }).from(payslips);
  if (conditions.length > 0) {
    totalQuery.where(and(...conditions));
  }

  const [items, [{ count: total }]] = await Promise.all([
    query.limit(limit).offset((page - 1) * limit),
    totalQuery
  ]);

  log.info('Payslips fetched', { count: items.length, total, page, limit });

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

router.get('/components', requirePermission('payroll:read'), asyncHandler(async (req, res) => {
  const requestId = req.headers['x-request-id'] as string;
  const log = logger.child({ requestId });

  const components = await db.select().from(payComponents).where(eq(payComponents.isActive, true)).orderBy(payComponents.displayOrder);

  log.info('Pay components fetched', { count: components.length });

  res.json({
    success: true,
    data: components,
    requestId
  });
}));

export default router;