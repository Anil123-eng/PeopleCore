# PeopleCore - HRMS Platform

Employee Lifecycle, Attendance, Leave & Payroll Platform

## Overview

PeopleCore is a comprehensive Human Resource Management System (HRMS) built with a modern technology stack. It provides modules for employee management, attendance tracking, leave management, payroll processing, performance reviews, and workforce analytics.

## Technology Stack

### Frontend
- **Framework**: Next.js 14 (App Router)
- **Language**: TypeScript
- **Styling**: Tailwind CSS
- **State Management**: TanStack Query + Zustand
- **Forms**: React Hook Form + Zod
- **UI Components**: Custom components with Lucide React icons

### Backend (Core API)
- **Runtime**: Node.js 20+
- **Framework**: Express.js
- **Language**: TypeScript
- **Database**: PostgreSQL 16 with Drizzle ORM
- **Cache/Queue**: Redis 7 + BullMQ
- **Authentication**: JWT with refresh tokens, RBAC
- **Documentation**: OpenAPI/Swagger

### Payroll Engine (Python Service)
- **Framework**: FastAPI
- **Language**: Python 3.11+
- **Database**: PostgreSQL (shared) with SQLAlchemy
- **Calculations**: Decimal-based with configurable rounding
- **Background Jobs**: Celery + Redis

### Analytics Service (Python Service)
- **Framework**: FastAPI
- **Language**: Python 3.11+
- **Analytics**: Pandas + NumPy
- **Reports**: Headcount, Attendance, Leave Utilization, Hiring/Attrition Trends, Payroll Summary

### DevOps
- **Containerization**: Docker + Docker Compose
- **CI/CD**: GitHub Actions
- **Testing**: Jest/Vitest (JS), Pytest (Python), Playwright (E2E)
- **Monitoring**: Structured logging, health checks, Prometheus metrics

## Project Structure

```
PeopleCore/
├── docker/                    # Docker Compose and init scripts
├── frontend/                  # Next.js frontend application
├── backend/                   # Express.js backend API
├── services/
│   ├── payroll-engine/       # FastAPI payroll calculation service
│   └── analytics/            # FastAPI workforce analytics service
├── shared/                    # Shared TypeScript types and utilities
├── .github/workflows/         # GitHub Actions CI/CD pipelines
└── README.md
```

## Getting Started

### Prerequisites
- Docker 24+ and Docker Compose 2+
- Node.js 20+ (for local development)
- Python 3.11+ (for local development)
- PostgreSQL 16+ (if not using Docker)
- Redis 7+ (if not using Docker)

### Quick Start with Docker

```bash
# Clone the repository
git clone <repository-url>
cd PeopleCore

# Start all services
docker-compose -f docker/docker-compose.yml up -d

# View logs
docker-compose -f docker/docker-compose.yml logs -f

# Stop services
docker-compose -f docker/docker-compose.yml down
```

### Local Development

#### Backend
```bash
cd backend
npm install
npm run db:migrate
npm run db:seed
npm run dev
```

#### Frontend
```bash
cd frontend
npm install
npm run dev
```

#### Payroll Engine
```bash
cd services/payroll-engine
pip install -e .
uvicorn app.main:app --reload --port 8001
```

#### Analytics
```bash
cd services/analytics
pip install -e .
uvicorn app.main:app --reload --port 8002
```

### Access Points
- **Frontend**: http://localhost:3000
- **Backend API**: http://localhost:3001/api
- **API Documentation**: http://localhost:3001/api/docs
- **Payroll Engine**: http://localhost:8001/docs
- **Analytics Service**: http://localhost:8002/docs
- **Database**: localhost:5432 (postgres/postgres)
- **Redis**: localhost:6379

### Default Credentials
- **Admin**: admin@peoplecore.com / Password123!
- **HR Officer**: hr@peoplecore.com / Password123!
- **Payroll Specialist**: payroll@peoplecore.com / Password123!
- **Manager**: manager@peoplecore.com / Password123!
- **Employee**: employee@peoplecore.com / Password123!

## Core Modules

### 1. Employee Directory
- Employee profiles with personal, employment, and compensation details
- Organizational hierarchy (departments, positions, reporting lines)
- Document management (contracts, IDs, certificates)
- Onboarding/offboarding workflows

### 2. Attendance & Shifts
- Multiple shift types (morning, afternoon, night, rotating, flexible)
- Shift CRUD with automatic overnight detection (`endTime < startTime`)
- Check-in/check-out with geolocation support
- Overtime, late, and early departure tracking
- Holiday management with duplicate-date prevention and recurring holidays
- Attendance correction requests with manager/HR review and audit logging

