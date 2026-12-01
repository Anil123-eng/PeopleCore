export enum UserRole {
  EMPLOYEE = 'employee',
  MANAGER = 'manager',
  HR_OFFICER = 'hr_officer',
  PAYROLL_SPECIALIST = 'payroll_specialist',
  ADMINISTRATOR = 'administrator'
}

export enum EmploymentStatus {
  ACTIVE = 'active',
  ONBOARDING = 'onboarding',
  ON_LEAVE = 'on_leave',
  TERMINATED = 'terminated',
  SUSPENDED = 'suspended'
}

export enum DepartmentType {
  ENGINEERING = 'engineering',
  SALES = 'sales',
  MARKETING = 'marketing',
  HR = 'hr',
  FINANCE = 'finance',
  OPERATIONS = 'operations',
  EXECUTIVE = 'executive'
}

export enum LeaveType {
  ANNUAL = 'annual',
  SICK = 'sick',
  MATERNITY = 'maternity',
  PATERNITY = 'paternity',
  BEREAVEMENT = 'bereavement',
  UNPAID = 'unpaid',
  COMPENSATORY = 'compensatory'
}

export enum LeaveStatus {
  PENDING = 'pending',
  APPROVED = 'approved',
  REJECTED = 'rejected',
  CANCELLED = 'cancelled'
}

export enum AttendanceStatus {
  PRESENT = 'present',
  ABSENT = 'absent',
  LATE = 'late',
  EARLY_DEPARTURE = 'early_departure',
  OVERTIME = 'overtime',
  ON_LEAVE = 'on_leave',
  HOLIDAY = 'holiday'
}

export enum ShiftType {
  MORNING = 'morning',
  AFTERNOON = 'afternoon',
  NIGHT = 'night',
  ROTATING = 'rotating',
  FLEXIBLE = 'flexible'
}

export enum PayrollStatus {
  DRAFT = 'draft',
  CALCULATED = 'calculated',
  APPROVED = 'approved',
  PROCESSED = 'processed',
  PAID = 'paid',
  CANCELLED = 'cancelled'
}

export enum PayComponentType {
  EARNING = 'earning',
  DEDUCTION = 'deduction',
  TAX = 'tax',
  BENEFIT = 'benefit'
}

export enum PayFrequency {
  WEEKLY = 'weekly',
  BIWEEKLY = 'biweekly',
  SEMIMONTHLY = 'semimonthly',
  MONTHLY = 'monthly'
}

export enum PerformanceReviewStatus {
  DRAFT = 'draft',
  IN_PROGRESS = 'in_progress',
  SUBMITTED = 'submitted',
  ACKNOWLEDGED = 'acknowledged',
  COMPLETED = 'completed'
}

export enum DocumentType {
  CONTRACT = 'contract',
  ID_PROOF = 'id_proof',
  ADDRESS_PROOF = 'address_proof',
  BANK_DETAILS = 'bank_details',
  TAX_DOCUMENT = 'tax_document',
  PERFORMANCE_REVIEW = 'performance_review',
  MEDICAL_CERTIFICATE = 'medical_certificate',
  OTHER = 'other'
}

export interface BaseEntity {
  id: string;
  createdAt: Date;
  updatedAt: Date;
  createdBy?: string;
  updatedBy?: string;
}

export interface User extends BaseEntity {
  email: string;
  passwordHash: string;
  firstName: string;
  lastName: string;
  phone?: string;
  avatarUrl?: string;
  role: UserRole;
  isActive: boolean;
  lastLoginAt?: Date;
  emailVerifiedAt?: Date;
}

export interface Employee extends BaseEntity {
  userId: string;
  employeeNumber: string;
  departmentId: string;
  positionId: string;
  managerId?: string;
  hireDate: Date;
  terminationDate?: Date;
  employmentStatus: EmploymentStatus;
  salary: number;
  currency: string;
  payFrequency: PayFrequency;
  bankAccount?: BankAccount;
  emergencyContact?: EmergencyContact;
  address?: Address;
  dateOfBirth?: Date;
  gender?: string;
  nationality?: string;
  maritalStatus?: string;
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
  address?: Address;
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
}

