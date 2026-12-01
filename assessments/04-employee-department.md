# Assessment 4: Employee & Department Management

## Overview
This assessment covers the core HR data management: employees, departments, positions, and organizational hierarchy.

## Requirements Implemented

### 4.1 Employees Module
**Endpoints**:
- `GET /api/employees` - Paginated, filterable, sortable list
- `GET /api/employees/:id` - Detailed employee view
- `POST /api/employees` - Create (hr_officer, administrator)
- `PATCH /api/employees/:id` - Update (hr_officer, administrator)
- `DELETE /api/employees/:id` - Terminate (administrator)
- `GET /api/employees/:id/subordinates` - Direct reports

**Filters**: search (name, email, number), departmentId, status, managerId
**Sorting**: Any column, asc/desc
**Pagination**: page, limit (default 20, max 100)

**Validation**: Zod schemas via `@peoplecore/shared`
- `createEmployeeSchema`: userId, departmentId, positionId, hireDate, salary, currency, payFrequency
- `updateEmployeeSchema`: All optional, partial updates

### 4.2 Departments Module
**Endpoints**:
- `GET /api/departments` - Paginated list with employee count
- `GET /api/departments/tree` - Hierarchical tree structure
- `GET /api/departments/:id` - Department details with head info
- `POST /api/departments` - Create (hr_officer, administrator)
- `PATCH /api/departments/:id` - Update (hr_officer, administrator)
- `DELETE /api/departments/:id` - Delete (administrator, no children/employees)

**Features**:
- Self-referential hierarchy (parent_id)
- Department head assignment (user reference)
- Budget tracking
- Type classification (ENUM)
- Active/inactive status

### 4.3 Positions Module (via Employees/Departments)
- Title, code, grade, salary range
- Department assignment
- Reports-to hierarchy
- Active status

### 4.4 Frontend Pages
**Employees**:
- `frontend/src/app/employees/page.tsx` - List with search, filters, pagination
- `frontend/src/app/employees/[id]/page.tsx` - Detail view
- `frontend/src/app/employees/new/page.tsx` - Create form
- `frontend/src/app/employees/[id]/edit/page.tsx` - Edit form

**Departments**:
- `frontend/src/app/departments/page.tsx` - List with tree view toggle
- `frontend/src/app/departments/[id]/page.tsx` - Detail with sub-departments
- `frontend/src/app/departments/new/page.tsx` - Create form
- `frontend/src/app/departments/[id]/edit/page.tsx` - Edit form

### 4.5 Data Integrity
- Employee number auto-generation (EMP-YYYY-NNNN)
- Unique constraints on employee_number, user_id, email
- Cascade deletes for addresses, bank_accounts, emergency_contacts
- Soft delete for employees (status = terminated)

## Verification Commands

```bash
# Create employee
curl -X POST http://localhost:3001/api/employees \
  -H "Authorization: Bearer <hr_token>" \
  -H "Content-Type: application/json" \
  -d '{"userId":"...","departmentId":"...","positionId":"...","hireDate":"2024-01-15","salary":"75000","currency":"USD","payFrequency":"monthly"}'

# Get department tree
curl -X GET http://localhost:3001/api/departments/tree \
  -H "Authorization: Bearer <token>"

# List employees with filters
curl -X GET "http://localhost:3001/api/employees?search=john&departmentId=...&status=active&page=1&limit=20" \
  -H "Authorization: Bearer <token>"
```

## Files Created/Modified
- `backend/src/modules/employees/routes.ts` - Full CRUD + subordinates
- `backend/src/modules/departments/routes.ts` - Full CRUD + tree
- `frontend/src/app/employees/page.tsx` - List page
- `frontend/src/app/employees/[id]/page.tsx` - Detail page
- `frontend/src/app/employees/new/page.tsx` - Create page
- `frontend/src/app/employees/[id]/edit/page.tsx` - Edit page
- `frontend/src/app/departments/page.tsx` - List page
- `frontend/src/app/departments/tree/page.tsx` - Tree view
- `frontend/src/app/departments/[id]/page.tsx` - Detail page
- `frontend/src/app/departments/new/page.tsx` - Create page
- `frontend/src/app/departments/[id]/edit/page.tsx` - Edit page
- `shared/src/validators/index.ts` - Employee/Department schemas