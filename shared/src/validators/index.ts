import { z } from 'zod';
import {
  UserRole,
  EmploymentStatus,
  DepartmentType,
  LeaveType,
  LeaveStatus,
  AttendanceStatus,
  ShiftType,
  PayrollStatus,
  PayComponentType,
  PayFrequency,
  PerformanceReviewStatus,
  DocumentType
} from '../types';

export const userRoleSchema = z.nativeEnum(UserRole);
export const employmentStatusSchema = z.nativeEnum(EmploymentStatus);
export const departmentTypeSchema = z.nativeEnum(DepartmentType);
export const leaveTypeSchema = z.nativeEnum(LeaveType);
export const leaveStatusSchema = z.nativeEnum(LeaveStatus);
export const attendanceStatusSchema = z.nativeEnum(AttendanceStatus);
export const shiftTypeSchema = z.nativeEnum(ShiftType);
export const payrollStatusSchema = z.nativeEnum(PayrollStatus);
export const payComponentTypeSchema = z.nativeEnum(PayComponentType);
export const payFrequencySchema = z.nativeEnum(PayFrequency);
export const performanceReviewStatusSchema = z.nativeEnum(PerformanceReviewStatus);
export const documentTypeSchema = z.nativeEnum(DocumentType);

export const paginationParamsSchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
  sortBy: z.string().optional(),
  sortOrder: z.enum(['asc', 'desc']).optional()
});

const dateRangeBaseSchema = z.object({
  startDate: z.coerce.date(),
  endDate: z.coerce.date()
});

export const dateRangeSchema = dateRangeBaseSchema.refine(data => data.startDate <= data.endDate, {
  message: 'startDate must be before or equal to endDate',
  path: ['endDate']
});

export const createUserSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8).max(128),
  firstName: z.string().min(1).max(100),
  lastName: z.string().min(1).max(100),
  phone: z.string().optional(),
  role: userRoleSchema,
  employeeId: z.string().uuid().optional()
});

export const updateUserSchema = createUserSchema.partial().omit({ password: true });

export const createEmployeeSchema = z.object({
  userId: z.string().uuid(),
  employeeNumber: z.string().min(1).max(50),
  departmentId: z.string().uuid(),
  positionId: z.string().uuid(),
  managerId: z.string().uuid().optional(),
  hireDate: z.coerce.date(),
  salary: z.number().positive(),
  currency: z.string().length(3).default('USD'),
  payFrequency: payFrequencySchema,
  dateOfBirth: z.coerce.date().optional(),
  gender: z.string().optional(),
  nationality: z.string().optional(),
  maritalStatus: z.string().optional()
});

export const updateEmployeeSchema = createEmployeeSchema.partial();

export const createDepartmentSchema = z.object({
  name: z.string().min(1).max(100),
  code: z.string().min(1).max(20),
  description: z.string().optional(),
  parentId: z.string().uuid().optional(),
  headId: z.string().uuid().optional(),
  type: departmentTypeSchema,
  budget: z.number().positive().optional()
});

export const updateDepartmentSchema = createDepartmentSchema.partial();

const createPositionBaseSchema = z.object({
  title: z.string().min(1).max(100),
  code: z.string().min(1).max(20),
  departmentId: z.string().uuid(),
  description: z.string().optional(),
  grade: z.string().min(1).max(20),
  minSalary: z.number().positive(),
  maxSalary: z.number().positive(),
  currency: z.string().length(3).default('USD'),
  reportsToId: z.string().uuid().optional()
});

export const createPositionSchema = createPositionBaseSchema.refine(data => data.minSalary <= data.maxSalary, {
  message: 'minSalary must be less than or equal to maxSalary',
  path: ['maxSalary']
});

export const updatePositionSchema = createPositionBaseSchema.partial();

export const createShiftSchema = z.object({
  name: z.string().min(1).max(100),
  code: z.string().min(1).max(20),
  departmentId: z.string().uuid().optional(),
  startTime: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/),
  endTime: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/),
  breakDuration: z.number().int().min(0).default(0),
  type: shiftTypeSchema,
  timezone: z.string().default('UTC'),
  daysOfWeek: z.array(z.number().int().min(0).max(6)).min(1).max(7),
  gracePeriodMinutes: z.number().int().min(0).default(15),
  overtimeThresholdMinutes: z.number().int().min(0).default(480)
});

export const updateShiftSchema = createShiftSchema.partial();

export const createAttendanceSchema = z.object({
  employeeId: z.string().uuid(),
  date: z.coerce.date(),
  shiftId: z.string().uuid().optional(),
  status: attendanceStatusSchema,
  checkInTime: z.coerce.date().optional(),
  checkOutTime: z.coerce.date().optional(),
  scheduledStartTime: z.coerce.date().optional(),
  scheduledEndTime: z.coerce.date().optional(),
  breakStartTime: z.coerce.date().optional(),
  breakEndTime: z.coerce.date().optional(),
  overtimeMinutes: z.number().int().min(0).default(0),
  lateMinutes: z.number().int().min(0).default(0),
  earlyDepartureMinutes: z.number().int().min(0).default(0),
  notes: z.string().optional()
});

