# Assessment 6: Leave Management

## Overview
This assessment covers leave request workflow, leave balance tracking, and approval processes.

## Requirements Implemented

### 6.1 Leave Requests Module
**Endpoints**:
- `GET /api/leave/requests` - Paginated, filterable leave requests
- `GET /api/leave/requests/:id` - Single request detail
- `POST /api/leave/requests` - Create request (all authenticated users)
- `PATCH /api/leave/requests/:id/approve` - Approve (manager, hr_officer, administrator)
- `PATCH /api/leave/requests/:id/reject` - Reject (manager, hr_officer, administrator)
- `PATCH /api/leave/requests/:id/cancel` - Cancel (owner, manager, hr_officer, administrator)

**Filters**: employeeId, status, leaveType, startDate, endDate
**Employee Isolation**: Employees only see own requests
**Managers**: See team requests (via reviewerId)

### 6.2 Leave Balances Module
**Endpoints**:
- `GET /api/leave/balances/:employeeId` - Balances for year (default current)
- `POST /api/leave/balances` - Create balance (hr_officer, administrator)

**Features**:
- Per leave type, per year tracking
- Entitled, used, pending, carried forward
- Available calculation (entitled - used - pending)
- Expiry date support
- Unique constraint: employee + leave_type + year

### 6.3 Leave Types (ENUM)
- `annual` - Annual vacation leave
- `sick` - Sick/medical leave
- `maternity` - Maternity leave
- `paternity` - Paternity leave
- `bereavement` - Bereavement leave
- `unpaid` - Unpaid leave
- `compensatory` - Compensatory time off

### 6.4 Leave Status Workflow
```
pending → approved → (completed)
    ↓
rejected
    ↓
cancelled (from pending or approved)
```

### 6.5 Business Logic
- **Overlap Prevention**: No overlapping approved leaves
- **Balance Validation**: Sufficient balance before submit
- **Pending Tracking**: Balance reserved on submit, confirmed on approve
- **Cancellation Handling**: Restores balance based on previous status
- **Year Management**: Automatic year from start_date

### 6.6 Frontend Pages
- `frontend/src/app/leave/page.tsx` - Requests list with filters
- `frontend/src/app/leave/[id]/page.tsx` - Request detail with actions
- `frontend/src/app/leave/new/page.tsx` - Create request form
- `frontend/src/app/leave/balances/page.tsx` - Balance overview

## Verification Commands

```bash
# Create leave request
curl -X POST http://localhost:3001/api/leave/requests \
  -H "Authorization: Bearer <employee_token>" \
  -H "Content-Type: application/json" \
  -d '{"leaveType":"annual","startDate":"2024-02-01","endDate":"2024-02-05","totalDays":3,"reason":"Vacation"}'

# Approve request
curl -X PATCH http://localhost:3001/api/leave/requests/<id>/approve \
  -H "Authorization: Bearer <manager_token>" \
  -H "Content-Type: application/json" \
  -d '{"approvedBy":"<manager_id>","approvedAt":"2024-01-20T10:00:00Z"}'

# Get balances
curl -X GET http://localhost:3001/api/leave/balances/<employeeId>?year=2024 \
  -H "Authorization: Bearer <token>"
```

## Files Created/Modified
- `backend/src/modules/leave/routes.ts` - Full workflow + balances
- `frontend/src/app/leave/page.tsx` - Requests list
- `frontend/src/app/leave/[id]/page.tsx` - Detail with approve/reject/cancel
- `frontend/src/app/leave/new/page.tsx` - Create form
- `frontend/src/app/leave/balances/page.tsx` - Balance view
- `shared/src/validators/index.ts` - Leave schemas (create, approve, reject, cancel)
- `backend/src/db/schema/leave_requests.ts` - Leave requests table
- `backend/src/db/schema/leave_balances.ts` - Leave balances table