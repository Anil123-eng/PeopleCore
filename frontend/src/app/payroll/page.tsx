'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { SortableHeader } from '@/components/ui/SortableHeader';
import { SummarySection } from '@/components/dashboard/SummarySection';
import { Plus } from 'lucide-react';
import Link from 'next/link';
import { PayrollPeriod, PayrollRun, PayrollStatus, PayFrequency, Employee } from '@/types';

interface PayrollListParams {
  page: number;
  limit: number;
  status?: PayrollStatus;
  frequency?: PayFrequency;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export default function PayrollPage() {
  const router = useRouter();
  const [periods, setPeriods] = useState<PayrollPeriod[]>([]);
  const [runs, setRuns] = useState<PayrollRun[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [activeTab, setActiveTab] = useState<'periods' | 'runs'>('periods');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, totalPages: 0 });
  const [statusFilter, setStatusFilter] = useState<PayrollStatus | ''>('');
  const [sortBy, setSortBy] = useState('startDate');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  const fetchData = async () => {
    try {
      setLoading(true);
      const params: PayrollListParams = { page: pagination.page, limit: pagination.limit, sortBy, sortOrder };
      if (statusFilter) params.status = statusFilter;

      if (activeTab === 'periods') {
        const res = await api.get('/payroll/periods', { params });
        setPeriods(res.data.data);
        setPagination(p => ({ ...p, total: res.data.meta?.total || 0, totalPages: res.data.meta?.totalPages || 0 }));
      } else {
        const res = await api.get('/payroll/runs', { params });
        setRuns(res.data.data);
        setPagination(p => ({ ...p, total: res.data.meta?.total || 0, totalPages: res.data.meta?.totalPages || 0 }));
      }
    } catch (err: any) {
      if (err.response?.status === 403) {
        setError('You do not have permission to view payroll. Please contact an administrator.');
      } else {
        setError(err.response?.data?.error?.message || 'Failed to load payroll data');
      }
    } finally { setLoading(false); }
  };

  useEffect(() => { fetchData(); }, [activeTab, pagination.page, statusFilter, sortBy, sortOrder]);

  const handleSort = (field: string) => { if (sortBy === field) setSortOrder(p => p === 'asc' ? 'desc' : 'asc'); else { setSortBy(field); setSortOrder('asc'); } };

  const statusOptions: { value: PayrollStatus | ''; label: string }[] = [
    { value: '', label: 'All Status' }, { value: 'draft', label: 'Draft' }, { value: 'calculated', label: 'Calculated' },
    { value: 'approved', label: 'Approved' }, { value: 'processed', label: 'Processed' }, { value: 'paid', label: 'Paid' }, { value: 'cancelled', label: 'Cancelled' }
  ];

  const columns = activeTab === 'periods'
    ? [
      { key: 'code', label: 'Code', sortable: true },
      { key: 'name', label: 'Name', sortable: true },
      { key: 'dates', label: 'Period', sortable: true },
      { key: 'payDate', label: 'Pay Date', sortable: true },
      { key: 'frequency', label: 'Frequency', sortable: true },
      { key: 'status', label: 'Status', sortable: true },
      { key: 'actions', label: 'Actions', sortable: false }
    ]
    : [
      { key: 'period', label: 'Period', sortable: false },
      { key: 'employee', label: 'Employee', sortable: false },
      { key: 'gross', label: 'Gross Pay', sortable: true },
      { key: 'deductions', label: 'Deductions', sortable: true },
      { key: 'net', label: 'Net Pay', sortable: true },
      { key: 'status', label: 'Status', sortable: true },
      { key: 'actions', label: 'Actions', sortable: false }
    ];

  const getStatusColor = (status: PayrollStatus) => {
    switch (status) { case 'draft': return 'bg-gray-100 text-gray-800'; case 'calculated': return 'bg-blue-100 text-blue-800'; case 'approved': return 'bg-purple-100 text-purple-800'; case 'processed': return 'bg-indigo-100 text-indigo-800'; case 'paid': return 'bg-green-100 text-green-800'; case 'cancelled': return 'bg-red-100 text-red-800'; default: return 'bg-gray-100 text-gray-800'; }
  };

