# Deployment Guide - Project Management System (Jira Clone)

> Instructions for deploying the system from development to production, including Docker setup, environment variables, CI/CD pipeline, and production checklist.

---

## 1. Local Development Setup

### 1.1 Prerequisites

| Tools | Version | Purpose |
|---|---|---|
| **Node.js** | 20.x LTS | Runtime for frontend & backend |
| **npm** or **pnpm** | Latest | Package manager |
| **Docker** | 24.x+ | Containerization |
| **Docker Compose** | 2.x+ | Multi-container orchestration |
| **Git** | 2.x+ | Version control |
| **AWS CLI** (optional) | 2.x | S3 configuration |

### 1.2 Clone & Install

```bash
# Clone repository
git clone https://github.com/your-org/project-management-system.git
cd project-management-system

# Install backend dependencies
cd backend
npm install

# Install frontend dependencies
cd ../frontend
npm install
```

### 1.3 Environment Configuration

```bash
# Copy env template
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env

# Edit .env files with your configuration
# See Section 4 for full variable list
```

### 1.4 Start Development (Docker Compose)

```bash
# Start all services (from project root)
docker-compose up -d

# Or start only infrastructure (DB + Redis)
docker-compose up -d postgres redis

# Then run frontend & backend locally (for hot-reload)
cd backend && npm run start:dev
cd frontend && npm run dev
```

### 1.5 Database Setup

```bash
# Run migrations
cd backend
npm run migration:run

# Seed development data (optional)
npm run seed
```

### 1.6 Verify Setup

| Service | URL | Expected |
|---|---|---|
| Frontend | http://localhost:3000 | React app |
| Backend API | http://localhost:3001/api | JSON response |
| API Docs (Swagger) | http://localhost:3001/api/docs | Swagger UI |
| PostgreSQL | localhost:5432 | Database connection |
| Redis | localhost:6379 | Redis connection |

---

## 2. Docker Services

### 2.1 Architecture Overview

```mermaid
graph TB
    subgraph DockerCompose["Docker Compose Network"]
        Nginx["nginx<br/>(Reverse Proxy)<br/>:80 / :443"]
        Frontend["frontend<br/>(React + Nginx)<br/>:3000"]
        Backend["backend<br/>(NestJS)<br/>:3001"]
        Postgres["postgres<br/>(PostgreSQL 16)<br/>:5432"]
        Redis["redis<br/>(Redis 7)<br/>:6379"]
    end

    Client["Browser"] --> Nginx
    Nginx -->|"/ (static files)"| Frontend
    Nginx -->|"/api/* (proxy)"| Backend
    Nginx -->|"/socket.io/* (ws proxy)"| Backend
    Backend --> Postgres
    Backend --> Redis

    style Nginx fill:#4CAF50,color:#fff
    style Frontend fill:#61DAFB,color:#000
    style Backend fill:#E0234E,color:#fff
    style Postgres fill:#336791,color:#fff
    style Redis fill:#DC382D,color:#fff
```

### 2.2 Service Descriptions

#### `frontend` - React SPA (served by Nginx)

```dockerfile
# frontend/Dockerfile
# Stage 1: Build
FROM node:20-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

# Stage 2: Serve with Nginx
FROM nginx:alpine
COPY --from=builder /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 3000
CMD ["nginx", "-g", "daemon off;"]
```

```nginx
# frontend/nginx.conf
server {
    listen 3000;
    root /usr/share/nginx/html;
    index index.html;

    # SPA routing - all routes -> index.html
    location / {
        try_files $uri $uri/ /index.html;
    }

    # Cache static assets
    location ~* \.(js|css|png|jpg|jpeg|gif|ico|svg|woff|woff2)$ {
        expires 1y;
        add_header Cache-Control "public, immutable";
    }

    # Gzip compression
    gzip on;
    gzip_types text/plain text/css application/json application/javascript text/xml;
    gzip_min_length 1000;
}
```

#### `backend` - NestJS API

