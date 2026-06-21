# TICKET-074: Create Production Docker Compose

| Field              | Value                                      |
|--------------------|--------------------------------------------|
| **Ticket ID**      | TICKET-074                                 |
| **Phase**          | Phase 5 - Jira-like Features (Deployment)  |
| **Module**         | Infrastructure / Docker                    |
| **Priority**       | High                                       |
| **Estimated Effort** | 3 Story Points                           |
| **Dependencies**   | TICKET-073 (Production Dockerfiles)        |

---

## Description

Create `docker-compose.prod.yml` for production deployment, including all services: frontend, backend, PostgreSQL, Redis, Nginx. Configure environment variables, volume mounts, networking, and health checks.

### Main mission:
1. Create `docker-compose.prod.yml` with all services
2. Environment variable management (`.env.production` template)
3. Volume mounts for data persistence (postgres data, redis data, uploads)
4. Network configuration (internal network for services)
5. Health checks for all services
6. Restart policies
7. Resource limits (optional)

---

## Acceptance Criteria

- [ ] `docker-compose -f docker-compose.prod.yml up` started all services successfully
- [ ] Services: frontend, backend, postgres, redis, nginx
- [ ] PostgreSQL data persist qua volume mount
- [ ] Redis data persist via volume mount (optional, depending on strategy)
- [ ] Environment variables managed via `.env` file (no hardcode secrets)
- [ ] Internal network: services communicate qua service names
- [ ] Health checks configured for all services
- [ ] Restart policy: `unless-stopped` for production stability
- [ ] Backend wait for postgres and redis healthy before starting (depends_on with condition)
- [ ] Nginx is the only entry point exposed to external (port 80/443)
- [ ] `.env.production.example` template file provided
- [ ] `docker-compose.prod.yml` pass `docker-compose config` validation

---

## Technical Notes

### Docker Compose File:
```yaml
version: '3.8'

services:
  # PostgreSQL Database
  postgres:
    image: postgres:16-alpine
    container_name: pms-postgres
    environment:
      POSTGRES_DB: ${DB_NAME}
      POSTGRES_USER: ${DB_USERNAME}
      POSTGRES_PASSWORD: ${DB_PASSWORD}
    volumes:
      - postgres_data:/var/lib/postgresql/data
    ports:
      - "${DB_PORT:-5432}:5432"
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U ${DB_USERNAME} -d ${DB_NAME}"]
      interval: 10s
      timeout: 5s
      retries: 5
    restart: unless-stopped
    networks:
      - pms-network

  # Redis
  redis:
    image: redis:7-alpine
    container_name: pms-redis
    command: redis-server --requirepass ${REDIS_PASSWORD}
    volumes:
      - redis_data:/data
    healthcheck:
      test: ["CMD", "redis-cli", "-a", "${REDIS_PASSWORD}", "ping"]
      interval: 10s
      timeout: 5s
      retries: 5
    restart: unless-stopped
    networks:
      - pms-network

  # Backend (NestJS)
  backend:
    build:
      context: ./backend
      dockerfile: Dockerfile
    container_name: pms-backend
    environment:
      NODE_ENV: production
      DB_HOST: postgres
      DB_PORT: 5432
      DB_USERNAME: ${DB_USERNAME}
      DB_PASSWORD: ${DB_PASSWORD}
      DB_NAME: ${DB_NAME}
      REDIS_HOST: redis
      REDIS_PORT: 6379
      REDIS_PASSWORD: ${REDIS_PASSWORD}
      JWT_SECRET: ${JWT_SECRET}
      JWT_REFRESH_SECRET: ${JWT_REFRESH_SECRET}
      AWS_ACCESS_KEY_ID: ${AWS_ACCESS_KEY_ID}
      AWS_SECRET_ACCESS_KEY: ${AWS_SECRET_ACCESS_KEY}
      AWS_S3_BUCKET: ${AWS_S3_BUCKET}
      AWS_REGION: ${AWS_REGION}
    depends_on:
      postgres:
        condition: service_healthy
      redis:
        condition: service_healthy
    healthcheck:
      test: ["CMD", "wget", "--no-verbose", "--tries=1", "--spider", "http://localhost:3000/health"]
      interval: 30s
      timeout: 10s
      retries: 3
    restart: unless-stopped
    networks:
      - pms-network

  # Frontend (React + Nginx)
  frontend:
    build:
      context: ./frontend
      dockerfile: Dockerfile
      args:
        VITE_API_URL: ${VITE_API_URL}
        VITE_SOCKET_URL: ${VITE_SOCKET_URL}
    container_name: pms-frontend
    restart: unless-stopped
    networks:
      - pms-network

  # Nginx Reverse Proxy
  nginx:
    image: nginx:alpine
    container_name: pms-nginx
    ports:
      - "${APP_PORT:-80}:80"
      - "${APP_SSL_PORT:-443}:443"
    volumes:
      - ./nginx/nginx.conf:/etc/nginx/nginx.conf:ro
      - ./nginx/ssl:/etc/nginx/ssl:ro  # SSL certificates
    depends_on:
      - backend
      - frontend
    healthcheck:
      test: ["CMD", "wget", "--no-verbose", "--tries=1", "--spider", "http://localhost/health"]
      interval: 30s
      timeout: 10s
      retries: 3
    restart: unless-stopped
    networks:
      - pms-network

volumes:
  postgres_data:
    driver: local
  redis_data:
    driver: local

networks:
  pms-network:
    driver: bridge
```

