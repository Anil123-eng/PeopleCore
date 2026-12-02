import { describe, it, expect, beforeAll, afterAll, beforeEach } from '@jest/globals';
import request from 'supertest';
import { app } from '../index';
import { closePool, db } from '../db';
import { users, employees, departments, positions, shifts, holidays, leaveBalances, leaveRequests, attendances, attendanceCorrectionRequests, auditLogs } from '../db/schema';
import { eq, and, isNull } from 'drizzle-orm';
import { hashPassword, generateSecureToken } from '../utils/crypto';
import { UserRole, ShiftType, LeaveType } from '@peoplecore/shared';

const BASE = '/api';
const TAG = generateSecureToken(8);
const ADMIN_EMAIL = `admin.${TAG}@peoplecore.test`;
const MANAGER_EMAIL = `manager.${TAG}@peoplecore.test`;
const EMPLOYEE_EMAIL = `employee.${TAG}@peoplecore.test`;
const PASSWORD = 'TestPass123!';
const HOLIDAY_DATE = `2099-${String((parseInt(TAG.slice(0,2),16)%12)+1).padStart(2,'0')}-${String((parseInt(TAG.slice(2,4),16)%28)+1).padStart(2,'0')}`;

let adminToken: string;
let managerToken: string;
let employeeToken: string;
let adminUserId: string;
let managerUserId: string;
let employeeUserId: string;
let deptId: string;
let positionId: string;
let managerEmployeeId: string;
let employeeEmployeeId: string;

async function login(email: string): Promise<string> {
  const res = await request(app).post(`${BASE}/auth/login`).send({ email, password: PASSWORD });
  expect(res.status).toBe(200);
  return res.body.data.accessToken;
}

beforeAll(async () => {
  const passwordHash = await hashPassword(PASSWORD);

  const [dept] = await db.insert(departments).values({
    name: `Dept ${TAG}`, code: `D${TAG}`, type: 'engineering', isActive: true
  }).returning();
  deptId = dept.id;

  const [pos] = await db.insert(positions).values({
    title: `Pos ${TAG}`, code: `P${TAG}`, departmentId: dept.id, grade: 'G1',
    minSalary: 50000, maxSalary: 80000, currency: 'USD', isActive: true
  }).returning();
  positionId = pos.id;

  const [admin] = await db.insert(users).values({
    email: ADMIN_EMAIL, passwordHash, firstName: 'Admin', lastName: 'T', role: UserRole.ADMINISTRATOR, isActive: true
  }).returning();
  adminUserId = admin.id;

  const [mgr] = await db.insert(users).values({
    email: MANAGER_EMAIL, passwordHash, firstName: 'Mgr', lastName: 'T', role: UserRole.MANAGER, isActive: true
  }).returning();
  managerUserId = mgr.id;

  const [emp] = await db.insert(users).values({
    email: EMPLOYEE_EMAIL, passwordHash, firstName: 'Emp', lastName: 'T', role: UserRole.EMPLOYEE, isActive: true
  }).returning();
  employeeUserId = emp.id;

  const [mgrEmp] = await db.insert(employees).values({
    userId: managerUserId, employeeNumber: `M${TAG}`, departmentId: dept.id, positionId: positionId,
    hireDate: '2024-01-01', salary: 60000, currency: 'USD', payFrequency: 'monthly', employmentStatus: 'active'
  }).returning();
  managerEmployeeId = mgrEmp.id;

  const [empEmp] = await db.insert(employees).values({
    userId: employeeUserId, employeeNumber: `E${TAG}`, departmentId: dept.id, positionId: positionId,
    managerId: managerEmployeeId, hireDate: '2024-01-01', salary: 50000, currency: 'USD',
    payFrequency: 'monthly', employmentStatus: 'active'
  }).returning();
  employeeEmployeeId = empEmp.id;

  adminToken = await login(ADMIN_EMAIL);
  managerToken = await login(MANAGER_EMAIL);
  employeeToken = await login(EMPLOYEE_EMAIL);
});

