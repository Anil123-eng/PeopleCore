import { pgTable, uuid, varchar, text, timestamp, boolean, integer, decimal, date, jsonb, index, uniqueIndex, foreignKey, pgEnum } from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';

export const userRoleEnum = pgEnum('user_role', [
  'employee',
  'manager',
  'hr_officer',
  'payroll_specialist',
  'administrator'
]);

export const employmentStatusEnum = pgEnum('employment_status', [
  'active',
  'onboarding',
  'on_leave',
  'terminated',
  'suspended'
]);

export const departmentTypeEnum = pgEnum('department_type', [
  'engineering',
  'sales',
  'marketing',
  'hr',
  'finance',
  'operations',
  'executive'
]);

export const leaveTypeEnum = pgEnum('leave_type', [
  'annual',
  'sick',
  'maternity',
  'paternity',
  'bereavement',
  'unpaid',
  'compensatory'
]);

export const leaveStatusEnum = pgEnum('leave_status', [
  'pending',
  'approved',
  'rejected',
  'cancelled'
]);

export const attendanceStatusEnum = pgEnum('attendance_status', [
  'present',
  'absent',
  'late',
  'early_departure',
  'overtime',
  'on_leave',
  'holiday'
]);

export const shiftTypeEnum = pgEnum('shift_type', [
  'morning',
  'afternoon',
  'night',
  'rotating',
  'flexible'
]);

export const payrollStatusEnum = pgEnum('payroll_status', [
  'draft',
  'calculated',
  'approved',
  'processed',
  'paid',
  'cancelled'
]);

export const payComponentTypeEnum = pgEnum('pay_component_type', [
  'earning',
  'deduction',
  'tax',
  'benefit'
]);

export const payFrequencyEnum = pgEnum('pay_frequency', [
  'weekly',
  'biweekly',
  'semimonthly',
  'monthly'
]);

export const performanceReviewStatusEnum = pgEnum('performance_review_status', [
  'draft',
  'in_progress',
  'submitted',
  'acknowledged',
  'completed'
]);

export const documentTypeEnum = pgEnum('document_type', [
  'contract',
  'id_proof',
  'address_proof',
  'bank_details',
  'tax_document',
  'performance_review',
  'medical_certificate',
  'other'
]);