export interface Attendance extends BaseEntity {
  employeeId: string;
  date: Date;
  shiftId?: string;
  status: AttendanceStatus;
  checkInTime?: Date;
  checkOutTime?: Date;
  scheduledStartTime?: Date;
  scheduledEndTime?: Date;
  breakStartTime?: Date;
  breakEndTime?: Date;
  overtimeMinutes: number;
  lateMinutes: number;
  earlyDepartureMinutes: number;
  notes?: string;
  approvedBy?: string;
  approvedAt?: Date;
}

export interface LeaveBalance extends BaseEntity {
  employeeId: string;
  leaveType: LeaveType;
  year: number;
  totalEntitled: number;
  totalUsed: number;
  totalPending: number;
  carriedForward: number;
  expiresAt?: Date;
}

export interface LeaveRequest extends BaseEntity {
  employeeId: string;
  leaveType: LeaveType;
  startDate: Date;
  endDate: Date;
  totalDays: number;
  reason: string;
  status: LeaveStatus;
  requestedAt: Date;
  approvedBy?: string;
  approvedAt?: Date;
  rejectedReason?: string;
  cancelledAt?: Date;
  attachmentUrl?: string;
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
  effectiveDate: Date;
  endDate?: Date;
  baseSalary: number;
  currency: string;
  components: SalaryComponent[];
  totalGross: number;
  totalDeductions: number;
  netPay: number;
}

export interface SalaryComponent extends BaseEntity {
  salaryStructureId: string;
  payComponentId: string;
  amount: number;
  isOverride: boolean;
}

export interface PayrollPeriod extends BaseEntity {
  name: string;
  code: string;
  startDate: Date;
  endDate: Date;
  payDate: Date;
  frequency: PayFrequency;
  status: PayrollStatus;
  isLocked: boolean;
  processedAt?: Date;
  processedBy?: string;
}

export interface PayrollRun extends BaseEntity {
  payrollPeriodId: string;
  employeeId: string;
  status: PayrollStatus;
  grossPay: number;
  totalDeductions: number;
  netPay: number;
  components: PayrollComponent[];
  calculatedAt?: Date;
  approvedBy?: string;
  approvedAt?: Date;
  paidAt?: Date;
  paidBy?: string;
  bankReference?: string;
  notes?: string;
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
  generatedAt: Date;
  generatedBy: string;
  downloadUrl?: string;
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
  periodStart: Date;
  periodEnd: Date;
  status: PerformanceReviewStatus;
  overallRating?: number;
  goals: PerformanceGoal[];
  competencies: PerformanceCompetency[];
  strengths?: string;
  areasForImprovement?: string;
  employeeComments?: string;
  reviewerComments?: string;
  submittedAt?: Date;
  acknowledgedAt?: Date;
  completedAt?: Date;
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
  expiresAt?: Date;
  isConfidential: boolean;
  metadata?: Record<string, unknown>;
}

export interface AuditLog extends BaseEntity {
  entityType: string;
  entityId: string;
  action: 'create' | 'update' | 'delete' | 'view' | 'export';
  performedBy: string;
  performedAt: Date;
  oldValues?: Record<string, unknown>;
  newValues?: Record<string, unknown>;
  ipAddress?: string;
  userAgent?: string;
  requestId?: string;
}

export interface Holiday extends BaseEntity {
  name: string;
  date: Date;
  isRecurring: boolean;
  description?: string;
  locations?: string[];
  isActive: boolean;
}

export interface Timezone {
  id: string;
  name: string;
  offset: string;
  dstOffset?: string;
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

export interface RefreshTokenPayload {
  sub: string;
  tokenId: string;
  iat: number;
  exp: number;
}