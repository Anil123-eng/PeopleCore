# Assessment 2: Database Design & Migrations

## Overview
This assessment covers the PostgreSQL database schema design, Drizzle ORM implementation, and migration management.

## Requirements Implemented

### 2.1 Database Schema (22 Tables, 12 ENUMs)
**Tables Created**:
1. `users` - Authentication & authorization
2. `employees` - Employee records
3. `departments` - Organizational structure
4. `positions` - Job positions with hierarchy
5. `addresses` - Employee addresses
6. `bank_accounts` - Payroll bank details
7. `emergency_contacts` - Emergency contact info
8. `attendances` - Daily attendance records
9. `shifts` - Work shift definitions
10. `holidays` - Company holidays
11. `leave_balances` - Leave entitlements
12. `leave_requests` - Leave applications
13. `pay_components` - Salary components (earnings/deductions/taxes)
14. `payroll_periods` - Payroll periods
15. `payroll_runs` - Individual payroll calculations
16. `payslips` - Generated payslips
17. `salary_structures` - Employee salary structures
18. `salary_components` - Structure-component mapping
19. `performance_reviews` - Performance evaluations
20. `documents` - Employee documents
21. `audit_logs` - Comprehensive audit trail
22. `refresh_tokens` - JWT refresh token storage

**ENUMs Created**:
- `user_role`: employee, manager, hr_officer, payroll_specialist, administrator
- `employment_status`: active, onboarding, on_leave, terminated, suspended
- `pay_frequency`: weekly, biweekly, semimonthly, monthly
- `pay_component_type`: earning, deduction, tax, benefit
- `payroll_status`: draft, calculated, approved, processed, paid, cancelled
- `leave_type`: annual, sick, maternity, paternity, bereavement, unpaid, compensatory
- `leave_status`: pending, approved, rejected, cancelled
- `attendance_status`: present, absent, late, early_departure, overtime, on_leave, holiday
- `shift_type`: morning, afternoon, night, rotating, flexible
- `department_type`: engineering, sales, marketing, hr, finance, operations, executive
- `document_type`: contract, id_proof, address_proof, bank_details, tax_document, performance_review, medical_certificate, other
- `performance_review_status`: draft, in_progress, submitted, acknowledged, completed

### 2.2 Drizzle ORM Implementation
- **Schema**: `backend/src/db/schema/*.ts` - Type-safe table definitions
- **Relations**: Proper foreign keys with cascade rules
- **Indexes**: Strategic indexes on query-heavy columns
- **Unique Constraints**: Business key uniqueness (employee_number, email, codes)

### 2.3 Migrations
- **Initial Migration**: `backend/drizzle/0000_fuzzy_blackheart.sql` - All tables + ENUMs
- **FK Fix Migration**: `backend/drizzle/0001_glamorous_ben_parker.sql` - positions.reports_to_id, employees.manager_id
- **Commands**: `npm run db:migrate`, `npm run db:seed`, `npm run db:reset`

### 2.4 Seed Data
- **5 Users**: One per role (admin, hr_officer, payroll_specialist, manager, employee)
- **4 Departments**: Engineering, Sales, HR, Finance
- **4 Positions**: With hierarchy (reports_to)
- **4 Employees**: Linked to users, departments, positions
- **Leave Balances**: Annual/sick for current year
- **Pay Components**: Basic, HRA, PF, Tax, etc.
- **Shifts**: Morning, afternoon, night

## Verification Commands

```bash
# Run migrations
cd backend && npm run db:migrate

# Seed database
cd backend && npm run db:seed

# Verify schema
psql -h localhost -p 5433 -U postgres -d peoplecore -c "\dt"
psql -h localhost -p 5433 -U postgres -d peoplecore -c "\dT+"
```

## Files Created/Modified
- `backend/src/db/schema/*.ts` - All 22 table schemas
- `backend/drizzle/0000_fuzzy_blackheart.sql` - Initial migration
- `backend/drizzle/0001_glamorous_ben_parker.sql` - FK constraints
- `backend/src/db/migrate.ts` - Migration runner
- `backend/src/db/seed.ts` - Synthetic seed data
- `services/payroll-engine/app/models/*.py` - SQLAlchemy models (22)
- `services/analytics/app/models/*.py` - SQLAlchemy models (22)