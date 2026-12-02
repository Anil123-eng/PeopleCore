'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { SortableHeader } from '@/components/ui/SortableHeader';
import { Plus, Calendar, User } from 'lucide-react';
import Link from 'next/link';
import { LeaveRequest, LeaveStatus, LeaveType, Employee } from '@/types';

interface LeaveListParams {
  page: number;
  limit: number;
  employeeId?: string;
  leaveType?: LeaveType;
  status?: LeaveStatus;
  startDate?: string;
  endDate?: string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export default function LeavePage() {
  const router = useRouter();
  const [requests, setRequests] = useState<LeaveRequest[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, totalPages: 0 });
  const [statusFilter, setStatusFilter] = useState<LeaveStatus | ''>('');
  const [employeeFilter, setEmployeeFilter] = useState('');
  const [leaveTypeFilter, setLeaveTypeFilter] = useState<LeaveType | ''>('');
  const [startDate, setStartDate] = useState(new Date(new Date().setDate(1)).toISOString().split('T')[0]);
  const [endDate, setEndDate] = useState(new Date().toISOString().split('T')[0]);
  const [sortBy, setSortBy] = useState('requestedAt');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  const fetchData = async () => {
    try {
      setLoading(true);
      const params: LeaveListParams = { page: pagination.page, limit: pagination.limit, sortBy, sortOrder, startDate, endDate };
      if (statusFilter) params.status = statusFilter;
      if (employeeFilter) params.employeeId = employeeFilter;
      if (leaveTypeFilter) params.leaveType = leaveTypeFilter;

      const [requestsRes, employeesRes] = await Promise.all([
        api.get('/leave/requests', { params }),
        api.get('/employees?limit=200&employmentStatus=active')
      ]);
      
      setRequests(requestsRes.data.data);
      setEmployees(employeesRes.data.data);
      setPagination(prev => ({ ...prev, total: requestsRes.data.meta?.total || 0, totalPages: requestsRes.data.meta?.totalPages || 0 }));
    } catch (err: any) {
      setError(err.response?.data?.error?.message || 'Failed to load leave requests');
    } finally { setLoading(false); }
  };

  useEffect(() => { fetchData(); }, [pagination.page, statusFilter, employeeFilter, leaveTypeFilter, startDate, endDate, sortBy, sortOrder]);

  const handleSort = (field: string) => { if (sortBy === field) setSortOrder(p => p === 'asc' ? 'desc' : 'asc'); else { setSortBy(field); setSortOrder('asc'); } };

  const statusOptions: { value: LeaveStatus | ''; label: string }[] = [
    { value: '', label: 'All Status' }, { value: 'pending', label: 'Pending' }, { value: 'approved', label: 'Approved' },
    { value: 'rejected', label: 'Rejected' }, { value: 'cancelled', label: 'Cancelled' }
  ];
  const leaveTypeOptions: { value: LeaveType | ''; label: string }[] = [
    { value: '', label: 'All Types' }, { value: 'annual', label: 'Annual' }, { value: 'sick', label: 'Sick' },
    { value: 'maternity', label: 'Maternity' }, { value: 'paternity', label: 'Paternity' },
    { value: 'bereavement', label: 'Bereavement' }, { value: 'unpaid', label: 'Unpaid' }, { value: 'compensatory', label: 'Compensatory' }
  ];

  const getStatusColor = (status: LeaveStatus) => {
    switch (status) { case 'pending': return 'bg-yellow-100 text-yellow-800'; case 'approved': return 'bg-green-100 text-green-800'; case 'rejected': return 'bg-red-100 text-red-800'; case 'cancelled': return 'bg-gray-100 text-gray-800'; default: return 'bg-gray-100 text-gray-800'; }
  };

  if (loading && requests.length === 0) return <DashboardLayout><div className="flex items-center justify-center h-64"><LoadingSpinner size="lg" /></div></DashboardLayout>;

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div><h1 className="text-2xl font-bold text-gray-900">Leave Requests</h1><p className="text-gray-600 mt-1">Manage leave requests and approvals</p></div>
          <Link href="/leave/requests/new" className="btn-primary"><Plus className="w-4 h-4 mr-2" /> Request Leave</Link>
        </div>

