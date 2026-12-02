'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { SortableHeader } from '@/components/ui/SortableHeader';
import { Plus, Search, Building2 } from 'lucide-react';
import Link from 'next/link';
import { Department, DepartmentType } from '@/types';

interface DepartmentListParams {
  page: number;
  limit: number;
  search?: string;
  type?: DepartmentType;
  isActive?: boolean;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export default function DepartmentsPage() {
  const router = useRouter();
  const [departments, setDepartments] = useState<Department[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0
  });
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<DepartmentType | ''>('');
  const [activeFilter, setActiveFilter] = useState<'true' | 'false' | ''>('');
  const [sortBy, setSortBy] = useState('createdAt');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  const fetchDepartments = async () => {
    try {
      setLoading(true);
      const params: DepartmentListParams = {
        page: pagination.page,
        limit: pagination.limit,
        sortBy,
        sortOrder
      };
      
      if (search) params.search = search;
      if (typeFilter) params.type = typeFilter;
      if (activeFilter) params.isActive = activeFilter === 'true';

      const response = await api.get('/departments', { params });
      setDepartments(response.data.data);
      setPagination(prev => ({
        ...prev,
        total: response.data.meta?.total || 0,
        totalPages: response.data.meta?.totalPages || 0
      }));
    } catch (err: any) {
      setError(err.response?.data?.error?.message || 'Failed to load departments');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDepartments();
  }, [pagination.page, search, typeFilter, activeFilter, sortBy, sortOrder]);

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

  const typeOptions: { value: DepartmentType | ''; label: string }[] = [
    { value: '', label: 'All Types' },
    { value: 'engineering', label: 'Engineering' },
    { value: 'sales', label: 'Sales' },
    { value: 'marketing', label: 'Marketing' },
    { value: 'hr', label: 'HR' },
    { value: 'finance', label: 'Finance' },
    { value: 'operations', label: 'Operations' },
    { value: 'executive', label: 'Executive' }
  ];

  if (loading && departments.length === 0) {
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
            <h1 className="text-2xl font-bold text-gray-900">Departments</h1>
            <p className="text-gray-600 mt-1">Manage departments and organizational structure</p>
          </div>
          <Link href="/departments/new" className="btn-primary">
            <Plus className="w-4 h-4 mr-2" />
            Add Department
          </Link>
        </div>

        <form onSubmit={handleSearch} className="card p-4">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="relative flex-1">
              <label htmlFor="department-search" className="sr-only">Search departments</label>
              <Search aria-hidden="true" className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-5 h-5" />
              <input
                id="department-search"
                type="text"
                placeholder="Search by name or code..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="input pl-10"
              />
            </div>
            <select
              id="department-type-filter"
              aria-label="Filter departments by type"
              value={typeFilter}
              onChange={(e) => {
                setTypeFilter(e.target.value as DepartmentType | '');
                setPagination(prev => ({ ...prev, page: 1 }));
              }}
              className="input w-full sm:w-48"
            >
              {typeOptions.map(opt => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>
            <select
              id="department-active-filter"
              aria-label="Filter departments by status"
              value={activeFilter}
              onChange={(e) => {
                setActiveFilter(e.target.value as 'true' | 'false' | '');
                setPagination(prev => ({ ...prev, page: 1 }));
              }}
              className="input w-full sm:w-40"
            >
              <option value="">All Status</option>
              <option value="true">Active</option>
              <option value="false">Inactive</option>
            </select>
          </div>
        </form>

        <div className="card">
          <div className="overflow-x-auto">
            <table className="w-full">
              <caption className="sr-only">Departments</caption>
              <thead className="bg-gray-50">
                <tr>
                  {[
                    { key: 'code', label: 'Code', sortable: true },
                    { key: 'name', label: 'Name', sortable: true },
                    { key: 'type', label: 'Type', sortable: true },
                    { key: 'parent', label: 'Parent', sortable: false },
                    { key: 'head', label: 'Head', sortable: false },
                    { key: 'employees', label: 'Employees', sortable: false },
                    { key: 'status', label: 'Status', sortable: true },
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
                {departments.length === 0 ? (
                  <tr><td colSpan={8} className="px-6 py-8 text-center text-gray-500">No departments found.</td></tr>
                ) : departments.map(dept => (
                  <tr key={dept.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                      {dept.code}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <Building2 className="w-5 h-5 text-primary-600" />
                        <span className="text-sm font-medium text-gray-900">{dept.name}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                      <span className="inline-flex px-2 py-1 text-xs font-semibold rounded-full bg-primary-100 text-primary-800">
                        {dept.type}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                      {dept.parentId ? 'Has parent' : 'Top level'}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                      {dept.head ? `${dept.head.firstName} ${dept.head.lastName}` : 'Not assigned'}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                      {dept.employeeCount || 0}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                        dept.isActive ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'
                      }`}>
                        {dept.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                      <Link href={`/departments/${dept.id}`} className="text-primary-600 hover:text-primary-900 mr-3">
                        View
                      </Link>
                      <Link href={`/departments/${dept.id}/edit`} className="text-gray-600 hover:text-gray-900">
                        Edit
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {pagination.totalPages > 1 && (
            <div className="px-6 py-4 border-t border-gray-200 flex items-center justify-between">
              <div className="text-sm text-gray-600">
                Showing {(pagination.page - 1) * pagination.limit + 1} to {Math.min(pagination.page * pagination.limit, pagination.total)} of {pagination.total} departments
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
            <button onClick={fetchDepartments} className="btn-primary mt-2">Retry</button>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}