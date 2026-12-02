import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler, ValidationError, NotFoundError, ConflictError } from '../../middleware/errorHandler';
import { authMiddleware } from '../../middleware/auth';
import { requirePermission, requireRole } from '../../middleware/rbac';
import { db } from '../../db';
import { departments, users, employees } from '../../db/schema';
import { eq, and, ilike, or, desc, asc, count, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { createDepartmentSchema, updateDepartmentSchema, paginationParamsSchema } from '@peoplecore/shared';
import { logger } from '../../utils/logger';

const router = Router();
const parentDepartment = alias(departments, 'parent');
const departmentHead = alias(users, 'head');

router.use(authMiddleware);

router.get('/', requirePermission('departments:read'), asyncHandler(async (req, res) => {
  const requestId = req.headers['x-request-id'] as string;
  const log = logger.child({ requestId });

  const pagination = paginationParamsSchema.parse(req.query);
  const { page, limit, sortBy, sortOrder } = pagination;
  const { search, type, isActive, parentId } = req.query;

  let query = db.select({
    id: departments.id,
    name: departments.name,
    code: departments.code,
    description: departments.description,
    type: departments.type,
    isActive: departments.isActive,
    budget: departments.budget,
    parentId: departments.parentId,
    parentName: sql<string>`parent.name`.as('parent_name'),
    headId: departments.headId,
    headName: sql<string>`head.first_name || ' ' || head.last_name`.as('head_name'),
    employeeCount: sql<number>`(
      SELECT COUNT(*) FROM ${employees} WHERE ${employees.departmentId} = ${departments.id}
    )`.as('employee_count'),
    createdAt: departments.createdAt,
    updatedAt: departments.updatedAt
  })
  .from(departments)
  .leftJoin(parentDepartment, eq(departments.parentId, parentDepartment.id))
  .leftJoin(departmentHead, eq(departments.headId, departmentHead.id));

  const conditions = [];

  if (search) {
    conditions.push(or(
      ilike(departments.name, `%${search}%`),
      ilike(departments.code, `%${search}%`)
    ));
  }

  if (type) {
    conditions.push(eq(departments.type, type as string));
  }

  if (isActive !== undefined) {
    conditions.push(eq(departments.isActive, isActive === 'true'));
  }

  if (parentId) {
    conditions.push(eq(departments.parentId, parentId as string));
  }

  if (conditions.length > 0) {
    query = query.where(and(...conditions));
  }

  const sortColumn = sortBy ? departments[sortBy as keyof typeof departments] : departments.createdAt;
  query = query.orderBy(sortOrder === 'asc' ? asc(sortColumn) : desc(sortColumn));

  const totalQuery = db.select({ count: count() }).from(departments);
  if (conditions.length > 0) {
    totalQuery.where(and(...conditions));
  }

  const [items, [{ count: total }]] = await Promise.all([
    query.limit(limit).offset((page - 1) * limit),
    totalQuery
  ]);

  log.info('Departments fetched', { count: items.length, total, page, limit });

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

router.get('/tree', requirePermission('departments:read'), asyncHandler(async (req, res) => {
  const requestId = req.headers['x-request-id'] as string;
  const log = logger.child({ requestId });

  const allDepartments = await db.select().from(departments).where(eq(departments.isActive, true));

  const departmentMap = new Map(allDepartments.map(d => [d.id, { ...d, children: [] }]));
  const roots: typeof allDepartments = [];

  for (const dept of allDepartments) {
    const node = departmentMap.get(dept.id)!;
    if (dept.parentId && departmentMap.has(dept.parentId)) {
      departmentMap.get(dept.parentId)!.children.push(node);
    } else {
      roots.push(node);
    }
  }

  log.info('Department tree fetched', { rootCount: roots.length });

  res.json({
    success: true,
    data: roots,
    requestId
  });
}));

router.get('/:id', requirePermission('departments:read'), asyncHandler(async (req, res) => {
  const requestId = req.headers['x-request-id'] as string;
  const log = logger.child({ requestId });

  const [department] = await db.select({
    id: departments.id,
    name: departments.name,
    code: departments.code,
    description: departments.description,
    type: departments.type,
    isActive: departments.isActive,
    budget: departments.budget,
    parentId: departments.parentId,
    parentName: departments.name,
    headId: departments.headId,
    headFirstName: users.firstName,
    headLastName: users.lastName,
    headEmail: users.email,
    createdAt: departments.createdAt,
    updatedAt: departments.updatedAt
  })
  .from(departments)
  .leftJoin(users, eq(departments.headId, users.id))
  .where(eq(departments.id, req.params.id))
  .limit(1);

  if (!department) {
    throw new NotFoundError('Department', req.params.id);
  }

  log.info('Department fetched', { departmentId: req.params.id });

  res.json({
    success: true,
    data: department,
    requestId
  });
}));

router.post('/', requirePermission('departments:write'), requireRole('hr_officer', 'administrator'), asyncHandler(async (req, res) => {
  const requestId = req.headers['x-request-id'] as string;
  const log = logger.child({ requestId });

  const result = createDepartmentSchema.safeParse(req.body);
  if (!result.success) {
    throw new ValidationError('Invalid department data', result.error.flatten().fieldErrors);
  }

  const [existing] = await db.select().from(departments).where(eq(departments.code, result.data.code)).limit(1);
  if (existing) {
    throw new ConflictError('Department code already exists');
  }

  const [department] = await db.insert(departments)
    .values({ ...result.data, createdBy: req.user!.id, updatedBy: req.user!.id })
    .returning();

  log.info('Department created', { departmentId: department.id });

  res.status(201).json({
    success: true,
    data: department,
    requestId
  });
}));

router.patch('/:id', requirePermission('departments:write'), requireRole('hr_officer', 'administrator'), asyncHandler(async (req, res) => {
  const requestId = req.headers['x-request-id'] as string;
  const log = logger.child({ requestId });

  const result = updateDepartmentSchema.safeParse(req.body);
  if (!result.success) {
    throw new ValidationError('Invalid department data', result.error.flatten().fieldErrors);
  }

  const [existing] = await db.select().from(departments).where(eq(departments.id, req.params.id)).limit(1);
  if (!existing) {
    throw new NotFoundError('Department', req.params.id);
  }

  if (result.data.code) {
    const [codeExists] = await db.select()
      .from(departments)
      .where(and(eq(departments.code, result.data.code), sql`${departments.id} != ${req.params.id}`))
      .limit(1);
    if (codeExists) {
      throw new ConflictError('Department code already exists');
    }
  }

  const [department] = await db.update(departments)
    .set({ ...result.data, updatedBy: req.user!.id, updatedAt: new Date() })
    .where(eq(departments.id, req.params.id))
    .returning();

  log.info('Department updated', { departmentId: req.params.id });

  res.json({
    success: true,
    data: department,
    requestId
  });
}));

router.delete('/:id', requirePermission('departments:delete'), requireRole('administrator'), asyncHandler(async (req, res) => {
  const requestId = req.headers['x-request-id'] as string;
  const log = logger.child({ requestId });

  const [existing] = await db.select().from(departments).where(eq(departments.id, req.params.id)).limit(1);
  if (!existing) {
    throw new NotFoundError('Department', req.params.id);
  }

  const [children] = await db.select({ count: count() })
    .from(departments)
    .where(eq(departments.parentId, req.params.id));
  if (Number(children.count) > 0) {
    throw new ValidationError('Cannot delete department with sub-departments');
  }

  const [employees] = await db.select({ count: count() })
    .from(await import('../../db/schema')).then(m => m.employees)
    .where(eq(await import('../../db/schema').then(m => m.employees).departmentId, req.params.id));
  if (Number(employees.count) > 0) {
    throw new ValidationError('Cannot delete department with employees');
  }

  await db.delete(departments).where(eq(departments.id, req.params.id));

  log.info('Department deleted', { departmentId: req.params.id });

  res.json({
    success: true,
    data: { message: 'Department deleted successfully' },
    requestId
  });
}));

export default router;