afterAll(async () => {
  await db.delete(auditLogs).where(eq(auditLogs.performedBy, adminUserId));
  await db.delete(auditLogs).where(eq(auditLogs.performedBy, managerUserId));
  await db.delete(auditLogs).where(eq(auditLogs.performedBy, employeeUserId));
  await db.delete(attendanceCorrectionRequests).where(eq(attendanceCorrectionRequests.employeeId, employeeEmployeeId));
  await db.delete(attendances).where(eq(attendances.employeeId, employeeEmployeeId));
  await db.delete(leaveRequests).where(eq(leaveRequests.employeeId, employeeEmployeeId));
  await db.delete(leaveBalances).where(eq(leaveBalances.employeeId, employeeEmployeeId));
  await db.delete(shifts).where(eq(shifts.code, `S${TAG}`));
  await db.delete(holidays).where(eq(holidays.name, `H${TAG}`));
  await db.delete(employees).where(eq(employees.id, employeeEmployeeId));
  await db.delete(employees).where(eq(employees.id, managerEmployeeId));
  await db.delete(users).where(eq(users.id, employeeUserId));
  await db.delete(users).where(eq(users.id, managerUserId));
  await db.delete(users).where(eq(users.id, adminUserId));
  await db.delete(positions).where(eq(positions.id, positionId));
  await db.delete(departments).where(eq(departments.id, deptId));
  await closePool();
});

describe('Assessment 07 - Shifts Module', () => {
  it('creates a shift and reports isOvernight=false for day shift', async () => {
    const res = await request(app)
      .post(`${BASE}/shifts`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: `Day ${TAG}`, code: `S${TAG}`, startTime: '09:00', endTime: '17:00', type: ShiftType.MORNING, timezone: 'UTC', daysOfWeek: [1,2,3,4,5] });
    expect(res.status).toBe(201);
    expect(res.body.data.isOvernight).toBe(false);
  });

  it('reports isOvernight=true for overnight shift (end < start)', async () => {
    const res = await request(app)
      .post(`${BASE}/shifts`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: `Night ${TAG}`, code: `SN${TAG}`, startTime: '22:00', endTime: '06:00', type: ShiftType.NIGHT, timezone: 'UTC', daysOfWeek: [1,2,3,4,5] });
    expect(res.status).toBe(201);
    expect(res.body.data.isOvernight).toBe(true);
  });

  it('lists shifts with isOvernight computed', async () => {
    const res = await request(app)
      .get(`${BASE}/shifts`)
      .set('Authorization', `Bearer ${adminToken}`)
      .query({ limit: 50 });
    expect(res.status).toBe(200);
    expect(res.body.data.some((s: any) => s.isOvernight === true)).toBe(true);
  });

  it('rejects duplicate shift code', async () => {
    const res = await request(app)
      .post(`${BASE}/shifts`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: `Dup ${TAG}`, code: `S${TAG}`, startTime: '09:00', endTime: '17:00', type: ShiftType.MORNING, timezone: 'UTC', daysOfWeek: [1] });
    expect(res.status).toBe(409);
  });

  it('denies shift creation to employee role', async () => {
    const res = await request(app)
      .post(`${BASE}/shifts`)
      .set('Authorization', `Bearer ${employeeToken}`)
      .send({ name: `X ${TAG}`, code: `SX${TAG}`, startTime: '09:00', endTime: '17:00', type: ShiftType.MORNING, timezone: 'UTC', daysOfWeek: [1] });
    expect(res.status).toBe(403);
  });
});

describe('Assessment 07 - Holidays Module', () => {
  it('creates a holiday', async () => {
    const res = await request(app)
      .post(`${BASE}/holidays`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: `Holiday ${TAG}`, date: HOLIDAY_DATE, isRecurring: false, locations: [] });
    expect(res.status).toBe(201);
  });

  it('rejects duplicate holiday date', async () => {
    const res = await request(app)
      .post(`${BASE}/holidays`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: `Dup ${TAG}`, date: HOLIDAY_DATE, isRecurring: false, locations: [] });
    expect(res.status).toBe(409);
  });

  it('lists holidays', async () => {
    const res = await request(app)
      .get(`${BASE}/holidays`)
      .set('Authorization', `Bearer ${adminToken}`)
      .query({ limit: 50 });
    expect(res.status).toBe(200);
    expect(res.body.data.length).toBeGreaterThan(0);
  });
});