```dockerfile
# backend/Dockerfile
# Stage 1: Build
FROM node:20-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

# Stage 2: Production
FROM node:20-alpine
WORKDIR /app
COPY --from=builder /app/package*.json ./
RUN npm ci --only=production
COPY --from=builder /app/dist ./dist

# Health check
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://localhost:3001/api/health || exit 1

EXPOSE 3001
CMD ["node", "dist/main.js"]
```

#### `postgres` - PostgreSQL Database

Use official PostgreSQL image with volume for data persistence.

#### `redis` - Redis Cache & Pub/Sub

Use official Redis image for caching, refresh token storage, and Socket.IO adapter.

#### `nginx` - Reverse Proxy

```nginx
# nginx/nginx.conf
upstream frontend {
    server frontend:3000;
}

upstream backend {
    server backend:3001;
}

server {
    listen 80;
    server_name localhost;

    # Frontend (React SPA)
    location / {
        proxy_pass http://frontend;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }

    # Backend API
    location /api/ {
        proxy_pass http://backend/;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;

        # Increase timeouts for file operations
        proxy_read_timeout 120s;
        proxy_connect_timeout 10s;
        client_max_body_size 30M;
    }

    # Socket.IO WebSocket
    location /socket.io/ {
        proxy_pass http://backend/socket.io/;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_read_timeout 86400s;  # Keep WebSocket alive
    }
}
```

---

## 3. Docker Compose Configuration

### Development (`docker-compose.yml`)

```yaml
version: '3.8'

services:
  # ─── PostgreSQL ─────────────────────────────────────
  postgres:
    image: postgres:16-alpine
    container_name: pms-postgres
    restart: unless-stopped
    environment:
      POSTGRES_DB: ${DB_DATABASE:-project_management}
      POSTGRES_USER: ${DB_USERNAME:-postgres}
      POSTGRES_PASSWORD: ${DB_PASSWORD:-postgres}
    ports:
      - "${DB_PORT:-5432}:5432"
    volumes:
      - postgres_data:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U postgres"]
      interval: 10s
      timeout: 5s
      retries: 5

  # ─── Redis ──────────────────────────────────────────
  redis:
    image: redis:7-alpine
    container_name: pms-redis
    restart: unless-stopped
    ports:
      - "${REDIS_PORT:-6379}:6379"
    volumes:
      - redis_data:/data
    healthcheck:
      test: ["CMD", "redis-cli", "ping"]
      interval: 10s
      timeout: 5s
      retries: 5

  # ─── Backend (NestJS) ──────────────────────────────
  backend:
    build:
      context: ./backend
      dockerfile: Dockerfile
    container_name: pms-backend
    restart: unless-stopped
    env_file:
      - ./backend/.env
    environment:
      DB_HOST: postgres
      REDIS_HOST: redis
    ports:
      - "3001:3001"
    depends_on:
      postgres:
        condition: service_healthy
      redis:
        condition: service_healthy
    volumes:
      - ./backend/src:/app/src  # Hot-reload in dev
    command: npm run start:dev

  # ─── Frontend (React) ──────────────────────────────
  frontend:
    build:
      context: ./frontend
      dockerfile: Dockerfile
    container_name: pms-frontend
    restart: unless-stopped
    ports:
      - "3000:3000"
    depends_on:
      - backend

  # ─── Nginx (Reverse Proxy) ─────────────────────────
  nginx:
    image: nginx:alpine
    container_name: pms-nginx
    restart: unless-stopped
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./nginx/nginx.conf:/etc/nginx/conf.d/default.conf
      - ./nginx/ssl:/etc/nginx/ssl  # SSL certificates (prod)
    depends_on:
      - frontend
      - backend

volumes:
  postgres_data:
  redis_data:
```

### Production (`docker-compose.prod.yml`)

