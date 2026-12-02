'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { SortableHeader } from '@/components/ui/SortableHeader';
import { Plus, Star } from 'lucide-react';
import Link from 'next/link';
import { PerformanceReview, PerformanceReviewStatus, Employee } from '@/types';

interface ReviewListParams {
  page: number;
  limit: number;
  employeeId?: string;
  reviewerId?: string;
  status?: PerformanceReviewStatus;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export default function PerformancePage() {
  const router = useRouter();
  const [reviews, setReviews] = useState<PerformanceReview[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, totalPages: 0 });
  const [statusFilter, setStatusFilter] = useState<PerformanceReviewStatus | ''>('');
  const [employeeFilter, setEmployeeFilter] = useState('');
  const [sortBy, setSortBy] = useState('periodStart');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  const fetchData = async () => {
    try {
      setLoading(true);
      const params: ReviewListParams = { page: pagination.page, limit: pagination.limit, sortBy, sortOrder };
      if (statusFilter) params.status = statusFilter;
      if (employeeFilter) params.employeeId = employeeFilter;

      const [reviewsRes, employeesRes] = await Promise.all([
        api.get('/performance/reviews', { params }),
        api.get('/employees?limit=200&employmentStatus=active')
      ]);
      
      setReviews(reviewsRes.data.data);
      setEmployees(employeesRes.data.data);
      setPagination(p => ({ ...p, total: reviewsRes.data.meta?.total || 0, totalPages: reviewsRes.data.meta?.totalPages || 0 }));
    } catch (err: any) {
      setError(err.response?.data?.error?.message || 'Failed to load performance reviews');
    } finally { setLoading(false); }
  };

  useEffect(() => { fetchData(); }, [pagination.page, statusFilter, employeeFilter, sortBy, sortOrder]);

  const handleSort = (field: string) => { if (sortBy === field) setSortOrder(p => p === 'asc' ? 'desc' : 'asc'); else { setSortBy(field); setSortOrder('asc'); } };

  const statusOptions: { value: PerformanceReviewStatus | ''; label: string }[] = [
    { value: '', label: 'All Status' }, { value: 'draft', label: 'Draft' }, { value: 'in_progress', label: 'In Progress' },
    { value: 'submitted', label: 'Submitted' }, { value: 'acknowledged', label: 'Acknowledged' }, { value: 'completed', label: 'Completed' }
  ];

  const getStatusColor = (status: PerformanceReviewStatus) => {
    switch (status) { case 'draft': return 'bg-gray-100 text-gray-800'; case 'in_progress': return 'bg-blue-100 text-blue-800'; case 'submitted': return 'bg-yellow-100 text-yellow-800'; case 'acknowledged': return 'bg-purple-100 text-purple-800'; case 'completed': return 'bg-green-100 text-green-800'; default: return 'bg-gray-100 text-gray-800'; }
  };

  if (loading && reviews.length === 0) return <DashboardLayout><div className="flex items-center justify-center h-64"><LoadingSpinner size="lg" /></div></DashboardLayout>;

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div><h1 className="text-2xl font-bold text-gray-900">Performance Reviews</h1><p className="text-gray-600 mt-1">Manage employee performance reviews</p></div>
          <Link href="/performance/reviews/new" className="btn-primary"><Plus className="w-4 h-4 mr-2" /> New Review</Link>
        </div>

        <form className="card p-4">
          <div className="flex flex-col sm:flex-row gap-4">
            <select id="performance-status-filter" aria-label="Filter performance reviews by status" value={statusFilter} onChange={e => { setStatusFilter(e.target.value as PerformanceReviewStatus | ''); setPagination(p => ({ ...p, page: 1 })); }} className="input w-full sm:w-48">
              {statusOptions.map(opt => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
            </select>
            <select id="performance-employee-filter" aria-label="Filter performance reviews by employee" value={employeeFilter} onChange={e => { setEmployeeFilter(e.target.value); setPagination(p => ({ ...p, page: 1 })); }} className="input w-full sm:w-64">
              <option value="">All Employees</option>
              {employees.map(e => <option key={e.id} value={e.id}>{e.user?.firstName} {e.user?.lastName} ({e.employeeNumber})</option>)}
            </select>
            <button type="button" onClick={fetchData} className="btn-primary">Filter</button>
          </div>
        </form>

        <div className="card">
          <div className="overflow-x-auto"><table className="w-full">
            <caption className="sr-only">Performance reviews</caption>
            <thead className="bg-gray-50"><tr>
              {[{key:'period',label:'Period',sortable:true},{key:'employee',label:'Employee',sortable:false},{key:'reviewer',label:'Reviewer',sortable:false},{key:'status',label:'Status',sortable:true},{key:'rating',label:'Rating',sortable:true},{key:'actions',label:'Actions',sortable:false}].map(col => (
                <SortableHeader key={col.key} columnKey={col.key} label={col.label} sortable={col.sortable} sortBy={sortBy} sortOrder={sortOrder} onSort={handleSort} />
              ))}</tr></thead>
            <tbody className="divide-y divide-gray-200">{reviews.length === 0 ? (
              <tr><td colSpan={6} className="px-6 py-8 text-center text-gray-500">No performance reviews found.</td></tr>
            ) : reviews.map(r => (<tr key={r.id} className="hover:bg-gray-50">
              <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">{new Date(r.periodStart).toLocaleDateString()} - {new Date(r.periodEnd).toLocaleDateString()}</td>
              <td className="px-6 py-4 whitespace-nowrap"><div className="flex items-center gap-2"><span className="text-sm font-medium text-gray-900">{r.employee?.user?.firstName} {r.employee?.user?.lastName}</span></div></td>
              <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">{r.reviewer?.firstName} {r.reviewer?.lastName}</td>
              <td className="px-6 py-4 whitespace-nowrap"><span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${getStatusColor(r.status)}`}>{r.status.replace('_', ' ')}</span></td>
              <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">{r.overallRating ? <><Star aria-hidden="true" className="w-4 h-4 text-yellow-500 fill-current inline mr-1" />{r.overallRating}/5</> : '-'}</td>
              <td className="px-6 py-4 whitespace-nowrap text-sm font-medium"><Link href={`/performance/reviews/${r.id}`} className="text-primary-600 hover:text-primary-900 mr-3">View</Link><Link href={`/performance/reviews/${r.id}/edit`} className="text-gray-600 hover:text-gray-900">Edit</Link></td>
            </tr>))}</tbody></table></div>
          {pagination.totalPages>1&&<div className="px-6 py-4 border-t border-gray-200 flex items-center justify-between"><div className="text-sm text-gray-600">Showing {(pagination.page-1)*pagination.limit+1} to {Math.min(pagination.page*pagination.limit,pagination.total)} of {pagination.total}</div><div className="flex gap-2"><button onClick={()=>setPagination(p=>({...p,page:p.page-1}))} disabled={pagination.page===1} className="px-3 py-1 border border-gray-300 rounded text-sm disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50">Previous</button><button onClick={()=>setPagination(p=>({...p,page:p.page+1}))} disabled={pagination.page===pagination.totalPages} className="px-3 py-1 border border-gray-300 rounded text-sm disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50">Next</button></div></div>}
        </div>
        {error&&<div role="alert" className="text-center py-8 text-red-600"><p>{error}</p><button onClick={fetchData} className="btn-primary mt-2">Retry</button></div>}
      </div>
    </DashboardLayout>
  );
}