export const updateAttendanceSchema = createAttendanceSchema.partial();

export const createLeaveBalanceSchema = z.object({
  employeeId: z.string().uuid(),
  leaveType: leaveTypeSchema,
  year: z.number().int().min(2000).max(2100),
  totalEntitled: z.number().min(0),
  carriedForward: z.number().min(0).default(0),
  expiresAt: z.coerce.date().optional()
});

export const updateLeaveBalanceSchema = createLeaveBalanceSchema.partial();

const createLeaveRequestBaseSchema = z.object({
  employeeId: z.string().uuid(),
  leaveType: leaveTypeSchema,
  startDate: z.coerce.date(),
  endDate: z.coerce.date(),
  reason: z.string().min(1).max(1000),
  attachmentUrl: z.string().url().optional()
});

export const createLeaveRequestSchema = createLeaveRequestBaseSchema.refine(data => data.startDate <= data.endDate, {
  message: 'startDate must be before or equal to endDate',
  path: ['endDate']
});

export const approveLeaveRequestSchema = z.object({
  approvedBy: z.string().uuid(),
  approvedAt: z.coerce.date().optional()
});

export const rejectLeaveRequestSchema = z.object({
  rejectedReason: z.string().min(1).max(1000),
  approvedBy: z.string().uuid(),
  approvedAt: z.coerce.date().optional()
});

export const cancelLeaveRequestSchema = z.object({
  cancelledAt: z.coerce.date().optional()
});

export const createPayComponentSchema = z.object({
  code: z.string().min(1).max(20),
  name: z.string().min(1).max(100),
  type: payComponentTypeSchema,
  isTaxable: z.boolean().default(false),
  isFixed: z.boolean().default(false),
  calculationMethod: z.enum(['fixed', 'percentage', 'formula']),
  formula: z.string().optional(),
  percentageBase: z.string().optional(),
  maxAmount: z.number().positive().optional(),
  minAmount: z.number().min(0).optional(),
  displayOrder: z.number().int().default(0),
  appliesTo: z.array(z.string()).default([])
});

export const updatePayComponentSchema = createPayComponentSchema.partial();

export const createSalaryStructureSchema = z.object({
  employeeId: z.string().uuid(),
  effectiveDate: z.coerce.date(),
  endDate: z.coerce.date().optional(),
  baseSalary: z.number().positive(),
  currency: z.string().length(3).default('USD'),
  components: z.array(z.object({
    payComponentId: z.string().uuid(),
    amount: z.number(),
    isOverride: z.boolean().default(false)
  }))
});

export const updateSalaryStructureSchema = createSalaryStructureSchema.partial();

const createPayrollPeriodBaseSchema = z.object({
  name: z.string().min(1).max(100),
  code: z.string().min(1).max(20),
  startDate: z.coerce.date(),
  endDate: z.coerce.date(),
  payDate: z.coerce.date(),
  frequency: payFrequencySchema
});

export const createPayrollPeriodSchema = createPayrollPeriodBaseSchema
  .refine(data => data.startDate <= data.endDate, {
    message: 'startDate must be before or equal to endDate',
    path: ['endDate']
  })
  .refine(data => data.endDate <= data.payDate, {
    message: 'endDate must be before or equal to payDate',
    path: ['payDate']
  });

export const updatePayrollPeriodSchema = createPayrollPeriodBaseSchema.partial();

export const createPayrollRunSchema = z.object({
  payrollPeriodId: z.string().uuid(),
  employeeId: z.string().uuid()
});

const createPerformanceReviewBaseSchema = z.object({
  employeeId: z.string().uuid(),
  reviewerId: z.string().uuid(),
  periodStart: z.coerce.date(),
  periodEnd: z.coerce.date(),
  goals: z.array(z.object({
    description: z.string().min(1).max(500),
    weight: z.number().positive(),
    achieved: z.boolean().default(false)
  })),
  competencies: z.array(z.object({
    name: z.string().min(1).max(100),
    description: z.string().min(1).max(500)
  }))
});

export const createPerformanceReviewSchema = createPerformanceReviewBaseSchema.refine(data => data.periodStart <= data.periodEnd, {
  message: 'periodStart must be before or equal to periodEnd',
  path: ['periodEnd']
});

export const updatePerformanceReviewSchema = createPerformanceReviewBaseSchema.partial();

