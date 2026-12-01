'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { Search, ChevronDown, ChevronUp, Calendar, User, Database, AlertCircle, Eye } from 'lucide-react';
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
      setError(err.response?.data?.error?.message || 'Failed to load audit logs');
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
            <input type="text" placeholder="Entity type (e.g., employees)" value={entityTypeFilter} onChange={e => { setEntityTypeFilter(e.target.value); setPagination(p => ({ ...p, page: 1 })); }} className="input" />
            <select value={actionFilter} onChange={e => { setActionFilter(e.target.value); setPagination(p => ({ ...p, page: 1 })); }} className="input">
              <option value="">All Actions</option>
              <option value="create">Create</option>
              <option value="update">Update</option>
              <option value="delete">Delete</option>
              <option value="view">View</option>
              <option value="export">Export</option>
            </select>
            <input type="text" placeholder="Performed by (user ID)" value={performedByFilter} onChange={e => { setPerformedByFilter(e.target.value); setPagination(p => ({ ...p, page: 1 })); }} className="input" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div><label className="label">Start Date</label><input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} className="input" /></div>
            <div><label className="label">End Date</label><input type="date" value={endDate} onChange={e => setEndDate(e.target.value)} className="input" /></div>
            <div className="flex items-end"><button type="button" onClick={fetchData} className="btn-primary w-full">Filter</button></div>
          </div>
        </form>

        <div className="card">
          <div className="overflow-x-auto"><table className="w-full">
            <thead className="bg-gray-50"><tr>
              {[{key:'performedAt',label:'Timestamp',sortable:true},{key:'entity',label:'Entity',sortable:true},{key:'action',label:'Action',sortable:true},{key:'performedBy',label:'Performed By',sortable:false},{key:'details',label:'Details',sortable:false}].map(col => (
                <th key={col.key} className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider cursor-pointer hover:bg-gray-100" onClick={()=>col.sortable&&handleSort(col.key)} style={{userSelect:'none'}}>
                  <div className="flex items-center gap-1">{col.label}{col.sortable&&sortBy===col.key&&(sortOrder==='asc'?<ChevronUp className="w-4 h-4"/>:<ChevronDown className="w-4 h-4"/>)}</div>
                </th>
              ))}</tr></thead>
            <tbody className="divide-y divide-gray-200">{logs.map(l => (<tr key={l.id} className="hover:bg-gray-50">
              <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600"><Calendar className="w-4 h-4 inline mr-1"/>{new Date(l.performedAt).toLocaleString()}</td>
              <td className="px-6 py-4 whitespace-nowrap"><div className="flex items-center gap-2"><Database className="w-4 h-4 text-primary-600"/><span className="text-sm font-medium text-gray-900">{l.entityType}</span><span className="text-sm text-gray-500">#{l.entityId.slice(0,8)}</span></div></td>
              <td className="px-6 py-4 whitespace-nowrap"><span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${actionColors[l.action] || 'bg-gray-100 text-gray-800'}`}>{l.action}</span></td>
              <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">{l.performedByUser?.firstName} {l.performedByUser?.lastName} ({l.performedBy.slice(0,8)})</td>
              <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600 max-w-xs truncate">{l.requestId ? `Request: ${l.requestId}` : 'No additional details'}</td>
            </tr>))}</tbody></table></div>
          {pagination.totalPages>1&&<div className="px-6 py-4 border-t border-gray-200 flex items-center justify-between"><div className="text-sm text-gray-600">Showing {(pagination.page-1)*pagination.limit+1} to {Math.min(pagination.page*pagination.limit,pagination.total)} of {pagination.total}</div><div className="flex gap-2"><button onClick={()=>setPagination(p=>({...p,page:p.page-1}))} disabled={pagination.page===1} className="px-3 py-1 border border-gray-300 rounded text-sm disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50">Previous</button><button onClick={()=>setPagination(p=>({...p,page:p.page+1}))} disabled={pagination.page===pagination.totalPages} className="px-3 py-1 border border-gray-300 rounded text-sm disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50">Next</button></div></div>}
        </div>
        {error&&<div className="text-center py-8 text-red-600"><p>{error}</p><button onClick={fetchData} className="btn-primary mt-2">Retry</button></div>}
      </div>
    </DashboardLayout>
  );
}