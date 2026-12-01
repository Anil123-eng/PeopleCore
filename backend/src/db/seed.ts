import 'dotenv/config';
import { db } from './index';
import {
  users,
  departments,
  positions,
  employees,
  shifts,
  payComponents,
  holidays,
  leaveBalances
} from './schema';
import { hashPassword } from '../utils/crypto';
import { generateEmployeeNumber } from '@peoplecore/shared';

async function seed() {
  console.log('Seeding database...');

  const passwordHash = await hashPassword('Admin@123');

  const [adminUser] = await db.insert(users).values({
    email: 'admin@peoplecore.com',
    passwordHash,
    firstName: 'System',
    lastName: 'Administrator',
    role: 'administrator',
    isActive: true,
    emailVerifiedAt: new Date()
  }).returning();

  const [hrUser] = await db.insert(users).values({
    email: 'hr@peoplecore.com',
    passwordHash,
    firstName: 'HR',
    lastName: 'Officer',
    role: 'hr_officer',
    isActive: true,
    emailVerifiedAt: new Date()
  }).returning();

  const [payrollUser] = await db.insert(users).values({
    email: 'payroll@peoplecore.com',
    passwordHash,
    firstName: 'Payroll',
    lastName: 'Specialist',
    role: 'payroll_specialist',
    isActive: true,
    emailVerifiedAt: new Date()
  }).returning();

  const [managerUser] = await db.insert(users).values({
    email: 'manager@peoplecore.com',
    passwordHash,
    firstName: 'John',
    lastName: 'Manager',
    role: 'manager',
    isActive: true,
    emailVerifiedAt: new Date()
  }).returning();

  const [employeeUser] = await db.insert(users).values({
    email: 'employee@peoplecore.com',
    passwordHash,
    firstName: 'Jane',
    lastName: 'Employee',
    role: 'employee',
    isActive: true,
    emailVerifiedAt: new Date()
  }).returning();

  const [engDept] = await db.insert(departments).values({
    name: 'Engineering',
    code: 'ENG',
    description: 'Software Engineering Department',
    type: 'engineering',
    headId: managerUser.id,
    isActive: true
  }).returning();

  const [hrDept] = await db.insert(departments).values({
    name: 'Human Resources',
    code: 'HR',
    description: 'Human Resources Department',
    type: 'hr',
    headId: hrUser.id,
    isActive: true
  }).returning();

  const [financeDept] = await db.insert(departments).values({
    name: 'Finance',
    code: 'FIN',
    description: 'Finance and Accounting Department',
    type: 'finance',
    headId: payrollUser.id,
    isActive: true
  }).returning();

  const [salesDept] = await db.insert(departments).values({
    name: 'Sales',
    code: 'SAL',
    description: 'Sales Department',
    type: 'sales',
    isActive: true
  }).returning();

  const [engPos] = await db.insert(positions).values({
    title: 'Software Engineer',
    code: 'SE',
    departmentId: engDept.id,
    description: 'Software Engineering Position',
    grade: 'L3',
    minSalary: '80000',
    maxSalary: '150000',
    currency: 'USD',
    isActive: true
  }).returning();

  const [srEngPos] = await db.insert(positions).values({
    title: 'Senior Software Engineer',
    code: 'SSE',
    departmentId: engDept.id,
    description: 'Senior Software Engineering Position',
    grade: 'L4',
    minSalary: '120000',
    maxSalary: '200000',
    currency: 'USD',
    reportsToId: engPos.id,
    isActive: true
  }).returning();

  const [hrPos] = await db.insert(positions).values({
    title: 'HR Specialist',
    code: 'HRS',
    departmentId: hrDept.id,
    description: 'Human Resources Specialist',
    grade: 'L2',
    minSalary: '50000',
    maxSalary: '80000',
    currency: 'USD',
    isActive: true
  }).returning();

  const [payrollPos] = await db.insert(positions).values({
    title: 'Payroll Specialist',
    code: 'PRS',
    departmentId: financeDept.id,
    description: 'Payroll Specialist Position',
    grade: 'L3',
    minSalary: '60000',
    maxSalary: '90000',
    currency: 'USD',
    isActive: true
  }).returning();

  const [managerEmp] = await db.insert(employees).values({
    userId: managerUser.id,
    employeeNumber: generateEmployeeNumber(),
    departmentId: engDept.id,
    positionId: srEngPos.id,
    hireDate: '2020-01-15',
    employmentStatus: 'active',
    salary: '130000',
    currency: 'USD',
    payFrequency: 'monthly'
  }).returning();

  const [hrEmp] = await db.insert(employees).values({
    userId: hrUser.id,
    employeeNumber: generateEmployeeNumber(),
    departmentId: hrDept.id,
    positionId: hrPos.id,
    hireDate: '2019-03-01',
    employmentStatus: 'active',
    salary: '70000',
    currency: 'USD',
    payFrequency: 'monthly'
  }).returning();

  const [payrollEmp] = await db.insert(employees).values({
    userId: payrollUser.id,
    employeeNumber: generateEmployeeNumber(),
    departmentId: financeDept.id,
    positionId: payrollPos.id,
    hireDate: '2021-06-01',
    employmentStatus: 'active',
    salary: '75000',
    currency: 'USD',
    payFrequency: 'monthly'
  }).returning();

  const [employeeEmp] = await db.insert(employees).values({
    userId: employeeUser.id,
    employeeNumber: generateEmployeeNumber(),
    departmentId: engDept.id,
    positionId: engPos.id,
    managerId: managerEmp.id,
    hireDate: '2022-02-01',
    employmentStatus: 'active',
    salary: '90000',
    currency: 'USD',
    payFrequency: 'monthly'
  }).returning();

  await db.insert(shifts).values([
    {
      name: 'Morning Shift',
      code: 'MORN',
      departmentId: engDept.id,
      startTime: '09:00',
      endTime: '17:00',
      breakDuration: 60,
      type: 'morning',
      timezone: 'UTC',
      daysOfWeek: [1, 2, 3, 4, 5],
      gracePeriodMinutes: 15,
      overtimeThresholdMinutes: 480
    },
    {
      name: 'Afternoon Shift',
      code: 'AFTN',
      departmentId: engDept.id,
      startTime: '13:00',
      endTime: '21:00',
      breakDuration: 60,
      type: 'afternoon',
      timezone: 'UTC',
      daysOfWeek: [1, 2, 3, 4, 5],
      gracePeriodMinutes: 15,
      overtimeThresholdMinutes: 480
    },
    {
      name: 'Night Shift',
      code: 'NIGHT',
      departmentId: engDept.id,
      startTime: '21:00',
      endTime: '05:00',
      breakDuration: 60,
      type: 'night',
      timezone: 'UTC',
      daysOfWeek: [1, 2, 3, 4, 5],
      gracePeriodMinutes: 15,
      overtimeThresholdMinutes: 480
    }
  ]);

  await db.insert(payComponents).values([
    { code: 'BASE', name: 'Base Salary', type: 'earning', isTaxable: true, isFixed: true, calculationMethod: 'fixed', displayOrder: 1, isActive: true, appliesTo: ['all'] },
    { code: 'HRA', name: 'House Rent Allowance', type: 'earning', isTaxable: true, isFixed: false, calculationMethod: 'percentage', percentageBase: 'BASE', displayOrder: 2, isActive: true, appliesTo: ['all'] },
    { code: 'LTA', name: 'Leave Travel Allowance', type: 'earning', isTaxable: false, isFixed: true, calculationMethod: 'fixed', displayOrder: 3, isActive: true, appliesTo: ['all'] },
    { code: 'MEDICAL', name: 'Medical Allowance', type: 'earning', isTaxable: false, isFixed: true, calculationMethod: 'fixed', displayOrder: 4, isActive: true, appliesTo: ['all'] },
    { code: 'OVERTIME', name: 'Overtime Pay', type: 'earning', isTaxable: true, isFixed: false, calculationMethod: 'formula', formula: 'BASE / 2080 * 1.5 * OVERTIME_HOURS', displayOrder: 5, isActive: true, appliesTo: ['all'] },
    { code: 'BONUS', name: 'Performance Bonus', type: 'earning', isTaxable: true, isFixed: false, calculationMethod: 'formula', formula: 'BASE * PERFORMANCE_RATING * 0.1', displayOrder: 6, isActive: true, appliesTo: ['all'] },
    { code: 'PF', name: 'Provident Fund', type: 'deduction', isTaxable: false, isFixed: false, calculationMethod: 'percentage', percentageBase: 'BASE', maxAmount: '1800', displayOrder: 10, isActive: true, appliesTo: ['all'] },
    { code: 'ESI', name: 'Employee State Insurance', type: 'deduction', isTaxable: false, isFixed: false, calculationMethod: 'percentage', percentageBase: 'GROSS', maxAmount: '100', displayOrder: 11, isActive: true, appliesTo: ['all'] },
    { code: 'TAX', name: 'Income Tax', type: 'tax', isTaxable: true, isFixed: false, calculationMethod: 'formula', formula: 'TAX_SLAB(TAXABLE_INCOME)', displayOrder: 20, isActive: true, appliesTo: ['all'] },
    { code: 'PT', name: 'Professional Tax', type: 'tax', isTaxable: false, isFixed: true, calculationMethod: 'fixed', displayOrder: 21, isActive: true, appliesTo: ['all'] }
  ]);

  await db.insert(holidays).values([
    { name: 'New Year\'s Day', date: new Date('2024-01-01'), isRecurring: true, isActive: true, description: 'New Year celebration', locations: ['all'] },
    { name: 'Independence Day', date: new Date('2024-07-04'), isRecurring: true, isActive: true, description: 'US Independence Day', locations: ['all'] },
    { name: 'Thanksgiving', date: new Date('2024-11-28'), isRecurring: false, isActive: true, description: 'Thanksgiving Day', locations: ['all'] },
    { name: 'Christmas', date: new Date('2024-12-25'), isRecurring: true, isActive: true, description: 'Christmas Day', locations: ['all'] }
  ]);

  const leaveTypes = ['annual', 'sick', 'maternity', 'paternity', 'bereavement', 'unpaid', 'compensatory'] as const;
  const currentYear = new Date().getFullYear();
  
  for (const emp of [managerEmp, hrEmp, payrollEmp, employeeEmp]) {
    for (const leaveType of leaveTypes) {
      const entitled = leaveType === 'annual' ? 20 : leaveType === 'sick' ? 10 : 5;
      await db.insert(leaveBalances).values({
        employeeId: emp.id,
        leaveType,
        year: currentYear,
        totalEntitled: entitled.toString(),
        totalUsed: '0',
        totalPending: '0',
        carriedForward: '0'
      });
    }
  }

  console.log('Seeding completed successfully');
}

seed().catch((error) => {
  console.error('Seeding failed:', error);
  process.exit(1);
});
