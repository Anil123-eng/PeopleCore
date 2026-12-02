import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { api } from '@/lib/api';
import EmployeesPage from './employees/page';
import DepartmentsPage from './departments/page';
import AttendancePage from './attendance/page';
import LeavePage from './leave/page';
import PayrollPage from './payroll/page';
import PerformancePage from './performance/page';
import DocumentsPage from './documents/page';
import AuditPage from './audit/page';
import NewDepartmentPage from './departments/new/page';

jest.mock('@/lib/api', () => ({
  api: {
    get: jest.fn(),
    post: jest.fn(),
    patch: jest.fn()
  }
}));

const mockGet = api.get as jest.Mock;

function response(data: unknown[], total = data.length) {
  return { data: { data, meta: { total, totalPages: total ? 1 : 0 } } };
}

describe('HRMS pages', () => {
  beforeEach(() => {
    mockGet.mockReset();
  });

  it('announces employee loading, renders an empty state, and exposes labeled filters', async () => {
    let resolveRequest!: (value: ReturnType<typeof response>) => void;
    mockGet.mockReturnValueOnce(new Promise(resolve => {
      resolveRequest = resolve;
    }));

    render(<EmployeesPage />);
    expect(screen.getByRole('status', { name: 'Loading' })).toBeInTheDocument();

    await act(async () => resolveRequest(response([])));
    expect(await screen.findByText('No employees found.')).toBeInTheDocument();
    expect(screen.getByLabelText('Search employees')).toBeInTheDocument();
    expect(screen.getByLabelText('Filter employees by status')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Sort by Name' })).toBeInTheDocument();
  });

  it('renders departments and labels the type and status filters', async () => {
    mockGet.mockResolvedValue(response([{
      id: 'department-1',
      code: 'ENG',
      name: 'Engineering',
      type: 'engineering',
      isActive: true,
      employeeCount: 4
    }]));

    render(<DepartmentsPage />);
    expect(await screen.findByRole('cell', { name: 'Engineering' })).toBeInTheDocument();
    expect(screen.getByLabelText('Filter departments by type')).toBeInTheDocument();
    expect(screen.getByLabelText('Filter departments by status')).toBeInTheDocument();
  });

  it('renders attendance records and labels date and status filters', async () => {
    mockGet.mockImplementation((path: string) => {
      if (path === '/attendance') {
        return Promise.resolve(response([{
          id: 'attendance-1',
          date: '2024-01-15',
          status: 'present',
          overtimeMinutes: 0,
          employee: { user: { firstName: 'Ava', lastName: 'Patel' } },
          shift: { name: 'Day shift' }
        }]));
      }
      return Promise.resolve(response([]));
    });

    render(<AttendancePage />);
    expect(await screen.findByText('Ava Patel')).toBeInTheDocument();
    expect(screen.getByLabelText('Filter attendance by status')).toBeInTheDocument();
    expect(screen.getByLabelText('Start Date')).toBeInTheDocument();
    expect(screen.getByLabelText('End Date')).toBeInTheDocument();
  });

  it('renders leave requests and exposes the status filter', async () => {
    mockGet.mockImplementation((path: string) => {
      if (path === '/leave/requests') {
        return Promise.resolve(response([{
          id: 'leave-1',
          requestedAt: '2024-01-10',
          startDate: '2024-02-01',
          endDate: '2024-02-02',
          totalDays: 2,
          status: 'pending',
          leaveType: 'annual',
          employee: { user: { firstName: 'Ava', lastName: 'Patel' } }
        }]));
      }
      return Promise.resolve(response([]));
    });

    render(<LeavePage />);
    expect(await screen.findByText('Ava Patel')).toBeInTheDocument();
    expect(screen.getByLabelText('Filter leave requests by status')).toBeInTheDocument();
  });

  it('switches between payroll periods and runs', async () => {
    mockGet.mockImplementation((path: string) => {
      if (path === '/payroll/periods') {
        return Promise.resolve(response([{
          id: 'period-1',
          code: '2024-01',
          name: 'January 2024',
          startDate: '2024-01-01',
          endDate: '2024-01-31',
          payDate: '2024-02-05',
          frequency: 'monthly',
          status: 'calculated'
        }]));
      }
      return Promise.resolve(response([{
        id: 'run-1',
        payrollPeriodId: 'period-1',
        grossPay: 5000,
        totalDeductions: 500,
        netPay: 4500,
        status: 'calculated',
        employee: { user: { firstName: 'Ava', lastName: 'Patel' } }
      }]));
    });

    render(<PayrollPage />);
    expect(await screen.findByText('January 2024')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Runs' }));
    expect(await screen.findByText('Ava Patel')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Runs' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('renders empty performance and document states', async () => {
    mockGet.mockResolvedValue(response([]));

    const performance = render(<PerformancePage />);
    expect(await screen.findByText('No performance reviews found.')).toBeInTheDocument();
    performance.unmount();

    render(<DocumentsPage />);
    expect(await screen.findByText('No documents found.')).toBeInTheDocument();
    expect(screen.getByLabelText('Filter documents by confidentiality')).toBeInTheDocument();
  });

  it('announces audit loading failures and supports retry', async () => {
    mockGet
      .mockRejectedValueOnce({ response: { data: { error: { message: 'Audit service unavailable' } } } })
      .mockResolvedValueOnce(response([]));

    render(<AuditPage />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Audit service unavailable');
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await waitFor(() => expect(mockGet).toHaveBeenCalledTimes(2));
    expect(await screen.findByText('No audit records found.')).toBeInTheDocument();
  });

  it('associates department validation messages with the fields', async () => {
    mockGet.mockResolvedValue(response([]));

    render(<NewDepartmentPage />);
    fireEvent.click(screen.getByRole('button', { name: 'Create Department' }));

    await screen.findByText('Name is required');
    const nameInput = screen.getByLabelText(/Name/);
    expect(nameInput).toHaveAttribute('aria-invalid', 'true');
    expect(nameInput).toHaveAttribute('aria-describedby', 'department-name-error');
    expect(screen.getByText('Name is required')).toHaveAttribute('role', 'alert');
    expect(screen.getByLabelText(/Code/)).toHaveAttribute('aria-invalid', 'true');
  });
});