  const statusChartColors: Record<string, string> = {
    draft: '#6b7280',
    calculated: '#2563eb',
    approved: '#9333ea',
    processed: '#4f46e5',
    paid: '#16a34a',
    cancelled: '#dc2626',
  };

  const currentRows = activeTab === 'periods' ? periods : runs;
  const statusCounts = currentRows.reduce<Record<string, number>>((acc, row) => {
    acc[row.status] = (acc[row.status] || 0) + 1;
    return acc;
  }, {});
  const totalNet = runs.reduce((sum, r) => sum + (r.netPay || 0), 0);
  const totalGross = runs.reduce((sum, r) => sum + (r.grossPay || 0), 0);

  if (loading && (activeTab === 'periods' ? periods.length : runs.length) === 0) return <DashboardLayout><div className="flex items-center justify-center h-64"><LoadingSpinner size="lg" /></div></DashboardLayout>;

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div><h1 className="text-2xl font-bold text-gray-900">Payroll</h1><p className="text-gray-600 mt-1">Manage payroll periods and runs</p></div>
          {activeTab === 'periods' && <Link href="/payroll/periods/new" className="btn-primary"><Plus className="w-4 h-4 mr-2" /> New Period</Link>}
          {activeTab === 'runs' && <Link href="/payroll/runs/new" className="btn-primary"><Plus className="w-4 h-4 mr-2" /> Run Payroll</Link>}
        </div>

        <SummarySection
          title="Payroll Summary"
          subtitle={activeTab === 'periods' ? 'Overview of payroll periods' : 'Overview of payroll runs'}
          metrics={
            activeTab === 'periods'
              ? [
                  { label: 'Total Periods', value: pagination.total },
                  { label: 'On This Page', value: periods.length },
                  { label: 'Calculated', value: statusCounts['calculated'] || 0 },
                  { label: 'Paid', value: statusCounts['paid'] || 0 },
                ]
              : [
                  { label: 'Total Runs', value: pagination.total },
                  { label: 'On This Page', value: runs.length },
                  { label: 'Gross Pay', value: `$${totalGross.toLocaleString()}` },
                  { label: 'Net Pay', value: `$${totalNet.toLocaleString()}` },
                ]
          }
          chartLabel="Status breakdown (current page)"
          chart={Object.entries(statusCounts).map(([label, value]) => ({
            label,
            value,
            color: statusChartColors[label] ?? '#6b7280',
          }))}
        />

        <div className="border-b border-gray-200">
          <nav className="flex gap-4" aria-label="Payroll views">
            <button type="button" aria-pressed={activeTab === 'periods'} onClick={() => { setActiveTab('periods'); setPagination(p => ({ ...p, page: 1 })); }} className={`py-3 px-4 border-b-2 font-medium text-sm ${activeTab === 'periods' ? 'border-primary-600 text-primary-600' : 'border-transparent text-gray-500 hover:text-gray-700'}`}>Periods</button>
            <button type="button" aria-pressed={activeTab === 'runs'} onClick={() => { setActiveTab('runs'); setPagination(p => ({ ...p, page: 1 })); }} className={`py-3 px-4 border-b-2 font-medium text-sm ${activeTab === 'runs' ? 'border-primary-600 text-primary-600' : 'border-transparent text-gray-500 hover:text-gray-700'}`}>Runs</button>
          </nav>
        </div>

