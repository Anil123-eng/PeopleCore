# Assessment 11: Python Payroll Engine Service

## Overview
This assessment covers the FastAPI-based payroll calculation microservice with SQLAlchemy ORM.

## Requirements Implemented

### 11.1 Service Architecture
- **Framework**: FastAPI 0.103+
- **Runtime**: Python 3.11+
- **Database**: PostgreSQL via asyncpg + SQLAlchemy 2.0 async
- **Cache/Queue**: Redis for caching and Celery tasks
- **Port**: 8001
- **Health**: `/health`, `/ready` endpoints

### 11.2 API Endpoints
**Payroll Calculation**:
- `POST /api/payroll/calculate` - Stateless calculation
- `POST /api/payroll/runs` - Persisted payroll run
- `GET /api/payroll/runs` - List runs with filters
- `GET /api/payroll/runs/{run_id}` - Get run detail
- `PATCH /api/payroll/runs/{run_id}/approve` - Approve run
- `PATCH /api/payroll/runs/{run_id}/pay` - Mark paid

**Payroll Periods**:
- `POST /api/payroll/periods` - Create period
- `GET /api/payroll/periods` - List periods

**Components & Structures**:
- `POST /api/payroll/components` - Create component
- `GET /api/payroll/components` - List components
- `POST /api/payroll/salary-structures` - Create structure
- `GET /api/payroll/salary-structures/{employee_id}` - Get structures

### 11.3 Calculation Engine (`app/services/payroll_calculator.py`)
**Features**:
- **Precision**: Configurable decimal precision (default 2)
- **Rounding**: ROUND_HALF_UP (banker's rounding)
- **Rates**: Daily = base/working_days, Hourly = daily/8, Overtime = hourly × 1.5
- **Attendance**: working_days, days_worked, overtime_hours, late_minutes
- **Leave**: unpaid_leave_days deduction
- **Components**:
  - Earnings: sum of earning components
  - Deductions: sum of deduction + tax components
  - Net = Gross - Deductions
- **Taxable Income**: Sum of taxable earnings
- **Calculation Methods**:
  - Fixed: Static amount
  - Percentage: % of base/gross/taxable/daily_rate
  - Formula: Safe eval with variables (BASE, DAILY_RATE, HOURLY_RATE, OVERTIME_RATE, OVERTIME_HOURS, DAYS_WORKED, WORKING_DAYS, UNPAID_LEAVE_DAYS, GROSS, TAXABLE_INCOME)
- **Caps**: Min/max amount enforcement
- **Overrides**: Component-level amount override

### 11.4 Data Models (SQLAlchemy)
**22 Models** matching backend schema:
- User, Employee, Department, Position
- PayComponent, PayrollPeriod, PayrollRun, Payslip
- SalaryStructure, SalaryComponent
- Shift, Attendance
- LeaveBalance, LeaveRequest
- PerformanceReview, Document, AuditLog
- Address, BankAccount, EmergencyContact, Holiday, RefreshToken

### 11.5 Schemas (Pydantic v2)
**Request/Response Models**:
- PayrollCalculationRequest/Result
- PayrollRunInput/Response
- PayrollPeriodInput/Response
- PayComponentCreate/Response
- SalaryStructureInput/Response
- SalaryComponentInput
- PayrollComponentOutput
- ErrorResponse

### 11.6 Testing
- `tests/test_payroll_calculator.py` - 7 test cases
  - Basic salary calculation
  - Overtime calculation
  - Unpaid leave deduction
  - Percentage-based components
  - Deduction calculation
  - Net pay verification
  - Rounding precision

### 11.7 Docker
- `Dockerfile` - Python 3.11-slim, uvloop, build deps
- `docker-compose.yml` - Service definition with health checks

## Verification Commands

```bash
# Run tests
cd services/payroll-engine
pytest tests/ -v --cov=app

# Start service
uvicorn app.main:app --host 0.0.0.0 --port 8001 --reload

# Test calculation
curl -X POST http://localhost:8001/api/payroll/calculate \
  -H "Content-Type: application/json" \
  -d '{"employee_id":"123e4567-e89b-12d3-a456-426614174000","period_start":"2024-01-01","period_end":"2024-01-31","base_salary":50000,"currency":"USD","components":[{"pay_component_id":"123e4567-e89b-12d3-a456-426614174001","amount":50000,"is_override":false}],"attendance_data":{"working_days":22,"days_worked":22},"leave_data":{}}'

# Health check
curl http://localhost:8001/health
```

## Files Created/Modified
- `services/payroll-engine/pyproject.toml` - Dependencies + config
- `services/payroll-engine/app/main.py` - FastAPI app
- `services/payroll-engine/app/api/payroll.py` - All endpoints
- `services/payroll-engine/app/api/health.py` - Health endpoints
- `services/payroll-engine/app/services/payroll_calculator.py` - Engine
- `services/payroll-engine/app/schemas/payroll.py` - Pydantic schemas
- `services/payroll-engine/app/models/*.py` - 22 SQLAlchemy models
- `services/payroll-engine/app/core/config.py` - Settings
- `services/payroll-engine/app/core/database.py` - DB setup
- `services/payroll-engine/app/core/logging.py` - Structlog config
- `services/payroll-engine/tests/test_payroll_calculator.py` - Tests
- `services/payroll-engine/Dockerfile` - Container