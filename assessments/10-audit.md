# Assessment 10: Audit Logging

## Overview
This assessment covers comprehensive audit trail for all entity changes, authentication events, and system operations.

## Requirements Implemented

### 10.1 Audit Module
**Endpoints** (hr_officer, administrator only):
- `GET /api/audit` - Paginated, filterable audit logs
- `GET /api/audit/:id` - Single log detail
- `GET /api/audit/entity/:entityType/:entityId` - Entity history

**Filters**: entityType, entityId, action, performedBy, startDate, endDate
**Sorting**: By performed_at (default desc)
**Pagination**: page, limit

### 10.2 Audit Actions (ENUM)
- `create` - Entity creation
- `read` - Sensitive data access
- `update` - Entity modification
- `delete` - Entity deletion
- `login` - User login
- `logout` - User logout
- `export` - Data export
- `import` - Data import
- `approve` - Approval actions
- `reject` - Rejection actions
- `submit` - Submission actions
- `complete` - Completion actions
- `cancel` - Cancellation actions
- `lock` - Lock actions
- `unlock` - Unlock actions

### 10.3 Audit Log Fields
- Entity type (table name)
- Entity ID (UUID)
- Action (ENUM)
- Performed by (user reference)
- Performed at (timestamp)
- Old values (JSONB - pre-change state)
- New values (JSONB - post-change state)
- IP address
- User agent
- Request ID (correlation)

### 10.4 Automatic Logging
**Middleware**: `auditMiddleware` in `backend/src/middleware/audit.ts`
- Captures all mutating requests (POST, PATCH, DELETE)
- Records old/new values for updates
- Extracts user from JWT
- Correlates with request ID

**Explicit Logging**: Service-level calls for:
- Authentication events (login, logout, password change)
- Approval workflows (leave, payroll, performance)
- Bulk operations
- Export/import operations

### 10.5 Entity History Endpoint
- `GET /api/audit/entity/:entityType/:entityId`
- Returns chronological history for specific entity
- Useful for: employee record changes, leave request workflow, payroll run progression

### 10.6 Frontend Pages
- `frontend/src/app/audit/page.tsx` - List with comprehensive filters
- `frontend/src/app/audit/[id]/page.tsx` - Log detail with diff view
- `frontend/src/app/audit/entity/[entityType]/[entityId]/page.tsx` - Entity timeline

### 10.7 Diff Visualization
- Side-by-side old/new values
- Highlighted changes (added, removed, modified)
- JSON formatter for complex objects
- Timestamp and actor display

## Verification Commands

```bash
# List audit logs (admin only)
curl -X GET "http://localhost:3001/api/audit?entityType=employee&action=update&startDate=2024-01-01" \
  -H "Authorization: Bearer <admin_token>"

# Get entity history
curl -X GET "http://localhost:3001/api/audit/entity/employee/<employeeId>" \
  -H "Authorization: Bearer <admin_token>"

# Single log detail
curl -X GET "http://localhost:3001/api/audit/<logId>" \
  -H "Authorization: Bearer <admin_token>"
```

## Files Created/Modified
- `backend/src/modules/audit/routes.ts` - Audit API (admin/HR only)
- `backend/src/middleware/audit.ts` - Automatic audit middleware
- `frontend/src/app/audit/page.tsx` - List with filters
- `frontend/src/app/audit/[id]/page.tsx` - Detail with diff
- `frontend/src/app/audit/entity/[entityType]/[entityId]/page.tsx` - Entity timeline
- `backend/src/db/schema/audit_logs.ts` - Audit logs table