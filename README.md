# Project Management System

Project Management System is a Jira-style monorepo with a NestJS API in `apps/api`, a React frontend in `apps/web`, and shared cross-app packages under `packages/`.

## Tech stack

- `apps/api`: NestJS, TypeORM, PostgreSQL, Redis, Swagger
- `apps/web`: React, Vite, Ant Design, React Query, Zustand
- Shared packages: `@pms/config`, `@pms/contracts`, `@pms/utils`
- Infrastructure: Docker Compose, Nginx, GitHub Actions

## Getting started

1. Copy `.env.example` to `.env`
2. Start infrastructure:

```bash
docker compose up -d
```

3. Install workspace dependencies:

```bash
npm install
```

4. Start both API and Web together:

```bash
npm start
```

Default local URLs:

- Web: `http://localhost:5173`
- API: `http://localhost:3001/api/v1`
- Swagger: `http://localhost:3001/api/docs`

## Project structure

```text
apps/
  api/        NestJS backend
  web/        React frontend
packages/
  config/     Shared config constants and env keys
  contracts/  Shared contracts for API and realtime payloads
  utils/      Shared framework-agnostic helpers
infra/
  nginx/      Nginx config for containerized web serving
```

## Docker services

Development compose provisions:

- PostgreSQL on `localhost:5432`
- Redis on `localhost:6379`

Use `docker compose down -v` to reset development volumes.
