# TICKET-075: Setup Production CI/CD Pipeline

| Field              | Value                                      |
|--------------------|--------------------------------------------|
| **Ticket ID**      | TICKET-075                                 |
| **Phase**          | Phase 5 - Jira-like Features (Deployment)  |
| **Module**         | Infrastructure / CI/CD                     |
| **Priority**       | High                                       |
| **Estimated Effort** | 5 Story Points                           |
| **Dependencies**   | TICKET-074 (Production Docker Compose)     |

---

## Description

Setup GitHub Actions workflow for production CI/CD pipeline. Automated pipeline: lint -> test -> build Docker images -> push to registry -> deploy to server -> run database migrations -> verify health checks. Includes rollback strategy.

### Main mission:
1. Create a GitHub Actions workflow for production deployment
2. Pipeline stages: lint -> test -> build -> push -> deploy -> migrate -> verify
3. Build and push Docker images to container registry (DockerHub or GitHub Container Registry)
4. Deploy to server (SSH or cloud provider)
5. Database migration step
6. Health check verification after deploy
7. Rollback strategy if deployment fails

---

## Acceptance Criteria

- [ ] GitHub Actions workflow triggers on push to `main` branch (or manual dispatch)
- [ ] **Lint stage**: ESLint for both frontend and backend
- [ ] **Test stage**: Run unit tests for backend, fail pipeline if tests fail
- [ ] **Build stage**: Build Docker images for frontend and backend
- [ ] **Push stage**: Push images to container registry with proper tags (commit SHA + latest)
- [ ] **Deploy stage**: SSH to server, pull images, restart services
- [ ] **Migrate stage**: Run TypeORM migrations after the backend starts
- [ ] **Health check**: Verify all services are healthy after deployment
- [ ] **Rollback**: If health check fails -> rollback to previous images
- [ ] Secrets management: JWT_SECRET, DB_PASSWORD, etc. stored in GitHub Secrets
- [ ] Workflow has caching for npm dependencies (faster builds)
- [ ] Notification: send Slack/Discord notification on deploy success/failure (optional)
- [ ] Manual approval step before production deployment (optional)
- [ ] Workflow time < 10 minutes

---

## Technical Notes

### GitHub Actions Workflow:
```yaml
name: Production CI/CD

on:
  push:
    branches: [main]
  workflow_dispatch:

env:
  REGISTRY: ghcr.io
  IMAGE_PREFIX: ${{ github.repository }}

jobs:
  # ==================
  # Stage 1: Lint & Test
  # ==================
  lint-and-test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      
      - name: Setup Node.js
        uses: actions/setup-node@v4
        with:
          node-version: '20'
          cache: 'npm'

      # Backend
      - name: Install backend dependencies
        run: cd backend && npm ci
      
      - name: Lint backend
        run: cd backend && npm run lint

      - name: Test backend
        run: cd backend && npm run test -- --coverage
        env:
          # Test env vars
          DB_HOST: localhost
          NODE_ENV: test

      # Frontend
      - name: Install frontend dependencies
        run: cd frontend && npm ci

      - name: Lint frontend
        run: cd frontend && npm run lint

      - name: Test frontend
        run: cd frontend && npm run test -- --coverage

  # ==================
  # Stage 2: Build & Push Docker Images
  # ==================
  build-and-push:
    needs: lint-and-test
    runs-on: ubuntu-latest
    permissions:
      contents: read
      packages: write
    steps:
      - uses: actions/checkout@v4

      - name: Login to Container Registry
        uses: docker/login-action@v3
        with:
          registry: ${{ env.REGISTRY }}
          username: ${{ github.actor }}
          password: ${{ secrets.GITHUB_TOKEN }}

      - name: Build and push backend image
        uses: docker/build-push-action@v5
        with:
          context: ./backend
          push: true
          tags: |
            ${{ env.REGISTRY }}/${{ env.IMAGE_PREFIX }}/backend:${{ github.sha }}
            ${{ env.REGISTRY }}/${{ env.IMAGE_PREFIX }}/backend:latest

      - name: Build and push frontend image
        uses: docker/build-push-action@v5
        with:
          context: ./frontend
          push: true
          build-args: |
            VITE_API_URL=${{ secrets.VITE_API_URL }}
            VITE_SOCKET_URL=${{ secrets.VITE_SOCKET_URL }}
          tags: |
            ${{ env.REGISTRY }}/${{ env.IMAGE_PREFIX }}/frontend:${{ github.sha }}
            ${{ env.REGISTRY }}/${{ env.IMAGE_PREFIX }}/frontend:latest

  # ==================
  # Stage 3: Deploy
  # ==================
  deploy:
    needs: build-and-push
    runs-on: ubuntu-latest
    environment: production  # Requires manual approval
    steps:
      - uses: actions/checkout@v4

      - name: Deploy to server
        uses: appleboy/ssh-action@v1
        with:
          host: ${{ secrets.SERVER_HOST }}
          username: ${{ secrets.SERVER_USER }}
          key: ${{ secrets.SERVER_SSH_KEY }}
          script: |
            cd /opt/pms
            
            # Save current image tags for rollback
            docker-compose -f docker-compose.prod.yml ps --format json > /tmp/pms-rollback-state.json
            
            # Pull latest images
            docker-compose -f docker-compose.prod.yml pull
            
            # Restart services with new images
            docker-compose -f docker-compose.prod.yml up -d --no-build
            
            # Wait for services to start
            sleep 10
            
            # Run database migrations
            docker-compose -f docker-compose.prod.yml exec -T backend npm run migration:run
            
            # Health check
            for i in {1..5}; do
              if curl -sf http://localhost/health > /dev/null; then
                echo "Health check passed!"
                exit 0
              fi
              echo "Health check attempt $i failed, retrying in 10s..."
              sleep 10
            done
            
            # Rollback if health check fails
            echo "Health check failed! Rolling back..."
            docker-compose -f docker-compose.prod.yml down
            docker tag ${{ env.REGISTRY }}/${{ env.IMAGE_PREFIX }}/backend:previous \
                       ${{ env.REGISTRY }}/${{ env.IMAGE_PREFIX }}/backend:latest
            docker tag ${{ env.REGISTRY }}/${{ env.IMAGE_PREFIX }}/frontend:previous \
                       ${{ env.REGISTRY }}/${{ env.IMAGE_PREFIX }}/frontend:latest
            docker-compose -f docker-compose.prod.yml up -d --no-build
            exit 1

      - name: Verify deployment
        run: |
          sleep 15
          curl -sf https://${{ secrets.SERVER_HOST }}/health || exit 1
          echo "Deployment verified successfully!"

  # ==================
  # Notification
  # ==================
  notify:
    needs: deploy
    runs-on: ubuntu-latest
    if: always()
    steps:
      - name: Notify on success
        if: ${{ needs.deploy.result == 'success' }}
        run: echo "[yes] Deployment successful!"
        # Optional: Send Slack/Discord notification

      - name: Notify on failure
        if: ${{ needs.deploy.result == 'failure' }}
        run: echo "[no] Deployment failed!"
        # Optional: Send Slack/Discord notification
```

