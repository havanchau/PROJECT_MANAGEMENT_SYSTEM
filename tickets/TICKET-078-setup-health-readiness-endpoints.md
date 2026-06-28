# TICKET-078: Setup Health and Readiness Endpoints

| Field | Value |
|---|---|
| **Ticket ID** | TICKET-078 |
| **Phase** | Phase 0 - Infrastructure Setup |
| **Module** | Backend / Observability |
| **Priority** | High |
| **Estimated Effort** | 3 Story Points |
| **Dependencies** | TICKET-005 (TypeORM PostgreSQL), TICKET-006 (Redis Connection) |
| **Blocks** | TICKET-073, TICKET-074, TICKET-075 |

---

## Description

Create standard health check endpoints for the backend so that Docker, Nginx, CI/CD pipeline and uptime monitoring can verify service status. Currently `/health` is only mentioned in production deployment tickets, but requires a separate ticket for early and consistent deployment.

Distinguish:
- **Liveness**: whether the process is still running or not
- **Readiness**: is the app ready to receive traffic, including PostgreSQL/Redis
- **Detailed health**: dependency information for internal monitoring

---

## Acceptance Criteria

- [x] `GET /health` returns `200 OK` if the process is alive
- [x] `GET /health/live` returns simple, DB/Redis-independent liveness
- [x] `GET /health/ready` checks for PostgreSQL and Redis connectivity
- [x] `GET /health/details` returns detailed status for admin/internal usage
- [x] Health response has `status`, `timestamp`, `uptime`, `version`, `environment`
- [x] Readiness returns non-2xx if DB or Redis is not available
- [x] Endpoint does not expose secrets, connection strings, stack traces
- [x] Docker healthcheck uses `/health/ready`
- [ ] CI/CD deploy verification uses `/health/ready`
- [ ] There are unit/integration tests for healthy and unhealthy dependency scenarios

---

## Technical Notes

### Recommended Library

```bash
npm install @nestjs/terminus
```

### API Endpoints

| Method | Endpoint | Description | Auth |
|---|---|---|---|
| GET | `/health` | Basic health alias | Public |
| GET | `/health/live` | Liveness check | Public |
| GET | `/health/ready` | Readiness check with DB/Redis | Public |
| GET | `/health/details` | Detailed dependency status | Admin/Internal |

### Response Example

```json
{
  "status": "ok",
  "timestamp": "2026-06-21T00:00:00.000Z",
  "uptime": 12345,
  "version": "1.0.0",
  "environment": "production",
  "dependencies": {
    "database": "up",
    "redis": "up"
  }
}
```

### Terminus Example

```typescript
@Controller('health')
export class HealthController {
  constructor(
    private readonly health: HealthCheckService,
    private readonly db: TypeOrmHealthIndicator,
    private readonly redis: RedisHealthIndicator,
  ) {}

  @Get('ready')
  @HealthCheck()
  readiness() {
    return this.health.check([
      () => this.db.pingCheck('database'),
      () => this.redis.pingCheck('redis'),
    ]);
  }
}
```

---

## Files to Create/Modify

### Create:
- `backend/src/modules/health/health.module.ts`
- `backend/src/modules/health/health.controller.ts`
- `backend/src/modules/health/health.service.ts`
- `backend/src/modules/health/health.controller.spec.ts`

### Modify:
- `backend/src/app.module.ts`
- `backend/Dockerfile`
- `docker-compose.yml`
- `docker-compose.prod.yml`
- `.github/workflows/production-deploy.yml`

---

## Testing Requirements

- [ ] Unit test: liveness returns ok without DB/Redis
- [ ] Unit test: readiness checks DB and Redis
- [ ] Integration test: `/health/live` returns 200
- [ ] Integration test: `/health/ready` returns 200 when dependencies healthy
- [ ] Integration test: readiness fails when DB ping fails
- [ ] Verify response does not include secrets
- [ ] Verify Docker healthcheck command targets `/health/ready`