```yaml
version: '3.8'

services:
  postgres:
    image: postgres:16-alpine
    restart: always
    environment:
      POSTGRES_DB: ${DB_DATABASE}
      POSTGRES_USER: ${DB_USERNAME}
      POSTGRES_PASSWORD: ${DB_PASSWORD}
    volumes:
      - postgres_data:/var/lib/postgresql/data
    # No exposed ports in production
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U ${DB_USERNAME}"]
      interval: 30s
      timeout: 10s
      retries: 5

  redis:
    image: redis:7-alpine
    restart: always
    command: redis-server --requirepass ${REDIS_PASSWORD}
    volumes:
      - redis_data:/data
    healthcheck:
      test: ["CMD", "redis-cli", "-a", "${REDIS_PASSWORD}", "ping"]
      interval: 30s
      timeout: 10s
      retries: 5

  backend:
    build:
      context: ./backend
      dockerfile: Dockerfile
    restart: always
    env_file:
      - ./backend/.env.production
    environment:
      NODE_ENV: production
      DB_HOST: postgres
      REDIS_HOST: redis
    depends_on:
      postgres:
        condition: service_healthy
      redis:
        condition: service_healthy
    # Run migrations before starting
    command: >
      sh -c "npm run migration:run && node dist/main.js"

  frontend:
    build:
      context: ./frontend
      dockerfile: Dockerfile
      args:
        VITE_API_URL: ${VITE_API_URL}
        VITE_SOCKET_URL: ${VITE_SOCKET_URL}
    restart: always

  nginx:
    image: nginx:alpine
    restart: always
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./nginx/nginx.prod.conf:/etc/nginx/conf.d/default.conf
      - ./nginx/ssl:/etc/nginx/ssl
      - certbot_data:/var/www/certbot
    depends_on:
      - frontend
      - backend

volumes:
  postgres_data:
  redis_data:
  certbot_data:
```

---

## 4. Environment Variables

### Backend `.env.example`

```bash
# ─── Application ──────────────────────────────────────
NODE_ENV=development
APP_PORT=3001
APP_URL=http://localhost:3001
FRONTEND_URL=http://localhost:3000

# ─── Database (PostgreSQL) ────────────────────────────
DB_HOST=localhost
DB_PORT=5432
DB_USERNAME=postgres
DB_PASSWORD=postgres
DB_DATABASE=project_management

# ─── Redis ────────────────────────────────────────────
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_PASSWORD=
REDIS_URL=redis://localhost:6379

# ─── JWT ──────────────────────────────────────────────
JWT_SECRET=your-jwt-secret-key-change-in-production
JWT_EXPIRES_IN=15m
JWT_REFRESH_SECRET=your-jwt-refresh-secret-change-in-production
JWT_REFRESH_EXPIRES_IN=7d

# ─── AWS S3 ──────────────────────────────────────────
AWS_REGION=ap-southeast-1
AWS_ACCESS_KEY_ID=your-access-key
AWS_SECRET_ACCESS_KEY=your-secret-key
AWS_S3_BUCKET=project-mgmt-attachments

# ─── File Upload ─────────────────────────────────────
MAX_FILE_SIZE=26214400  # 25MB in bytes
PRESIGN_EXPIRY=900      # 15 minutes

# ─── CORS ─────────────────────────────────────────────
CORS_ORIGINS=http://localhost:3000

# ─── Logging ─────────────────────────────────────────
LOG_LEVEL=debug
```

### Frontend `.env.example`

```bash
# ─── API ─────────────────────────────────────────────
VITE_API_URL=http://localhost:3001/api
VITE_SOCKET_URL=http://localhost:3001

# ─── App ─────────────────────────────────────────────
VITE_APP_NAME=Project Management System
VITE_APP_VERSION=1.0.0
```

### Variable Descriptions

