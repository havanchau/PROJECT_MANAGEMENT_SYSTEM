# TICKET-073: Create Production Dockerfiles

| Field              | Value                                      |
|--------------------|--------------------------------------------|
| **Ticket ID**      | TICKET-073                                 |
| **Phase**          | Phase 5 - Jira-like Features (Deployment)  |
| **Module**         | Infrastructure / Docker                    |
| **Priority**       | High                                       |
| **Estimated Effort** | 3 Story Points                           |
| **Dependencies** | None |

---

## Description

Create production-ready Dockerfiles for the frontend and backend, along with Nginx configuration for the reverse proxy. Use multi-stage builds to optimize image size.

### Main mission:
1. Frontend Dockerfile - multi-stage: build React app -> serve with Nginx
2. Backend Dockerfile - multi-stage: build NestJS -> run with Node.js
3. Nginx configuration - reverse proxy: `/api` -> backend, `/` -> frontend, `/socket.io` -> backend
4. `.dockerignore` files for both frontend and backend

---

## Acceptance Criteria

- [ ] Frontend Dockerfile build successful
- [ ] Frontend image serve React app qua Nginx
- [ ] Frontend image size < 50MB (multi-stage optimization)
- [ ] Backend Dockerfile build successfully
- [ ] Backend image runs NestJS app in production mode
- [ ] Backend image size < 200MB (multi-stage optimization)
- [ ] Correct Nginx config route: `/api/*` -> backend:3000, `/` -> frontend, `/socket.io` -> backend:3000 (WebSocket upgrade)
- [ ] WebSocket upgrade headers configured in Nginx
- [ ] Health check endpoints operate via Nginx
- [ ] `.dockerignore` exclude node_modules, .git, etc.
- [ ] Non-root user in Dockerfiles (security best practice)
- [ ] Build args for environment-specific configuration

---

## Technical Notes

### Frontend Dockerfile (multi-stage):
```dockerfile
# Stage 1: Build
FROM node:20-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
ARG VITE_API_URL
ARG VITE_SOCKET_URL
ENV VITE_API_URL=$VITE_API_URL
ENV VITE_SOCKET_URL=$VITE_SOCKET_URL
RUN npm run build

# Stage 2: Serve
FROM nginx:alpine
COPY --from=builder /app/dist /usr/share/nginx/html
COPY nginx/default.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
```

### Backend Dockerfile (multi-stage):
```dockerfile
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
RUN addgroup -g 1001 -S nodejs && adduser -S nestjs -u 1001
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/package*.json ./
USER nestjs
EXPOSE 3000
CMD ["node", "dist/main"]
```

### Nginx Configuration:
```nginx
upstream backend {
    server backend:3000;
}

server {
    listen 80;
    server_name _;

    # Frontend (React SPA)
    location / {
        root /usr/share/nginx/html;
        index index.html;
        try_files $uri $uri/ /index.html;
    }

    # Backend API
    location /api/ {
        proxy_pass http://backend/;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    # WebSocket (Socket.IO)
    location /socket.io/ {
        proxy_pass http://backend/socket.io/;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_read_timeout 86400;
    }

    # Health check
    location /health {
        proxy_pass http://backend/health;
    }

    # File upload size limit
    client_max_body_size 25M;

    # Gzip compression
    gzip on;
    gzip_types text/plain text/css application/json application/javascript text/xml application/xml;
    gzip_min_length 1000;
}
```

### .dockerignore:
```
node_modules
.git
.env
.env.*
dist
coverage
*.md
.vscode
.idea
```

---

## API Endpoints

None - infrastructure ticket.

---

## Database Changes

There are no database changes.

---

## Files to Create/Modify

### Create new:
- `frontend/Dockerfile` - Frontend production Dockerfile
- `frontend/.dockerignore` - Frontend Docker ignore
- `frontend/nginx/default.conf` - Nginx config (for frontend container)
- `backend/Dockerfile` - Backend production Dockerfile
- `backend/.dockerignore` - Backend Docker ignore
- `nginx/nginx.conf` - Main Nginx reverse proxy config (for private nginx container)
- `nginx/Dockerfile` - Nginx Dockerfile (if custom image is needed)

---

## Testing Requirements

### Build Tests:
- [ ] Frontend Docker image build successful
- [ ] Backend Docker image build successful
- [ ] Frontend container serve index.html
- [ ] Backend container start NestJS app
- [ ] Nginx routes /api/ requests to backend
- [ ] Nginx routes / requests to frontend
- [ ] Nginx handles WebSocket upgrade for /socket.io/
- [ ] Health check endpoint accessible qua Nginx
- [ ] File upload works (client_max_body_size)
- [ ] Gzip compression enabled
