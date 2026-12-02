'use client';

import { useState, useEffect } from 'react';
import { api } from '@/lib/api';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { SummarySection } from '@/components/dashboard/SummarySection';
import { AlertCircle } from 'lucide-react';

interface AnalyticsData {
  totalEmployees: number;
  employeeStatus: Record<string, number>;
  attendanceTotal: number;
  attendanceStatus: Record<string, number>;
  pendingLeaves: number;
  pendingPayroll: number;
}

const employeeStatusColors: Record<string, string> = {
  active: '#16a34a',
  onboarding: '#2563eb',
  on_leave: '#eab308',
  terminated: '#dc2626',
  suspended: '#6b7280',
};

const attendanceStatusColors: Record<string, string> = {
  present: '#16a34a',
  absent: '#dc2626',
  late: '#eab308',
  early_departure: '#f97316',
  overtime: '#9333ea',
  on_leave: '#2563eb',
  holiday: '#6b7280',
};

function countBy(rows: Array<{ status?: string }>): Record<string, number> {
  return rows.reduce<Record<string, number>>((acc, row) => {
    const key = row.status || 'unknown';
    acc[key] = (acc[key] || 0) + 1;
    return acc;
  }, {});
}

export default function AnalyticsPage() {
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchData = async () => {
    try {
      setLoading(true);
      const today = new Date();
      const monthStart = new Date(today.getFullYear(), today.getMonth(), 1)
        .toISOString()
        .split('T')[0];
      const todayStr = today.toISOString().split('T')[0];

      const [employeesRes, attendanceRes, leaveRes, payrollRes] = await Promise.all([
        api.get('/employees?limit=100'),
        api.get('/attendance?limit=100&startDate=' + monthStart + '&endDate=' + todayStr),
        api.get('/leave/requests?limit=1&status=pending'),
        api.get('/payroll/runs?limit=1&status=calculated'),
      ]);

      const employees: Array<{ employmentStatus?: string }> = employeesRes.data.data || [];
      const attendance: Array<{ status?: string }> = attendanceRes.data.data || [];

      const employeeStatus = employees.reduce<Record<string, number>>((acc, e) => {
        const key = e.employmentStatus || 'unknown';
        acc[key] = (acc[key] || 0) + 1;
        return acc;
      }, {});

      setData({
        totalEmployees: employeesRes.data.meta?.total ?? employees.length,
        employeeStatus,
        attendanceTotal: attendanceRes.data.meta?.total ?? attendance.length,
        attendanceStatus: countBy(attendance),
        pendingLeaves: leaveRes.data.meta?.total || 0,
        pendingPayroll: payrollRes.data.meta?.total || 0,
      });
    } catch (err: any) {
      setError(err.response?.data?.error?.message || 'Failed to load analytics');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  if (loading) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center h-64">
          <LoadingSpinner size="lg" />
        </div>
      </DashboardLayout>
    );
  }

  if (error || !data) {
    return (
      <DashboardLayout>
        <div className="text-center py-12">
          <AlertCircle className="w-12 h-12 text-red-500 mx-auto mb-4" />
          <h2 className="text-xl font-semibold text-gray-900 mb-2">Error Loading Analytics</h2>
          <p className="text-gray-600 mb-4">{error || 'No analytics data available'}</p>
          <button onClick={fetchData} className="btn-primary">Retry</button>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Analytics</h1>
          <p className="text-gray-600 mt-1">Workforce insights and trends at a glance</p>
        </div>

        <SummarySection
          title="Workforce Overview"
          subtitle="Key HR metrics across your organization"
          metrics={[
            { label: 'Total Employees', value: data.totalEmployees },
            { label: 'Attendance (month)', value: data.attendanceTotal },
            { label: 'Pending Leaves', value: data.pendingLeaves },
            { label: 'Pending Payroll', value: data.pendingPayroll },
          ]}
        />

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <SummarySection
            title="Employee Status"
            subtitle="Distribution by employment status"
            metrics={[]}
            chartLabel="Employees by status"
            chart={Object.entries(data.employeeStatus).map(([label, value]) => ({
              label: label.replace('_', ' '),
              value,
              color: employeeStatusColors[label] ?? '#6b7280',
            }))}
          />

          <SummarySection
            title="Attendance Status"
            subtitle="Distribution for the current month"
            metrics={[]}
            chartLabel="Attendance by status"
            chart={Object.entries(data.attendanceStatus).map(([label, value]) => ({
              label: label.replace('_', ' '),
              value,
              color: attendanceStatusColors[label] ?? '#6b7280',
            }))}
          />
        </div>
      </div>
    </DashboardLayout>
  );
}