        <form className="card p-4 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <select id="leave-status-filter" aria-label="Filter leave requests by status" value={statusFilter} onChange={e => { setStatusFilter(e.target.value as LeaveStatus | ''); setPagination(p => ({ ...p, page: 1 })); }} className="input">
              {statusOptions.map(opt => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
            </select>
            <select id="leave-employee-filter" aria-label="Filter leave requests by employee" value={employeeFilter} onChange={e => { setEmployeeFilter(e.target.value); setPagination(p => ({ ...p, page: 1 })); }} className="input">
              <option value="">All Employees</option>
              {employees.map(e => <option key={e.id} value={e.id}>{e.user?.firstName} {e.user?.lastName} ({e.employeeNumber})</option>)}
            </select>
            <select id="leave-type-filter" aria-label="Filter leave requests by type" value={leaveTypeFilter} onChange={e => { setLeaveTypeFilter(e.target.value as LeaveType | ''); setPagination(p => ({ ...p, page: 1 })); }} className="input">
              {leaveTypeOptions.map(opt => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div><label htmlFor="leave-start-date" className="label">Start Date</label><input id="leave-start-date" type="date" value={startDate} onChange={e => setStartDate(e.target.value)} className="input" /></div>
            <div><label htmlFor="leave-end-date" className="label">End Date</label><input id="leave-end-date" type="date" value={endDate} onChange={e => setEndDate(e.target.value)} className="input" /></div>
            <div className="flex items-end"><button type="button" onClick={fetchData} className="btn-primary w-full">Filter</button></div>
          </div>
        </form>

        <div className="card">
          <div className="overflow-x-auto"><table className="w-full">
            <caption className="sr-only">Leave requests</caption>
            <thead className="bg-gray-50"><tr>
              {[{key:'requestedAt',label:'Requested',sortable:true},{key:'employee',label:'Employee',sortable:false},{key:'leaveType',label:'Type',sortable:true},{key:'dates',label:'Dates',sortable:false},{key:'days',label:'Days',sortable:false},{key:'status',label:'Status',sortable:true},{key:'actions',label:'Actions',sortable:false}].map(col => (
                <SortableHeader key={col.key} columnKey={col.key} label={col.label} sortable={col.sortable} sortBy={sortBy} sortOrder={sortOrder} onSort={handleSort} />
              ))}</tr></thead>
            <tbody className="divide-y divide-gray-200">{requests.length === 0 ? (
              <tr><td colSpan={7} className="px-6 py-8 text-center text-gray-500">No leave requests found.</td></tr>
            ) : requests.map(r=>(<tr key={r.id} className="hover:bg-gray-50">
              <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900"><Calendar className="w-4 h-4 inline mr-1"/>{new Date(r.requestedAt).toLocaleDateString()}</td>
              <td className="px-6 py-4 whitespace-nowrap"><div className="flex items-center gap-2"><User className="w-4 h-4 text-primary-600"/><span className="text-sm font-medium text-gray-900">{r.employee?.user?.firstName} {r.employee?.user?.lastName}</span></div></td>
              <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600"><span className="inline-flex px-2 py-1 text-xs font-semibold rounded-full bg-blue-100 text-blue-800">{r.leaveType}</span></td>
              <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">{new Date(r.startDate).toLocaleDateString()} - {new Date(r.endDate).toLocaleDateString()}</td>
              <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">{r.totalDays} days</td>
              <td className="px-6 py-4 whitespace-nowrap"><span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${getStatusColor(r.status)}`}>{r.status}</span></td>
              <td className="px-6 py-4 whitespace-nowrap text-sm font-medium"><Link href={`/leave/requests/${r.id}`} className="text-primary-600 hover:text-primary-900 mr-3">View</Link></td>
            </tr>))}</tbody></table></div>
          {pagination.totalPages>1&&<div className="px-6 py-4 border-t border-gray-200 flex items-center justify-between"><div className="text-sm text-gray-600">Showing {(pagination.page-1)*pagination.limit+1} to {Math.min(pagination.page*pagination.limit,pagination.total)} of {pagination.total}</div><div className="flex gap-2"><button onClick={()=>setPagination(p=>({...p,page:p.page-1}))} disabled={pagination.page===1} className="px-3 py-1 border border-gray-300 rounded text-sm disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50">Previous</button><button onClick={()=>setPagination(p=>({...p,page:p.page+1}))} disabled={pagination.page===pagination.totalPages} className="px-3 py-1 border border-gray-300 rounded text-sm disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50">Next</button></div></div>}
        </div>
        {error&&<div role="alert" className="text-center py-8 text-red-600"><p>{error}</p><button onClick={fetchData} className="btn-primary mt-2">Retry</button></div>}
      </div>
    </DashboardLayout>
  );
}