### 3. Leave Management
- Multiple leave types (annual, sick, maternity, paternity, etc.)
- Multi-level approval chain (MANAGER → HR_OFFICER) with per-level approve/reject
- Transactional leave balance updates (pending on request, release on reject/cancel)
- Leave balance tracking with carry-forward
- Overlapping leave prevention (counts pending + approved, excludes weekends/holidays)

### 4. Payroll Processing
- Configurable pay components (earnings, deductions, taxes, benefits)
- Formula-based calculations with Decimal precision
- Payroll period management with locking
- Idempotent payroll runs (prevents duplicates)
- Payslip generation with YTD totals
- Bank file export preparation

### 5. Performance Reviews
- Configurable review periods and cycles
- Goals and competencies with weighted ratings
- Multi-stage workflow (draft → in-progress → submitted → acknowledged → completed)
- 360-degree review support

### 6. Workforce Analytics
- Headcount trends by department/status
- Attendance rates and overtime analysis
- Leave utilization by type
- Hiring and attrition trends
- Payroll cost analysis

## Security Features

- JWT-based authentication with short-lived access tokens
- Refresh token rotation with token families and reuse detection (hashed at rest with SHA-256)
- Password reset tokens hashed at rest (SHA-256), single-use atomic consumption, and expiry
- Role-based access control (RBAC) with 5 roles
- Resource-level authorization
- Password hashing with bcrypt (12 rounds)
- Rate limiting on API endpoints
- Input validation with Zod schemas
- Audit logging for all data changes
- HTTPS enforcement in production
- Secure headers with Helmet.js
- Production secret validation (rejects weak/short secrets, exits on misconfiguration)

## API Documentation

Full API documentation is available via Swagger UI:
- Backend: http://localhost:3001/api/docs
- Payroll Engine: http://localhost:8001/docs
- Analytics: http://localhost:8002/docs

## Testing

```bash
# Run all tests
npm test

# Backend tests
cd backend && npm test

# Frontend tests
cd frontend && npm test

# Payroll engine tests
cd services/payroll-engine && pytest

# Analytics tests
cd services/analytics && pytest
```

## Deployment

### Production Checklist
- [ ] Change all default secrets in environment variables
- [ ] Copy `docker/.env.production.example` to `docker/.env` and fill in production values
- [ ] Set `NODE_ENV=production` in backend environment
- [ ] Set `PAYROLL_ENVIRONMENT=production` and `ANALYTICS_ENVIRONMENT=production` for Python services
- [ ] Configure HTTPS with valid SSL certificates
- [ ] Set up database backups and point-in-time recovery
- [ ] Configure monitoring and alerting
- [ ] Set up log aggregation
- [ ] Configure CDN for static assets
- [ ] Set up WAF rules
- [ ] Run security scans
- [ ] Load test critical endpoints

### Docker Production Build
```bash
# From the project root
cd docker

# Copy production environment template
cp .env.production.example .env

# Edit .env with production values (all CHANGE_ME placeholders)

# Start all services with production compose
docker-compose -f docker-compose.prod.yml --env-file .env up -d --build

# View logs
docker-compose -f docker-compose.prod.yml logs -f

# Stop services
docker-compose -f docker-compose.prod.yml down
```

## Environment Variables

Key environment variables (see `.env.example` in each service):

### Backend
- `NODE_ENV` - Runtime environment (`development`, `test`, or `production`; defaults to `development`)
- `DATABASE_URL` - PostgreSQL connection string
- `REDIS_URL` - Redis connection string
- `JWT_SECRET` - JWT signing secret (min 32 chars, min 64 in production)
- `JWT_REFRESH_SECRET` - Refresh token secret (min 32 chars, min 64 in production)
- `CORS_ORIGIN` - Allowed frontend origin

### Payroll Engine
- `DATABASE_URL` - PostgreSQL connection string
- `REDIS_URL` - Redis connection string
- `PAYROLL_ENVIRONMENT` - Runtime environment (`development` or `production`)
- `PAYROLL_JWT_SECRET` - JWT signing secret (min 64 chars in production)
- `PAYROLL_PRECISION` - Decimal precision (default: 2)
- `ROUNDING_MODE` - Rounding mode (default: ROUND_HALF_UP)

### Analytics
- `DATABASE_URL` - PostgreSQL connection string
- `REDIS_URL` - Redis connection string
- `ANALYTICS_ENVIRONMENT` - Runtime environment (`development` or `production`)
- `ANALYTICS_JWT_SECRET` - JWT signing secret (min 64 chars in production)

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Run tests and linting
5. Submit a pull request

## License

This project is licensed under the MIT License - see the LICENSE file for details.

## Support

For issues and feature requests, please use the GitHub issue tracker.