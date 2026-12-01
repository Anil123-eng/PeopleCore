# Assessment 8: Performance Management

## Overview
This assessment covers performance review cycles, goal tracking, competency evaluation, and review workflow.

## Requirements Implemented

### 8.1 Performance Reviews Module
**Endpoints**:
- `GET /api/performance` - Paginated, filterable reviews
- `GET /api/performance/:id` - Review detail with all sections
- `POST /api/performance` - Create review (manager, hr_officer, administrator)
- `PATCH /api/performance/:id` - Update review (creator, hr_officer, administrator)
- `PATCH /api/performance/:id/submit` - Submit for acknowledgment
- `PATCH /api/performance/:id/acknowledge` - Employee acknowledgment
- `PATCH /api/performance/:id/complete` - Manager completion with rating

**Filters**: employeeId, reviewerId, status, periodStart, periodEnd
**Role-based Access**:
- Employees: Own reviews (as employee or reviewer)
- Managers: Team reviews (as reviewer)
- HR/Admins: All reviews

### 8.2 Review Workflow
```
draft → in_progress → submitted → acknowledged → completed
                ↓
            (can return to in_progress)
```

**Status Transitions**:
- `draft`/`in_progress` → `submitted` (reviewer or employee)
- `submitted` → `acknowledged` (employee only)
- `acknowledged` → `completed` (reviewer only)
- Any → `draft` (hr_officer, administrator)

### 8.3 Review Structure
**Fields**:
- Period: period_start, period_end
- Overall rating: 0.00 - 5.00 (numeric 3,2)
- Goals: JSONB array [{name, description, weight, rating, comments}]
- Competencies: JSONB array [{name, description, rating, comments}]
- Strengths: Text
- Areas for improvement: Text
- Employee comments: Text
- Reviewer comments: Text
- Timestamps: submitted_at, acknowledged_at, completed_at

### 8.4 Business Rules
- One review per employee per period (unique constraint)
- Reviewer defaults to current user (manager)
- Only reviewer/HR/Admin can complete
- Only employee/HR/Admin can acknowledge
- Rating required on completion

### 8.5 Frontend Pages
- `frontend/src/app/performance/page.tsx` - List with status, period filters
- `frontend/src/app/performance/[id]/page.tsx` - Detail with workflow actions
- `frontend/src/app/performance/new/page.tsx` - Create review form
- `frontend/src/app/performance/[id]/edit/page.tsx` - Edit review

### 8.6 UI Components
- Goal editor (add/remove, weight distribution)
- Competency matrix (rating 1-5)
- Status badge with workflow actions
- Rich text areas for comments
- Rating input (0.00-5.00, step 0.25)

## Verification Commands

```bash
# Create review
curl -X POST http://localhost:3001/api/performance \
  -H "Authorization: Bearer <manager_token>" \
  -H "Content-Type: application/json" \
  -d '{"employeeId":"...","periodStart":"2024-01-01","periodEnd":"2024-06-30","goals":[{"name":"Project Delivery","description":"Deliver project X","weight":50},{"name":"Code Quality","description":"Maintain standards","weight":50}],"competencies":[{"name":"Technical Skills","description":"","rating":4}]}'

# Submit review
curl -X PATCH http://localhost:3001/api/performance/<id>/submit \
  -H "Authorization: Bearer <manager_token>"

# Acknowledge (employee)
curl -X PATCH http://localhost:3001/api/performance/<id>/acknowledge \
  -H "Authorization: Bearer <employee_token>"

# Complete with rating
curl -X PATCH http://localhost:3001/api/performance/<id>/complete \
  -H "Authorization: Bearer <manager_token>" \
  -H "Content-Type: application/json" \
  -d '{"overallRating":4.25,"reviewerComments":"Good performance"}'
```

## Files Created/Modified
- `backend/src/modules/performance/routes.ts` - Full workflow API
- `frontend/src/app/performance/page.tsx` - List page
- `frontend/src/app/performance/[id]/page.tsx` - Detail with actions
- `frontend/src/app/performance/new/page.tsx` - Create form
- `frontend/src/app/performance/[id]/edit/page.tsx` - Edit form
- `shared/src/validators/index.ts` - Performance schemas
- `backend/src/db/schema/performance_reviews.ts` - Reviews table