        <form className="card p-4">
          <div className="flex flex-col sm:flex-row gap-4">
            <select id="payroll-status-filter" aria-label="Filter payroll by status" value={statusFilter} onChange={e => { setStatusFilter(e.target.value as PayrollStatus | ''); setPagination(p => ({ ...p, page: 1 })); }} className="input w-full sm:w-48">
              {statusOptions.map(opt => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
            </select>
            <button type="button" onClick={fetchData} className="btn-primary">Filter</button>
          </div>
        </form>

        <div className="card">
          <div className="overflow-x-auto"><table className="w-full">
            <caption className="sr-only">{activeTab === 'periods' ? 'Payroll periods' : 'Payroll runs'}</caption>
            <thead className="bg-gray-50"><tr>
              {columns.map(col => (
                <SortableHeader key={col.key} columnKey={col.key} label={col.label} sortable={col.sortable} sortBy={sortBy} sortOrder={sortOrder} onSort={handleSort} />
              ))}</tr></thead>
            <tbody className="divide-y divide-gray-200">
              {activeTab === 'periods' ? (periods.length === 0
                ? <tr><td colSpan={7} className="px-6 py-8 text-center text-gray-500">No payroll periods found.</td></tr>
                : periods.map(p => (<tr key={p.id} className="hover:bg-gray-50">
                <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">{p.code}</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">{p.name}</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">{new Date(p.startDate).toLocaleDateString()} - {new Date(p.endDate).toLocaleDateString()}</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">{new Date(p.payDate).toLocaleDateString()}</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">{p.frequency}</td>
                <td className="px-6 py-4 whitespace-nowrap"><span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${getStatusColor(p.status)}`}>{p.status}</span></td>
                <td className="px-6 py-4 whitespace-nowrap text-sm font-medium"><Link href={`/payroll/periods/${p.id}`} className="text-primary-600 hover:text-primary-900 mr-3">View</Link><Link href={`/payroll/periods/${p.id}/edit`} className="text-gray-600 hover:text-gray-900 mr-3">Edit</Link><Link href={`/payroll/periods/${p.id}/run`} className="text-primary-600 hover:text-primary-900">Run</Link></td>
              </tr>))) : (runs.length === 0
                ? <tr><td colSpan={7} className="px-6 py-8 text-center text-gray-500">No payroll runs found.</td></tr>
                : runs.map(r => (<tr key={r.id} className="hover:bg-gray-50">
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">{r.payrollPeriod?.code || r.payrollPeriodId}</td>
                <td className="px-6 py-4 whitespace-nowrap"><div className="flex items-center gap-2"><span className="text-sm font-medium text-gray-900">{r.employee?.user?.firstName} {r.employee?.user?.lastName}</span></div></td>
                <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">${r.grossPay.toLocaleString()}</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">${r.totalDeductions.toLocaleString()}</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">${r.netPay.toLocaleString()}</td>
                <td className="px-6 py-4 whitespace-nowrap"><span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${getStatusColor(r.status)}`}>{r.status}</span></td>
                <td className="px-6 py-4 whitespace-nowrap text-sm font-medium"><Link href={`/payroll/runs/${r.id}`} className="text-primary-600 hover:text-primary-900 mr-3">View</Link>{r.status !== 'paid' && <Link href={`/payroll/runs/${r.id}/edit`} className="text-gray-600 hover:text-gray-900 mr-3">Edit</Link>}{r.status === 'approved' && <Link href={`/payroll/runs/${r.id}/pay`} className="text-green-600 hover:text-green-900 mr-3">Pay</Link>}{r.payslip && <Link href={`/payroll/runs/${r.id}/payslip`} className="text-primary-600 hover:text-primary-900">Payslip</Link>}</td>
              </tr>)))}
            </tbody></table></div>
          {pagination.totalPages>1&&<div className="px-6 py-4 border-t border-gray-200 flex items-center justify-between"><div className="text-sm text-gray-600">Showing {(pagination.page-1)*pagination.limit+1} to {Math.min(pagination.page*pagination.limit,pagination.total)} of {pagination.total}</div><div className="flex gap-2"><button onClick={()=>setPagination(p=>({...p,page:p.page-1}))} disabled={pagination.page===1} className="px-3 py-1 border border-gray-300 rounded text-sm disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50">Previous</button><button onClick={()=>setPagination(p=>({...p,page:p.page+1}))} disabled={pagination.page===pagination.totalPages} className="px-3 py-1 border border-gray-300 rounded text-sm disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50">Next</button></div></div>}
        </div>
        {error&&<div role="alert" className="text-center py-8 text-red-600"><p>{error}</p><button onClick={fetchData} className="btn-primary mt-2">Retry</button></div>}
      </div>
    </DashboardLayout>
  );
}