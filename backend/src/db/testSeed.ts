import { db } from './index';
import { departments, employees, positions, users } from './schema';
import { TEST_ADMIN_EMAIL, TEST_EMPLOYEE_EMAIL, TEST_SECOND_EMPLOYEE_EMAIL, TEST_EMPLOYEE_ID, TEST_SECOND_EMPLOYEE_ID, TEST_USER_PASSWORD } from '../config/testFixtures';
import { hashPassword } from '../utils/crypto';

export async function seedTestDatabase(): Promise<void> {
  const passwordHash = await hashPassword(TEST_USER_PASSWORD);

  const [admin] = await db.insert(users).values({
    email: TEST_ADMIN_EMAIL,
    passwordHash,
    firstName: 'Integration',
    lastName: 'Administrator',
    role: 'administrator',
    isActive: true,
    emailVerifiedAt: new Date()
  }).onConflictDoUpdate({
    target: users.email,
    set: {
      passwordHash,
      firstName: 'Integration',
      lastName: 'Administrator',
      role: 'administrator',
      isActive: true,
      emailVerifiedAt: new Date()
    }
  }).returning({ id: users.id });

  const [employee] = await db.insert(users).values({
    email: TEST_EMPLOYEE_EMAIL,
    passwordHash,
    firstName: 'Test',
    lastName: 'Employee',
    role: 'employee',
    isActive: true,
    emailVerifiedAt: new Date()
  }).onConflictDoUpdate({
    target: users.email,
    set: {
      passwordHash,
      firstName: 'Test',
      lastName: 'Employee',
      role: 'employee',
      isActive: true,
      emailVerifiedAt: new Date()
    }
  }).returning({ id: users.id });

  const [secondEmployee] = await db.insert(users).values({
    email: TEST_SECOND_EMPLOYEE_EMAIL,
    passwordHash,
    firstName: 'Second',
    lastName: 'Test Employee',
    role: 'employee',
    isActive: true,
    emailVerifiedAt: new Date()
  }).onConflictDoUpdate({
    target: users.email,
    set: {
      passwordHash,
      firstName: 'Second',
      lastName: 'Test Employee',
      role: 'employee',
      isActive: true,
      emailVerifiedAt: new Date()
    }
  }).returning({ id: users.id });

  const [department] = await db.insert(departments).values({
    name: 'Integration Test Department',
    code: 'ITEST',
    type: 'engineering',
    isActive: true,
    headId: admin.id
  }).onConflictDoUpdate({
    target: departments.code,
    set: {
      name: 'Integration Test Department',
      type: 'engineering',
      isActive: true,
      headId: admin.id
    }
  }).returning({ id: departments.id });

  const [position] = await db.insert(positions).values({
    title: 'Integration Test Position',
    code: 'ITEST',
    departmentId: department.id,
    grade: 'T1',
    minSalary: '0',
    maxSalary: '100000',
    currency: 'USD',
    isActive: true
  }).onConflictDoUpdate({
    target: positions.code,
    set: {
      title: 'Integration Test Position',
      departmentId: department.id,
      grade: 'T1',
      minSalary: '0',
      maxSalary: '100000',
      currency: 'USD',
      isActive: true
    }
  }).returning({ id: positions.id });

  await db.insert(employees).values([
    {
      id: TEST_EMPLOYEE_ID,
      userId: employee.id,
      employeeNumber: 'ITEST-0001',
      departmentId: department.id,
      positionId: position.id,
      hireDate: '2024-01-15',
      employmentStatus: 'active',
      salary: '75000',
      currency: 'USD',
      payFrequency: 'monthly'
    },
    {
      id: TEST_SECOND_EMPLOYEE_ID,
      userId: secondEmployee.id,
      employeeNumber: 'ITEST-0002',
      departmentId: department.id,
      positionId: position.id,
      hireDate: '2024-01-15',
      employmentStatus: 'active',
      salary: '75000',
      currency: 'USD',
      payFrequency: 'monthly'
    }
  ]).onConflictDoUpdate({
    target: employees.id,
    set: {
      departmentId: department.id,
      positionId: position.id,
      hireDate: '2024-01-15',
      employmentStatus: 'active',
      salary: '75000',
      currency: 'USD',
      payFrequency: 'monthly'
    }
  });
}
