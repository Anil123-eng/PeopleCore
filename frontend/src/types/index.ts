export type UserRole = 'employee' | 'manager' | 'hr_officer' | 'payroll_specialist' | 'administrator';
export type EmploymentStatus = 'active' | 'onboarding' | 'on_leave' | 'terminated' | 'suspended';
export type DepartmentType = 'engineering' | 'sales' | 'marketing' | 'hr' | 'finance' | 'operations' | 'executive';
export type LeaveType = 'annual' | 'sick' | 'maternity' | 'paternity' | 'bereavement' | 'unpaid' | 'compensatory';
export type LeaveStatus = 'pending' | 'approved' | 'rejected' | 'cancelled';
export type AttendanceStatus = 'present' | 'absent' | 'late' | 'early_departure' | 'overtime' | 'on_leave' | 'holiday';
export type ShiftType = 'morning' | 'afternoon' | 'night' | 'rotating' | 'flexible';
export type PayrollStatus = 'draft' | 'calculated' | 'approved' | 'processed' | 'paid' | 'cancelled';
export type PayComponentType = 'earning' | 'deduction' | 'tax' | 'benefit';
export type PayFrequency = 'weekly' | 'biweekly' | 'semimonthly' | 'monthly';
export type PerformanceReviewStatus = 'draft' | 'in_progress' | 'submitted' | 'acknowledged' | 'completed';
export type DocumentType = 'contract' | 'id_proof' | 'address_proof' | 'bank_details' | 'tax_document' | 'performance_review' | 'medical_certificate' | 'other';

export interface BaseEntity {
  id: string;
  createdAt: string;
  updatedAt: string;
  createdBy?: string;
  updatedBy?: string;
}

export interface User extends BaseEntity {
  email: string;
  firstName: string;
  lastName: string;
  phone?: string;
  avatarUrl?: string;
  role: UserRole;
  isActive: boolean;
  lastLoginAt?: string;
  emailVerifiedAt?: string;
}

export interface Department extends BaseEntity {
  name: string;
  code: string;
  description?: string;
  parentId?: string;
  headId?: string;
  type: DepartmentType;
  isActive: boolean;
  budget?: number;
  children?: Department[];
  head?: User;
  employeeCount?: number;
}

export interface Position extends BaseEntity {
  title: string;
  code: string;
  departmentId: string;
  description?: string;
  grade: string;
  minSalary: number;
  maxSalary: number;
  currency: string;
  reportsToId?: string;
  isActive: boolean;
  department?: Department;
  reportsTo?: Position;
  employeeCount?: number;
}

export interface Employee extends BaseEntity {
  userId: string;
  employeeNumber: string;
  departmentId: string;
  positionId: string;
  managerId?: string;
  hireDate: string;
  terminationDate?: string;
  employmentStatus: EmploymentStatus;
  salary: number;
  currency: string;
  payFrequency: PayFrequency;
  user?: User;
  department?: Department;
  position?: Position;
  manager?: Employee;
  directReports?: Employee[];
  bankAccount?: BankAccount;
  emergencyContact?: EmergencyContact;
  address?: Address;
  dateOfBirth?: string;
  gender?: string;
  nationality?: string;
  maritalStatus?: string;
}

export interface BankAccount extends BaseEntity {
  employeeId: string;
  bankName: string;
  accountNumber: string;
  routingNumber: string;
  accountType: 'checking' | 'savings';
  isPrimary: boolean;
}

export interface EmergencyContact extends BaseEntity {
  employeeId: string;
  name: string;
  relationship: string;
  phone: string;
  email?: string;
  addressLine1?: string;
  addressLine2?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  country?: string;
}

export interface Address extends BaseEntity {
  employeeId?: string;
  line1: string;
  line2?: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  type: 'home' | 'work' | 'mailing';
}

export interface Shift extends BaseEntity {
  name: string;
  code: string;
  departmentId?: string;
  startTime: string;
  endTime: string;
  breakDuration: number;
  type: ShiftType;
  timezone: string;
  daysOfWeek: number[];
  isActive: boolean;
  gracePeriodMinutes: number;
  overtimeThresholdMinutes: number;
  department?: Department;
}

export interface Attendance extends BaseEntity {
  employeeId: string;
  date: string;
  shiftId?: string;
  status: AttendanceStatus;
  checkInTime?: string;
  checkOutTime?: string;
  scheduledStartTime?: string;
  scheduledEndTime?: string;
  breakStartTime?: string;
  breakEndTime?: string;
  overtimeMinutes: number;
  lateMinutes: number;
  earlyDepartureMinutes: number;
  notes?: string;
  approvedBy?: string;
  approvedAt?: string;
  employee?: Employee;
  shift?: Shift;
  approvedByUser?: User;
}

export interface LeaveBalance extends BaseEntity {
  employeeId: string;
  leaveType: LeaveType;
  year: number;
  totalEntitled: number;
  totalUsed: number;
  totalPending: number;
  carriedForward: number;
  expiresAt?: string;
  employee?: Employee;
  available: number;
}

export interface LeaveRequest extends BaseEntity {
  employeeId: string;
  leaveType: LeaveType;
  startDate: string;
  endDate: string;
  totalDays: number;
  reason: string;
  status: LeaveStatus;
  requestedAt: string;
  approvedBy?: string;
  approvedAt?: string;
  rejectedReason?: string;
  cancelledAt?: string;
  attachmentUrl?: string;
  employee?: Employee;
  approvedByUser?: User;
}

