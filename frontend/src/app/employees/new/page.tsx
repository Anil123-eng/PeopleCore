'use client';

import { useState, useEffect } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { api } from '@/lib/api';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowLeft, Loader2, Building2, Briefcase, Calendar, DollarSign, AlertCircle, CheckCircle } from 'lucide-react';
import Link from 'next/link';
import toast from 'react-hot-toast';
import { Employee, EmploymentStatus, PayFrequency, Department, Position, User } from '@/types';

const employeeSchema = z.object({
  userId: z.string().uuid('Invalid user selection'),
  employeeNumber: z.string().min(1, 'Employee number is required').max(50),
  departmentId: z.string().uuid('Department is required'),
  positionId: z.string().uuid('Position is required'),
  managerId: z.string().uuid().optional().or(z.literal('')),
  hireDate: z.string().min(1, 'Hire date is required'),
  terminationDate: z.string().optional().or(z.literal('')),
  employmentStatus: z.enum(['active', 'onboarding', 'on_leave', 'terminated', 'suspended']),
  salary: z.coerce.number().positive('Salary must be positive'),
  currency: z.string().length(3, 'Currency must be 3 characters'),
  payFrequency: z.enum(['weekly', 'biweekly', 'semimonthly', 'monthly']),
  dateOfBirth: z.string().optional().or(z.literal('')),
  gender: z.string().optional(),
  nationality: z.string().optional(),
  maritalStatus: z.string().optional(),
}).refine(data => !data.terminationDate || new Date(data.terminationDate) >= new Date(data.hireDate), {
  message: 'Termination date must be after hire date',
  path: ['terminationDate']
});

type EmployeeForm = z.infer<typeof employeeSchema>;
type EmployeeUser = User & { employeeId?: string };