export const createDocumentSchema = z.object({
  employeeId: z.string().uuid(),
  type: documentTypeSchema,
  name: z.string().min(1).max(255),
  description: z.string().optional(),
  fileUrl: z.string().url(),
  fileSize: z.number().positive(),
  mimeType: z.string(),
  uploadedBy: z.string().uuid(),
  expiresAt: z.coerce.date().optional(),
  isConfidential: z.boolean().default(false),
  metadata: z.record(z.unknown()).optional()
});

export const updateDocumentSchema = createDocumentSchema.partial();

export const createHolidaySchema = z.object({
  name: z.string().min(1).max(100),
  date: z.coerce.date(),
  isRecurring: z.boolean().default(false),
  description: z.string().optional(),
  locations: z.array(z.string()).optional()
});

export const updateHolidaySchema = createHolidaySchema.partial();

export const loginSchema = z.object({
  email: z.string().email(),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128, 'Password must be at most 128 characters')
    .refine(
      data => {
        const hasUpperCase = /[A-Z]/.test(data);
        const hasLowerCase = /[a-z]/.test(data);
        const hasNumber = /[0-9]/.test(data);
        const hasSymbol = /[!@#$%^&*(),.?":{}|<>]/.test(data);
        return hasUpperCase && hasLowerCase && hasNumber && hasSymbol;
      },
      { message: 'Password must contain at least one uppercase letter, one lowercase letter, one number, and one symbol' }
    ),
  rememberMe: z.boolean().optional()
});

export const refreshTokenSchema = z.object({
  refreshToken: z.string().min(1)
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8).max(128),
  confirmPassword: z.string().min(8).max(128)
}).refine(data => data.newPassword === data.confirmPassword, {
  message: 'Passwords do not match',
  path: ['confirmPassword']
});

export const forgotPasswordSchema = z.object({
  email: z.string().email()
});

export const resetPasswordSchema = z.object({
  token: z.string().min(1),
  newPassword: z.string().min(8).max(128),
  confirmPassword: z.string().min(8).max(128)
}).refine(data => data.newPassword === data.confirmPassword, {
  message: 'Passwords do not match',
  path: ['confirmPassword']
});

export type DateRange = z.infer<typeof dateRangeSchema>;
export type CreateUserInput = z.infer<typeof createUserSchema>;
export type UpdateUserInput = z.infer<typeof updateUserSchema>;
export type CreateEmployeeInput = z.infer<typeof createEmployeeSchema>;
export type UpdateEmployeeInput = z.infer<typeof updateEmployeeSchema>;
export type CreateDepartmentInput = z.infer<typeof createDepartmentSchema>;
export type UpdateDepartmentInput = z.infer<typeof updateDepartmentSchema>;
export type CreatePositionInput = z.infer<typeof createPositionSchema>;
export type UpdatePositionInput = z.infer<typeof updatePositionSchema>;
export type CreateShiftInput = z.infer<typeof createShiftSchema>;
export type UpdateShiftInput = z.infer<typeof updateShiftSchema>;
export type CreateAttendanceInput = z.infer<typeof createAttendanceSchema>;
export type UpdateAttendanceInput = z.infer<typeof updateAttendanceSchema>;
export type CreateLeaveBalanceInput = z.infer<typeof createLeaveBalanceSchema>;
export type UpdateLeaveBalanceInput = z.infer<typeof updateLeaveBalanceSchema>;
export type CreateLeaveRequestInput = z.infer<typeof createLeaveRequestSchema>;
export type ApproveLeaveRequestInput = z.infer<typeof approveLeaveRequestSchema>;
export type RejectLeaveRequestInput = z.infer<typeof rejectLeaveRequestSchema>;
export type CancelLeaveRequestInput = z.infer<typeof cancelLeaveRequestSchema>;
export type CreatePayComponentInput = z.infer<typeof createPayComponentSchema>;
export type UpdatePayComponentInput = z.infer<typeof updatePayComponentSchema>;
export type CreateSalaryStructureInput = z.infer<typeof createSalaryStructureSchema>;
export type UpdateSalaryStructureInput = z.infer<typeof updateSalaryStructureSchema>;
export type CreatePayrollPeriodInput = z.infer<typeof createPayrollPeriodSchema>;
export type UpdatePayrollPeriodInput = z.infer<typeof updatePayrollPeriodSchema>;
export type CreatePayrollRunInput = z.infer<typeof createPayrollRunSchema>;
export type CreatePerformanceReviewInput = z.infer<typeof createPerformanceReviewSchema>;
export type UpdatePerformanceReviewInput = z.infer<typeof updatePerformanceReviewSchema>;
export type CreateDocumentInput = z.infer<typeof createDocumentSchema>;
export type UpdateDocumentInput = z.infer<typeof updateDocumentSchema>;
export type CreateHolidayInput = z.infer<typeof createHolidaySchema>;
export type UpdateHolidayInput = z.infer<typeof updateHolidaySchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type RefreshTokenInput = z.infer<typeof refreshTokenSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;