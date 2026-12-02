'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { SortableHeader } from '@/components/ui/SortableHeader';
import { SummarySection } from '@/components/dashboard/SummarySection';
import { Plus, Search } from 'lucide-react';
import { Employee, EmploymentStatus } from '@/types';

interface EmployeeListParams {
  page: number;
  limit: number;
  search?: string;
  departmentId?: string;
  status?: EmploymentStatus;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export default function EmployeesPage() {
  const router = useRouter();
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0
  });
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<EmploymentStatus | ''>('');
  const [sortBy, setSortBy] = useState('createdAt');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  const fetchEmployees = async () => {
    try {
      setLoading(true);
      const params: EmployeeListParams = {
        page: pagination.page,
        limit: pagination.limit,
        sortBy,
        sortOrder
      };
      
      if (search) params.search = search;
      if (statusFilter) params.status = statusFilter;

      const response = await api.get('/employees', { params });
      setEmployees(response.data.data);
      setPagination(prev => ({
        ...prev,
        total: response.data.meta?.total || 0,
        totalPages: response.data.meta?.totalPages || 0
      }));
    } catch (err: any) {
      setError(err.response?.data?.error?.message || 'Failed to load employees');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchEmployees();
  }, [pagination.page, search, statusFilter, sortBy, sortOrder]);

  const handleSort = (field: string) => {
    if (sortBy === field) {
      setSortOrder(prev => prev === 'asc' ? 'desc' : 'asc');
    } else {
      setSortBy(field);
      setSortOrder('asc');
    }
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setPagination(prev => ({ ...prev, page: 1 }));
  };

  const statusOptions: { value: EmploymentStatus | ''; label: string }[] = [
    { value: '', label: 'All Status' },
    { value: 'active', label: 'Active' },
    { value: 'onboarding', label: 'Onboarding' },
    { value: 'on_leave', label: 'On Leave' },
    { value: 'terminated', label: 'Terminated' },
    { value: 'suspended', label: 'Suspended' }
  ];

  const statusColors: Record<string, string> = {
    active: '#16a34a',
    onboarding: '#2563eb',
    on_leave: '#eab308',
    terminated: '#dc2626',
    suspended: '#6b7280',
  };

  const statusCounts = employees.reduce<Record<string, number>>((acc, emp) => {
    acc[emp.employmentStatus] = (acc[emp.employmentStatus] || 0) + 1;
    return acc;
  }, {});
  const departmentCount = new Set(employees.map((e) => e.department?.id).filter(Boolean)).size;

  if (loading && employees.length === 0) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center h-64">
          <LoadingSpinner size="lg" />
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Employees</h1>
            <p className="text-gray-600 mt-1">Manage employee directory and profiles</p>
          </div>
          <a href="/employees/new" className="btn-primary">
            <Plus className="w-4 h-4 mr-2" />
            Add Employee
          </a>
        </div>

        <SummarySection
          title="Employee Lifecycle Summary"
          subtitle="Live snapshot based on the current directory view"
          metrics={[
            { label: 'Total Employees', value: pagination.total },
            { label: 'On This Page', value: employees.length },
            { label: 'Active', value: statusCounts['active'] || 0 },
            { label: 'Departments', value: departmentCount },
          ]}
          chartLabel="Employment status (current page)"
          chart={Object.entries(statusCounts).map(([label, value]) => ({
            label: label.replace('_', ' '),
            value,
            color: statusColors[label] ?? '#6b7280',
          }))}
        />

        <form onSubmit={handleSearch} className="card p-4">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="relative flex-1">
              <label htmlFor="employee-search" className="sr-only">Search employees</label>
              <Search aria-hidden="true" className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-5 h-5" />
              <input
                id="employee-search"
                type="text"
                placeholder="Search by name, email, or employee number..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="input pl-10"
              />
            </div>
            <select
              id="employee-status-filter"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as EmploymentStatus | '');
                setPagination(prev => ({ ...prev, page: 1 }));
              }}
              className="input w-full sm:w-48"
              aria-label="Filter employees by status"
            >
              {statusOptions.map(opt => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>
          </div>
        </form>

        <div className="card">
          <div className="overflow-x-auto">
            <table className="w-full">
              <caption className="sr-only">Employee directory</caption>
              <thead className="bg-gray-50">
                <tr>
                  {[
                    { key: 'employeeNumber', label: 'Employee #', sortable: true },
                    { key: 'name', label: 'Name', sortable: true },
                    { key: 'email', label: 'Email', sortable: true },
                    { key: 'department', label: 'Department', sortable: false },
                    { key: 'position', label: 'Position', sortable: false },
                    { key: 'status', label: 'Status', sortable: true },
                    { key: 'hireDate', label: 'Hire Date', sortable: true },
                    { key: 'actions', label: 'Actions', sortable: false }
                  ].map(col => (
                    <SortableHeader
                      key={col.key}
                      columnKey={col.key}
                      label={col.label}
                      sortable={col.sortable}
                      sortBy={sortBy}
                      sortOrder={sortOrder}
                      onSort={handleSort}
                    />
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {employees.length === 0 ? (
                  <tr><td colSpan={8} className="px-6 py-8 text-center text-gray-500">No employees found.</td></tr>
                ) : employees.map(emp => (
                  <tr key={emp.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                      {emp.employeeNumber}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm font-medium text-gray-900">
                        {emp.user?.firstName} {emp.user?.lastName}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                      {emp.user?.email}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                      {emp.department?.name || emp.department?.code || 'N/A'}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                      {emp.position?.title || 'N/A'}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                        emp.employmentStatus === 'active' ? 'bg-green-100 text-green-800' :
                        emp.employmentStatus === 'onboarding' ? 'bg-blue-100 text-blue-800' :
                        emp.employmentStatus === 'on_leave' ? 'bg-yellow-100 text-yellow-800' :
                        emp.employmentStatus === 'terminated' ? 'bg-red-100 text-red-800' :
                        'bg-gray-100 text-gray-800'
                      }`}>
                        {emp.employmentStatus.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                      {emp.hireDate ? new Date(emp.hireDate).toLocaleDateString() : 'N/A'}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                      <a href={`/employees/${emp.id}`} aria-label={`View ${emp.user?.firstName} ${emp.user?.lastName}`} className="text-primary-600 hover:text-primary-900 mr-3">
                        View
                      </a>
                      <a href={`/employees/${emp.id}/edit`} aria-label={`Edit ${emp.user?.firstName} ${emp.user?.lastName}`} className="text-gray-600 hover:text-gray-900">
                        Edit
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {pagination.totalPages > 1 && (
            <div className="px-6 py-4 border-t border-gray-200 flex items-center justify-between">
              <div className="text-sm text-gray-600">
                Showing {(pagination.page - 1) * pagination.limit + 1} to {Math.min(pagination.page * pagination.limit, pagination.total)} of {pagination.total} employees
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => setPagination(prev => ({ ...prev, page: prev.page - 1 }))}
                  disabled={pagination.page === 1}
                  className="px-3 py-1 border border-gray-300 rounded text-sm disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
                >
                  Previous
                </button>
                <button
                  onClick={() => setPagination(prev => ({ ...prev, page: prev.page + 1 }))}
                  disabled={pagination.page === pagination.totalPages}
                  className="px-3 py-1 border border-gray-300 rounded text-sm disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>

        {error && (
          <div role="alert" className="text-center py-8 text-red-600">
            <p>{error}</p>
            <button onClick={fetchEmployees} className="btn-primary mt-2">Retry</button>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}