| Variable | Description | Required | Default |
|---|---|---|---|
| `NODE_ENV` | Environment mode | [yes] | `development` |
| `APP_PORT` | Backend server port | [yes] | `3001` |
| `DB_HOST` | PostgreSQL host | [yes] | `localhost` |
| `DB_PORT` | PostgreSQL port | [yes] | `5432` |
| `DB_USERNAME` | Database username | [yes] | `postgres` |
| `DB_PASSWORD` | Database password | [yes] | `postgres` |
| `DB_DATABASE` | Database name | [yes] | `project_management` |
| `REDIS_HOST` | Redis host | [yes] | `localhost` |
| `REDIS_PORT` | Redis port | [yes] | `6379` |
| `REDIS_PASSWORD` | Redis password (production) | [no] | - |
| `JWT_SECRET` | Access token signing secret | [yes] | - |
| `JWT_REFRESH_SECRET` | Refresh token signing secret | [yes] | - |
| `AWS_REGION` | AWS region for S3 | [yes] | `ap-southeast-1` |
| `AWS_ACCESS_KEY_ID` | AWS IAM access key | [yes] | - |
| `AWS_SECRET_ACCESS_KEY` | AWS IAM secret key | [yes] | - |
| `AWS_S3_BUCKET` | S3 bucket name | [yes] | - |
| `FRONTEND_URL` | Frontend URL (CORS) | [yes] | `http://localhost:3000` |

> [!CAUTION]
> **NEVER** commit `.env` file to Git. Always add `.env` to `.gitignore`.
> Use `.env.example` as template and create separate `.env` for each environment.

---

## 5. Production Deployment Checklist

### Pre-deployment

- [ ] **SSL/TLS Certificate** - Setup Let's Encrypt or commercial SSL
- [ ] **Domain name** - Configure DNS records (A record -> server IP)
- [ ] **Environment variables** - Set all production values (strong secrets)
- [ ] **Database migrations** - Run `npm run migration:run`
- [ ] **S3 bucket** - Create bucket + configure CORS + IAM policy
- [ ] **Redis password** - Set strong password for production Redis

### Security

- [ ] **JWT secrets** - Generate strong random secrets (`openssl rand -base64 64`)
- [ ] **Database password** - Strong password, not default
- [ ] **Redis password** - `requirepass` enabled
- [ ] **CORS origins** - Only allow production domain
- [ ] **Helmet headers** - Enabled in NestJS
- [ ] **Rate limiting** - Enabled on auth endpoints
- [ ] **HTTPS enforced** - Redirect HTTP -> HTTPS
- [ ] **No exposed ports** - Only nginx 80/443 exposed
- [ ] **.env not committed** - Verify `.gitignore`

### Performance

- [ ] **Node.js production mode** - `NODE_ENV=production`
- [ ] **Frontend build optimized** - `npm run build` (minified, tree-shaken)
- [ ] **Gzip/Brotli compression** - Enabled in Nginx
- [ ] **Static asset caching** - Long cache headers for JS/CSS/images
- [ ] **Database connection pooling** - Configured in TypeORM
- [ ] **Redis connection pooling** - Configured
- [ ] **Docker multi-stage builds** - Smaller production images

### Monitoring

- [ ] **Health check endpoint** - `GET /api/health`
- [ ] **Docker health checks** - Configured for all services
- [ ] **Logging** - Structured JSON logs
- [ ] **Error tracking** - Sentry or similar
- [ ] **Uptime monitoring** - UptimeRobot or similar

### Health Check Endpoint

```typescript
// src/modules/health/health.controller.ts
import { Controller, Get } from '@nestjs/common';
import {
  HealthCheck,
  HealthCheckService,
  TypeOrmHealthIndicator,
} from '@nestjs/terminus';

@Controller('health')
export class HealthController {
  constructor(
    private health: HealthCheckService,
    private db: TypeOrmHealthIndicator,
  ) {}

  @Get()
  @HealthCheck()
  check() {
    return this.health.check([
      () => this.db.pingCheck('database'),
      // Add redis health check
    ]);
  }
}
```

---

## 6. CI/CD Pipeline (GitHub Actions)

### Pipeline Overview

