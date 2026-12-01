# Assessment 14: CI/CD Pipeline

## Overview
This assessment covers GitHub Actions workflows for continuous integration, testing, and deployment.

## Requirements Implemented

### 14.1 Workflow Files
**`.github/workflows/ci-cd.yml`** - Main pipeline (push to main/develop)
**`.github/workflows/pr-checks.yml`** - PR validation (pull requests)

### 14.2 CI Pipeline Stages

#### Stage 1: Lint & TypeCheck (`lint-and-typecheck`)
- **Runs on**: ubuntu-latest
- **Steps**:
  1. Checkout
  2. Setup Node.js 20 + npm cache
  3. Install all dependencies (shared, backend, frontend)
  4. Build shared package
  5. TypeCheck: shared, backend, frontend (`tsc --noEmit`)
  6. Lint: shared, backend, frontend (`npm run lint`)
- **Parallel**: All TypeCheck/Lint jobs run in parallel

#### Stage 2: Backend Tests (`backend-tests`)
- **Services**: PostgreSQL 16, Redis 7 (with health checks)
- **Steps**:
  1. Install shared + backend
  2. Run migrations (`npm run db:migrate`)
  3. Run seed (`npm run db:seed`)
  4. Run tests with coverage (`npm run test:coverage`)
- **Env**: Test database, JWT secrets, Redis

#### Stage 3: Frontend Tests (`frontend-tests`)
- **Steps**:
  1. Install shared + frontend
  2. Run tests with coverage (`npm run test -- --coverage`)
  3. Build production (`npm run build`)

#### Stage 4: Payroll Engine Tests (`payroll-engine-tests`)
- **Services**: PostgreSQL 16, Redis 7
- **Steps**:
  1. Setup Python 3.11 + pip cache
  2. Install with dev dependencies (`pip install -e .[dev]`)
  3. Run pytest with coverage (`pytest --cov=app`)
  4. Upload to Codecov

#### Stage 5: Analytics Tests (`analytics-tests`)
- **Services**: PostgreSQL 16, Redis 7
- **Steps**:
  1. Setup Python 3.11 + pip cache
  2. Install with dev dependencies
  3. Run pytest with coverage
  4. Upload to Codecov

#### Stage 6: Docker Build (`docker-build`)
- **Runs after**: All test stages pass
- **Condition**: Push to main branch only
- **Builds**: backend, frontend, payroll-engine, analytics, worker
- **Tags**: `peoplecore/<service>:latest`
- **Load**: Local only (no push)

#### Stage 7: Docker Compose Integration (`docker-compose-test`)
- **Runs after**: Docker build
- **Steps**:
  1. Generate `.env` from secrets
  2. `docker-compose up -d`
  3. Wait 30s for startup
  4. Test all health endpoints
  5. Cleanup (`docker-compose down -v`)

### 14.3 PR Checks Pipeline (`pr-checks.yml`)
**Quick validation for pull requests**:
- **Node.js Jobs**:
  - TypeCheck: shared, backend, frontend
  - Lint: shared, backend, frontend
- **Python Jobs**:
  - Ruff check: payroll-engine, analytics
  - MyPy: payroll-engine, analytics
- **Parallel**: All jobs run concurrently
- **Fast**: No database services, no test execution

### 14.4 Caching Strategy
- **npm**: `~/.npm` cache keyed by `package-lock.json` hash
- **pip**: `~/.cache/pip` cache keyed by `pyproject.toml` hash
- **Docker**: Buildx cache for layer reuse

### 14.5 Security
- **Secrets**: Stored in GitHub Secrets (not in repo)
- **Permissions**: Minimal (contents: read, packages: write)
- **No hardcoded credentials** in workflow files

### 14.6 Artifacts
- **Test Coverage**: Uploaded to Codecov
- **Build Images**: Available for subsequent jobs
- **Logs**: GitHub Actions UI

## Verification Commands

```bash
# Trigger manually
gh workflow run ci-cd.yml

# View runs
gh run list --workflow=ci-cd.yml

# View specific run
gh run view <run-id>

# Download logs
gh run download <run-id>
```

## Files Created/Modified
- `.github/workflows/ci-cd.yml` - Full pipeline
- `.github/workflows/pr-checks.yml` - PR validation
- `backend/package.json` - test:coverage script
- `frontend/package.json` - test script
- `services/payroll-engine/pyproject.toml` - pytest config
- `services/analytics/pyproject.toml` - pytest config