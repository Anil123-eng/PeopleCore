# Assessment 13: Docker & Infrastructure

## Overview
This assessment covers containerization, Docker Compose orchestration, and infrastructure configuration.

## Requirements Implemented

### 13.1 Docker Compose Services (7 Services)
| Service | Image | Port | Health Check |
|---------|-------|------|--------------|
| postgres | postgres:16-alpine | 5433:5432 | pg_isready |
| redis | redis:7-alpine | 6379:6379 | redis-cli ping |
| backend | Custom (Dockerfile) | 3001:3001 | /health |
| frontend | Custom (Dockerfile) | 3000:3000 | / |
| payroll-engine | Custom (Dockerfile) | 8001:8001 | /health |
| analytics | Custom (Dockerfile) | 8002:8002 | /health |
| worker | Custom (Dockerfile.worker) | - | - |

### 13.2 Networking
- **Network**: `peoplecore-network` (bridge)
- **Service Discovery**: Internal DNS (service names)
- **Port Mapping**: Host ports for external access
- **Dependencies**: `depends_on` with `condition: service_healthy`

### 13.3 Volumes
- `postgres_data` - PostgreSQL persistence
- `redis_data` - Redis persistence
- Bind mounts for development (hot reload):
  - `../backend:/app` + `/app/node_modules`
  - `../frontend:/app` + `/app/node_modules` + `/app/.next`
  - `../services/payroll-engine:/app`
  - `../services/analytics:/app`

### 13.4 Environment Configuration
**Single Source**: `docker/.env` (no hardcoded secrets)
**Variables**:
- Database: POSTGRES_DB, USER, PASSWORD
- Redis: REDIS_PASSWORD
- Backend: NODE_ENV, PORT, DB_*, REDIS_*, JWT_*, CORS_ORIGIN, SERVICE_URLS
- Frontend: NEXT_PUBLIC_* URLs
- Payroll Engine: DATABASE_URL, REDIS_URL, JWT_SECRET, BACKEND_API_URL
- Analytics: DATABASE_URL, REDIS_URL, JWT_SECRET, BACKEND_API_URL
- Worker: Separate prefixed vars (WORKER_*)

### 13.5 Dockerfiles
**Backend** (`backend/Dockerfile`):
- Node 20-alpine
- Multi-stage: builder → runner
- pnpm/npm ci, build, non-root user

**Frontend** (`frontend/Dockerfile`):
- Node 20-alpine
- Next.js standalone output
- Multi-stage with build cache

**Payroll Engine** (`services/payroll-engine/Dockerfile`):
- Python 3.11-slim
- System deps: gcc, postgresql-client
- pip install -e .
- uvicorn with reload (dev)

**Analytics** (`services/analytics/Dockerfile`):
- Same as payroll-engine
- Includes pandas/numpy wheels

**Worker** (`backend/Dockerfile.worker`):
- Node 20-alpine
- Runs `npm run worker`
- Shared backend code

### 13.6 Health Checks
All services have:
- `test` command
- `interval`: 10s
- `timeout`: 5s
- `retries`: 5

### 13.7 Init Scripts
- `docker/init-scripts/01-extensions.sql` - UUID, citext extensions
- `docker/init-scripts/02-permissions.sql` - Default grants

### 13.8 Development vs Production
**Development** (current):
- Bind mounts for hot reload
- `--reload` flags
- Debug logging
- Exposed ports

**Production** (planned):
- Multi-stage builds
- No bind mounts
- Non-root users
- Resource limits
- Secrets management

## Verification Commands

```bash
# Start all services
cd docker
docker-compose --env-file .env up -d

# Check status
docker-compose ps

# View logs
docker-compose logs -f backend
docker-compose logs -f payroll-engine

# Health checks
curl http://localhost:3001/health
curl http://localhost:3000
curl http://localhost:8001/health
curl http://localhost:8002/health

# Stop
docker-compose down

# Clean (volumes too)
docker-compose down -v
```

## Files Created/Modified
- `docker/docker-compose.yml` - 7-service orchestration
- `docker/.env` - Environment variables
- `docker/.env.example` - Template
- `backend/Dockerfile` - Backend container
- `backend/Dockerfile.worker` - Worker container
- `frontend/Dockerfile` - Frontend container
- `services/payroll-engine/Dockerfile` - Payroll container
- `services/analytics/Dockerfile` - Analytics container
- `docker/init-scripts/*.sql` - DB initialization