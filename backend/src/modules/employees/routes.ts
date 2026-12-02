import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler, ValidationError, NotFoundError, ConflictError } from '../../middleware/errorHandler';
import { authMiddleware } from '../../middleware/auth';
import { requirePermission, requireRole } from '../../middleware/rbac';
import { db } from '../../db';
import { employees, users, departments, positions } from '../../db/schema';
import { eq, and, ilike, or, desc, asc, count, sql } from 'drizzle-orm';
import { createEmployeeSchema, updateEmployeeSchema, paginationParamsSchema } from '@peoplecore/shared';
import { generateEmployeeNumber } from '@peoplecore/shared';
import { logger } from '../../utils/logger';

const router = Router();

router.use(authMiddleware);

router.get('/', requirePermission('employees:read'), asyncHandler(async (req, res) => {
  const requestId = req.headers['x-request-id'] as string;
  const log = logger.child({ requestId });

  const pagination = paginationParamsSchema.parse(req.query);
  const { page, limit, sortBy, sortOrder } = pagination;
  const { search, departmentId, status, managerId } = req.query;

  let query = db.select({
    id: employees.id,
    employeeNumber: employees.employeeNumber,
    firstName: users.firstName,
    lastName: users.lastName,
    email: users.email,
    phone: users.phone,
    department: departments.name,
    departmentId: departments.id,
    position: positions.title,
    positionId: positions.id,
    hireDate: employees.hireDate,
    employmentStatus: employees.employmentStatus,
    salary: employees.salary,
    currency: employees.currency,
    managerId: employees.managerId
  })
  .from(employees)
  .innerJoin(users, eq(employees.userId, users.id))
  .leftJoin(departments, eq(employees.departmentId, departments.id))
  .leftJoin(positions, eq(employees.positionId, positions.id));

  const conditions = [];

  if (search) {
    conditions.push(or(
      ilike(users.firstName, `%${search}%`),
      ilike(users.lastName, `%${search}%`),
      ilike(users.email, `%${search}%`),
      ilike(employees.employeeNumber, `%${search}%`)
    ));
  }

  if (departmentId) {
    conditions.push(eq(employees.departmentId, departmentId as string));
  }

  if (status) {
    conditions.push(eq(employees.employmentStatus, status as string));
  }

  if (managerId) {
    conditions.push(eq(employees.managerId, managerId as string));
  }

  if (conditions.length > 0) {
    query = query.where(and(...conditions));
  }

  const sortColumn = sortBy ? employees[sortBy as keyof typeof employees] : employees.createdAt;
  query = query.orderBy(sortOrder === 'asc' ? asc(sortColumn) : desc(sortColumn));

  const totalQuery = db.select({ count: count() }).from(employees)
    .innerJoin(users, eq(employees.userId, users.id))
    .leftJoin(departments, eq(employees.departmentId, departments.id))
    .leftJoin(positions, eq(employees.positionId, positions.id));
  if (conditions.length > 0) {
    totalQuery.where(and(...conditions));
  }

  const [items, [{ count: total }]] = await Promise.all([
    query.limit(limit).offset((page - 1) * limit),
    totalQuery
  ]);

  log.info('Employees fetched', { count: items.length, total, page, limit });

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

router.get('/:id', requirePermission('employees:read'), asyncHandler(async (req, res) => {
  const requestId = req.headers['x-request-id'] as string;
  const log = logger.child({ requestId });

  const [employee] = await db.select({
    id: employees.id,
    employeeNumber: employees.employeeNumber,
    userId: employees.userId,
    firstName: users.firstName,
    lastName: users.lastName,
    email: users.email,
    phone: users.phone,
    avatarUrl: users.avatarUrl,
    department: departments.name,
    departmentId: departments.id,
    position: positions.title,
    positionId: positions.id,
    hireDate: employees.hireDate,
    terminationDate: employees.terminationDate,
    employmentStatus: employees.employmentStatus,
    salary: employees.salary,
    currency: employees.currency,
    payFrequency: employees.payFrequency,
    managerId: employees.managerId,
    createdAt: employees.createdAt,
    updatedAt: employees.updatedAt
  })
  .from(employees)
  .innerJoin(users, eq(employees.userId, users.id))
  .leftJoin(departments, eq(employees.departmentId, departments.id))
  .leftJoin(positions, eq(employees.positionId, positions.id))
  .where(eq(employees.id, req.params.id))
  .limit(1);

  if (!employee) {
    throw new NotFoundError('Employee', req.params.id);
  }

  log.info('Employee fetched', { employeeId: req.params.id });

  res.json({
    success: true,
    data: employee,
    requestId
  });
}));

router.post('/', requirePermission('employees:write'), requireRole('hr_officer', 'administrator'), asyncHandler(async (req, res) => {
  const requestId = req.headers['x-request-id'] as string;
  const idempotencyKey = req.headers['Idempotency-Key'] as string | undefined;
  const log = logger.child({ requestId, idempotencyKey });

  // Log the idempotency key for observability
  if (idempotencyKey) {
    log.info('Idempotency key received for employee creation');
  }

  const result = createEmployeeSchema.safeParse(req.body);
  if (!result.success) {
    throw new ValidationError('Invalid employee data', result.error.flatten().fieldErrors);
  }

  const data = result.data;

  const [existingUser] = await db.select().from(users).where(eq(users.id, data.userId)).limit(1);
  if (!existingUser) {
    throw new ValidationError('User not found');
  }

  // Idempotency check: if an employee already exists for this user, return the existing record
  const [existingEmployee] = await db.select().from(employees).where(eq(employees.userId, data.userId)).limit(1);
  if (existingEmployee) {
    if (idempotencyKey) {
      log.info('Idempotency hit: returning existing employee', { employeeId: existingEmployee.id });
    }
    return res.json({
      success: true,
      data: existingEmployee,
      requestId
    });
  }

  const employeeNumber = generateEmployeeNumber();

  const [employee] = await db.insert(employees).values({
    ...data,
    employeeNumber,
    createdBy: req.user!.id,
    updatedBy: req.user!.id
  }).returning();

  log.info('Employee created', { employeeId: employee.id, employeeNumber });

  res.status(201).json({
    success: true,
    data: employee,
    requestId
  });
}));

router.patch('/:id', requirePermission('employees:write'), requireRole('hr_officer', 'administrator'), asyncHandler(async (req, res) => {
  const requestId = req.headers['x-request-id'] as string;
  const log = logger.child({ requestId });

  const result = updateEmployeeSchema.safeParse(req.body);
  if (!result.success) {
    throw new ValidationError('Invalid employee data', result.error.flatten().fieldErrors);
  }

  const [existing] = await db.select().from(employees).where(eq(employees.id, req.params.id)).limit(1);
  if (!existing) {
    throw new NotFoundError('Employee', req.params.id);
  }

  const [employee] = await db.update(employees)
    .set({ ...result.data, updatedBy: req.user!.id, updatedAt: new Date() })
    .where(eq(employees.id, req.params.id))
    .returning();

  log.info('Employee updated', { employeeId: req.params.id });

  res.json({
    success: true,
    data: employee,
    requestId
  });
}));

router.delete('/:id', requirePermission('employees:delete'), requireRole('administrator'), asyncHandler(async (req, res) => {
  const requestId = req.headers['x-request-id'] as string;
  const log = logger.child({ requestId });

  const [existing] = await db.select().from(employees).where(eq(employees.id, req.params.id)).limit(1);
  if (!existing) {
    throw new NotFoundError('Employee', req.params.id);
  }

  await db.update(employees)
    .set({ employmentStatus: 'terminated', terminationDate: new Date(), updatedBy: req.user!.id, updatedAt: new Date() })
    .where(eq(employees.id, req.params.id));

  log.info('Employee terminated', { employeeId: req.params.id });

  res.json({
    success: true,
    data: { message: 'Employee terminated successfully' },
    requestId
  });
}));

router.get('/:id/subordinates', requirePermission('employees:read'), asyncHandler(async (req, res) => {
  const requestId = req.headers['x-request-id'] as string;
  const log = logger.child({ requestId });

  const subordinates = await db.select({
    id: employees.id,
    employeeNumber: employees.employeeNumber,
    firstName: users.firstName,
    lastName: users.lastName,
    email: users.email,
    position: positions.title,
    hireDate: employees.hireDate,
    employmentStatus: employees.employmentStatus
  })
  .from(employees)
  .innerJoin(users, eq(employees.userId, users.id))
  .leftJoin(positions, eq(employees.positionId, positions.id))
  .where(eq(employees.managerId, req.params.id));

  log.info('Subordinates fetched', { managerId: req.params.id, count: subordinates.length });

  res.json({
    success: true,
    data: subordinates,
    requestId
  });
}));

export default router;