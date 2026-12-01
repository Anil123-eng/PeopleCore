'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { StatCard } from '@/components/ui/StatCard';
import { EmployeeTable } from '@/components/employees/EmployeeTable';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { Users, Clock, Calendar, DollarSign, TrendingUp, AlertCircle } from 'lucide-react';

export default function DashboardPage() {
  const router = useRouter();
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const checkAuth = async () => {
      try {
        const token = localStorage.getItem('accessToken');
        if (!token) {
          router.push('/login');
          return;
        }
        await fetchStats();
      } catch {
        router.push('/login');
      }
    };
    checkAuth();
  }, [router]);

  const fetchStats = async () => {
    try {
      setLoading(true);
      const [employeesRes, attendanceRes, leaveRes, payrollRes] = await Promise.all([
        api.get('/employees?limit=1'),
        api.get('/attendance?limit=1&startDate=' + new Date(new Date().setDate(1)).toISOString().split('T')[0] + '&endDate=' + new Date().toISOString().split('T')[0]),
        api.get('/leave/requests?limit=1&status=pending'),
        api.get('/payroll/runs?limit=1&status=calculated')
      ]);
      setStats({
        totalEmployees: employeesRes.data.meta?.total || 0,
        todayAttendance: attendanceRes.data.data?.length || 0,
        pendingLeaves: leaveRes.data.meta?.total || 0,
        pendingPayroll: payrollRes.data.meta?.total || 0
      });
    } catch (err: any) {
      setError(err.response?.data?.error?.message || 'Failed to load dashboard');
    } finally {
      setLoading(false);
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

  if (error) {
    return (
      <DashboardLayout>
        <div className="text-center py-12">
          <AlertCircle className="w-12 h-12 text-red-500 mx-auto mb-4" />
          <h2 className="text-xl font-semibold text-gray-900 mb-2">Error Loading Dashboard</h2>
          <p className="text-gray-600 mb-4">{error}</p>
          <button onClick={fetchStats} className="btn-primary">Retry</button>
        </div>
      </DashboardLayout>
    );
  }

  const statCards = [
    { title: 'Total Employees', value: stats?.totalEmployees || 0, icon: Users, color: 'text-blue-600', bgColor: 'bg-blue-50' },
    { title: 'Today\'s Attendance', value: stats?.todayAttendance || 0, icon: Clock, color: 'text-green-600', bgColor: 'bg-green-50' },
    { title: 'Pending Leave Requests', value: stats?.pendingLeaves || 0, icon: Calendar, color: 'text-yellow-600', bgColor: 'bg-yellow-50' },
    { title: 'Pending Payroll Runs', value: stats?.pendingPayroll || 0, icon: DollarSign, color: 'text-purple-600', bgColor: 'bg-purple-50' }
  ];

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
          <p className="text-gray-600 mt-1">Welcome back! Here's an overview of your HR metrics.</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {statCards.map((stat, index) => (
            <StatCard key={index} {...stat} />
          ))}
        </div>

        <div className="card">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-lg font-semibold text-gray-900">Quick Actions</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <a href="/employees/new" className="p-4 border border-gray-200 rounded-lg hover:border-primary-300 hover:bg-primary-50 transition-colors">
              <Users className="w-6 h-6 text-primary-600 mb-2" />
              <h3 className="font-medium text-gray-900">Add Employee</h3>
              <p className="text-sm text-gray-600 mt-1">Onboard a new team member</p>
            </a>
            <a href="/attendance" className="p-4 border border-gray-200 rounded-lg hover:border-primary-300 hover:bg-primary-50 transition-colors">
              <Clock className="w-6 h-6 text-primary-600 mb-2" />
              <h3 className="font-medium text-gray-900">Record Attendance</h3>
              <p className="text-sm text-gray-600 mt-1">Mark today's attendance</p>
            </a>
            <a href="/leave/requests/new" className="p-4 border border-gray-200 rounded-lg hover:border-primary-300 hover:bg-primary-50 transition-colors">
              <Calendar className="w-6 h-6 text-primary-600 mb-2" />
              <h3 className="font-medium text-gray-900">Request Leave</h3>
              <p className="text-sm text-gray-600 mt-1">Submit a leave request</p>
            </a>
            <a href="/payroll/runs" className="p-4 border border-gray-200 rounded-lg hover:border-primary-300 hover:bg-primary-50 transition-colors">
              <DollarSign className="w-6 h-6 text-primary-600 mb-2" />
              <h3 className="font-medium text-gray-900">Run Payroll</h3>
              <p className="text-sm text-gray-600 mt-1">Process payroll for period</p>
            </a>
          </div>
        </div>

        <EmployeeTable />
      </div>
    </DashboardLayout>
  );
}