export const users = pgTable('users', {
  id: uuid('id').primaryKey().defaultRandom(),
  email: varchar('email', { length: 255 }).notNull().unique(),
  passwordHash: varchar('password_hash', { length: 255 }).notNull(),
  firstName: varchar('first_name', { length: 100 }).notNull(),
  lastName: varchar('last_name', { length: 100 }).notNull(),
  phone: varchar('phone', { length: 50 }),
  avatarUrl: varchar('avatar_url', { length: 500 }),
  role: userRoleEnum('role').notNull().default('employee'),
  isActive: boolean('is_active').notNull().default(true),
  lastLoginAt: timestamp('last_login_at', { withTimezone: true }),
  emailVerifiedAt: timestamp('email_verified_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  createdBy: uuid('created_by'),
  updatedBy: uuid('updated_by')
}, (table) => ({
  emailIdx: uniqueIndex('users_email_idx').on(table.email),
  roleIdx: index('users_role_idx').on(table.role),
  isActiveIdx: index('users_is_active_idx').on(table.isActive)
}));

export const departments = pgTable('departments', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: varchar('name', { length: 100 }).notNull(),
  code: varchar('code', { length: 20 }).notNull().unique(),
  description: text('description'),
  parentId: uuid('parent_id'),
  headId: uuid('head_id'),
  type: departmentTypeEnum('type').notNull(),
  isActive: boolean('is_active').notNull().default(true),
  budget: decimal('budget', { precision: 15, scale: 2 }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  createdBy: uuid('created_by'),
  updatedBy: uuid('updated_by')
}, (table) => ({
  codeIdx: uniqueIndex('departments_code_idx').on(table.code),
  parentIdIdx: index('departments_parent_id_idx').on(table.parentId),
  headIdIdx: index('departments_head_id_idx').on(table.headId),
  isActiveIdx: index('departments_is_active_idx').on(table.isActive)
}));

export const positions = pgTable('positions', {
  id: uuid('id').primaryKey().defaultRandom(),
  title: varchar('title', { length: 100 }).notNull(),
  code: varchar('code', { length: 20 }).notNull().unique(),
  departmentId: uuid('department_id').notNull().references(() => departments.id),
  description: text('description'),
  grade: varchar('grade', { length: 20 }).notNull(),
  minSalary: decimal('min_salary', { precision: 15, scale: 2 }).notNull(),
  maxSalary: decimal('max_salary', { precision: 15, scale: 2 }).notNull(),
  currency: varchar('currency', { length: 3 }).notNull().default('USD'),
  reportsToId: uuid('reports_to_id'),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  createdBy: uuid('created_by'),
  updatedBy: uuid('updated_by')
}, (table) => ({
  codeIdx: uniqueIndex('positions_code_idx').on(table.code),
  departmentIdIdx: index('positions_department_id_idx').on(table.departmentId),
  reportsToIdIdx: index('positions_reports_to_id_idx').on(table.reportsToId),
  isActiveIdx: index('positions_is_active_idx').on(table.isActive)
}));

export const employees = pgTable('employees', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').notNull().unique().references(() => users.id),
  employeeNumber: varchar('employee_number', { length: 50 }).notNull().unique(),
  departmentId: uuid('department_id').notNull().references(() => departments.id),
  positionId: uuid('position_id').notNull().references(() => positions.id),
  managerId: uuid('manager_id'),
  hireDate: date('hire_date').notNull(),
  terminationDate: date('termination_date'),
  employmentStatus: employmentStatusEnum('employment_status').notNull().default('active'),
  salary: decimal('salary', { precision: 15, scale: 2 }).notNull(),
  currency: varchar('currency', { length: 3 }).notNull().default('USD'),
  payFrequency: payFrequencyEnum('pay_frequency').notNull().default('monthly'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  createdBy: uuid('created_by'),
  updatedBy: uuid('updated_by')
}, (table) => ({
  employeeNumberIdx: uniqueIndex('employees_employee_number_idx').on(table.employeeNumber),
  userIdIdx: uniqueIndex('employees_user_id_idx').on(table.userId),
  departmentIdIdx: index('employees_department_id_idx').on(table.departmentId),
  positionIdIdx: index('employees_position_id_idx').on(table.positionId),
  managerIdIdx: index('employees_manager_id_idx').on(table.managerId),
  employmentStatusIdx: index('employees_employment_status_idx').on(table.employmentStatus)
}));

export const bankAccounts = pgTable('bank_accounts', {
  id: uuid('id').primaryKey().defaultRandom(),
  employeeId: uuid('employee_id').notNull().references(() => employees.id, { onDelete: 'cascade' }),
  bankName: varchar('bank_name', { length: 100 }).notNull(),
  accountNumber: varchar('account_number', { length: 50 }).notNull(),
  routingNumber: varchar('routing_number', { length: 50 }).notNull(),
  accountType: varchar('account_type', { length: 20 }).notNull(),
  isPrimary: boolean('is_primary').notNull().default(false),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  createdBy: uuid('created_by'),
  updatedBy: uuid('updated_by')
}, (table) => ({
  employeeIdIdx: index('bank_accounts_employee_id_idx').on(table.employeeId),
  isPrimaryIdx: index('bank_accounts_is_primary_idx').on(table.isPrimary)
}));

export const emergencyContacts = pgTable('emergency_contacts', {
  id: uuid('id').primaryKey().defaultRandom(),
  employeeId: uuid('employee_id').notNull().references(() => employees.id, { onDelete: 'cascade' }),
  name: varchar('name', { length: 100 }).notNull(),
  relationship: varchar('relationship', { length: 50 }).notNull(),
  phone: varchar('phone', { length: 50 }).notNull(),
  email: varchar('email', { length: 255 }),
  addressLine1: varchar('address_line1', { length: 255 }),
  addressLine2: varchar('address_line2', { length: 255 }),
  city: varchar('city', { length: 100 }),
  state: varchar('state', { length: 100 }),
  postalCode: varchar('postal_code', { length: 20 }),
  country: varchar('country', { length: 100 }).default('USA'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  createdBy: uuid('created_by'),
  updatedBy: uuid('updated_by')
}, (table) => ({
  employeeIdIdx: index('emergency_contacts_employee_id_idx').on(table.employeeId)
}));

export const addresses = pgTable('addresses', {
  id: uuid('id').primaryKey().defaultRandom(),
  employeeId: uuid('employee_id').references(() => employees.id, { onDelete: 'cascade' }),
  line1: varchar('line1', { length: 255 }).notNull(),
  line2: varchar('line2', { length: 255 }),
  city: varchar('city', { length: 100 }).notNull(),
  state: varchar('state', { length: 100 }).notNull(),
  postalCode: varchar('postal_code', { length: 20 }).notNull(),
  country: varchar('country', { length: 100 }).notNull().default('USA'),
  type: varchar('type', { length: 20 }).notNull().default('home'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  createdBy: uuid('created_by'),
  updatedBy: uuid('updated_by')
}, (table) => ({
  employeeIdIdx: index('addresses_employee_id_idx').on(table.employeeId)
}));

export const shifts = pgTable('shifts', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: varchar('name', { length: 100 }).notNull(),
  code: varchar('code', { length: 20 }).notNull().unique(),
  departmentId: uuid('department_id').references(() => departments.id),
  startTime: varchar('start_time', { length: 5 }).notNull(),
  endTime: varchar('end_time', { length: 5 }).notNull(),
  breakDuration: integer('break_duration').notNull().default(0),
  type: shiftTypeEnum('type').notNull().default('morning'),
  timezone: varchar('timezone', { length: 50 }).notNull().default('UTC'),
  daysOfWeek: integer('days_of_week').array().notNull().default([1,2,3,4,5]),
  isActive: boolean('is_active').notNull().default(true),
  gracePeriodMinutes: integer('grace_period_minutes').notNull().default(15),
  overtimeThresholdMinutes: integer('overtime_threshold_minutes').notNull().default(480),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  createdBy: uuid('created_by'),
  updatedBy: uuid('updated_by')
}, (table) => ({
  codeIdx: uniqueIndex('shifts_code_idx').on(table.code),
  departmentIdIdx: index('shifts_department_id_idx').on(table.departmentId),
  isActiveIdx: index('shifts_is_active_idx').on(table.isActive)
}));

export const attendances = pgTable('attendances', {
  id: uuid('id').primaryKey().defaultRandom(),
  employeeId: uuid('employee_id').notNull().references(() => employees.id, { onDelete: 'cascade' }),
  date: date('date').notNull(),
  shiftId: uuid('shift_id').references(() => shifts.id),
  status: attendanceStatusEnum('status').notNull().default('present'),
  checkInTime: timestamp('check_in_time', { withTimezone: true }),
  checkOutTime: timestamp('check_out_time', { withTimezone: true }),
  scheduledStartTime: timestamp('scheduled_start_time', { withTimezone: true }),
  scheduledEndTime: timestamp('scheduled_end_time', { withTimezone: true }),
  breakStartTime: timestamp('break_start_time', { withTimezone: true }),
  breakEndTime: timestamp('break_end_time', { withTimezone: true }),
  overtimeMinutes: integer('overtime_minutes').notNull().default(0),
  lateMinutes: integer('late_minutes').notNull().default(0),
  earlyDepartureMinutes: integer('early_departure_minutes').notNull().default(0),
  notes: text('notes'),
  approvedBy: uuid('approved_by').references(() => users.id),
  approvedAt: timestamp('approved_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  createdBy: uuid('created_by'),
  updatedBy: uuid('updated_by')
}, (table) => ({
  employeeDateIdx: uniqueIndex('attendances_employee_date_idx').on(table.employeeId, table.date),
  employeeIdIdx: index('attendances_employee_id_idx').on(table.employeeId),
  dateIdx: index('attendances_date_idx').on(table.date),
  shiftIdIdx: index('attendances_shift_id_idx').on(table.shiftId),
  statusIdx: index('attendances_status_idx').on(table.status)
}));

export const leaveBalances = pgTable('leave_balances', {
  id: uuid('id').primaryKey().defaultRandom(),
  employeeId: uuid('employee_id').notNull().references(() => employees.id, { onDelete: 'cascade' }),
  leaveType: leaveTypeEnum('leave_type').notNull(),
  year: integer('year').notNull(),
  totalEntitled: decimal('total_entitled', { precision: 5, scale: 2 }).notNull(),
  totalUsed: decimal('total_used', { precision: 5, scale: 2 }).notNull().default('0'),
  totalPending: decimal('total_pending', { precision: 5, scale: 2 }).notNull().default('0'),
  carriedForward: decimal('carried_forward', { precision: 5, scale: 2 }).notNull().default('0'),
  expiresAt: date('expires_at'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  createdBy: uuid('created_by'),
  updatedBy: uuid('updated_by')
}, (table) => ({
  employeeLeaveYearIdx: uniqueIndex('leave_balances_employee_leave_year_idx').on(table.employeeId, table.leaveType, table.year),
  employeeIdIdx: index('leave_balances_employee_id_idx').on(table.employeeId)
}));

export const leaveRequests = pgTable('leave_requests', {
  id: uuid('id').primaryKey().defaultRandom(),
  employeeId: uuid('employee_id').notNull().references(() => employees.id, { onDelete: 'cascade' }),
  leaveType: leaveTypeEnum('leave_type').notNull(),
  startDate: date('start_date').notNull(),
  endDate: date('end_date').notNull(),
  totalDays: decimal('total_days', { precision: 5, scale: 2 }).notNull(),
  reason: text('reason').notNull(),
  status: leaveStatusEnum('status').notNull().default('pending'),
  requestedAt: timestamp('requested_at', { withTimezone: true }).notNull().defaultNow(),
  approvedBy: uuid('approved_by').references(() => users.id),
  approvedAt: timestamp('approved_at', { withTimezone: true }),
  rejectedReason: text('rejected_reason'),
  cancelledAt: timestamp('cancelled_at', { withTimezone: true }),
  attachmentUrl: varchar('attachment_url', { length: 500 }),
  approvalLevel: integer('approval_level').notNull().default(1),
  approvalChain: jsonb('approval_chain').notNull().default([]),
  nextApproverId: uuid('next_approver_id').references(() => users.id),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  createdBy: uuid('created_by'),
  updatedBy: uuid('updated_by')
}, (table) => ({
  employeeIdIdx: index('leave_requests_employee_id_idx').on(table.employeeId),
  statusIdx: index('leave_requests_status_idx').on(table.status),
  dateRangeIdx: index('leave_requests_date_range_idx').on(table.startDate, table.endDate)
}));

export const payComponents = pgTable('pay_components', {
  id: uuid('id').primaryKey().defaultRandom(),
  code: varchar('code', { length: 20 }).notNull().unique(),
  name: varchar('name', { length: 100 }).notNull(),
  type: payComponentTypeEnum('type').notNull(),
  isTaxable: boolean('is_taxable').notNull().default(false),
  isFixed: boolean('is_fixed').notNull().default(false),
  calculationMethod: varchar('calculation_method', { length: 20 }).notNull().default('fixed'),
  formula: text('formula'),
  percentageBase: varchar('percentage_base', { length: 50 }),
  maxAmount: decimal('max_amount', { precision: 15, scale: 2 }),
  minAmount: decimal('min_amount', { precision: 15, scale: 2 }),
  displayOrder: integer('display_order').notNull().default(0),
  isActive: boolean('is_active').notNull().default(true),
  appliesTo: text('applies_to').array().notNull().default([]),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  createdBy: uuid('created_by'),
  updatedBy: uuid('updated_by')
}, (table) => ({
  codeIdx: uniqueIndex('pay_components_code_idx').on(table.code),
  typeIdx: index('pay_components_type_idx').on(table.type),
  isActiveIdx: index('pay_components_is_active_idx').on(table.isActive)
}));

export const salaryStructures = pgTable('salary_structures', {
  id: uuid('id').primaryKey().defaultRandom(),
  employeeId: uuid('employee_id').notNull().references(() => employees.id, { onDelete: 'cascade' }),
  effectiveDate: date('effective_date').notNull(),
  endDate: date('end_date'),
  baseSalary: decimal('base_salary', { precision: 15, scale: 2 }).notNull(),
  currency: varchar('currency', { length: 3 }).notNull().default('USD'),
  totalGross: decimal('total_gross', { precision: 15, scale: 2 }).notNull(),
  totalDeductions: decimal('total_deductions', { precision: 15, scale: 2 }).notNull(),
  netPay: decimal('net_pay', { precision: 15, scale: 2 }).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  createdBy: uuid('created_by'),
  updatedBy: uuid('updated_by')
}, (table) => ({
  employeeEffectiveIdx: uniqueIndex('salary_structures_employee_effective_idx').on(table.employeeId, table.effectiveDate),
  employeeIdIdx: index('salary_structures_employee_id_idx').on(table.employeeId)
}));

export const salaryComponents = pgTable('salary_components', {
  id: uuid('id').primaryKey().defaultRandom(),
  salaryStructureId: uuid('salary_structure_id').notNull().references(() => salaryStructures.id, { onDelete: 'cascade' }),
  payComponentId: uuid('pay_component_id').notNull().references(() => payComponents.id),
  amount: decimal('amount', { precision: 15, scale: 2 }).notNull(),
  isOverride: boolean('is_override').notNull().default(false),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  createdBy: uuid('created_by'),
  updatedBy: uuid('updated_by')
}, (table) => ({
  structureComponentIdx: uniqueIndex('salary_components_structure_component_idx').on(table.salaryStructureId, table.payComponentId)
}));

export const payrollPeriods = pgTable('payroll_periods', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: varchar('name', { length: 100 }).notNull(),
  code: varchar('code', { length: 20 }).notNull().unique(),
  startDate: date('start_date').notNull(),
  endDate: date('end_date').notNull(),
  payDate: date('pay_date').notNull(),
  frequency: payFrequencyEnum('frequency').notNull(),
  status: payrollStatusEnum('status').notNull().default('draft'),
  isLocked: boolean('is_locked').notNull().default(false),
  processedAt: timestamp('processed_at', { withTimezone: true }),
  processedBy: uuid('processed_by').references(() => users.id),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  createdBy: uuid('created_by'),
  updatedBy: uuid('updated_by')
}, (table) => ({
  codeIdx: uniqueIndex('payroll_periods_code_idx').on(table.code),
  dateRangeIdx: index('payroll_periods_date_range_idx').on(table.startDate, table.endDate),
  statusIdx: index('payroll_periods_status_idx').on(table.status)
}));

export const payrollRuns = pgTable('payroll_runs', {
  id: uuid('id').primaryKey().defaultRandom(),
  payrollPeriodId: uuid('payroll_period_id').notNull().references(() => payrollPeriods.id, { onDelete: 'cascade' }),
  employeeId: uuid('employee_id').notNull().references(() => employees.id, { onDelete: 'cascade' }),
  status: payrollStatusEnum('status').notNull().default('draft'),
  grossPay: decimal('gross_pay', { precision: 15, scale: 2 }).notNull(),
  totalDeductions: decimal('total_deductions', { precision: 15, scale: 2 }).notNull(),
  netPay: decimal('net_pay', { precision: 15, scale: 2 }).notNull(),
  components: jsonb('components').notNull().default([]),
  calculatedAt: timestamp('calculated_at', { withTimezone: true }),
  approvedBy: uuid('approved_by').references(() => users.id),
  approvedAt: timestamp('approved_at', { withTimezone: true }),
  paidAt: timestamp('paid_at', { withTimezone: true }),
  paidBy: uuid('paid_by').references(() => users.id),
  bankReference: varchar('bank_reference', { length: 100 }),
  notes: text('notes'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  createdBy: uuid('created_by'),
  updatedBy: uuid('updated_by')
}, (table) => ({
  periodEmployeeIdx: uniqueIndex('payroll_runs_period_employee_idx').on(table.payrollPeriodId, table.employeeId),
  periodIdIdx: index('payroll_runs_period_id_idx').on(table.payrollPeriodId),
  employeeIdIdx: index('payroll_runs_employee_id_idx').on(table.employeeId),
  statusIdx: index('payroll_runs_status_idx').on(table.status)
}));

export const payslips = pgTable('payslips', {
  id: uuid('id').primaryKey().defaultRandom(),
  payrollRunId: uuid('payroll_run_id').notNull().unique().references(() => payrollRuns.id, { onDelete: 'cascade' }),
  employeeId: uuid('employee_id').notNull().references(() => employees.id, { onDelete: 'cascade' }),
  payrollPeriodId: uuid('payroll_period_id').notNull().references(() => payrollPeriods.id),
  documentNumber: varchar('document_number', { length: 50 }).notNull().unique(),
  grossPay: decimal('gross_pay', { precision: 15, scale: 2 }).notNull(),
  totalDeductions: decimal('total_deductions', { precision: 15, scale: 2 }).notNull(),
  netPay: decimal('net_pay', { precision: 15, scale: 2 }).notNull(),
  components: jsonb('components').notNull().default([]),
  ytdGross: decimal('ytd_gross', { precision: 15, scale: 2 }).notNull().default('0'),
  ytdDeductions: decimal('ytd_deductions', { precision: 15, scale: 2 }).notNull().default('0'),
  ytdNet: decimal('ytd_net', { precision: 15, scale: 2 }).notNull().default('0'),
  generatedAt: timestamp('generated_at', { withTimezone: true }).notNull().defaultNow(),
  generatedBy: uuid('generated_by').notNull().references(() => users.id),
  downloadUrl: varchar('download_url', { length: 500 }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  createdBy: uuid('created_by'),
  updatedBy: uuid('updated_by')
}, (table) => ({
  documentNumberIdx: uniqueIndex('payslips_document_number_idx').on(table.documentNumber),
  employeeIdIdx: index('payslips_employee_id_idx').on(table.employeeId),
  periodIdIdx: index('payslips_period_id_idx').on(table.payrollPeriodId)
}));

export const performanceReviews = pgTable('performance_reviews', {
  id: uuid('id').primaryKey().defaultRandom(),
  employeeId: uuid('employee_id').notNull().references(() => employees.id, { onDelete: 'cascade' }),
  reviewerId: uuid('reviewer_id').notNull().references(() => users.id),
  periodStart: date('period_start').notNull(),
  periodEnd: date('period_end').notNull(),
  status: performanceReviewStatusEnum('status').notNull().default('draft'),
  overallRating: decimal('overall_rating', { precision: 3, scale: 2 }),
  goals: jsonb('goals').notNull().default([]),
  competencies: jsonb('competencies').notNull().default([]),
  strengths: text('strengths'),
  areasForImprovement: text('areas_for_improvement'),
  employeeComments: text('employee_comments'),
  reviewerComments: text('reviewer_comments'),
  submittedAt: timestamp('submitted_at', { withTimezone: true }),
  acknowledgedAt: timestamp('acknowledged_at', { withTimezone: true }),
  completedAt: timestamp('completed_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  createdBy: uuid('created_by'),
  updatedBy: uuid('updated_by')
}, (table) => ({
  employeeIdIdx: index('performance_reviews_employee_id_idx').on(table.employeeId),
  reviewerIdIdx: index('performance_reviews_reviewer_id_idx').on(table.reviewerId),
  statusIdx: index('performance_reviews_status_idx').on(table.status),
  periodIdx: index('performance_reviews_period_idx').on(table.periodStart, table.periodEnd)
}));

export const documents = pgTable('documents', {
  id: uuid('id').primaryKey().defaultRandom(),
  employeeId: uuid('employee_id').notNull().references(() => employees.id, { onDelete: 'cascade' }),
  type: documentTypeEnum('type').notNull(),
  name: varchar('name', { length: 255 }).notNull(),
  description: text('description'),
  fileUrl: varchar('file_url', { length: 500 }).notNull(),
  fileSize: integer('file_size').notNull(),
  mimeType: varchar('mime_type', { length: 100 }).notNull(),
  uploadedBy: uuid('uploaded_by').notNull().references(() => users.id),
  expiresAt: date('expires_at'),
  isConfidential: boolean('is_confidential').notNull().default(false),
  metadata: jsonb('metadata'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  createdBy: uuid('created_by'),
  updatedBy: uuid('updated_by')
}, (table) => ({
  employeeIdIdx: index('documents_employee_id_idx').on(table.employeeId),
  typeIdx: index('documents_type_idx').on(table.type),
  uploadedByIdx: index('documents_uploaded_by_idx').on(table.uploadedBy)
}));

export const auditLogs = pgTable('audit_logs', {
  id: uuid('id').primaryKey().defaultRandom(),
  entityType: varchar('entity_type', { length: 100 }).notNull(),
  entityId: uuid('entity_id').notNull(),
  action: varchar('action', { length: 20 }).notNull(),
  performedBy: uuid('performed_by').notNull().references(() => users.id),
  performedAt: timestamp('performed_at', { withTimezone: true }).notNull().defaultNow(),
  oldValues: jsonb('old_values'),
  newValues: jsonb('new_values'),
  ipAddress: varchar('ip_address', { length: 45 }),
  userAgent: text('user_agent'),
  requestId: varchar('request_id', { length: 100 })
}, (table) => ({
  entityIdx: index('audit_logs_entity_idx').on(table.entityType, table.entityId),
  performedByIdx: index('audit_logs_performed_by_idx').on(table.performedBy),
  performedAtIdx: index('audit_logs_performed_at_idx').on(table.performedAt),
  requestIdIdx: index('audit_logs_request_id_idx').on(table.requestId)
}));

export const holidays = pgTable('holidays', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: varchar('name', { length: 100 }).notNull(),
  date: date('date').notNull(),
  isRecurring: boolean('is_recurring').notNull().default(false),
  description: text('description'),
  locations: text('locations').array().notNull().default([]),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  createdBy: uuid('created_by'),
  updatedBy: uuid('updated_by')
}, (table) => ({
  dateIdx: index('holidays_date_idx').on(table.date),
  isActiveIdx: index('holidays_is_active_idx').on(table.isActive)
}));

export const refreshTokens = pgTable('refresh_tokens', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  token: varchar('token', { length: 500 }),
  tokenHash: varchar('token_hash', { length: 500 }).notNull().unique(),
  tokenFamily: uuid('token_family').notNull().defaultRandom(),
  parentTokenHash: varchar('parent_token_hash', { length: 500 }),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  revokedAt: timestamp('revoked_at', { withTimezone: true }),
  replacedAt: timestamp('replaced_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  createdBy: uuid('created_by')
}, (table) => ({
  tokenHashIdx: uniqueIndex('refresh_tokens_token_hash_idx').on(table.tokenHash),
  tokenFamilyIdx: index('refresh_tokens_token_family_idx').on(table.tokenFamily),
  userIdIdx: index('refresh_tokens_user_id_idx').on(table.userId),
  expiresAtIdx: index('refresh_tokens_expires_at_idx').on(table.expiresAt)
}));

export const attendanceCorrectionRequests = pgTable('attendance_correction_requests', {
  id: uuid('id').primaryKey().defaultRandom(),
  attendanceId: uuid('attendance_id').notNull().references(() => attendances.id, { onDelete: 'cascade' }),
  employeeId: uuid('employee_id').notNull().references(() => employees.id, { onDelete: 'cascade' }),
  requestedBy: uuid('requested_by').notNull().references(() => users.id),
  originalCheckInTime: timestamp('original_check_in_time', { withTimezone: true }),
  originalCheckOutTime: timestamp('original_check_out_time', { withTimezone: true }),
  requestedCheckInTime: timestamp('requested_check_in_time', { withTimezone: true }),
  requestedCheckOutTime: timestamp('requested_check_out_time', { withTimezone: true }),
  originalStatus: attendanceStatusEnum('original_status'),
  requestedStatus: attendanceStatusEnum('requested_status'),
  reason: text('reason').notNull(),
  status: varchar('status', { length: 20 }).notNull().default('pending'),
  reviewedBy: uuid('reviewed_by').references(() => users.id),
  reviewedAt: timestamp('reviewed_at', { withTimezone: true }),
  reviewComment: text('review_comment'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
}, (table) => ({
  attendanceIdIdx: index('attendance_correction_requests_attendance_id_idx').on(table.attendanceId),
  employeeIdIdx: index('attendance_correction_requests_employee_id_idx').on(table.employeeId),
  statusIdx: index('attendance_correction_requests_status_idx').on(table.status)
}));

export const passwordResetTokens = pgTable('password_reset_tokens', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  tokenHash: varchar('token_hash', { length: 500 }).notNull().unique(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  revokedAt: timestamp('revoked_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  createdBy: uuid('created_by')
}, (table) => ({
  tokenHashIdx: uniqueIndex('password_reset_tokens_token_hash_idx').on(table.tokenHash),
  userIdIdx: index('password_reset_tokens_user_id_idx').on(table.userId),
  expiresAtIdx: index('password_reset_tokens_expires_at_idx').on(table.expiresAt)
}));

export const usersRelations = relations(users, ({ many, one }) => ({
  employee: one(employees, { fields: [users.id], references: [employees.userId] }),
  managedEmployees: many(employees, { relationName: 'manager' }),
  departmentsHeaded: many(departments, { relationName: 'head' }),
  attendancesApproved: many(attendances, { relationName: 'approvedBy' }),
  leaveRequestsApproved: many(leaveRequests, { relationName: 'approvedBy' }),
  payrollPeriodsProcessed: many(payrollPeriods, { relationName: 'processedBy' }),
  payrollRunsApproved: many(payrollRuns, { relationName: 'approvedBy' }),
  payrollRunsPaid: many(payrollRuns, { relationName: 'paidBy' }),
  payslipsGenerated: many(payslips, { relationName: 'generatedBy' }),
  performanceReviewsReviewed: many(performanceReviews, { relationName: 'reviewer' }),
  documentsUploaded: many(documents, { relationName: 'uploadedBy' }),
  auditLogs: many(auditLogs, { relationName: 'performedBy' }),
  refreshTokens: many(refreshTokens),
  passwordResetTokens: many(passwordResetTokens)
}));

export const departmentsRelations = relations(departments, ({ one, many }) => ({
  parent: one(departments, { fields: [departments.parentId], references: [departments.id], relationName: 'subDepartments' }),
  subDepartments: many(departments, { relationName: 'subDepartments' }),
  head: one(users, { fields: [departments.headId], references: [users.id], relationName: 'departmentsHeaded' }),
  positions: many(positions),
  employees: many(employees),
  shifts: many(shifts)
}));

export const positionsRelations = relations(positions, ({ one, many }) => ({
  department: one(departments, { fields: [positions.departmentId], references: [departments.id] }),
  reportsTo: one(positions, { fields: [positions.reportsToId], references: [positions.id], relationName: 'subPositions' }),
  subPositions: many(positions, { relationName: 'subPositions' }),
  employees: many(employees)
}));

export const employeesRelations = relations(employees, ({ one, many }) => ({
  user: one(users, { fields: [employees.userId], references: [users.id] }),
  department: one(departments, { fields: [employees.departmentId], references: [departments.id] }),
  position: one(positions, { fields: [employees.positionId], references: [positions.id] }),
  manager: one(employees, { fields: [employees.managerId], references: [employees.id], relationName: 'managedEmployees' }),
  directReports: many(employees, { relationName: 'managedEmployees' }),
  bankAccounts: many(bankAccounts),
  emergencyContacts: many(emergencyContacts),
  addresses: many(addresses),
  attendances: many(attendances),
  leaveBalances: many(leaveBalances),
  leaveRequests: many(leaveRequests),
  salaryStructures: many(salaryStructures),
  payrollRuns: many(payrollRuns),
  payslips: many(payslips),
  performanceReviews: many(performanceReviews),
  documents: many(documents)
}));

export const shiftsRelations = relations(shifts, ({ one, many }) => ({
  department: one(departments, { fields: [shifts.departmentId], references: [departments.id] }),
  attendances: many(attendances)
}));

export const attendancesRelations = relations(attendances, ({ one }) => ({
  employee: one(employees, { fields: [attendances.employeeId], references: [employees.id] }),
  shift: one(shifts, { fields: [attendances.shiftId], references: [shifts.id] }),
  approvedByUser: one(users, { fields: [attendances.approvedBy], references: [users.id], relationName: 'approvedBy' })
}));

export const leaveBalancesRelations = relations(leaveBalances, ({ one }) => ({
  employee: one(employees, { fields: [leaveBalances.employeeId], references: [employees.id] })
}));

export const leaveRequestsRelations = relations(leaveRequests, ({ one }) => ({
  employee: one(employees, { fields: [leaveRequests.employeeId], references: [employees.id] }),
  approvedByUser: one(users, { fields: [leaveRequests.approvedBy], references: [users.id], relationName: 'approvedBy' })
}));

export const payComponentsRelations = relations(payComponents, ({ many }) => ({
  salaryComponents: many(salaryComponents)
}));

export const salaryStructuresRelations = relations(salaryStructures, ({ one, many }) => ({
  employee: one(employees, { fields: [salaryStructures.employeeId], references: [employees.id] }),
  components: many(salaryComponents)
}));

export const salaryComponentsRelations = relations(salaryComponents, ({ one }) => ({
  salaryStructure: one(salaryStructures, { fields: [salaryComponents.salaryStructureId], references: [salaryStructures.id] }),
  payComponent: one(payComponents, { fields: [salaryComponents.payComponentId], references: [payComponents.id] })
}));

export const payrollPeriodsRelations = relations(payrollPeriods, ({ one, many }) => ({
  processedByUser: one(users, { fields: [payrollPeriods.processedBy], references: [users.id], relationName: 'processedBy' }),
  runs: many(payrollRuns),
  payslips: many(payslips)
}));

export const payrollRunsRelations = relations(payrollRuns, ({ one, many }) => ({
  period: one(payrollPeriods, { fields: [payrollRuns.payrollPeriodId], references: [payrollPeriods.id] }),
  employee: one(employees, { fields: [payrollRuns.employeeId], references: [employees.id] }),
  approvedByUser: one(users, { fields: [payrollRuns.approvedBy], references: [users.id], relationName: 'approvedBy' }),
  paidByUser: one(users, { fields: [payrollRuns.paidBy], references: [users.id], relationName: 'paidBy' }),
  payslip: one(payslips, { fields: [payrollRuns.id], references: [payslips.payrollRunId] })
}));

export const payslipsRelations = relations(payslips, ({ one }) => ({
  payrollRun: one(payrollRuns, { fields: [payslips.payrollRunId], references: [payrollRuns.id] }),
  employee: one(employees, { fields: [payslips.employeeId], references: [employees.id] }),
  period: one(payrollPeriods, { fields: [payslips.payrollPeriodId], references: [payrollPeriods.id] }),
  generatedByUser: one(users, { fields: [payslips.generatedBy], references: [users.id], relationName: 'generatedBy' })
}));

export const performanceReviewsRelations = relations(performanceReviews, ({ one }) => ({
  employee: one(employees, { fields: [performanceReviews.employeeId], references: [employees.id] }),
  reviewer: one(users, { fields: [performanceReviews.reviewerId], references: [users.id], relationName: 'reviewer' })
}));

export const documentsRelations = relations(documents, ({ one }) => ({
  employee: one(employees, { fields: [documents.employeeId], references: [employees.id] }),
  uploadedByUser: one(users, { fields: [documents.uploadedBy], references: [users.id], relationName: 'uploadedBy' })
}));

export const auditLogsRelations = relations(auditLogs, ({ one }) => ({
  performedByUser: one(users, { fields: [auditLogs.performedBy], references: [users.id], relationName: 'performedBy' })
}));

export const refreshTokensRelations = relations(refreshTokens, ({ one }) => ({
  user: one(users, { fields: [refreshTokens.userId], references: [users.id] })
}));

export const passwordResetTokensRelations = relations(passwordResetTokens, ({ one }) => ({
  user: one(users, { fields: [passwordResetTokens.userId], references: [users.id] })
}));

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type Department = typeof departments.$inferSelect;
export type NewDepartment = typeof departments.$inferInsert;
export type Position = typeof positions.$inferSelect;
export type NewPosition = typeof positions.$inferInsert;
export type Employee = typeof employees.$inferSelect;
export type NewEmployee = typeof employees.$inferInsert;
export type BankAccount = typeof bankAccounts.$inferSelect;
export type NewBankAccount = typeof bankAccounts.$inferInsert;
export type EmergencyContact = typeof emergencyContacts.$inferSelect;
export type NewEmergencyContact = typeof emergencyContacts.$inferInsert;
export type Address = typeof addresses.$inferSelect;
export type NewAddress = typeof addresses.$inferInsert;
export type Shift = typeof shifts.$inferSelect;
export type NewShift = typeof shifts.$inferInsert;
export type Attendance = typeof attendances.$inferSelect;
export type NewAttendance = typeof attendances.$inferInsert;
export type LeaveBalance = typeof leaveBalances.$inferSelect;
export type NewLeaveBalance = typeof leaveBalances.$inferInsert;
export type LeaveRequest = typeof leaveRequests.$inferSelect;
export type NewLeaveRequest = typeof leaveRequests.$inferInsert;
export type PayComponent = typeof payComponents.$inferSelect;
export type NewPayComponent = typeof payComponents.$inferInsert;
export type SalaryStructure = typeof salaryStructures.$inferSelect;
export type NewSalaryStructure = typeof salaryStructures.$inferInsert;
export type SalaryComponent = typeof salaryComponents.$inferSelect;
export type NewSalaryComponent = typeof salaryComponents.$inferInsert;
export type PayrollPeriod = typeof payrollPeriods.$inferSelect;
export type NewPayrollPeriod = typeof payrollPeriods.$inferInsert;
export type PayrollRun = typeof payrollRuns.$inferSelect;
export type NewPayrollRun = typeof payrollRuns.$inferInsert;
export type Payslip = typeof payslips.$inferSelect;
export type NewPayslip = typeof payslips.$inferInsert;
export type PerformanceReview = typeof performanceReviews.$inferSelect;
export type NewPerformanceReview = typeof performanceReviews.$inferInsert;
export type Document = typeof documents.$inferSelect;
export type NewDocument = typeof documents.$inferInsert;
export type AuditLog = typeof auditLogs.$inferSelect;
export type NewAuditLog = typeof auditLogs.$inferInsert;
export type Holiday = typeof holidays.$inferSelect;
export type NewHoliday = typeof holidays.$inferInsert;
export type RefreshToken = typeof refreshTokens.$inferSelect;
export type NewRefreshToken = typeof refreshTokens.$inferInsert;
export type PasswordResetToken = typeof passwordResetTokens.$inferSelect;
export type NewPasswordResetToken = typeof passwordResetTokens.$inferInsert;
export type AttendanceCorrectionRequest = typeof attendanceCorrectionRequests.$inferSelect;
export type NewAttendanceCorrectionRequest = typeof attendanceCorrectionRequests.$inferInsert;