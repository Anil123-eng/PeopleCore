import { Pool, PoolClient } from 'pg';
import { db, pool } from '../db';

export interface TransactionOptions {
  isolationLevel?: 'READ_UNCOMMITTED' | 'READ_COMMITTED' | 'REPEATABLE_READ' | 'SERIALIZABLE';
  readOnly?: boolean;
  deferrable?: boolean;
}

export async function withTransaction<T>(
  callback: (client: PoolClient) => Promise<T>,
  options: TransactionOptions = {}
): Promise<T> {
  const client = await pool.connect();
  
  try {
    await client.query('BEGIN');
    
    if (options.isolationLevel) {
      await client.query(`SET TRANSACTION ISOLATION LEVEL ${options.isolationLevel}`);
    }
    
    if (options.readOnly) {
      await client.query('SET TRANSACTION READ ONLY');
    }
    
    if (options.deferrable) {
      await client.query('SET TRANSACTION DEFERRABLE');
    }
    
    const result = await callback(client);
    
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

export async function withRetry<T>(
  callback: () => Promise<T>,
  options: {
    maxAttempts?: number;
    delayMs?: number;
    backoff?: number;
    retryableErrors?: string[];
  } = {}
): Promise<T> {
  const {
    maxAttempts = 3,
    delayMs = 1000,
    backoff = 2,
    retryableErrors = [
      'ECONNREFUSED',
      'ETIMEDOUT',
      'ENOTFOUND',
      'ENETUNREACH',
      'EHOSTUNREACH',
      'EAI_AGAIN',
      '57P01',
      '57P02',
      '57P03',
      '40001'
    ]
  } = options;
  
  let lastError: Error;
  
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await callback();
    } catch (error) {
      lastError = error as Error;
      
      const isRetryable = retryableErrors.some(code => 
        (error as any).code === code || error.message.includes(code)
      );
      
      if (!isRetryable || attempt === maxAttempts) {
        throw error;
      }
      
      const delay = delayMs * Math.pow(backoff, attempt - 1);
      await new Promise(resolve => setTimeout(resolve, delay));
    }
  }
  
  throw lastError!;
}

export interface OptimisticLockOptions {
  versionColumn?: string;
  maxRetries?: number;
}

export async function optimisticUpdate<T>(
  tableName: string,
  id: string,
  updates: Record<string, any>,
  expectedVersion: number,
  options: OptimisticLockOptions = {}
): Promise<T | null> {
  const { versionColumn = 'version', maxRetries = 3 } = options;
  
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    const setClause = Object.entries(updates)
      .map(([key, value], index) => `${key} = $${index + 2}`)
      .join(', ');
    
    const values = [id, ...Object.values(updates), expectedVersion];
    
    const query = `
      UPDATE ${tableName}
      SET ${setClause}, ${versionColumn} = ${versionColumn} + 1, updated_at = NOW()
      WHERE id = $1 AND ${versionColumn} = $${values.length}
      RETURNING *
    `;
    
    const result = await db.query(query, values);
    
    if (result.rows.length > 0) {
      return result.rows[0];
    }
    
    if (attempt === maxRetries) {
      throw new Error('Optimistic lock failed: record was modified by another transaction');
    }
    
    await new Promise(resolve => setTimeout(resolve, 50 * attempt));
  }
  
  return null;
}

export function generateEntityTag(data: any): string {
  const str = JSON.stringify(data);
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  return `"${Math.abs(hash).toString(16)}"`;
}

export function checkEntityTag(etag: string, data: any): boolean {
  return generateEntityTag(data) === etag;
}

export interface AuditLogEntry {
  entityType: string;
  entityId: string;
  action: 'create' | 'update' | 'delete' | 'view' | 'export';
  performedBy: string;
  oldValues?: Record<string, any>;
  newValues?: Record<string, any>;
  ipAddress?: string;
  userAgent?: string;
  requestId?: string;
}

export async function createAuditLog(entry: AuditLogEntry): Promise<void> {
  await db.insert({
    entityType: entry.entityType,
    entityId: entry.entityId,
    action: entry.action,
    performedBy: entry.performedBy,
    performedAt: new Date(),
    oldValues: entry.oldValues,
    newValues: entry.newValues,
    ipAddress: entry.ipAddress,
    userAgent: entry.userAgent,
    requestId: entry.requestId
  } as any);
}

export interface DataIntegrityCheck {
  tableName: string;
  checkName: string;
  query: string;
  expectedResult?: any;
  severity: 'error' | 'warning' | 'info';
}