```mermaid
graph LR
    Push["Push to<br/>main/PR"] --> Lint["🔍 Lint<br/>(ESLint)"]
    Lint --> Test["🧪 Test<br/>(Jest)"]
    Test --> Build["🔨 Build<br/>(Docker)"]
    Build --> Deploy["🚀 Deploy<br/>(Docker Compose)"]
    
    Lint -->|"[no] Fail"| Stop1["Stop"]
    Test -->|"[no] Fail"| Stop2["Stop"]
    Build -->|"[no] Fail"| Stop3["Stop"]
```

### GitHub Actions Workflow

```yaml
# .github/workflows/ci-cd.yml
name: CI/CD Pipeline

on:
  push:
    branches: [main, develop]
  pull_request:
    branches: [main]

env:
  NODE_VERSION: '20'
  DOCKER_REGISTRY: ghcr.io
  IMAGE_NAME: ${{ github.repository }}

jobs:
  # ─── Lint ──────────────────────────────────────────
  lint:
    name: 🔍 Lint
    runs-on: ubuntu-latest
    strategy:
      matrix:
        project: [frontend, backend]
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: ${{ env.NODE_VERSION }}
          cache: 'npm'
          cache-dependency-path: ${{ matrix.project }}/package-lock.json

      - name: Install dependencies
        run: cd ${{ matrix.project }} && npm ci

      - name: Run ESLint
        run: cd ${{ matrix.project }} && npm run lint

      - name: Check TypeScript
        run: cd ${{ matrix.project }} && npx tsc --noEmit

  # ─── Test ──────────────────────────────────────────
  test:
    name: 🧪 Test
    needs: lint
    runs-on: ubuntu-latest
    services:
      postgres:
        image: postgres:16-alpine
        env:
          POSTGRES_DB: test_db
          POSTGRES_USER: test_user
          POSTGRES_PASSWORD: test_password
        ports:
          - 5432:5432
        options: >-
          --health-cmd pg_isready
          --health-interval 10s
          --health-timeout 5s
          --health-retries 5
      redis:
        image: redis:7-alpine
        ports:
          - 6379:6379
        options: >-
          --health-cmd "redis-cli ping"
          --health-interval 10s
          --health-timeout 5s
          --health-retries 5

    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: ${{ env.NODE_VERSION }}

      - name: Install backend dependencies
        run: cd backend && npm ci

      - name: Run backend tests
        run: cd backend && npm run test -- --coverage
        env:
          DB_HOST: localhost
          DB_PORT: 5432
          DB_USERNAME: test_user
          DB_PASSWORD: test_password
          DB_DATABASE: test_db
          REDIS_HOST: localhost
          REDIS_PORT: 6379
          JWT_SECRET: test-secret
          JWT_REFRESH_SECRET: test-refresh-secret

      - name: Upload coverage
        uses: codecov/codecov-action@v3
        with:
          files: backend/coverage/lcov.info

  # ─── Build ─────────────────────────────────────────
  build:
    name: 🔨 Build Docker Images
    needs: test
    runs-on: ubuntu-latest
    if: github.ref == 'refs/heads/main'
    permissions:
      contents: read
      packages: write

    steps:
      - uses: actions/checkout@v4

      - name: Login to Container Registry
        uses: docker/login-action@v3
        with:
          registry: ${{ env.DOCKER_REGISTRY }}
          username: ${{ github.actor }}
          password: ${{ secrets.GITHUB_TOKEN }}

      - name: Build and push backend
        uses: docker/build-push-action@v5
        with:
          context: ./backend
          push: true
          tags: |
            ${{ env.DOCKER_REGISTRY }}/${{ env.IMAGE_NAME }}/backend:latest
            ${{ env.DOCKER_REGISTRY }}/${{ env.IMAGE_NAME }}/backend:${{ github.sha }}

      - name: Build and push frontend
        uses: docker/build-push-action@v5
        with:
          context: ./frontend
          push: true
          tags: |
            ${{ env.DOCKER_REGISTRY }}/${{ env.IMAGE_NAME }}/frontend:latest
            ${{ env.DOCKER_REGISTRY }}/${{ env.IMAGE_NAME }}/frontend:${{ github.sha }}
          build-args: |
            VITE_API_URL=${{ secrets.VITE_API_URL }}
            VITE_SOCKET_URL=${{ secrets.VITE_SOCKET_URL }}

  # ─── Deploy ────────────────────────────────────────
  deploy:
    name: 🚀 Deploy to Production
    needs: build
    runs-on: ubuntu-latest
    if: github.ref == 'refs/heads/main'
    environment: production

    steps:
      - name: Deploy to server via SSH
        uses: appleboy/ssh-action@master
        with:
          host: ${{ secrets.DEPLOY_HOST }}
          username: ${{ secrets.DEPLOY_USER }}
          key: ${{ secrets.DEPLOY_SSH_KEY }}
          script: |
            cd /opt/project-management-system
            git pull origin main
            docker-compose -f docker-compose.prod.yml pull
            docker-compose -f docker-compose.prod.yml up -d
            docker-compose -f docker-compose.prod.yml exec -T backend npm run migration:run
            echo "[yes] Deployment complete!"
```