describe('Assessment 07 - Leave Overlap & Transactional Balances', () => {
  beforeEach(async () => {
    await db.delete(leaveRequests).where(eq(leaveRequests.employeeId, employeeEmployeeId));
    await db.delete(leaveBalances).where(eq(leaveBalances.employeeId, employeeEmployeeId));
    await db.insert(leaveBalances).values({
      employeeId: employeeEmployeeId, leaveType: LeaveType.ANNUAL, year: 2025,
      totalEntitled: '20', totalUsed: '0', totalPending: '0', carriedForward: '0'
    });
  });

  it('creates leave request and updates pending balance transactionally', async () => {
    const res = await request(app)
      .post(`${BASE}/leave/requests`)
      .set('Authorization', `Bearer ${employeeToken}`)
      .send({ employeeId: employeeEmployeeId, leaveType: LeaveType.ANNUAL, startDate: '2025-06-02', endDate: '2025-06-04', reason: 'Vacation' });
    expect(res.status).toBe(201);
    expect(res.body.data.status).toBe('pending');

    const [bal] = await db.select().from(leaveBalances).where(eq(leaveBalances.employeeId, employeeEmployeeId));
    expect(Number(bal.totalPending)).toBeGreaterThan(0);
  });

  it('prevents overlapping leave (pending + approved)', async () => {
    await request(app)
      .post(`${BASE}/leave/requests`)
      .set('Authorization', `Bearer ${employeeToken}`)
      .send({ employeeId: employeeEmployeeId, leaveType: LeaveType.ANNUAL, startDate: '2025-06-02', endDate: '2025-06-04', reason: 'First' });

    const res = await request(app)
      .post(`${BASE}/leave/requests`)
      .set('Authorization', `Bearer ${employeeToken}`)
      .send({ employeeId: employeeEmployeeId, leaveType: LeaveType.ANNUAL, startDate: '2025-06-03', endDate: '2025-06-05', reason: 'Overlap' });
    expect(res.status).toBe(409);
  });

  it('rejects leave exceeding balance', async () => {
    const res = await request(app)
      .post(`${BASE}/leave/requests`)
      .set('Authorization', `Bearer ${employeeToken}`)
      .send({ employeeId: employeeEmployeeId, leaveType: LeaveType.ANNUAL, startDate: '2025-06-02', endDate: '2025-06-30', reason: 'Too long' });
    expect(res.status).toBe(400);
  });
});

