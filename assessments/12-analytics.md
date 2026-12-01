# Assessment 12: Python Analytics Service

## Overview
This assessment covers the FastAPI-based workforce analytics microservice with Pandas-powered reporting.

## Requirements Implemented

### 12.1 Service Architecture
- **Framework**: FastAPI 0.103+
- **Runtime**: Python 3.11+
- **Database**: PostgreSQL via asyncpg + SQLAlchemy 2.0 async
- **Analytics**: Pandas 2.1+ for data processing
- **Port**: 8002
- **Health**: `/health`, `/ready` endpoints

### 12.2 API Endpoints
**Generic Report**:
- `POST /api/analytics/reports` - Generate any report type

**Pre-built Reports**:
- `GET /api/analytics/reports/headcount` - Headcount trends
- `GET /api/analytics/reports/attendance` - Attendance analytics
- `GET /api/analytics/reports/leave-utilization` - Leave usage
- `GET /api/analytics/reports/hiring-trends` - Hiring patterns
- `GET /api/analytics/reports/attrition-trends` - Turnover analysis
- `GET /api/analytics/reports/payroll-summary` - Payroll costs

**Query Parameters**:
- `start_date`, `end_date` (required)
- `granularity`: daily, weekly, monthly, quarterly, yearly
- `department_ids`: Optional filter array

### 12.3 Report Types (ENUM)
1. **HEADCOUNT** - Employee count by status, department, hires/terminations, net change
2. **ATTENDANCE** - Present/absent/late rates, overtime hours, department breakdown
3. **LEAVE_UTILIZATION** - Entitled/used/pending by leave type, utilization rates
4. **HIRING_TRENDS** - Hires by period, department, source, avg time-to-hire
5. **ATTRITION_TRENDS** - Terminations, attrition rate, voluntary/involuntary, reasons
6. **PAYROLL_SUMMARY** - Gross/deductions/net by period, department, avg per employee

### 12.4 Analytics Engine (`app/services/analytics_engine.py`)
**Core Features**:
- **Period Generation**: Dynamic periods based on granularity
- **Department Filtering**: SQL-injection safe filter building
- **SQL Aggregation**: Raw SQL with parameterized queries for performance
- **Pandas Integration**: DataFrame processing for complex calculations
- **Summary Generation**: Automated KPIs per report type

**Data Points** (Pydantic Models):
- `HeadcountDataPoint`: period, total, by_dept, by_status, new_hires, terminations, net_change
- `AttendanceDataPoint`: period, totals, rates, overtime, by_dept
- `LeaveUtilizationDataPoint`: period, leave_type, entitled, used, pending, rate, by_dept
- `HiringTrendDataPoint`: period, hires, by_dept, by_source, avg_time_to_hire
- `AttritionTrendDataPoint`: period, terminations, rate, by_dept, by_reason, voluntary/involuntary
- `PayrollSummaryDataPoint`: period, gross, deductions, net, count, avg_gross, by_dept

### 12.5 Time Granularity
- **DAILY**: Individual days
- **WEEKLY**: Mon-Sun weeks
- **MONTHLY**: Calendar months
- **QUARTERLY**: Q1-Q4
- **YEARLY**: Calendar years

### 12.6 Summary KPIs
Each report type returns computed summary:
- Headcount: current, total hires/terms, net change
- Attendance: avg rate, total overtime, avg overtime/period
- Leave: leave types covered
- Hiring: total hires, avg hires/period
- Attrition: total terms, avg rate
- Payroll: total gross/net/deductions, avg gross/employee

### 12.7 Data Models (SQLAlchemy)
Same 22 models as payroll-engine for shared database access.

### 12.8 Testing
- `tests/test_analytics_schemas.py` - Schema validation tests
  - Request creation
  - Enum values
  - Default granularity
  - Optional fields
  - Date range validation

### 12.9 Docker
- `Dockerfile` - Python 3.11-slim with pandas/numpy
- `docker-compose.yml` - Service definition

## Verification Commands

```bash
# Run tests
cd services/analytics
pytest tests/ -v --cov=app

# Start service
uvicorn app.main:app --host 0.0.0.0 --port 8002 --reload

# Generate headcount report
curl -X GET "http://localhost:8002/api/analytics/reports/headcount?start_date=2024-01-01&end_date=2024-12-31&granularity=monthly" \
  -H "Authorization: Bearer <token>"

# Generic report
curl -X POST http://localhost:8002/api/analytics/reports \
  -H "Content-Type: application/json" \
  -d '{"report_type":"attendance","start_date":"2024-01-01","end_date":"2024-01-31","granularity":"daily","department_ids":["..."]}'

# Health check
curl http://localhost:8002/health
```

## Files Created/Modified
- `services/analytics/pyproject.toml` - Dependencies + config
- `services/analytics/app/main.py` - FastAPI app
- `services/analytics/app/api/analytics.py` - All endpoints
- `services/analytics/app/api/health.py` - Health endpoints
- `services/analytics/app/services/analytics_engine.py` - Engine
- `services/analytics/app/schemas/analytics.py` - Pydantic schemas
- `services/analytics/app/models/*.py` - 22 SQLAlchemy models
- `services/analytics/app/core/config.py` - Settings
- `services/analytics/app/core/database.py` - DB setup
- `services/analytics/app/core/logging.py` - Structlog config
- `services/analytics/tests/test_analytics_schemas.py` - Tests
- `services/analytics/Dockerfile` - Container