---

## 7. Monitoring & Logging

### 7.1 Structured Logging

```typescript
// src/common/interceptors/logging.interceptor.ts
import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
  Logger,
} from '@nestjs/common';
import { Observable, tap } from 'rxjs';

@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  private readonly logger = new Logger('HTTP');

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const request = context.switchToHttp().getRequest();
    const { method, url, ip } = request;
    const userAgent = request.get('user-agent') || '';
    const userId = request.user?.userId || 'anonymous';

    const now = Date.now();

    return next.handle().pipe(
      tap(() => {
        const response = context.switchToHttp().getResponse();
        const { statusCode } = response;
        const duration = Date.now() - now;

        this.logger.log(
          JSON.stringify({
            method,
            url,
            statusCode,
            duration: `${duration}ms`,
            userId,
            ip,
            userAgent,
          }),
        );
      }),
    );
  }
}
```

### 7.2 Docker Logging

```yaml
# docker-compose.yml - logging configuration
services:
  backend:
    logging:
      driver: json-file
      options:
        max-size: "10m"
        max-file: "3"
```

### 7.3 Monitoring Stack (Optional)

For advanced production, it is possible to integrate:

| Tools | Purpose |
|---|---|
| **Prometheus** | Metrics collection |
| **Grafana** | Dashboard & visualization |
| **Sentry** | Error tracking & alerting |
| **UptimeRobot** | External uptime monitoring |
| **ELK Stack** | Centralized logging (Elasticsearch + Logstash + Kibana) |

---

## 8. Common Commands Reference

### Docker

```bash
# Start all services
docker-compose up -d

# Start specific service
docker-compose up -d postgres redis

# View logs
docker-compose logs -f backend
docker-compose logs -f --tail=100 nginx

# Rebuild specific service
docker-compose build --no-cache backend

# Stop all services
docker-compose down

# Stop and remove volumes ([warning] data loss)
docker-compose down -v

# Exec into container
docker-compose exec backend sh
docker-compose exec postgres psql -U postgres -d project_management
```

### Database

```bash
# Run migrations
cd backend && npm run migration:run

# Revert last migration
cd backend && npm run migration:revert

# Generate migration from entity changes
cd backend && npm run migration:generate -- src/database/migrations/MigrationName

# Create empty migration
cd backend && npm run migration:create -- src/database/migrations/MigrationName

# Seed data
cd backend && npm run seed

# Connect to PostgreSQL directly
docker-compose exec postgres psql -U postgres -d project_management
```

### Development

```bash
# Backend: development mode (hot-reload)
cd backend && npm run start:dev

# Frontend: development mode (hot-reload)
cd frontend && npm run dev

# Run tests
cd backend && npm run test
cd backend && npm run test:cov     # with coverage
cd backend && npm run test:e2e     # e2e tests

# Lint
cd backend && npm run lint
cd frontend && npm run lint
```
