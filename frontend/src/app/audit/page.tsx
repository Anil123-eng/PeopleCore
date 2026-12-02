'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { SortableHeader } from '@/components/ui/SortableHeader';
import { Calendar, Database } from 'lucide-react';
import { AuditLog } from '@/types';

interface AuditListParams {
  page: number;
  limit: number;
  entityType?: string;
  entityId?: string;
  action?: string;
  performedBy?: string;
  startDate?: string;
  endDate?: string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export default function AuditPage() {
  const router = useRouter();
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pagination, setPagination] = useState({ page: 1, limit: 50, total: 0, totalPages: 0 });
  const [entityTypeFilter, setEntityTypeFilter] = useState('');
  const [actionFilter, setActionFilter] = useState('');
  const [performedByFilter, setPerformedByFilter] = useState('');
  const [startDate, setStartDate] = useState(new Date(new Date().setDate(1)).toISOString().split('T')[0]);
  const [endDate, setEndDate] = useState(new Date().toISOString().split('T')[0]);
  const [sortBy, setSortBy] = useState('performedAt');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  const fetchData = async () => {
    try {
      setLoading(true);
      const params: AuditListParams = { page: pagination.page, limit: pagination.limit, sortBy, sortOrder, startDate, endDate };
      if (entityTypeFilter) params.entityType = entityTypeFilter;
      if (actionFilter) params.action = actionFilter;
      if (performedByFilter) params.performedBy = performedByFilter;

      const res = await api.get('/audit', { params });
      setLogs(res.data.data);
      setPagination(p => ({ ...p, total: res.data.meta?.total || 0, totalPages: res.data.meta?.totalPages || 0 }));
    } catch (err: any) {
      if (err.response?.status === 403) {
        setError('You do not have permission to view audit logs. Please contact an administrator.');
      } else {
        setError(err.response?.data?.error?.message || 'Failed to load audit logs');
      }
    } finally { setLoading(false); }
  };

  useEffect(() => { fetchData(); }, [pagination.page, entityTypeFilter, actionFilter, performedByFilter, startDate, endDate, sortBy, sortOrder]);

  const handleSort = (field: string) => { if (sortBy === field) setSortOrder(p => p === 'asc' ? 'desc' : 'asc'); else { setSortBy(field); setSortOrder('asc'); } };

  const actionColors: Record<string, string> = {
    create: 'bg-green-100 text-green-800',
    update: 'bg-blue-100 text-blue-800',
    delete: 'bg-red-100 text-red-800',
    view: 'bg-gray-100 text-gray-800',
    export: 'bg-purple-100 text-purple-800',
  };

  if (loading && logs.length === 0) return <DashboardLayout><div className="flex items-center justify-center h-64"><LoadingSpinner size="lg" /></div></DashboardLayout>;

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div><h1 className="text-2xl font-bold text-gray-900">Audit Logs</h1><p className="text-gray-600 mt-1">View system audit trail</p></div>

        <form className="card p-4 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div><label htmlFor="audit-entity-filter" className="sr-only">Filter by entity type</label><input id="audit-entity-filter" type="text" placeholder="Entity type (e.g., employees)" value={entityTypeFilter} onChange={e => { setEntityTypeFilter(e.target.value); setPagination(p => ({ ...p, page: 1 })); }} className="input" /></div>
            <select id="audit-action-filter" aria-label="Filter audit logs by action" value={actionFilter} onChange={e => { setActionFilter(e.target.value); setPagination(p => ({ ...p, page: 1 })); }} className="input">
              <option value="">All Actions</option>
              <option value="create">Create</option>
              <option value="update">Update</option>
              <option value="delete">Delete</option>
              <option value="view">View</option>
              <option value="export">Export</option>
            </select>
            <div><label htmlFor="audit-user-filter" className="sr-only">Filter by user ID</label><input id="audit-user-filter" type="text" placeholder="Performed by (user ID)" value={performedByFilter} onChange={e => { setPerformedByFilter(e.target.value); setPagination(p => ({ ...p, page: 1 })); }} className="input" /></div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div><label htmlFor="audit-start-date" className="label">Start Date</label><input id="audit-start-date" type="date" value={startDate} onChange={e => setStartDate(e.target.value)} className="input" /></div>
            <div><label htmlFor="audit-end-date" className="label">End Date</label><input id="audit-end-date" type="date" value={endDate} onChange={e => setEndDate(e.target.value)} className="input" /></div>
            <div className="flex items-end"><button type="button" onClick={fetchData} className="btn-primary w-full">Filter</button></div>
          </div>
        </form>

        <div className="card">
          <div className="overflow-x-auto"><table className="w-full">
            <caption className="sr-only">Audit log records</caption>
            <thead className="bg-gray-50"><tr>
              {[{key:'performedAt',label:'Timestamp',sortable:true},{key:'entity',label:'Entity',sortable:true},{key:'action',label:'Action',sortable:true},{key:'performedBy',label:'Performed By',sortable:false},{key:'details',label:'Details',sortable:false}].map(col => (
                <SortableHeader key={col.key} columnKey={col.key} label={col.label} sortable={col.sortable} sortBy={sortBy} sortOrder={sortOrder} onSort={handleSort} />
              ))}</tr></thead>
            <tbody className="divide-y divide-gray-200">{logs.length === 0 ? (
              <tr><td colSpan={5} className="px-6 py-8 text-center text-gray-500">No audit records found.</td></tr>
            ) : logs.map(l => (<tr key={l.id} className="hover:bg-gray-50">
              <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600"><Calendar className="w-4 h-4 inline mr-1"/>{new Date(l.performedAt).toLocaleString()}</td>
              <td className="px-6 py-4 whitespace-nowrap"><div className="flex items-center gap-2"><Database className="w-4 h-4 text-primary-600"/><span className="text-sm font-medium text-gray-900">{l.entityType}</span><span className="text-sm text-gray-500">#{l.entityId.slice(0,8)}</span></div></td>
              <td className="px-6 py-4 whitespace-nowrap"><span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${actionColors[l.action] || 'bg-gray-100 text-gray-800'}`}>{l.action}</span></td>
              <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">{l.performedByUser?.firstName} {l.performedByUser?.lastName} ({l.performedBy.slice(0,8)})</td>
              <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600 max-w-xs truncate">{l.requestId ? `Request: ${l.requestId}` : 'No additional details'}</td>
            </tr>))}</tbody></table></div>
          {pagination.totalPages>1&&<div className="px-6 py-4 border-t border-gray-200 flex items-center justify-between"><div className="text-sm text-gray-600">Showing {(pagination.page-1)*pagination.limit+1} to {Math.min(pagination.page*pagination.limit,pagination.total)} of {pagination.total}</div><div className="flex gap-2"><button onClick={()=>setPagination(p=>({...p,page:p.page-1}))} disabled={pagination.page===1} className="px-3 py-1 border border-gray-300 rounded text-sm disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50">Previous</button><button onClick={()=>setPagination(p=>({...p,page:p.page+1}))} disabled={pagination.page===pagination.totalPages} className="px-3 py-1 border border-gray-300 rounded text-sm disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50">Next</button></div></div>}
        </div>
        {error&&<div role="alert" className="text-center py-8 text-red-600"><p>{error}</p><button onClick={fetchData} className="btn-primary mt-2">Retry</button></div>}
      </div>
    </DashboardLayout>
  );
}