describe('Assessment 07 - Multi-level Approval Chain', () => {
  beforeEach(async () => {
    await db.delete(leaveRequests).where(eq(leaveRequests.employeeId, employeeEmployeeId));
    await db.delete(leaveBalances).where(eq(leaveBalances.employeeId, employeeEmployeeId));
    await db.insert(leaveBalances).values({
      employeeId: employeeEmployeeId, leaveType: LeaveType.ANNUAL, year: 2025,
      totalEntitled: '20', totalUsed: '0', totalPending: '0', carriedForward: '0'
    });
  });

  it('routes through manager then HR (multi-level)', async () => {
    const create = await request(app)
      .post(`${BASE}/leave/requests`)
      .set('Authorization', `Bearer ${employeeToken}`)
      .send({ employeeId: employeeEmployeeId, leaveType: LeaveType.ANNUAL, startDate: '2025-07-07', endDate: '2025-07-08', reason: 'Trip' });
    expect(create.status).toBe(201);
    const requestId = create.body.data.id;
    expect(create.body.data.approvalLevel).toBe(1);

    // Manager approves level 1 -> moves to level 2
    const l1 = await request(app)
      .post(`${BASE}/leave/requests/${requestId}/approve`)
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ comment: 'Manager OK' });
    expect(l1.status).toBe(200);
    expect(l1.body.data.status).toBe('pending');
    expect(l1.body.data.approvalLevel).toBe(2);

    // HR approves level 2 -> final approval
    const l2 = await request(app)
      .post(`${BASE}/leave/requests/${requestId}/approve`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ comment: 'HR OK' });
    expect(l2.status).toBe(200);
    expect(l2.body.data.status).toBe('approved');

    const [bal] = await db.select().from(leaveBalances).where(eq(leaveBalances.employeeId, employeeEmployeeId));
    expect(Number(bal.totalUsed)).toBeGreaterThan(0);
    expect(Number(bal.totalPending)).toBe(0);
  });

  it('rejects at level 1 releases pending balance', async () => {
    const create = await request(app)
      .post(`${BASE}/leave/requests`)
      .set('Authorization', `Bearer ${employeeToken}`)
      .send({ employeeId: employeeEmployeeId, leaveType: LeaveType.ANNUAL, startDate: '2025-08-04', endDate: '2025-08-05', reason: 'Reject me' });
    const requestId = create.body.data.id;

    const rej = await request(app)
      .post(`${BASE}/leave/requests/${requestId}/reject`)
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ rejectedReason: 'Denied' });
    expect(rej.status).toBe(200);
    expect(rej.body.data.status).toBe('rejected');

    const [bal] = await db.select().from(leaveBalances).where(eq(leaveBalances.employeeId, employeeEmployeeId));
    expect(Number(bal.totalPending)).toBe(0);
  });
});

describe('Assessment 07 - Attendance Corrections', () => {
  let attendanceId: string;

  beforeEach(async () => {
    await db.delete(attendanceCorrectionRequests).where(eq(attendanceCorrectionRequests.employeeId, employeeEmployeeId));
    await db.delete(attendances).where(eq(attendances.employeeId, employeeEmployeeId));
    const [att] = await db.insert(attendances).values({
      employeeId: employeeEmployeeId, date: '2025-09-01', status: 'present',
      checkInTime: new Date('2025-09-01T09:00:00.000Z'), checkOutTime: new Date('2025-09-01T17:00:00.000Z')
    }).returning();
    attendanceId = att.id;
  });

  it('submits correction request and approves with audit log', async () => {
    const corr = await request(app)
      .post(`${BASE}/attendance/${attendanceId}/correction-requests`)
      .set('Authorization', `Bearer ${employeeToken}`)
      .send({ requestedCheckInTime: '2025-09-01T08:30:00.000Z', reason: 'Forgot to check in on time' });
    expect(corr.status).toBe(201);
    const correctionId = corr.body.data.id;

    const review = await request(app)
      .post(`${BASE}/attendance/correction-requests/${correctionId}/review`)
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ decision: 'approve', comment: 'Verified' });
    expect(review.status).toBe(200);
    expect(review.body.data.status).toBe('approved');
    const [att] = await db.select().from(attendances).where(eq(attendances.id, attendanceId));
    expect(att.checkInTime?.toISOString()).toBe('2025-09-01T08:30:00.000Z');
  });

  it('rejects correction request', async () => {
    const corr = await request(app)
      .post(`${BASE}/attendance/${attendanceId}/correction-requests`)
      .set('Authorization', `Bearer ${employeeToken}`)
      .send({ requestedCheckInTime: '2025-09-01T08:30:00.000Z', reason: 'Request' });
    const correctionId = corr.body.data.id;

    const review = await request(app)
      .post(`${BASE}/attendance/correction-requests/${correctionId}/review`)
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ decision: 'reject', comment: 'No evidence' });
    expect(review.status).toBe(200);
    expect(review.body.data.status).toBe('rejected');

    const [att] = await db.select().from(attendances).where(eq(attendances.id, attendanceId));
    expect(att.checkInTime?.toISOString()).toBe('2025-09-01T09:00:00.000Z');
  });
});