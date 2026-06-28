# TICKET-004: Setup Docker Compose for Development

| Field | Value |
|---|---|
| **Ticket ID** | TICKET-004 |
| **Phase** | Phase 0 - Infrastructure Setup |
| **Module** | Infrastructure / DevOps |
| **Priority** | Critical |
| **Estimated Effort** | 3 story points |
| **Dependencies** | TICKET-001 |

---

## Description

Create Docker Compose configuration for the development environment including infrastructure services PostgreSQL and Redis. The API and Web apps run from the root workspace with `npm start`, while Docker Compose provides their dependencies.

Includes:
- `docker-compose.yml` - base configuration for all environments
- `docker-compose.override.yml` - development-specific overrides (ports, volumes)
- `.env.example` - template for all required environment variables
- Documentation for service ports and connection strings

---

## Acceptance Criteria

- [ ] `docker-compose up -d` started PostgreSQL and Redis successfully
- [ ] Running `npm start` from the root starts `apps/api` and `apps/web` against Docker services
- [x] PostgreSQL accessible at `localhost:5432` with database, user, password from env
- [ ] Redis accessible at `localhost:6379`
- [ ] Data is persisted via Docker volumes (no data is lost when restarting containers)
- [x] `.env.example` contains all required variables with sample values
- [x] `docker-compose.override.yml` expose ports for development
- [x] Health checks are configured for both PostgreSQL and Redis
- [ ] `docker-compose down -v` wipes volumes when reset
- [x] README section instructions on how to use Docker Compose

---

## Technical Notes

### Docker Compose Structure
```yaml
# docker-compose.yml
version: '3.8'
services:
  postgres:
    image: postgres:16-alpine
    environment:
      POSTGRES_DB: ${DB_NAME}
      POSTGRES_USER: ${DB_USER}
      POSTGRES_PASSWORD: ${DB_PASSWORD}
    volumes:
      - postgres_data:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U ${DB_USER}"]
      interval: 10s
      timeout: 5s
      retries: 5

  redis:
    image: redis:7-alpine
    command: redis-server --appendonly yes
    volumes:
      - redis_data:/data
    healthcheck:
      test: ["CMD", "redis-cli", "ping"]
      interval: 10s
      timeout: 5s
      retries: 5

volumes:
  postgres_data:
  redis_data:
```

### Environment Variables
```env
# Database
DB_HOST=localhost
DB_PORT=5432
DB_NAME=project_management
DB_USER=postgres
DB_PASSWORD=postgres

# Redis
REDIS_HOST=localhost
REDIS_PORT=6379

# API
API_PORT=3001
JWT_SECRET=your-jwt-secret-here
JWT_REFRESH_SECRET=your-refresh-secret-here

# Web
VITE_API_URL=http://localhost:3001/api/v1

# AWS S3
AWS_REGION=ap-southeast-1
AWS_S3_BUCKET=project-management-uploads
AWS_ACCESS_KEY_ID=your-access-key
AWS_SECRET_ACCESS_KEY=your-secret-key
```

---

## Files to Create/Modify

| Action | File Path |
|--------|-----------|
| Create | `docker-compose.yml` |
| Create | `docker-compose.override.yml` |
| Create | `.env.example` |
| Modify | `README.md` (add Docker setup section) |

---

## Testing Requirements

- [ ] Verify `docker-compose up -d` starts all services without errors
- [ ] Verify PostgreSQL connection using `psql` or database client
- [ ] Verify Redis connection using `redis-cli ping`
- [ ] Verify data persists after restarting containers (`docker-compose restart`)
- [ ] Verify `docker-compose down -v` wipes data
- [ ] Verify health checks report healthy status
