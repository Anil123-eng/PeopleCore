'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { AlertCircle, User, Mail, Phone, Building2, Briefcase, Calendar, DollarSign, MapPin, CreditCard, Shield, Heart, AlertTriangle, Eye, Edit, Trash2, Download } from 'lucide-react';
import { Employee, EmploymentStatus } from '@/types';
import toast from 'react-hot-toast';

export default function EmployeeDetailPage() {
  const params = useParams();
  const router = useRouter();
  const [employee, setEmployee] = useState<Employee | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const fetchEmployee = async () => {
      try {
        setLoading(true);
        const response = await api.get(`/employees/${params.id}`);
        setEmployee(response.data.data);
      } catch (err: any) {
        setError(err.response?.data?.error?.message || 'Failed to load employee');
      } finally {
        setLoading(false);
      }
    };
    fetchEmployee();
  }, [params.id]);

  const handleDelete = async () => {
    if (!window.confirm('Are you sure you want to delete this employee? This action cannot be undone.')) {
      return;
    }
    try {
      setDeleting(true);
      await api.delete(`/employees/${params.id}`);
      toast.success('Employee deleted successfully');
      router.push('/employees');
    } catch (err: any) {
      toast.error(err.response?.data?.error?.message || 'Failed to delete employee');
    } finally {
      setDeleting(false);
    }
  };

  const getStatusColor = (status: EmploymentStatus) => {
    switch (status) {
      case 'active': return 'bg-green-100 text-green-800';
      case 'onboarding': return 'bg-blue-100 text-blue-800';
      case 'on_leave': return 'bg-yellow-100 text-yellow-800';
      case 'terminated': return 'bg-red-100 text-red-800';
      case 'suspended': return 'bg-gray-100 text-gray-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  if (loading) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center h-64">
          <LoadingSpinner size="lg" />
        </div>
      </DashboardLayout>
    );
  }

  if (error || !employee) {
    return (
      <DashboardLayout>
        <div className="text-center py-12">
          <AlertCircle className="w-12 h-12 text-red-500 mx-auto mb-4" />
          <h2 className="text-xl font-semibold text-gray-900 mb-2">Employee Not Found</h2>
          <p className="text-gray-600 mb-4">{error || 'Employee does not exist'}</p>
          <a href="/employees" className="btn-primary">Back to Employees</a>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">
              {employee.user?.firstName} {employee.user?.lastName}
            </h1>
            <p className="text-gray-600 mt-1">{employee.employeeNumber} • {employee.department?.name}</p>
          </div>
          <div className="flex gap-3">
            <a href={`/employees/${employee.id}/edit`} className="btn-secondary">
              <Edit className="w-4 h-4 mr-2" />
              Edit
            </a>
            <button onClick={handleDelete} disabled={deleting} className="btn-danger">
              <Trash2 className="w-4 h-4 mr-2" />
              {deleting ? 'Deleting...' : 'Delete'}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            <div className="card p-6">
              <h2 className="text-lg font-semibold text-gray-900 mb-4">Personal Information</h2>
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <dt className="text-sm text-gray-500">Full Name</dt>
                  <dd className="text-sm font-medium text-gray-900">{employee.user?.firstName} {employee.user?.lastName}</dd>
                </div>
                <div>
                  <dt className="text-sm text-gray-500">Email</dt>
                  <dd className="text-sm font-medium text-gray-900">{employee.user?.email}</dd>
                </div>
                <div>
                  <dt className="text-sm text-gray-500">Phone</dt>
                  <dd className="text-sm font-medium text-gray-900">{employee.user?.phone || 'Not provided'}</dd>
                </div>
                <div>
                  <dt className="text-sm text-gray-500">Employee Number</dt>
                  <dd className="text-sm font-medium text-gray-900">{employee.employeeNumber}</dd>
                </div>
                <div>
                  <dt className="text-sm text-gray-500">Date of Birth</dt>
                  <dd className="text-sm font-medium text-gray-900">{employee.dateOfBirth ? new Date(employee.dateOfBirth).toLocaleDateString() : 'Not provided'}</dd>
                </div>
                <div>
                  <dt className="text-sm text-gray-500">Gender</dt>
                  <dd className="text-sm font-medium text-gray-900">{employee.gender || 'Not provided'}</dd>
                </div>
                <div>
                  <dt className="text-sm text-gray-500">Nationality</dt>
                  <dd className="text-sm font-medium text-gray-900">{employee.nationality || 'Not provided'}</dd>
                </div>
                <div>
                  <dt className="text-sm text-gray-500">Marital Status</dt>
                  <dd className="text-sm font-medium text-gray-900">{employee.maritalStatus || 'Not provided'}</dd>
                </div>
              </dl>
            </div>

            <div className="card p-6">
              <h2 className="text-lg font-semibold text-gray-900 mb-4">Employment Details</h2>
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <dt className="text-sm text-gray-500">Department</dt>
                  <dd className="text-sm font-medium text-gray-900">{employee.department?.name || 'N/A'}</dd>
                </div>
                <div>
                  <dt className="text-sm text-gray-500">Position</dt>
                  <dd className="text-sm font-medium text-gray-900">{employee.position?.title || 'N/A'}</dd>
                </div>
                <div>
                  <dt className="text-sm text-gray-500">Grade</dt>
                  <dd className="text-sm font-medium text-gray-900">{employee.position?.grade || 'N/A'}</dd>
                </div>
                <div>
                  <dt className="text-sm text-gray-500">Manager</dt>
                  <dd className="text-sm font-medium text-gray-900">{employee.manager?.user?.firstName ? `${employee.manager.user.firstName} ${employee.manager.user.lastName}` : 'None'}</dd>
                </div>
                <div>
                  <dt className="text-sm text-gray-500">Hire Date</dt>
                  <dd className="text-sm font-medium text-gray-900">{new Date(employee.hireDate).toLocaleDateString()}</dd>
                </div>
                <div>
                  <dt className="text-sm text-gray-500">Termination Date</dt>
                  <dd className="text-sm font-medium text-gray-900">{employee.terminationDate ? new Date(employee.terminationDate).toLocaleDateString() : 'N/A'}</dd>
                </div>
                <div>
                  <dt className="text-sm text-gray-500">Employment Status</dt>
                  <dd className="text-sm font-medium text-gray-900">
                    <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${getStatusColor(employee.employmentStatus)}`}>
                      {employee.employmentStatus.replace('_', ' ')}
                    </span>
                  </dd>
                </div>
                <div>
                  <dt className="text-sm text-gray-500">Pay Frequency</dt>
                  <dd className="text-sm font-medium text-gray-900">{employee.payFrequency}</dd>
                </div>
              </dl>
            </div>

            <div className="card p-6">
              <h2 className="text-lg font-semibold text-gray-900 mb-4">Compensation</h2>
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <dt className="text-sm text-gray-500">Base Salary</dt>
                  <dd className="text-sm font-medium text-gray-900">{employee.currency} {employee.salary.toLocaleString()}</dd>
                </div>
                <div>
                  <dt className="text-sm text-gray-500">Currency</dt>
                  <dd className="text-sm font-medium text-gray-900">{employee.currency}</dd>
                </div>
                <div>
                  <dt className="text-sm text-gray-500">Pay Frequency</dt>
                  <dd className="text-sm font-medium text-gray-900">{employee.payFrequency}</dd>
                </div>
              </dl>
            </div>

            {employee.bankAccount && (
              <div className="card p-6">
                <h2 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
                  <CreditCard className="w-5 h-5 text-primary-600" />
                  Bank Account
                </h2>
                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <dt className="text-sm text-gray-500">Bank Name</dt>
                    <dd className="text-sm font-medium text-gray-900">{employee.bankAccount.bankName}</dd>
                  </div>
                  <div>
                    <dt className="text-sm text-gray-500">Account Number</dt>
                    <dd className="text-sm font-medium text-gray-900">****{employee.bankAccount.accountNumber.slice(-4)}</dd>
                  </div>
                  <div>
                    <dt className="text-sm text-gray-500">Routing Number</dt>
                    <dd className="text-sm font-medium text-gray-900">****{employee.bankAccount.routingNumber.slice(-4)}</dd>
                  </div>
                  <div>
                    <dt className="text-sm text-gray-500">Account Type</dt>
                    <dd className="text-sm font-medium text-gray-900">{employee.bankAccount.accountType}</dd>
                  </div>
                  <div>
                    <dt className="text-sm text-gray-500">Primary</dt>
                    <dd className="text-sm font-medium text-gray-900">{employee.bankAccount.isPrimary ? 'Yes' : 'No'}</dd>
                  </div>
                </dl>
              </div>
            )}

            {employee.emergencyContact && (
              <div className="card p-6">
                <h2 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
                  <Heart className="w-5 h-5 text-red-500" />
                  Emergency Contact
                </h2>
                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <dt className="text-sm text-gray-500">Name</dt>
                    <dd className="text-sm font-medium text-gray-900">{employee.emergencyContact.name}</dd>
                  </div>
                  <div>
                    <dt className="text-sm text-gray-500">Relationship</dt>
                    <dd className="text-sm font-medium text-gray-900">{employee.emergencyContact.relationship}</dd>
                  </div>
                  <div>
                    <dt className="text-sm text-gray-500">Phone</dt>
                    <dd className="text-sm font-medium text-gray-900">{employee.emergencyContact.phone}</dd>
                  </div>
                  <div>
                    <dt className="text-sm text-gray-500">Email</dt>
                    <dd className="text-sm font-medium text-gray-900">{employee.emergencyContact.email || 'Not provided'}</dd>
                  </div>
                </dl>
              </div>
            )}

            {employee.address && (
              <div className="card p-6">
                <h2 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
                  <MapPin className="w-5 h-5 text-primary-600" />
                  Address ({employee.address.type})
                </h2>
                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="sm:col-span-2">
                    <dt className="text-sm text-gray-500">Address</dt>
                    <dd className="text-sm font-medium text-gray-900">
                      {employee.address.line1}
                      {employee.address.line2 && `, ${employee.address.line2}`}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-sm text-gray-500">City</dt>
                    <dd className="text-sm font-medium text-gray-900">{employee.address.city}</dd>
                  </div>
                  <div>
                    <dt className="text-sm text-gray-500">State</dt>
                    <dd className="text-sm font-medium text-gray-900">{employee.address.state}</dd>
                  </div>
                  <div>
                    <dt className="text-sm text-gray-500">Postal Code</dt>
                    <dd className="text-sm font-medium text-gray-900">{employee.address.postalCode}</dd>
                  </div>
                  <div>
                    <dt className="text-sm text-gray-500">Country</dt>
                    <dd className="text-sm font-medium text-gray-900">{employee.address.country}</dd>
                  </div>
                </dl>
              </div>
            )}
          </div>

          <div className="space-y-6">
            <div className="card p-6">
              <h2 className="text-lg font-semibold text-gray-900 mb-4">Quick Actions</h2>
              <div className="space-y-3">
                <a href={`/employees/${employee.id}/attendance`} className="block p-3 border border-gray-200 rounded-lg hover:border-primary-300 hover:bg-primary-50 transition-colors">
                  <Calendar className="w-5 h-5 text-primary-600 mb-1" />
                  <h3 className="font-medium text-gray-900">View Attendance</h3>
                  <p className="text-sm text-gray-600 mt-1">Check attendance records</p>
                </a>
                <a href={`/employees/${employee.id}/leave`} className="block p-3 border border-gray-200 rounded-lg hover:border-primary-300 hover:bg-primary-50 transition-colors">
                  <Shield className="w-5 h-5 text-primary-600 mb-1" />
                  <h3 className="font-medium text-gray-900">Leave Balances</h3>
                  <p className="text-sm text-gray-600 mt-1">View leave entitlements</p>
                </a>
                <a href={`/employees/${employee.id}/payroll`} className="block p-3 border border-gray-200 rounded-lg hover:border-primary-300 hover:bg-primary-50 transition-colors">
                  <DollarSign className="w-5 h-5 text-primary-600 mb-1" />
                  <h3 className="font-medium text-gray-900">Payroll History</h3>
                  <p className="text-sm text-gray-600 mt-1">View payslips and runs</p>
                </a>
                <a href={`/employees/${employee.id}/performance`} className="block p-3 border border-gray-200 rounded-lg hover:border-primary-300 hover:bg-primary-50 transition-colors">
                  <Briefcase className="w-5 h-5 text-primary-600 mb-1" />
                  <h3 className="font-medium text-gray-900">Performance Reviews</h3>
                  <p className="text-sm text-gray-600 mt-1">View review history</p>
                </a>
                <a href={`/employees/${employee.id}/documents`} className="block p-3 border border-gray-200 rounded-lg hover:border-primary-300 hover:bg-primary-50 transition-colors">
                  <Download className="w-5 h-5 text-primary-600 mb-1" />
                  <h3 className="font-medium text-gray-900">Documents</h3>
                  <p className="text-sm text-gray-600 mt-1">Manage employee documents</p>
                </a>
              </div>
            </div>

            <div className="card p-6 bg-gray-50 border-yellow-200">
              <h2 className="text-lg font-semibold text-gray-900 mb-2 flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-yellow-600" />
                Confidential Information
              </h2>
              <p className="text-sm text-gray-600">
                Salary, bank details, and personal information are confidential. 
                Access is restricted based on role permissions.
              </p>
            </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}