### Environment Template (`.env.production.example`):
```env
# Application
APP_PORT=80
APP_SSL_PORT=443
NODE_ENV=production

# Database
DB_NAME=pms_production
DB_USERNAME=pms_user
DB_PASSWORD=<CHANGE_ME>
DB_PORT=5432

# Redis
REDIS_PASSWORD=<CHANGE_ME>

# JWT
JWT_SECRET=<CHANGE_ME_GENERATE_RANDOM_64_CHARS>
JWT_REFRESH_SECRET=<CHANGE_ME_GENERATE_RANDOM_64_CHARS>

# AWS S3
AWS_ACCESS_KEY_ID=<YOUR_AWS_KEY>
AWS_SECRET_ACCESS_KEY=<YOUR_AWS_SECRET>
AWS_S3_BUCKET=<YOUR_BUCKET_NAME>
AWS_REGION=ap-southeast-1

# Frontend
VITE_API_URL=https://your-domain.com/api
VITE_SOCKET_URL=https://your-domain.com
```

### Deployment Commands:
```bash
# Build and start all services
docker-compose -f docker-compose.prod.yml up -d --build

# View logs
docker-compose -f docker-compose.prod.yml logs -f

# Run database migrations
docker-compose -f docker-compose.prod.yml exec backend npm run migration:run

# Stop all services
docker-compose -f docker-compose.prod.yml down

# Stop and remove volumes (CAUTION: data loss!)
docker-compose -f docker-compose.prod.yml down -v
```

---

## API Endpoints

None - infrastructure ticket.

---

## Database Changes

No schema changes - deployment configuration.

---

## Files to Create/Modify

### Create new:
- `docker-compose.prod.yml` - Production Docker Compose
- `.env.production.example` - Environment variable template
- `scripts/deploy.sh` - Deploy helper script (optional)
- `scripts/backup-db.sh` - Database backup script (optional)

### Edit:
- `.gitignore` - Add `.env.production` (no commit secrets)
- `nginx/nginx.conf` - Fine-tune if needed

---

## Testing Requirements

### Deployment Tests:
- [ ] `docker-compose config` validates successfully
- [ ] `docker-compose up` starts all services
- [ ] PostgreSQL healthy and accepts connections
- [ ] Redis healthy and accepts connections
- [ ] Backend connects to PostgreSQL and Redis
- [ ] Frontend accessible qua Nginx port 80
- [ ] API requests route to backend via Nginx
- [ ] WebSocket connection works qua Nginx
- [ ] Data persists after docker-compose restart
- [ ] Graceful shutdown (docker-compose down)
- [ ] Health check endpoints return 200
