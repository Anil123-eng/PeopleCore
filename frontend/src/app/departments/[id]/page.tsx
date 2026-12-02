'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { AlertCircle, Building2, User, Users, ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { Department, User as UserType, Employee } from '@/types';

type DepartmentDetails = Department & { employees?: Employee[] };

export default function DepartmentDetailPage() {
  const params = useParams();
  const router = useRouter();
  const [department, setDepartment] = useState<DepartmentDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchDepartment = async () => {
      try {
        setLoading(true);
        const response = await api.get(`/departments/${params.id}`);
        setDepartment(response.data.data);
      } catch (err: any) {
        setError(err.response?.data?.error?.message || 'Failed to load department');
      } finally {
        setLoading(false);
      }
    };
    fetchDepartment();
  }, [params.id]);

  if (loading) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center h-64">
          <LoadingSpinner size="lg" />
        </div>
      </DashboardLayout>
    );
  }

  if (error || !department) {
    return (
      <DashboardLayout>
        <div className="text-center py-12">
          <AlertCircle className="w-12 h-12 text-red-500 mx-auto mb-4" />
          <h2 className="text-xl font-semibold text-gray-900 mb-2">Department Not Found</h2>
          <p className="text-gray-600 mb-4">{error || 'Department does not exist'}</p>
          <Link href="/departments" className="btn-primary">Back to Departments</Link>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">{department.name}</h1>
            <p className="text-gray-600 mt-1">{department.code} • {department.type}</p>
          </div>
          <div className="flex gap-3">
            <Link href={`/departments/${department.id}/edit`} className="btn-secondary">Edit</Link>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            <div className="card p-6">
              <h2 className="text-lg font-semibold text-gray-900 mb-4">Department Information</h2>
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <dt className="text-sm text-gray-500">Code</dt>
                  <dd className="text-sm font-medium text-gray-900">{department.code}</dd>
                </div>
                <div>
                  <dt className="text-sm text-gray-500">Type</dt>
                  <dd className="text-sm font-medium text-gray-900">
                    <span className="inline-flex px-2 py-1 text-xs font-semibold rounded-full bg-primary-100 text-primary-800">
                      {department.type}
                    </span>
                  </dd>
                </div>
                <div>
                  <dt className="text-sm text-gray-500">Status</dt>
                  <dd className="text-sm font-medium text-gray-900">
                    <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${department.isActive ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'}`}>
                      {department.isActive ? 'Active' : 'Inactive'}
                    </span>
                  </dd>
                </div>
                <div>
                  <dt className="text-sm text-gray-500">Parent Department</dt>
                  <dd className="text-sm font-medium text-gray-900">{department.parentId ? 'Has parent' : 'Top level'}</dd>
                </div>
                <div>
                  <dt className="text-sm text-gray-500">Head</dt>
                  <dd className="text-sm font-medium text-gray-900">{department.head ? `${department.head.firstName} ${department.head.lastName}` : 'Not assigned'}</dd>
                </div>
                <div>
                  <dt className="text-sm text-gray-500">Budget</dt>
                  <dd className="text-sm font-medium text-gray-900">{department.budget ? `$${department.budget.toLocaleString()}` : 'Not set'}</dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-sm text-gray-500">Description</dt>
                  <dd className="text-sm font-medium text-gray-900">{department.description || 'No description'}</dd>
                </div>
              </dl>
            </div>

            {department.children && department.children.length > 0 && (
              <div className="card p-6">
                <h2 className="text-lg font-semibold text-gray-900 mb-4">Sub-departments</h2>
                <div className="space-y-2">
                  {department.children.map(child => (
                    <Link key={child.id} href={`/departments/${child.id}`} className="block p-3 border border-gray-200 rounded-lg hover:border-primary-300 hover:bg-primary-50 transition-colors flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <Building2 className="w-5 h-5 text-primary-600" />
                        <div>
                          <p className="font-medium text-gray-900">{child.name}</p>
                          <p className="text-sm text-gray-600">{child.code} • {child.type}</p>
                        </div>
                      </div>
                      <ChevronRight className="w-5 h-5 text-gray-400" />
                    </Link>
                  ))}
                </div>
              </div>
            )}

            <div className="card p-6">
              <h2 className="text-lg font-semibold text-gray-900 mb-4">Employees ({department.employeeCount || 0})</h2>
              {department.employees && department.employees.length > 0 ? (
                <div className="space-y-2">
                  {department.employees.slice(0, 10).map(emp => (
                    <Link key={emp.id} href={`/employees/${emp.id}`} className="block p-3 border border-gray-200 rounded-lg hover:border-primary-300 hover:bg-primary-50 transition-colors flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <User className="w-5 h-5 text-primary-600" />
                        <div>
                          <p className="font-medium text-gray-900">{emp.user?.firstName} {emp.user?.lastName}</p>
                          <p className="text-sm text-gray-600">{emp.employeeNumber} • {emp.position?.title}</p>
                        </div>
                      </div>
                      <ChevronRight className="w-5 h-5 text-gray-400" />
                    </Link>
                  ))}
                  {(department.employeeCount || 0) > 10 && (
                    <Link href={`/employees?departmentId=${department.id}`} className="block p-3 text-center text-primary-600 hover:text-primary-900 border border-gray-200 rounded-lg">
                      View all {(department.employeeCount || 0)} employees
                    </Link>
                  )}
                </div>
              ) : (
                <p className="text-gray-600 text-center py-4">No employees in this department</p>
              )}
            </div>
          </div>

          <div className="space-y-6">
            <div className="card p-6 bg-gray-50">
              <h2 className="text-lg font-semibold text-gray-900 mb-4">Quick Stats</h2>
              <dl className="space-y-4">
                <div>
                  <dt className="text-sm text-gray-500">Employee Count</dt>
                  <dd className="text-2xl font-bold text-gray-900">{department.employeeCount || 0}</dd>
                </div>
                <div>
                  <dt className="text-sm text-gray-500">Sub-departments</dt>
                  <dd className="text-2xl font-bold text-gray-900">{department.children?.length || 0}</dd>
                </div>
                <div>
                  <dt className="text-sm text-gray-500">Budget</dt>
                  <dd className="text-2xl font-bold text-gray-900">{department.budget ? `$${department.budget.toLocaleString()}` : 'N/A'}</dd>
                </div>
              </dl>
            </div>

            <div className="card p-6">
              <h2 className="text-lg font-semibold text-gray-900 mb-4">Actions</h2>
              <div className="space-y-3">
                <Link href={`/employees/new?departmentId=${department.id}`} className="block p-3 border border-gray-200 rounded-lg hover:border-primary-300 hover:bg-primary-50 transition-colors">
                  <Users className="w-5 h-5 text-primary-600 mb-1" />
                  <h3 className="font-medium text-gray-900">Add Employee</h3>
                  <p className="text-sm text-gray-600 mt-1">Hire new team member</p>
                </Link>
                <Link href={`/departments/new?parentId=${department.id}`} className="block p-3 border border-gray-200 rounded-lg hover:border-primary-300 hover:bg-primary-50 transition-colors">
                  <Building2 className="w-5 h-5 text-primary-600 mb-1" />
                  <h3 className="font-medium text-gray-900">Create Sub-department</h3>
                  <p className="text-sm text-gray-600 mt-1">Add child department</p>
                </Link>
                <Link href={`/positions?departmentId=${department.id}`} className="block p-3 border border-gray-200 rounded-lg hover:border-primary-300 hover:bg-primary-50 transition-colors">
                  <ChevronRight className="w-5 h-5 text-primary-600 mb-1" />
                  <h3 className="font-medium text-gray-900">Manage Positions</h3>
                  <p className="text-sm text-gray-600 mt-1">View and edit positions</p>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}