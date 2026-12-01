'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { Plus, Search, ChevronDown, ChevronUp, Calendar, FileText, Download, Eye, AlertCircle, Shield } from 'lucide-react';
import Link from 'next/link';
import { Document, DocumentType, Employee } from '@/types';

interface DocumentListParams {
  page: number;
  limit: number;
  employeeId?: string;
  type?: DocumentType;
  isConfidential?: boolean;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export default function DocumentsPage() {
  const router = useRouter();
  const [documents, setDocuments] = useState<Document[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, totalPages: 0 });
  const [typeFilter, setTypeFilter] = useState<DocumentType | ''>('');
  const [employeeFilter, setEmployeeFilter] = useState('');
  const [confidentialFilter, setConfidentialFilter] = useState<'true' | 'false' | ''>('');
  const [sortBy, setSortBy] = useState('createdAt');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  const fetchData = async () => {
    try {
      setLoading(true);
      const params: DocumentListParams = { page: pagination.page, limit: pagination.limit, sortBy, sortOrder };
      if (typeFilter) params.type = typeFilter;
      if (employeeFilter) params.employeeId = employeeFilter;
      if (confidentialFilter) params.isConfidential = confidentialFilter === 'true';

      const [docsRes, employeesRes] = await Promise.all([
        api.get('/documents', { params }),
        api.get('/employees?limit=200&employmentStatus=active')
      ]);
      
      setDocuments(docsRes.data.data);
      setEmployees(employeesRes.data.data);
      setPagination(p => ({ ...p, total: docsRes.data.meta?.total || 0, totalPages: docsRes.data.meta?.totalPages || 0 }));
    } catch (err: any) {
      setError(err.response?.data?.error?.message || 'Failed to load documents');
    } finally { setLoading(false); }
  };

  useEffect(() => { fetchData(); }, [pagination.page, typeFilter, employeeFilter, confidentialFilter, sortBy, sortOrder]);

  const handleSort = (field: string) => { if (sortBy === field) setSortOrder(p => p === 'asc' ? 'desc' : 'asc'); else { setSortBy(field); setSortOrder('asc'); } };

  const typeOptions: { value: DocumentType | ''; label: string }[] = [
    { value: '', label: 'All Types' }, { value: 'contract', label: 'Contract' }, { value: 'id_proof', label: 'ID Proof' },
    { value: 'address_proof', label: 'Address Proof' }, { value: 'bank_details', label: 'Bank Details' },
    { value: 'tax_document', label: 'Tax Document' }, { value: 'performance_review', label: 'Performance Review' },
    { value: 'medical_certificate', label: 'Medical Certificate' }, { value: 'other', label: 'Other' }
  ];

  const getTypeColor = (type: DocumentType) => 'bg-blue-100 text-blue-800';

  if (loading && documents.length === 0) return <DashboardLayout><div className="flex items-center justify-center h-64"><LoadingSpinner size="lg" /></div></DashboardLayout>;

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div><h1 className="text-2xl font-bold text-gray-900">Documents</h1><p className="text-gray-600 mt-1">Manage employee documents</p></div>
          <Link href="/documents/new" className="btn-primary"><Plus className="w-4 h-4 mr-2" /> Upload Document</Link>
        </div>

        <form className="card p-4 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <select value={typeFilter} onChange={e => { setTypeFilter(e.target.value as DocumentType | ''); setPagination(p => ({ ...p, page: 1 })); }} className="input">
              {typeOptions.map(opt => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
            </select>
            <select value={employeeFilter} onChange={e => { setEmployeeFilter(e.target.value); setPagination(p => ({ ...p, page: 1 })); }} className="input">
              <option value="">All Employees</option>
              {employees.map(e => <option key={e.id} value={e.id}>{e.user?.firstName} {e.user?.lastName} ({e.employeeNumber})</option>)}
            </select>
            <select value={confidentialFilter} onChange={e => { setConfidentialFilter(e.target.value as 'true' | 'false' | ''); setPagination(p => ({ ...p, page: 1 })); }} className="input">
              <option value="">All</option>
              <option value="true">Confidential</option>
              <option value="false">Non-Confidential</option>
            </select>
          </div>
          <button type="button" onClick={fetchData} className="btn-primary">Filter</button>
        </form>

        <div className="card">
          <div className="overflow-x-auto"><table className="w-full">
            <thead className="bg-gray-50"><tr>
              {[{key:'name',label:'Name',sortable:true},{key:'employee',label:'Employee',sortable:false},{key:'type',label:'Type',sortable:true},{key:'size',label:'Size',sortable:false},{key:'uploaded',label:'Uploaded',sortable:true},{key:'confidential',label:'Confidential',sortable:true},{key:'actions',label:'Actions',sortable:false}].map(col => (
                <th key={col.key} className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider cursor-pointer hover:bg-gray-100" onClick={()=>col.sortable&&handleSort(col.key)} style={{userSelect:'none'}}>
                  <div className="flex items-center gap-1">{col.label}{col.sortable&&sortBy===col.key&&(sortOrder==='asc'?<ChevronUp className="w-4 h-4"/>:<ChevronDown className="w-4 h-4"/>)}</div>
                </th>
              ))}</tr></thead>
            <tbody className="divide-y divide-gray-200">{documents.map(d => (<tr key={d.id} className="hover:bg-gray-50">
              <td className="px-6 py-4 whitespace-nowrap"><div className="flex items-center gap-2"><FileText className="w-5 h-5 text-primary-600"/><span className="text-sm font-medium text-gray-900">{d.name}</span></div></td>
              <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">{d.employee?.user?.firstName} {d.employee?.user?.lastName} ({d.employee?.employeeNumber})</td>
              <td className="px-6 py-4 whitespace-nowrap"><span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${getTypeColor(d.type)}`}>{d.type.replace('_', ' ')}</span></td>
              <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">{(d.fileSize/1024).toFixed(1)} KB</td>
              <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">{new Date(d.createdAt).toLocaleDateString()}</td>
              <td className="px-6 py-4 whitespace-nowrap"><span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${d.isConfidential ? 'bg-red-100 text-red-800' : 'bg-green-100 text-green-800'}`}>{d.isConfidential ? 'Yes' : 'No'}</span></td>
              <td className="px-6 py-4 whitespace-nowrap text-sm font-medium"><a href={d.fileUrl} target="_blank" rel="noopener noreferrer" className="text-primary-600 hover:text-primary-900 mr-3"><Eye className="w-4 h-4 inline mr-1"/>View</a><Link href={`/documents/${d.id}`} className="text-gray-600 hover:text-gray-900">Details</Link></td>
            </tr>))}</tbody></table></div>
          {pagination.totalPages>1&&<div className="px-6 py-4 border-t border-gray-200 flex items-center justify-between"><div className="text-sm text-gray-600">Showing {(pagination.page-1)*pagination.limit+1} to {Math.min(pagination.page*pagination.limit,pagination.total)} of {pagination.total}</div><div className="flex gap-2"><button onClick={()=>setPagination(p=>({...p,page:p.page-1}))} disabled={pagination.page===1} className="px-3 py-1 border border-gray-300 rounded text-sm disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50">Previous</button><button onClick={()=>setPagination(p=>({...p,page:p.page+1}))} disabled={pagination.page===pagination.totalPages} className="px-3 py-1 border border-gray-300 rounded text-sm disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50">Next</button></div></div>}
        </div>
        {error&&<div className="text-center py-8 text-red-600"><p>{error}</p><button onClick={fetchData} className="btn-primary mt-2">Retry</button></div>}
      </div>
    </DashboardLayout>
  );
}