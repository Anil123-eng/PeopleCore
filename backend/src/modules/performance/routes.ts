import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler, ValidationError, NotFoundError } from '../../middleware/errorHandler';
import { authMiddleware } from '../../middleware/auth';
import { requirePermission, requireRole } from '../../middleware/rbac';
import { db } from '../../db';
import { performanceReviews, employees, users } from '../../db/schema';
import { eq, and, ilike, or, desc, asc, count, gte, lte, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { createPerformanceReviewSchema, updatePerformanceReviewSchema, paginationParamsSchema } from '@peoplecore/shared';
import { logger } from '../../utils/logger';

const router = Router();
const reviewer = alias(users, 'reviewer');

router.use(authMiddleware);

router.get('/', requirePermission('performance:read'), asyncHandler(async (req, res) => {
  const requestId = req.headers['x-request-id'] as string;
  const log = logger.child({ requestId });

  const pagination = paginationParamsSchema.parse(req.query);
  const { page, limit, sortBy, sortOrder } = pagination;
  const { employeeId, reviewerId, status, periodStart, periodEnd } = req.query;

  let query = db.select({
    id: performanceReviews.id,
    employeeId: performanceReviews.employeeId,
    employeeNumber: employees.employeeNumber,
    firstName: users.firstName,
    lastName: users.lastName,
    reviewerId: performanceReviews.reviewerId,
    reviewerFirstName: sql<string>`reviewer.first_name`.as('reviewer_first_name'),
    reviewerLastName: sql<string>`reviewer.last_name`.as('reviewer_last_name'),
    periodStart: performanceReviews.periodStart,
    periodEnd: performanceReviews.periodEnd,
    status: performanceReviews.status,
    overallRating: performanceReviews.overallRating,
    submittedAt: performanceReviews.submittedAt,
    acknowledgedAt: performanceReviews.acknowledgedAt,
    completedAt: performanceReviews.completedAt,
    createdAt: performanceReviews.createdAt,
    updatedAt: performanceReviews.updatedAt
  })
  .from(performanceReviews)
  .innerJoin(employees, eq(performanceReviews.employeeId, employees.id))
  .innerJoin(users, eq(employees.userId, users.id))
  .leftJoin(reviewer, eq(performanceReviews.reviewerId, reviewer.id));

  const conditions = [];

  if (employeeId) {
    conditions.push(eq(performanceReviews.employeeId, employeeId as string));
  } else if (req.user?.role === 'employee') {
    const [emp] = await db.select({ id: employees.id }).from(employees).where(eq(employees.userId, req.user.id)).limit(1);
    if (emp) {
      conditions.push(eq(performanceReviews.employeeId, emp.id));
    }
  }

  if (reviewerId) {
    conditions.push(eq(performanceReviews.reviewerId, reviewerId as string));
  } else if (req.user?.role === 'manager') {
    conditions.push(eq(performanceReviews.reviewerId, req.user.id));
  }

  if (status) {
    conditions.push(eq(performanceReviews.status, status as string));
  }

  if (periodStart) {
    conditions.push(gte(performanceReviews.periodStart, periodStart as string));
  }

  if (periodEnd) {
    conditions.push(lte(performanceReviews.periodEnd, periodEnd as string));
  }

  if (conditions.length > 0) {
    query = query.where(and(...conditions));
  }

  const sortColumn = sortBy ? performanceReviews[sortBy as keyof typeof performanceReviews] : performanceReviews.createdAt;
  query = query.orderBy(sortOrder === 'asc' ? asc(sortColumn) : desc(sortColumn));

  const totalQuery = db.select({ count: count() }).from(performanceReviews);
  if (conditions.length > 0) {
    totalQuery.where(and(...conditions));
  }

  const [items, [{ count: total }]] = await Promise.all([
    query.limit(limit).offset((page - 1) * limit),
    totalQuery
  ]);

  log.info('Performance reviews fetched', { count: items.length, total, page, limit });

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

router.get('/:id', requirePermission('performance:read'), asyncHandler(async (req, res) => {
  const requestId = req.headers['x-request-id'] as string;
  const log = logger.child({ requestId });

  const [review] = await db.select({
    id: performanceReviews.id,
    employeeId: performanceReviews.employeeId,
    employeeNumber: employees.employeeNumber,
    firstName: users.firstName,
    lastName: users.lastName,
    reviewerId: performanceReviews.reviewerId,
    reviewerFirstName: sql<string>`reviewer.first_name`.as('reviewer_first_name'),
    reviewerLastName: sql<string>`reviewer.last_name`.as('reviewer_last_name'),
    periodStart: performanceReviews.periodStart,
    periodEnd: performanceReviews.periodEnd,
    status: performanceReviews.status,
    overallRating: performanceReviews.overallRating,
    goals: performanceReviews.goals,
    competencies: performanceReviews.competencies,
    strengths: performanceReviews.strengths,
    areasForImprovement: performanceReviews.areasForImprovement,
    employeeComments: performanceReviews.employeeComments,
    reviewerComments: performanceReviews.reviewerComments,
    submittedAt: performanceReviews.submittedAt,
    acknowledgedAt: performanceReviews.acknowledgedAt,
    completedAt: performanceReviews.completedAt,
    createdAt: performanceReviews.createdAt,
    updatedAt: performanceReviews.updatedAt
  })
  .from(performanceReviews)
  .innerJoin(employees, eq(performanceReviews.employeeId, employees.id))
  .innerJoin(users, eq(employees.userId, users.id))
  .leftJoin(reviewer, eq(performanceReviews.reviewerId, reviewer.id))
  .where(eq(performanceReviews.id, req.params.id))
  .limit(1);

  if (!review) {
    throw new NotFoundError('Performance review', req.params.id);
  }

  log.info('Performance review fetched', { reviewId: req.params.id });

  res.json({
    success: true,
    data: review,
    requestId
  });
}));

router.post('/', requirePermission('performance:write'), requireRole('manager', 'hr_officer', 'administrator'), asyncHandler(async (req, res) => {
  const requestId = req.headers['x-request-id'] as string;
  const log = logger.child({ requestId });

  const result = createPerformanceReviewSchema.safeParse(req.body);
  if (!result.success) {
    throw new ValidationError('Invalid performance review data', result.error.flatten().fieldErrors);
  }

  const [existing] = await db.select()
    .from(performanceReviews)
    .where(and(
      eq(performanceReviews.employeeId, result.data.employeeId),
      eq(performanceReviews.periodStart, result.data.periodStart),
      eq(performanceReviews.periodEnd, result.data.periodEnd)
    ))
    .limit(1);

  if (existing) {
    throw new ValidationError('Performance review already exists for this employee and period');
  }

  const [review] = await db.insert(performanceReviews)
    .values({ ...result.data, reviewerId: req.user!.id, createdBy: req.user!.id, updatedBy: req.user!.id })
    .returning();

  log.info('Performance review created', { reviewId: review.id });

  res.status(201).json({
    success: true,
    data: review,
    requestId
  });
}));

router.patch('/:id', requirePermission('performance:write'), requireRole('manager', 'hr_officer', 'administrator'), asyncHandler(async (req, res) => {
  const requestId = req.headers['x-request-id'] as string;
  const log = logger.child({ requestId });

  const result = updatePerformanceReviewSchema.safeParse(req.body);
  if (!result.success) {
    throw new ValidationError('Invalid performance review data', result.error.flatten().fieldErrors);
  }

  const [existing] = await db.select().from(performanceReviews).where(eq(performanceReviews.id, req.params.id)).limit(1);
  if (!existing) {
    throw new NotFoundError('Performance review', req.params.id);
  }

  if (existing.reviewerId !== req.user!.id && !['hr_officer', 'administrator'].includes(req.user!.role)) {
    throw new ValidationError('You can only update reviews you created');
  }

  const [review] = await db.update(performanceReviews)
    .set({ ...result.data, updatedBy: req.user!.id, updatedAt: new Date() })
    .where(eq(performanceReviews.id, req.params.id))
    .returning();

  log.info('Performance review updated', { reviewId: req.params.id });

  res.json({
    success: true,
    data: review,
    requestId
  });
}));

router.patch('/:id/submit', requirePermission('performance:write'), asyncHandler(async (req, res) => {
  const requestId = req.headers['x-request-id'] as string;
  const log = logger.child({ requestId });

  const [existing] = await db.select().from(performanceReviews).where(eq(performanceReviews.id, req.params.id)).limit(1);
  if (!existing) {
    throw new NotFoundError('Performance review', req.params.id);
  }

  if (existing.status !== 'draft' && existing.status !== 'in_progress') {
    throw new ValidationError('Only draft or in-progress reviews can be submitted');
  }

  const canSubmit = existing.reviewerId === req.user!.id || 
    existing.employeeId === (await db.select({ id: employees.id }).from(employees).where(eq(employees.userId, req.user.id)).limit(1))[0]?.id;

  if (!canSubmit && !['hr_officer', 'administrator'].includes(req.user!.role)) {
    throw new ValidationError('Not authorized to submit this review');
  }

  const [review] = await db.update(performanceReviews)
    .set({ 
      status: 'submitted', 
      submittedAt: new Date(),
      updatedBy: req.user!.id,
      updatedAt: new Date()
    })
    .where(eq(performanceReviews.id, req.params.id))
    .returning();

  log.info('Performance review submitted', { reviewId: req.params.id });

  res.json({
    success: true,
    data: review,
    requestId
  });
}));

router.patch('/:id/acknowledge', requirePermission('performance:write'), asyncHandler(async (req, res) => {
  const requestId = req.headers['x-request-id'] as string;
  const log = logger.child({ requestId });

  const [existing] = await db.select().from(performanceReviews).where(eq(performanceReviews.id, req.params.id)).limit(1);
  if (!existing) {
    throw new NotFoundError('Performance review', req.params.id);
  }

  if (existing.status !== 'submitted') {
    throw new ValidationError('Only submitted reviews can be acknowledged');
  }

  const [emp] = await db.select({ id: employees.id }).from(employees).where(eq(employees.userId, req.user.id)).limit(1);
  if (existing.employeeId !== emp?.id && !['hr_officer', 'administrator'].includes(req.user!.role)) {
    throw new ValidationError('Not authorized to acknowledge this review');
  }

  const [review] = await db.update(performanceReviews)
    .set({ 
      status: 'acknowledged', 
      acknowledgedAt: new Date(),
      updatedBy: req.user!.id,
      updatedAt: new Date()
    })
    .where(eq(performanceReviews.id, req.params.id))
    .returning();

  log.info('Performance review acknowledged', { reviewId: req.params.id });

  res.json({
    success: true,
    data: review,
    requestId
  });
}));

router.patch('/:id/complete', requirePermission('performance:write'), requireRole('manager', 'hr_officer', 'administrator'), asyncHandler(async (req, res) => {
  const requestId = req.headers['x-request-id'] as string;
  const log = logger.child({ requestId });

  const { overallRating, reviewerComments } = req.body;

  const [existing] = await db.select().from(performanceReviews).where(eq(performanceReviews.id, req.params.id)).limit(1);
  if (!existing) {
    throw new NotFoundError('Performance review', req.params.id);
  }

  if (existing.status !== 'acknowledged') {
    throw new ValidationError('Only acknowledged reviews can be completed');
  }

  if (existing.reviewerId !== req.user!.id && !['hr_officer', 'administrator'].includes(req.user!.role)) {
    throw new ValidationError('Not authorized to complete this review');
  }

  const [review] = await db.update(performanceReviews)
    .set({ 
      status: 'completed', 
      overallRating: overallRating?.toString(),
      reviewerComments,
      completedAt: new Date(),
      updatedBy: req.user!.id,
      updatedAt: new Date()
    })
    .where(eq(performanceReviews.id, req.params.id))
    .returning();

  log.info('Performance review completed', { reviewId: req.params.id });

  res.json({
    success: true,
    data: review,
    requestId
  });
}));

export default router;