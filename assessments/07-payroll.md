# Assessment 7: Payroll Management

## Overview
This assessment covers payroll period management, payroll run calculation, payslip generation, and salary structure management.

## Requirements Implemented

### 7.1 Payroll Periods Module
**Endpoints**:
- `GET /api/payroll/periods` - Paginated periods with run counts
- `GET /api/payroll/periods/:id` - Period detail
- `POST /api/payroll/periods` - Create period (payroll_specialist, administrator)
- `PATCH /api/payroll/periods/:id` - Update period (payroll_specialist, administrator)
- `POST /api/payroll/periods/:id/lock` - Lock period (payroll_specialist, administrator)

**Features**:
- Frequency: weekly, biweekly, semimonthly, monthly
- Status: draft, calculated, approved, processed, paid, cancelled
- Lock mechanism prevents modifications
- Unique code constraint

### 7.2 Payroll Runs Module
**Endpoints**:
- `POST /api/payroll/runs` - Calculate single run (payroll_specialist, administrator)
- `GET /api/payroll/runs` - Paginated runs with filters
- `GET /api/payroll/runs/:id` - Run detail with components
- `PATCH /api/payroll/runs/:id/approve` - Approve calculated run
- `PATCH /api/payroll/runs/:id/pay` - Mark as paid with bank reference
- `POST /api/payroll/runs/:id/payslip` - Generate payslip

**Calculation Logic**:
1. Validate period not locked
2. Validate employee exists
3. Check for existing run (unique period + employee)
4. Find active salary structure for period
5. Get salary components with pay component details
6. Calculate: gross = sum(earnings), deductions = sum(deductions + tax), net = gross - deductions
7. Store components snapshot in JSONB
8. Status: calculated → approved → paid

### 7.3 Payslips Module
**Endpoints**:
- `GET /api/payroll/payslips` - Paginated payslips
- Auto-generated on approve/pay transition

**Features**:
- Document number generation (PS-YYYYMMDD-NNNN)
- Year-to-date totals (gross, deductions, net)
- Download URL for PDF
- Employee isolation (employees see own only)

### 7.4 Salary Structures Module
**Endpoints**:
- `POST /api/payroll/salary-structures` - Create structure
- `GET /api/payroll/salary-structures/:employeeId` - Employee structures

**Features**:
- Effective date range (effective_date to end_date)
- Base salary + component overrides
- Overlapping prevention
- Component amounts with override flag

### 7.5 Pay Components Module
**Endpoints**:
- `GET /api/payroll/components` - Active components list
- `POST /api/payroll/components` - Create component

**Component Types**:
- `earning` - Basic, HRA, Allowances, Overtime, Bonus
- `deduction` - PF, ESI, Professional Tax, Loan Recovery
- `tax` - Income Tax (TDS)
- `benefit` - Employer contributions (PF, ESI, Gratuity)

**Calculation Methods**:
- `fixed` - Static amount
- `percentage` - % of base/gross/taxable
- `formula` - Custom expression

### 7.6 Python Payroll Engine
**Service**: `services/payroll-engine` (FastAPI, port 8001)
- `POST /api/payroll/calculate` - Stateless calculation
- `POST /api/payroll/runs` - Create run with DB persistence
- `GET /api/payroll/runs` - List runs
- `GET /api/payroll/runs/:id` - Get run
- `POST /api/payroll/periods` - Create period
- `GET /api/payroll/periods` - List periods
- `POST /api/payroll/components` - Create component
- `GET /api/payroll/components` - List components
- `POST /api/payroll/salary-structures` - Create structure
- `GET /api/payroll/salary-structures/:employeeId` - Get structures

**Calculator Features** (`app/services/payroll_calculator.py`):
- Daily/hourly/overtime rate calculation
- Attendance integration (working days, days worked, overtime, late)
- Leave integration (unpaid leave deduction)
- Percentage-based components (base/gross/taxable)
- Formula evaluation (safe eval with variables)
- Min/max caps
- Configurable precision & rounding

### 7.7 Frontend Pages
- `frontend/src/app/payroll/page.tsx` - Tabbed: Periods / Runs
- `frontend/src/app/payroll/periods/new/page.tsx` - Create period
- `frontend/src/app/payroll/periods/[id]/page.tsx` - Period detail
- `frontend/src/app/payroll/runs/[id]/page.tsx` - Run detail with actions
- `frontend/src/app/payroll/components/page.tsx` - Components management

## Verification Commands

```bash
# Create payroll period
curl -X POST http://localhost:3001/api/payroll/periods \
  -H "Authorization: Bearer <payroll_token>" \
  -H "Content-Type: application/json" \
  -d '{"name":"January 2024","code":"PRD-2024-01","startDate":"2024-01-01","endDate":"2024-01-31","payDate":"2024-02-05","frequency":"monthly"}'

# Calculate payroll run
curl -X POST http://localhost:3001/api/payroll/runs \
  -H "Authorization: Bearer <payroll_token>" \
  -H "Content-Type: application/json" \
  -d '{"payrollPeriodId":"...","employeeId":"..."}'

# Approve run
curl -X PATCH http://localhost:3001/api/payroll/runs/<id>/approve \
  -H "Authorization: Bearer <payroll_token>"

# Python engine calculation
curl -X POST http://localhost:8001/api/payroll/calculate \
  -H "Content-Type: application/json" \
  -d '{"employee_id":"...","period_start":"2024-01-01","period_end":"2024-01-31","base_salary":50000,"currency":"USD","components":[{"pay_component_id":"...","amount":50000,"is_override":false}],"attendance_data":{"working_days":22,"days_worked":22},"leave_data":{}}'
```

## Files Created/Modified
- `backend/src/modules/payroll/routes.ts` - Full payroll API
- `frontend/src/app/payroll/page.tsx` - Tabbed list
- `frontend/src/app/payroll/periods/new/page.tsx` - Create period
- `frontend/src/app/payroll/periods/[id]/page.tsx` - Period detail
- `frontend/src/app/payroll/runs/[id]/page.tsx` - Run detail
- `frontend/src/app/payroll/components/page.tsx` - Components
- `shared/src/validators/index.ts` - Payroll schemas
- `services/payroll-engine/app/api/payroll.py` - Python API endpoints
- `services/payroll-engine/app/services/payroll_calculator.py` - Calculation engine
- `services/payroll-engine/app/schemas/payroll.py` - Pydantic schemas
- `services/payroll-engine/app/models/*.py` - SQLAlchemy models