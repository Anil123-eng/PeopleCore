'use client';

import { useState, useEffect } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { api } from '@/lib/api';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowLeft, Loader2, CheckCircle } from 'lucide-react';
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

export default function DepartmentEditPage() {
  const router = useRouter();
  const params = useParams();
  const [loading, setLoading] = useState(true);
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

  useEffect(() => {
    const fetchDepartment = async () => {
      try {
        setLoading(true);
        const response = await api.get(`/departments/${params.id}`);
        const dept = response.data.data;
        
        setValue('name', dept.name);
        setValue('code', dept.code);
        setValue('description', dept.description || '');
        setValue('parentId', dept.parentId || '');
        setValue('headId', dept.headId || '');
        setValue('type', dept.type);
        setValue('isActive', dept.isActive);
        setValue('budget', dept.budget || '');
      } catch (err: any) {
        setError(err.response?.data?.error?.message || 'Failed to load department');
      } finally {
        setLoading(false);
      }
    };
    fetchDepartment();
  }, [params.id]);

  const onSubmit = async (data: DepartmentForm) => {
    setSubmitting(true);
    try {
      const payload = {
        ...data,
        parentId: data.parentId || undefined,
        headId: data.headId || undefined,
        budget: data.budget || undefined,
      };

      await api.patch(`/departments/${params.id}`, payload);
      toast.success('Department updated successfully');
      router.push(`/departments/${params.id}`);
    } catch (err: any) {
      const message = err.response?.data?.error?.message || 'Failed to update department';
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
          <h2 className="text-xl font-semibold text-gray-900 mb-2">Error</h2>
          <p className="text-gray-600 mb-4">{error}</p>
          <Link href="/departments" className="btn-primary">Back to Departments</Link>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <form onSubmit={handleSubmit(onSubmit)} className="max-w-2xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <Link href={`/departments/${params.id}`} className="flex items-center text-gray-600 hover:text-gray-900 mb-4">
              <ArrowLeft className="w-5 h-5 mr-2" />
              Back to Department
            </Link>
            <h1 className="text-2xl font-bold text-gray-900">Edit Department</h1>
            <p className="text-gray-600 mt-1">Update department information</p>
          </div>
        </div>

        <div className="card p-6 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label htmlFor="department-name" className="label">Name <span aria-hidden="true" className="text-red-500">*</span></label>
              <input id="department-name" aria-invalid={Boolean(errors.name)} aria-describedby={errors.name ? 'department-name-error' : undefined} {...register('name')} className="input" />
              {errors.name && <p id="department-name-error" role="alert" className="mt-1 text-sm text-red-600">{errors.name.message}</p>}
            </div>

            <div>
              <label htmlFor="department-code" className="label">Code <span aria-hidden="true" className="text-red-500">*</span></label>
              <input id="department-code" aria-invalid={Boolean(errors.code)} aria-describedby={errors.code ? 'department-code-error' : undefined} {...register('code')} className="input" maxLength={20} />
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
                {departments.filter(d => d.id !== params.id).map(d => (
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
            <textarea id="department-description" {...register('description')} className="input" rows={3} />
          </div>
        </div>

        <div className="flex justify-end gap-4">
          <Link href={`/departments/${params.id}`} className="btn-secondary">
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
                Update Department
              </>
            )}
          </button>
        </div>

      </form>
    </DashboardLayout>
  );
}