export const INTEGRITY_CHECKS: DataIntegrityCheck[] = [
  {
    tableName: 'employees',
    checkName: 'orphaned_employees',
    query: `
      SELECT COUNT(*) as count
      FROM employees e
      LEFT JOIN users u ON e.user_id = u.id
      WHERE u.id IS NULL
    `,
    expectedResult: 0,
    severity: 'error'
  },
  {
    tableName: 'employees',
    checkName: 'employees_without_department',
    query: `
      SELECT COUNT(*) as count
      FROM employees e
      LEFT JOIN departments d ON e.department_id = d.id
      WHERE d.id IS NULL
    `,
    expectedResult: 0,
    severity: 'error'
  },
  {
    tableName: 'leave_balances',
    checkName: 'negative_leave_balance',
    query: `
      SELECT COUNT(*) as count
      FROM leave_balances
      WHERE total_used > total_entitled + carried_forward
    `,
    expectedResult: 0,
    severity: 'error'
  },
  {
    tableName: 'payroll_runs',
    checkName: 'duplicate_payroll_runs',
    query: `
      SELECT COUNT(*) as count
      FROM (
        SELECT payroll_period_id, employee_id, COUNT(*) as cnt
        FROM payroll_runs
        GROUP BY payroll_period_id, employee_id
        HAVING COUNT(*) > 1
      ) duplicates
    `,
    expectedResult: 0,
    severity: 'error'
  },
  {
    tableName: 'attendances',
    checkName: 'duplicate_attendance_records',
    query: `
      SELECT COUNT(*) as count
      FROM (
        SELECT employee_id, date, COUNT(*) as cnt
        FROM attendances
        GROUP BY employee_id, date
        HAVING COUNT(*) > 1
      ) duplicates
    `,
    expectedResult: 0,
    severity: 'error'
  },
  {
    tableName: 'salary_structures',
    checkName: 'overlapping_salary_structures',
    query: `
      SELECT COUNT(*) as count
      FROM salary_structures s1
      JOIN salary_structures s2 ON s1.employee_id = s2.employee_id
        AND s1.id != s2.id
        AND s1.effective_date <= COALESCE(s2.end_date, 'infinity'::date)
        AND COALESCE(s1.end_date, 'infinity'::date) >= s2.effective_date
    `,
    expectedResult: 0,
    severity: 'error'
  },
  {
    tableName: 'leave_requests',
    checkName: 'overlapping_approved_leaves',
    query: `
      SELECT COUNT(*) as count
      FROM leave_requests lr1
      JOIN leave_requests lr2 ON lr1.employee_id = lr2.employee_id
        AND lr1.id != lr2.id
        AND lr1.status = 'approved'
        AND lr2.status = 'approved'
        AND lr1.start_date <= lr2.end_date
        AND lr1.end_date >= lr2.start_date
    `,
    expectedResult: 0,
    severity: 'error'
  }
];

export async function runIntegrityChecks(): Promise<{
  passed: number;
  failed: number;
  warnings: number;
  results: Array<{
    check: DataIntegrityCheck;
    actual: any;
    status: 'passed' | 'failed' | 'warning';
  }>;
}> {
  let passed = 0;
  let failed = 0;
  let warnings = 0;
  const results = [];
  
  for (const check of INTEGRITY_CHECKS) {
    try {
      const result = await db.query(check.query);
      const actual = result.rows[0]?.count || 0;
      const expected = check.expectedResult ?? 0;
      
      let status: 'passed' | 'failed' | 'warning';
      
      if (actual === expected) {
        status = 'passed';
        passed++;
      } else if (check.severity === 'error') {
        status = 'failed';
        failed++;
      } else {
        status = 'warning';
        warnings++;
      }
      
      results.push({ check, actual, status });
    } catch (error) {
      failed++;
      results.push({
        check,
        actual: String(error),
        status: 'failed'
      });
    }
  }
  
  return { passed, failed, warnings, results };
}

export async function validatePayrollIdempotency(
  payrollPeriodId: string,
  employeeId: string
): Promise<{ isIdempotent: boolean; existingRunId?: string }> {
  const result = await db.query(
    `SELECT id FROM payroll_runs WHERE payroll_period_id = $1 AND employee_id = $2`,
    [payrollPeriodId, employeeId]
  );
  
  return {
    isIdempotent: result.rows.length === 0,
    existingRunId: result.rows[0]?.id
  };
}

export async function validateLeaveBalance(
  employeeId: string,
  leaveType: string,
  year: number,
  requestedDays: number
): Promise<{ valid: boolean; available: number; reason?: string }> {
  const result = await db.query(
    `SELECT total_entitled, total_used, total_pending
     FROM leave_balances
     WHERE employee_id = $1 AND leave_type = $2 AND year = $3`,
    [employeeId, leaveType, year]
  );
  
  if (result.rows.length === 0) {
    return { valid: false, available: 0, reason: 'Leave balance not found' };
  }
  
  const balance = result.rows[0];
  const available = Number(balance.total_entitled) - Number(balance.total_used) - Number(balance.total_pending);
  
  if (available < requestedDays) {
    return { valid: false, available, reason: `Insufficient leave balance. Available: ${available} days` };
  }
  
  return { valid: true, available };
}

export async function checkConcurrentLeaveRequest(
  employeeId: string,
  startDate: Date,
  endDate: Date,
  excludeRequestId?: string
): Promise<{ hasConflict: boolean; conflictingRequestId?: string }> {
  let query = `
    SELECT id FROM leave_requests
    WHERE employee_id = $1
    AND status = 'approved'
    AND start_date <= $3
    AND end_date >= $2
  `;
  
  const params: any[] = [employeeId, startDate, endDate];
  
  if (excludeRequestId) {
    query += ` AND id != $4`;
    params.push(excludeRequestId);
  }
  
  const result = await db.query(query, params);
  
  return {
    hasConflict: result.rows.length > 0,
    conflictingRequestId: result.rows[0]?.id
  };
}