### Rollback Strategy:
1. Before deploy: current images tag is `previous`
2. Deploy new images
3. Run health checks (5 attempts, 10s interval)
4. If fail: rollback to `previous` images
5. Manual rollback: `docker-compose -f docker-compose.prod.yml down && docker tag ...:previous ...:latest && docker-compose up -d`

### GitHub Essential Secrets:
| Secret | Description |
|--------|-------------|
| `SERVER_HOST` | Production server IP/domain |
| `SERVER_USER` | SSH username |
| `SERVER_SSH_KEY` | SSH private key |
| `VITE_API_URL` | Frontend API URL |
| `VITE_SOCKET_URL` | Frontend Socket URL |
| `DB_PASSWORD` | Database password |
| `JWT_SECRET` | JWT secret key |
| `JWT_REFRESH_SECRET` | JWT refresh secret |

### Caching:
```yaml
- uses: actions/cache@v3
  with:
    path: |
      backend/node_modules
      frontend/node_modules
    key: ${{ runner.os }}-node-${{ hashFiles('**/package-lock.json') }}
```

---

## API Endpoints

Need to ensure the backend has a health check endpoint:
```typescript
@Get('health')
healthCheck() {
  return { status: 'ok', timestamp: new Date().toISOString() };
}
```

---

## Database Changes

Migration will be run automatically in the deploy step.

---

## Files to Create/Modify

### Create new:
- `.github/workflows/production-deploy.yml` - Main CI/CD workflow
- `.github/workflows/pr-checks.yml` - PR lint + test workflow (optional)
- `scripts/rollback.sh` - Manual rollback script
- `scripts/health-check.sh` - Health check script

### Edit:
- `backend/src/app.controller.ts` - Ensure `/health` endpoint exists
- `README.md` - Add deployment documentation

---

## Testing Requirements

### Pipeline Tests:
- [ ] Workflow triggers on push to main
- [ ] Lint stage catches errors
- [ ] Test stage runs and reports coverage
- [ ] Docker images build successfully
- [ ] Images pushed to registry with correct tags
- [ ] SSH deployment connects and runs commands
- [ ] Database migration ran successfully
- [ ] Health check verification works
- [ ] Rollback triggers when health check fails
- [ ] Manual dispatch works (workflow_dispatch)
- [ ] Total pipeline time < 10 minutes

### Manual Tests:
- [ ] Test rollback procedure manually
- [ ] Test deployment with database migration changes
- [ ] Verify zero-downtime deployment (or minimal downtime)