export interface PayComponent extends BaseEntity {
  code: string;
  name: string;
  type: PayComponentType;
  isTaxable: boolean;
  isFixed: boolean;
  calculationMethod: 'fixed' | 'percentage' | 'formula';
  formula?: string;
  percentageBase?: string;
  maxAmount?: number;
  minAmount?: number;
  displayOrder: number;
  isActive: boolean;
  appliesTo: string[];
}

export interface SalaryStructure extends BaseEntity {
  employeeId: string;
  effectiveDate: string;
  endDate?: string;
  baseSalary: number;
  currency: string;
  components: SalaryComponent[];
  totalGross: number;
  totalDeductions: number;
  netPay: number;
  employee?: Employee;
}

export interface SalaryComponent extends BaseEntity {
  salaryStructureId: string;
  payComponentId: string;
  amount: number;
  isOverride: boolean;
  payComponent?: PayComponent;
}

export interface PayrollPeriod extends BaseEntity {
  name: string;
  code: string;
  startDate: string;
  endDate: string;
  payDate: string;
  frequency: PayFrequency;
  status: PayrollStatus;
  isLocked: boolean;
  processedAt?: string;
  processedBy?: string;
  runs?: PayrollRun[];
}

export interface PayrollRun extends BaseEntity {
  payrollPeriodId: string;
  employeeId: string;
  status: PayrollStatus;
  grossPay: number;
  totalDeductions: number;
  netPay: number;
  components: PayrollComponent[];
  calculatedAt?: string;
  approvedBy?: string;
  approvedAt?: string;
  paidAt?: string;
  paidBy?: string;
  bankReference?: string;
  notes?: string;
  payrollPeriod?: PayrollPeriod;
  employee?: Employee;
  approvedByUser?: User;
  paidByUser?: User;
  payslip?: Payslip;
}

export interface PayrollComponent {
  payComponentId: string;
  code: string;
  name: string;
  type: PayComponentType;
  amount: number;
  isTaxable: boolean;
}

export interface Payslip extends BaseEntity {
  payrollRunId: string;
  employeeId: string;
  payrollPeriodId: string;
  documentNumber: string;
  grossPay: number;
  totalDeductions: number;
  netPay: number;
  components: PayslipComponent[];
  ytdGross: number;
  ytdDeductions: number;
  ytdNet: number;
  generatedAt: string;
  generatedBy: string;
  downloadUrl?: string;
  payrollRun?: PayrollRun;
  employee?: Employee;
  payrollPeriod?: PayrollPeriod;
  generatedByUser?: User;
}

export interface PayslipComponent {
  payComponentId: string;
  code: string;
  name: string;
  type: PayComponentType;
  amount: number;
  isTaxable: boolean;
}

export interface PerformanceReview extends BaseEntity {
  employeeId: string;
  reviewerId: string;
  periodStart: string;
  periodEnd: string;
  status: PerformanceReviewStatus;
  overallRating?: number;
  goals: PerformanceGoal[];
  competencies: PerformanceCompetency[];
  strengths?: string;
  areasForImprovement?: string;
  employeeComments?: string;
  reviewerComments?: string;
  submittedAt?: string;
  acknowledgedAt?: string;
  completedAt?: string;
  employee?: Employee;
  reviewer?: User;
}

export interface PerformanceGoal {
  id: string;
  description: string;
  weight: number;
  rating?: number;
  comments?: string;
  achieved: boolean;
}

export interface PerformanceCompetency {
  id: string;
  name: string;
  description: string;
  rating?: number;
  comments?: string;
}

export interface Document extends BaseEntity {
  employeeId: string;
  type: DocumentType;
  name: string;
  description?: string;
  fileUrl: string;
  fileSize: number;
  mimeType: string;
  uploadedBy: string;
  expiresAt?: string;
  isConfidential: boolean;
  metadata?: Record<string, unknown>;
  employee?: Employee;
  uploadedByUser?: User;
}

export interface AuditLog extends BaseEntity {
  entityType: string;
  entityId: string;
  action: 'create' | 'update' | 'delete' | 'view' | 'export';
  performedBy: string;
  performedAt: string;
  oldValues?: Record<string, unknown>;
  newValues?: Record<string, unknown>;
  ipAddress?: string;
  userAgent?: string;
  requestId?: string;
  performedByUser?: User;
}

export interface Holiday extends BaseEntity {
  name: string;
  date: string;
  isRecurring: boolean;
  description?: string;
  locations?: string[];
  isActive: boolean;
}

export interface RefreshToken extends BaseEntity {
  userId: string;
  token: string;
  expiresAt: string;
  revokedAt?: string;
}

export interface PaginationParams {
  page: number;
  limit: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export interface PaginatedResponse<T> {
  data: T[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
    details?: Record<string, unknown>;
  };
  requestId: string;
  timestamp: string;
}

export interface JwtPayload {
  sub: string;
  email: string;
  role: UserRole;
  employeeId?: string;
  permissions: string[];
  iat: number;
  exp: number;
}

export interface LoginInput {
  email: string;
  password: string;
  rememberMe?: boolean;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  user: User;
}

export interface DateRange {
  startDate: string;
  endDate: string;
}

export interface EmployeeAttendanceSummary {
  employee: Employee;
  presentDays: number;
  absentDays: number;
  lateDays: number;
  overtimeMinutes: number;
  leaveDays: number;
}

export interface LeaveBalanceSummary {
  employee: Employee;
  balances: LeaveBalance[];
}

export interface PayrollSummary {
  period: PayrollPeriod;
  totalEmployees: number;
  totalGross: number;
  totalDeductions: number;
  totalNet: number;
  status: PayrollStatus;
}