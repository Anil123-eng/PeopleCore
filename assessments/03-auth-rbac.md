# Assessment 3: Authentication & Authorization (RBAC)

## Overview
This assessment covers JWT-based authentication, role-based access control (RBAC), and permission system.

## Requirements Implemented

### 3.1 JWT Authentication
- **Access Tokens**: 15-minute expiry, RS256 signing
- **Refresh Tokens**: 7-day (30-day with rememberMe), stored in DB with revocation
- **Token Rotation**: Refresh rotates on each use
- **Logout**: Revokes refresh token
- **Password Hashing**: bcrypt with 12 rounds

### 3.2 RBAC System - 5 Roles
| Role | Permissions |
|------|-------------|
| `administrator` | `*` (all permissions) |
| `hr_officer` | employees:read/write, departments:read/write, attendance:read/write, leave:read/write/approve, payroll:read, performance:read/write, documents:read/write, audit:read |
| `payroll_specialist` | employees:read, departments:read, attendance:read, leave:read, payroll:read/write/approve, documents:read |
| `manager` | employees:read, departments:read, attendance:read/write, leave:read/write/approve, performance:read/write, documents:read |
| `employee` | employees:read (own), departments:read, attendance:read (own), leave:read/write (own), performance:read (own), documents:read/write (own) |

### 3.3 Permission Format
- **Pattern**: `resource:action` (e.g., `employees:read`, `payroll:approve`)
- **Wildcard**: `administrator` gets `*` for all access
- **Middleware**: `requirePermission()`, `requireRole()`, `requireOwnershipOrPermission()`

### 3.4 Auth Endpoints
- `POST /api/auth/login` - Email/password authentication
- `POST /api/auth/refresh` - Access token refresh
- `POST /api/auth/logout` - Revoke refresh token
- `POST /api/auth/change-password` - Authenticated password change
- `POST /api/auth/forgot-password` - Initiate reset (dev returns token)
- `POST /api/auth/reset-password` - Complete reset
- `GET /api/auth/me` - Current user profile

### 3.5 Security Features
- Rate limiting on auth endpoints
- Secure password requirements (Zod validation)
- Request ID tracking
- Audit logging on auth events
- CORS configuration

## Verification Commands

```bash
# Test login
curl -X POST http://localhost:3001/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@peoplecore.com","password":"Admin@123"}'

# Test protected endpoint
curl -X GET http://localhost:3001/api/employees \
  -H "Authorization: Bearer <access_token>"

# Test RBAC denial
curl -X GET http://localhost:3001/api/audit \
  -H "Authorization: Bearer <employee_token>"
# Should return 403
```

## Files Created/Modified
- `backend/src/modules/auth/routes.ts` - Auth endpoints
- `backend/src/middleware/auth.ts` - JWT verification
- `backend/src/middleware/rbac.ts` - Permission/role checks
- `backend/src/utils/crypto.ts` - Password hashing
- `backend/src/utils/jwt.ts` - Token generation/verification
- `shared/src/validators/index.ts` - Auth schemas (login, refresh, password)