'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { SortableHeader } from '@/components/ui/SortableHeader';
import { SummarySection } from '@/components/dashboard/SummarySection';
import { Plus, Search, Calendar, User, Download } from 'lucide-react';
import Link from 'next/link';
import { Attendance, AttendanceStatus, Employee, Shift } from '@/types';

interface AttendanceListParams {
  page: number;
  limit: number;
  employeeId?: string;
  shiftId?: string;
  status?: AttendanceStatus;
  startDate?: string;
  endDate?: string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export default function AttendancePage() {
  const router = useRouter();
  const [records, setRecords] = useState<Attendance[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [shifts, setShifts] = useState<Shift[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 20,
    total: 0,
    totalPages: 0
  });
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<AttendanceStatus | ''>('');
  const [employeeFilter, setEmployeeFilter] = useState('');
  const [shiftFilter, setShiftFilter] = useState('');
  const [startDate, setStartDate] = useState(new Date(new Date().setDate(1)).toISOString().split('T')[0]);
  const [endDate, setEndDate] = useState(new Date().toISOString().split('T')[0]);
  const [sortBy, setSortBy] = useState('date');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  const fetchData = async () => {
    try {
      setLoading(true);
      const params: AttendanceListParams = {
        page: pagination.page,
        limit: pagination.limit,
        sortBy,
        sortOrder,
        startDate,
        endDate
      };
      
      if (statusFilter) params.status = statusFilter;
      if (employeeFilter) params.employeeId = employeeFilter;
      if (shiftFilter) params.shiftId = shiftFilter;

      const [recordsRes, employeesRes, shiftsRes] = await Promise.all([
        api.get('/attendance', { params }),
        api.get('/employees?limit=200&employmentStatus=active'),
        api.get('/shifts?limit=200&isActive=true')
      ]);
      
      setRecords(recordsRes.data.data);
      setEmployees(employeesRes.data.data);
      setShifts(shiftsRes.data.data);
      setPagination(prev => ({
        ...prev,
        total: recordsRes.data.meta?.total || 0,
        totalPages: recordsRes.data.meta?.totalPages || 0
      }));
    } catch (err: any) {
      setError(err.response?.data?.error?.message || 'Failed to load attendance');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [pagination.page, statusFilter, employeeFilter, shiftFilter, startDate, endDate, sortBy, sortOrder]);

  const handleSort = (field: string) => {
    if (sortBy === field) {
      setSortOrder(prev => prev === 'asc' ? 'desc' : 'asc');
    } else {
      setSortBy(field);
      setSortOrder('asc');
    }
  };

  const statusOptions: { value: AttendanceStatus | ''; label: string }[] = [
    { value: '', label: 'All Status' },
    { value: 'present', label: 'Present' },
    { value: 'absent', label: 'Absent' },
    { value: 'late', label: 'Late' },
    { value: 'early_departure', label: 'Early Departure' },
    { value: 'overtime', label: 'Overtime' },
    { value: 'on_leave', label: 'On Leave' },
    { value: 'holiday', label: 'Holiday' }
  ];

  const getStatusColor = (status: AttendanceStatus) => {
    switch (status) {
      case 'present': return 'bg-green-100 text-green-800';
      case 'absent': return 'bg-red-100 text-red-800';
      case 'late': return 'bg-yellow-100 text-yellow-800';
      case 'early_departure': return 'bg-orange-100 text-orange-800';
      case 'overtime': return 'bg-purple-100 text-purple-800';
      case 'on_leave': return 'bg-blue-100 text-blue-800';
      case 'holiday': return 'bg-gray-100 text-gray-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const statusChartColors: Record<string, string> = {
    present: '#16a34a',
    absent: '#dc2626',
    late: '#eab308',
    early_departure: '#f97316',
    overtime: '#9333ea',
    on_leave: '#2563eb',
    holiday: '#6b7280',
  };

  const statusCounts = records.reduce<Record<string, number>>((acc, r) => {
    acc[r.status] = (acc[r.status] || 0) + 1;
    return acc;
  }, {});
  const totalOvertime = records.reduce((sum, r) => sum + (r.overtimeMinutes || 0), 0);

  if (loading && records.length === 0) {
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
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Attendance</h1>
            <p className="text-gray-600 mt-1">Track employee attendance records</p>
          </div>
          <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
            <Link href="/attendance/new" className="btn-primary w-full justify-center sm:w-auto">
              <Plus className="w-4 h-4 mr-2" />
              Record Attendance
            </Link>
            <Link href="/attendance/bulk" className="btn-secondary w-full justify-center sm:w-auto">
              <Download className="w-4 h-4 mr-2" />
              Bulk Import
            </Link>
          </div>
        </div>

        <SummarySection
          title="Attendance & Leave Summary"
          subtitle="Live snapshot for the selected date range and filters"
          metrics={[
            { label: 'Total Records', value: pagination.total },
            { label: 'On This Page', value: records.length },
            { label: 'Present', value: statusCounts['present'] || 0 },
            { label: 'Overtime (min)', value: totalOvertime },
          ]}
          chartLabel="Attendance status (current page)"
          chart={Object.entries(statusCounts).map(([label, value]) => ({
            label: label.replace('_', ' '),
            value,
            color: statusChartColors[label] ?? '#6b7280',
          }))}
        />

        <form className="card p-4 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="relative">
              <label htmlFor="attendance-search" className="sr-only">Search attendance by employee</label>
              <Search aria-hidden="true" className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-5 h-5" />
              <input
                id="attendance-search"
                type="text"
                placeholder="Search by employee name..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="input pl-10"
              />
            </div>
            <select
              id="attendance-status-filter"
              aria-label="Filter attendance by status"
              value={statusFilter}
              onChange={(e) => { setStatusFilter(e.target.value as AttendanceStatus | ''); setPagination(prev => ({ ...prev, page: 1 })); }}
              className="input"
            >
              {statusOptions.map(opt => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
            </select>
            <select
              id="attendance-employee-filter"
              aria-label="Filter attendance by employee"
              value={employeeFilter}
              onChange={(e) => { setEmployeeFilter(e.target.value); setPagination(prev => ({ ...prev, page: 1 })); }}
              className="input"
            >
              <option value="">All Employees</option>
              {employees.map(e => <option key={e.id} value={e.id}>{e.user?.firstName} {e.user?.lastName} ({e.employeeNumber})</option>)}
            </select>
            <select
              id="attendance-shift-filter"
              aria-label="Filter attendance by shift"
              value={shiftFilter}
              onChange={(e) => { setShiftFilter(e.target.value); setPagination(prev => ({ ...prev, page: 1 })); }}
              className="input"
            >
              <option value="">All Shifts</option>
              {shifts.map(s => <option key={s.id} value={s.id}>{s.name} ({s.code})</option>)}
            </select>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label htmlFor="attendance-start-date" className="label">Start Date</label>
              <input id="attendance-start-date" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="input" />
            </div>
            <div>
              <label htmlFor="attendance-end-date" className="label">End Date</label>
              <input id="attendance-end-date" type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="input" />
            </div>
            <div className="flex items-end">
              <button type="button" onClick={fetchData} className="btn-primary w-full">
                Filter
              </button>
            </div>
          </div>
        </form>

        <div className="card">
          <div className="overflow-x-auto">
            <table className="w-full">
              <caption className="sr-only">Attendance records</caption>
              <thead className="bg-gray-50">
                <tr>
                  {[
                    { key: 'date', label: 'Date', sortable: true },
                    { key: 'employee', label: 'Employee', sortable: false },
                    { key: 'shift', label: 'Shift', sortable: false },
                    { key: 'status', label: 'Status', sortable: true },
                    { key: 'checkIn', label: 'Check In', sortable: false },
                    { key: 'checkOut', label: 'Check Out', sortable: false },
                    { key: 'hours', label: 'Hours', sortable: false },
                    { key: 'overtime', label: 'Overtime', sortable: false },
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
                {records.length === 0 ? (
                  <tr><td colSpan={9} className="px-6 py-8 text-center text-gray-500">No attendance records found.</td></tr>
                ) : records.map(record => (
                  <tr key={record.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      <Calendar className="w-4 h-4 inline mr-1" />
                      {new Date(record.date).toLocaleDateString()}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <User className="w-4 h-4 text-primary-600" />
                        <span className="text-sm font-medium text-gray-900">{record.employee?.user?.firstName} {record.employee?.user?.lastName}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                      {record.shift?.name || 'N/A'}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${getStatusColor(record.status)}`}>
                        {record.status.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                      {record.checkInTime ? new Date(record.checkInTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '-'}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                      {record.checkOutTime ? new Date(record.checkOutTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '-'}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                      {record.scheduledStartTime && record.scheduledEndTime 
                        ? `${Math.round((new Date(record.scheduledEndTime).getTime() - new Date(record.scheduledStartTime).getTime()) / 3600000)}h`
                        : '-'}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                      {record.overtimeMinutes > 0 ? `${record.overtimeMinutes}m` : '-'}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                      <Link href={`/attendance/${record.id}`} className="text-primary-600 hover:text-primary-900 mr-3">View</Link>
                      <Link href={`/attendance/${record.id}/edit`} className="text-gray-600 hover:text-gray-900">Edit</Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {pagination.totalPages > 1 && (
            <div className="px-6 py-4 border-t border-gray-200 flex items-center justify-between">
              <div className="text-sm text-gray-600">
                Showing {(pagination.page - 1) * pagination.limit + 1} to {Math.min(pagination.page * pagination.limit, pagination.total)} of {pagination.total} records
              </div>
              <div className="flex gap-2">
                <button onClick={() => setPagination(prev => ({ ...prev, page: prev.page - 1 }))} disabled={pagination.page === 1} className="px-3 py-1 border border-gray-300 rounded text-sm disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50">Previous</button>
                <button onClick={() => setPagination(prev => ({ ...prev, page: prev.page + 1 }))} disabled={pagination.page === pagination.totalPages} className="px-3 py-1 border border-gray-300 rounded text-sm disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50">Next</button>
              </div>
            </div>
          )}
        </div>

        {error && <div role="alert" className="text-center py-8 text-red-600"><p>{error}</p><button onClick={fetchData} className="btn-primary mt-2">Retry</button></div>}
      </div>
    </DashboardLayout>
  );
}