export default function EmployeeFormPage() {
  const router = useRouter();
  const params = useParams();
  const isEdit = Boolean(params.id && params.id !== 'new');
  const [loading, setLoading] = useState(isEdit);
  const [submitting, setSubmitting] = useState(false);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [positions, setPositions] = useState<Position[]>([]);
  const [users, setUsers] = useState<EmployeeUser[]>([]);
  const [managers, setManagers] = useState<Employee[]>([]);
  const [error, setError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors }
  } = useForm<EmployeeForm>({
    resolver: zodResolver(employeeSchema),
    defaultValues: {
      currency: 'USD',
      payFrequency: 'monthly',
      employmentStatus: 'active'
    }
  });

  useEffect(() => {
    const fetchDependencies = async () => {
      try {
        const [deptsRes, usersRes, managersRes] = await Promise.all([
          api.get('/departments?limit=100&isActive=true'),
          api.get('/users?limit=100&isActive=true'),
          api.get('/employees?limit=100&employmentStatus=active')
        ]);
        setDepartments(deptsRes.data.data);
        setUsers(usersRes.data.data.filter((u: EmployeeUser) => !u.employeeId));
        setManagers(managersRes.data.data);
      } catch (err) {
        console.error('Failed to fetch dependencies:', err);
      }
    };
    fetchDependencies();
  }, []);

  useEffect(() => {
    if (isEdit) {
      const fetchEmployee = async () => {
        try {
          setLoading(true);
          const response = await api.get(`/employees/${params.id}`);
          const emp = response.data.data;
          
          setValue('userId', emp.userId);
          setValue('employeeNumber', emp.employeeNumber);
          setValue('departmentId', emp.departmentId);
          setValue('positionId', emp.positionId);
          setValue('managerId', emp.managerId || '');
          setValue('hireDate', emp.hireDate.split('T')[0]);
          setValue('terminationDate', emp.terminationDate?.split('T')[0] || '');
          setValue('employmentStatus', emp.employmentStatus);
          setValue('salary', emp.salary);
          setValue('currency', emp.currency);
          setValue('payFrequency', emp.payFrequency);
          setValue('dateOfBirth', emp.dateOfBirth?.split('T')[0] || '');
          setValue('gender', emp.gender || '');
          setValue('nationality', emp.nationality || '');
          setValue('maritalStatus', emp.maritalStatus || '');
          
          await fetchPositions(emp.departmentId);
        } catch (err: any) {
          setError(err.response?.data?.error?.message || 'Failed to load employee');
        } finally {
          setLoading(false);
        }
      };
      fetchEmployee();
    }
  }, [params.id, isEdit]);

  const fetchPositions = async (departmentId: string) => {
    try {
      const response = await api.get(`/positions?departmentId=${departmentId}&isActive=true&limit=100`);
      setPositions(response.data.data);
    } catch (err) {
      console.error('Failed to fetch positions:', err);
    }
  };

  const watchedDepartmentId = watch('departmentId');
  useEffect(() => {
    if (watchedDepartmentId) {
      fetchPositions(watchedDepartmentId);
      setValue('positionId', '');
    }
  }, [watchedDepartmentId]);

  const onSubmit = async (data: EmployeeForm) => {
    setSubmitting(true);
    try {
      const payload = {
        ...data,
        managerId: data.managerId || undefined,
        terminationDate: data.terminationDate || undefined,
        dateOfBirth: data.dateOfBirth || undefined,
        gender: data.gender || undefined,
        nationality: data.nationality || undefined,
        maritalStatus: data.maritalStatus || undefined,
      };

      if (isEdit) {
        await api.patch(`/employees/${params.id}`, payload);
        toast.success('Employee updated successfully');
      } else {
        await api.post('/employees', payload);
        toast.success('Employee created successfully');
      }
      router.push('/employees');
    } catch (err: any) {
      const message = err.response?.data?.error?.message || (isEdit ? 'Failed to update employee' : 'Failed to create employee');
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center h-64">
          <LoadingSpinner size="lg" />
        </div>
      </DashboardLayout>
    );
  }

  if (error) {
    return (
      <DashboardLayout>
        <div className="text-center py-12">
          <AlertCircle className="w-12 h-12 text-red-500 mx-auto mb-4" />
          <h2 className="text-xl font-semibold text-gray-900 mb-2">Error</h2>
          <p className="text-gray-600 mb-4">{error}</p>
          <Link href="/employees" className="btn-primary">Back to Employees</Link>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <form onSubmit={handleSubmit(onSubmit)} className="max-w-3xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <Link href="/employees" className="flex items-center text-gray-600 hover:text-gray-900 mb-4">
              <ArrowLeft className="w-5 h-5 mr-2" />
              Back to Employees
            </Link>
            <h1 className="text-2xl font-bold text-gray-900">{isEdit ? 'Edit Employee' : 'New Employee'}</h1>
            <p className="text-gray-600 mt-1">{isEdit ? 'Update employee information' : 'Add a new employee to the directory'}</p>
          </div>
        </div>

        <div className="card p-6 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label htmlFor="employee-user-id" className="label">User Account <span aria-hidden="true" className="text-red-500">*</span></label>
              <select id="employee-user-id" aria-invalid={Boolean(errors.userId)} aria-describedby={errors.userId ? 'employee-user-id-error' : undefined} {...register('userId')} className="input" disabled={isEdit}>
                <option value="">Select user</option>
                {users.map(u => (
                  <option key={u.id} value={u.id}>{u.firstName} {u.lastName} ({u.email})</option>
                ))}
              </select>
              {errors.userId && <p id="employee-user-id-error" role="alert" className="mt-1 text-sm text-red-600">{errors.userId.message}</p>}
            </div>

            <div>
              <label htmlFor="employee-number" className="label">Employee Number <span aria-hidden="true" className="text-red-500">*</span></label>
              <input id="employee-number" aria-invalid={Boolean(errors.employeeNumber)} aria-describedby={errors.employeeNumber ? 'employee-number-error' : undefined} {...register('employeeNumber')} className="input" placeholder="EMP-XXXXXX" disabled={isEdit} />
              {errors.employeeNumber && <p id="employee-number-error" role="alert" className="mt-1 text-sm text-red-600">{errors.employeeNumber.message}</p>}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label htmlFor="employee-department" className="label">Department <span aria-hidden="true" className="text-red-500">*</span></label>
              <select id="employee-department" aria-invalid={Boolean(errors.departmentId)} aria-describedby={errors.departmentId ? 'employee-department-error' : undefined} {...register('departmentId')} className="input">
                <option value="">Select department</option>
                {departments.map(d => (
                  <option key={d.id} value={d.id}>{d.name} ({d.code})</option>
                ))}
              </select>
              {errors.departmentId && <p id="employee-department-error" role="alert" className="mt-1 text-sm text-red-600">{errors.departmentId.message}</p>}
            </div>

            <div>
              <label htmlFor="employee-position" className="label">Position <span aria-hidden="true" className="text-red-500">*</span></label>
              <select id="employee-position" aria-invalid={Boolean(errors.positionId)} aria-describedby={errors.positionId ? 'employee-position-error' : undefined} {...register('positionId')} className="input" disabled={positions.length === 0}>
                <option value="">Select position</option>
                {positions.map(p => (
                  <option key={p.id} value={p.id}>{p.title} ({p.code}) - Grade {p.grade}</option>
                ))}
              </select>
              {errors.positionId && <p id="employee-position-error" role="alert" className="mt-1 text-sm text-red-600">{errors.positionId.message}</p>}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label htmlFor="employee-manager" className="label">Manager</label>
              <select id="employee-manager" {...register('managerId')} className="input">
                <option value="">No manager</option>
                {managers.map(m => (
                  <option key={m.id} value={m.id}>{m.user?.firstName} {m.user?.lastName} ({m.employeeNumber})</option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="employee-status" className="label">Employment Status <span aria-hidden="true" className="text-red-500">*</span></label>
              <select id="employee-status" aria-invalid={Boolean(errors.employmentStatus)} aria-describedby={errors.employmentStatus ? 'employee-status-error' : undefined} {...register('employmentStatus')} className="input">
                <option value="active">Active</option>
                <option value="onboarding">Onboarding</option>
                <option value="on_leave">On Leave</option>
                <option value="terminated">Terminated</option>
                <option value="suspended">Suspended</option>
              </select>
              {errors.employmentStatus && <p id="employee-status-error" role="alert" className="mt-1 text-sm text-red-600">{errors.employmentStatus.message}</p>}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label htmlFor="employee-hire-date" className="label">Hire Date <span aria-hidden="true" className="text-red-500">*</span></label>
              <input id="employee-hire-date" type="date" aria-invalid={Boolean(errors.hireDate)} aria-describedby={errors.hireDate ? 'employee-hire-date-error' : undefined} {...register('hireDate')} className="input" />
              {errors.hireDate && <p id="employee-hire-date-error" role="alert" className="mt-1 text-sm text-red-600">{errors.hireDate.message}</p>}
            </div>

            <div>
              <label htmlFor="employee-termination-date" className="label">Termination Date</label>
              <input id="employee-termination-date" type="date" aria-invalid={Boolean(errors.terminationDate)} aria-describedby={errors.terminationDate ? 'employee-termination-date-error' : undefined} {...register('terminationDate')} className="input" />
              {errors.terminationDate && <p id="employee-termination-date-error" role="alert" className="mt-1 text-sm text-red-600">{errors.terminationDate.message}</p>}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div>
              <label htmlFor="employee-salary" className="label">Salary <span aria-hidden="true" className="text-red-500">*</span></label>
              <input id="employee-salary" type="number" step="0.01" aria-invalid={Boolean(errors.salary)} aria-describedby={errors.salary ? 'employee-salary-error' : undefined} {...register('salary')} className="input" placeholder="0.00" />
              {errors.salary && <p id="employee-salary-error" role="alert" className="mt-1 text-sm text-red-600">{errors.salary.message}</p>}
            </div>

            <div>
              <label htmlFor="employee-currency" className="label">Currency <span aria-hidden="true" className="text-red-500">*</span></label>
              <input id="employee-currency" aria-invalid={Boolean(errors.currency)} aria-describedby={errors.currency ? 'employee-currency-error' : undefined} {...register('currency')} className="input" placeholder="USD" maxLength={3} />
              {errors.currency && <p id="employee-currency-error" role="alert" className="mt-1 text-sm text-red-600">{errors.currency.message}</p>}
            </div>

            <div>
              <label htmlFor="employee-pay-frequency" className="label">Pay Frequency <span aria-hidden="true" className="text-red-500">*</span></label>
              <select id="employee-pay-frequency" aria-invalid={Boolean(errors.payFrequency)} aria-describedby={errors.payFrequency ? 'employee-pay-frequency-error' : undefined} {...register('payFrequency')} className="input">
                <option value="weekly">Weekly</option>
                <option value="biweekly">Bi-weekly</option>
                <option value="semimonthly">Semi-monthly</option>
                <option value="monthly">Monthly</option>
              </select>
              {errors.payFrequency && <p id="employee-pay-frequency-error" role="alert" className="mt-1 text-sm text-red-600">{errors.payFrequency.message}</p>}
            </div>
          </div>

          <div className="border-t border-gray-200 pt-6">
            <h3 className="text-lg font-medium text-gray-900 mb-4">Additional Information</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label htmlFor="employee-date-of-birth" className="label">Date of Birth</label>
                <input id="employee-date-of-birth" type="date" {...register('dateOfBirth')} className="input" />
              </div>
              <div>
                <label htmlFor="employee-gender" className="label">Gender</label>
                <input id="employee-gender" {...register('gender')} className="input" placeholder="Male / Female / Other" />
              </div>
              <div>
                <label htmlFor="employee-nationality" className="label">Nationality</label>
                <input id="employee-nationality" {...register('nationality')} className="input" placeholder="e.g., American" />
              </div>
              <div>
                <label htmlFor="employee-marital-status" className="label">Marital Status</label>
                <input id="employee-marital-status" {...register('maritalStatus')} className="input" placeholder="Single / Married / Divorced" />
              </div>
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-4">
          <Link href="/employees" className="btn-secondary">
            <ArrowLeft className="w-4 h-4 mr-2" />
            Cancel
          </Link>
          <button type="submit" disabled={submitting} className="btn-primary">
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin mr-2" />
                Saving...
              </>
            ) : (
              <>
                <CheckCircle className="w-4 h-4 mr-2" />
                {isEdit ? 'Update Employee' : 'Create Employee'}
              </>
            )}
          </button>
        </div>

      </form>
    </DashboardLayout>
  );
}