'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowLeft, Loader2, CheckCircle, Building2 } from 'lucide-react';
import Link from 'next/link';
import toast from 'react-hot-toast';
import { Department, DepartmentType } from '@/types';

const departmentSchema = z.object({
  name: z.string().min(1, 'Name is required').max(100),
  code: z.string().min(1, 'Code is required').max(20),
  description: z.string().optional(),
  parentId: z.string().uuid().optional().or(z.literal('')),
  headId: z.string().uuid().optional().or(z.literal('')),
  type: z.enum(['engineering', 'sales', 'marketing', 'hr', 'finance', 'operations', 'executive']),
  isActive: z.boolean().default(true),
  budget: z.coerce.number().positive().optional().or(z.literal('')),
});

type DepartmentForm = z.infer<typeof departmentSchema>;

export default function DepartmentFormPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [error, setError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors }
  } = useForm<DepartmentForm>({
    resolver: zodResolver(departmentSchema),
    defaultValues: {
      isActive: true,
      type: 'engineering'
    }
  });

  useEffect(() => {
    const fetchDependencies = async () => {
      try {
        const [deptsRes, usersRes] = await Promise.all([
          api.get('/departments?limit=100&isActive=true'),
          api.get('/users?limit=100&isActive=true&role=manager')
        ]);
        setDepartments(deptsRes.data.data);
        setUsers(usersRes.data.data);
      } catch (err) {
        console.error('Failed to fetch dependencies:', err);
      }
    };
    fetchDependencies();
  }, []);

  const onSubmit = async (data: DepartmentForm) => {
    setSubmitting(true);
    try {
      const payload = {
        ...data,
        parentId: data.parentId || undefined,
        headId: data.headId || undefined,
        budget: data.budget || undefined,
      };

      await api.post('/departments', payload);
      toast.success('Department created successfully');
      router.push('/departments');
    } catch (err: any) {
      const message = err.response?.data?.error?.message || 'Failed to create department';
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <DashboardLayout>
      <form onSubmit={handleSubmit(onSubmit)} className="max-w-2xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <Link href="/departments" className="flex items-center text-gray-600 hover:text-gray-900 mb-4">
              <ArrowLeft className="w-5 h-5 mr-2" />
              Back to Departments
            </Link>
            <h1 className="text-2xl font-bold text-gray-900">New Department</h1>
            <p className="text-gray-600 mt-1">Create a new department</p>
          </div>
        </div>

        <div className="card p-6 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label htmlFor="department-name" className="label">Name <span aria-hidden="true" className="text-red-500">*</span></label>
              <input id="department-name" aria-invalid={Boolean(errors.name)} aria-describedby={errors.name ? 'department-name-error' : undefined} {...register('name')} className="input" placeholder="Engineering" />
              {errors.name && <p id="department-name-error" role="alert" className="mt-1 text-sm text-red-600">{errors.name.message}</p>}
            </div>

            <div>
              <label htmlFor="department-code" className="label">Code <span aria-hidden="true" className="text-red-500">*</span></label>
              <input id="department-code" aria-invalid={Boolean(errors.code)} aria-describedby={errors.code ? 'department-code-error' : undefined} {...register('code')} className="input" placeholder="ENG" maxLength={20} />
              {errors.code && <p id="department-code-error" role="alert" className="mt-1 text-sm text-red-600">{errors.code.message}</p>}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label htmlFor="department-type" className="label">Type <span aria-hidden="true" className="text-red-500">*</span></label>
              <select id="department-type" aria-invalid={Boolean(errors.type)} aria-describedby={errors.type ? 'department-type-error' : undefined} {...register('type')} className="input">
                <option value="engineering">Engineering</option>
                <option value="sales">Sales</option>
                <option value="marketing">Marketing</option>
                <option value="hr">HR</option>
                <option value="finance">Finance</option>
                <option value="operations">Operations</option>
                <option value="executive">Executive</option>
              </select>
              {errors.type && <p id="department-type-error" role="alert" className="mt-1 text-sm text-red-600">{errors.type.message}</p>}
            </div>

            <div>
              <label htmlFor="department-status" className="label">Status</label>
              <select id="department-status" {...register('isActive')} className="input">
                <option value="true">Active</option>
                <option value="false">Inactive</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label htmlFor="department-parent" className="label">Parent Department</label>
              <select id="department-parent" {...register('parentId')} className="input">
                <option value="">None (Top level)</option>
                {departments.map(d => (
                  <option key={d.id} value={d.id}>{d.name} ({d.code})</option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="department-head" className="label">Department Head</label>
              <select id="department-head" {...register('headId')} className="input">
                <option value="">Not assigned</option>
                {users.map(u => (
                  <option key={u.id} value={u.id}>{u.firstName} {u.lastName} ({u.email})</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="department-budget" className="label">Budget</label>
            <input id="department-budget" type="number" step="0.01" aria-invalid={Boolean(errors.budget)} aria-describedby={errors.budget ? 'department-budget-error' : undefined} {...register('budget')} className="input" placeholder="0.00" />
            {errors.budget && <p id="department-budget-error" role="alert" className="mt-1 text-sm text-red-600">{errors.budget.message}</p>}
          </div>

          <div>
            <label htmlFor="department-description" className="label">Description</label>
            <textarea id="department-description" {...register('description')} className="input" rows={3} placeholder="Department description..." />
          </div>
        </div>

        <div className="flex justify-end gap-4">
          <Link href="/departments" className="btn-secondary">
            <ArrowLeft className="w-4 h-4 mr-2" />
            Cancel
          </Link>
          <button type="submit" disabled={submitting} className="btn-primary">
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin mr-2" />
                Creating...
              </>
            ) : (
              <>
                <CheckCircle className="w-4 h-4 mr-2" />
                Create Department
              </>
            )}
          </button>
        </div>

      </form>
    </DashboardLayout>
  );
}