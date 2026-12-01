# Assessment 5: Attendance Management

## Overview
This assessment covers employee attendance tracking, shift management, and attendance reporting.

## Requirements Implemented

### 5.1 Attendance Module
**Endpoints**:
- `GET /api/attendance` - Paginated, filterable attendance records
- `GET /api/attendance/:id` - Single record detail
- `POST /api/attendance` - Create record (manager, hr_officer, administrator)
- `PATCH /api/attendance/:id` - Update record (manager, hr_officer, administrator)
- `POST /api/attendance/bulk` - Bulk create (manager, hr_officer, administrator)
- `GET /api/attendance/summary/:employeeId` - Period summary

**Filters**: employeeId, startDate, endDate, status, shiftId
**Employee Isolation**: Employees only see own records
**Auto-approval**: Status change sets approvedBy/approvedAt

### 5.2 Shift Management
- Shift definitions: name, code, times, break duration, type, timezone
- Days of week configuration (array of integers 1-7)
- Grace period & overtime threshold configuration
- Department-scoped shifts

### 5.3 Attendance Fields
- Check-in/out timestamps
- Scheduled start/end times
- Break start/end times
- Overtime minutes (calculated)
- Late minutes (calculated)
- Early departure minutes (calculated)
- Status: present, absent, late, early_departure, overtime, on_leave, holiday
- Notes field
- Approval workflow

### 5.4 Bulk Operations
- Array of attendance records
- Per-record validation
- Partial success response (created + errors)
- Duplicate prevention (employee + date unique)

### 5.5 Summary Endpoint
- Total days, present/absent/late counts
- Overtime minutes sum
- Late minutes sum
- Early departure minutes sum
- Date range required

### 5.6 Frontend Pages
- `frontend/src/app/attendance/page.tsx` - List with date range, status, employee filters
- `frontend/src/app/attendance/[id]/page.tsx` - Detail view
- `frontend/src/app/attendance/new/page.tsx` - Create form
- `frontend/src/app/attendance/[id]/edit/page.tsx` - Edit form

## Verification Commands

```bash
# Create attendance record
curl -X POST http://localhost:3001/api/attendance \
  -H "Authorization: Bearer <manager_token>" \
  -H "Content-Type: application/json" \
  -d '{"employeeId":"...","date":"2024-01-15","shiftId":"...","status":"present","checkInTime":"2024-01-15T09:00:00Z","checkOutTime":"2024-01-15T17:30:00Z"}'

# Bulk create
curl -X POST http://localhost:3001/api/attendance/bulk \
  -H "Authorization: Bearer <manager_token>" \
  -H "Content-Type: application/json" \
  -d '{"records":[{"employeeId":"...","date":"2024-01-15","status":"present"},{"employeeId":"...","date":"2024-01-15","status":"late"}]}'

# Get summary
curl -X GET "http://localhost:3001/api/attendance/summary/<employeeId>?startDate=2024-01-01&endDate=2024-01-31" \
  -H "Authorization: Bearer <token>"
```

## Files Created/Modified
- `backend/src/modules/attendance/routes.ts` - Full CRUD + bulk + summary
- `frontend/src/app/attendance/page.tsx` - List page
- `frontend/src/app/attendance/[id]/page.tsx` - Detail page
- `frontend/src/app/attendance/new/page.tsx` - Create page
- `frontend/src/app/attendance/[id]/edit/page.tsx` - Edit page
- `shared/src/validators/index.ts` - Attendance schemas
- `backend/src/db/schema/attendances.ts` - Attendance table
- `backend/src/db/schema/shifts.ts` - Shifts table