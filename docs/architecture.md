# System Architecture - Project Management System

> The project uses an npm-workspaces monorepo with `apps/api` for the NestJS backend, `apps/web` for the React frontend, and shared packages for configuration and contracts used by both applications.

---

## 1. Architectural Overview

### Monorepo Layout

```text
PROJECT_MANAGEMENT_SYSTEM/
├── apps/
│   ├── api/                  # NestJS REST API + Socket.IO gateway
│   └── web/                  # React + TypeScript frontend
├── packages/
│   ├── config/               # Shared config constants/schemas
│   ├── contracts/            # Shared API/event TypeScript contracts
│   └── utils/                # Shared pure utilities
├── infra/                    # Docker, Nginx, Postgres, Redis configs
├── docs/
├── rules/
├── tickets/
├── docker-compose.yml
├── docker-compose.prod.yml
├── package.json
└── tsconfig.base.json
```

### Application Startup

The root workspace owns the development command. Running from the repository root should start both backend and frontend:

```bash
npm start
```

Expected behavior:

- starts `apps/api` in NestJS watch mode
- starts `apps/web` in Vite dev mode
- keeps both processes running together
- exits when either process fails

Recommended root scripts:

```json
{
  "scripts": {
    "start": "concurrently \"npm run start:dev --workspace=@pms/api\" \"npm run dev --workspace=@pms/web\"",
    "dev": "npm run start",
    "build": "npm run build --workspaces",
    "lint": "npm run lint --workspaces",
    "test": "npm run test --workspaces"
  }
}
```

---

## 2. Design Principles

| Principle | Description |
|---|---|
| **Apps are isolated** | Backend and frontend are separate apps under `apps/api` and `apps/web`. |
| **Shared config is explicit** | Cross-app config lives in `packages/config`; app-specific config stays inside each app. |
| **Contracts are shared safely** | API types and realtime event payloads live in `packages/contracts`, without React/Nest/TypeORM imports. |
| **Root starts the product** | Developers start the full local product with one command from the root. |
| **REST for writes, sockets for fanout** | Mutations use REST APIs; Socket.IO broadcasts persisted changes. |
| **Event-driven realtime** | Domain services publish events; the realtime gateway maps events to rooms. |
| **Direct upload** | Files upload directly to S3 via presigned URLs. |

---

## 3. Technology Stack

### `apps/web`

| Technology | Purpose |
|---|---|
| React + TypeScript | Frontend SPA |
| Vite | Dev server and build tool |
| Ant Design | UI components |
| React Query | Server state and cache |
| Zustand | UI/shell state |
| dnd-kit | Kanban drag and drop |
| Socket.IO Client | Realtime updates |
| Axios | HTTP client |

### `apps/api`

| Technology | Purpose |
|---|---|
| NestJS + TypeScript | REST API and Socket.IO backend |
| TypeORM | ORM and migrations |
| PostgreSQL | Primary database |
| Redis | Cache, refresh token support, Socket.IO adapter, presence |
| Passport + JWT | Authentication |
| AWS SDK v3 | S3 presigned URLs |

### Shared Packages

| Package | Purpose |
|---|---|
| `@pms/config` | Shared app constants, env names, upload limits, API/realtime config |
| `@pms/contracts` | Shared DTO-like types, API response types, realtime event names/payloads |
| `@pms/utils` | Shared pure utilities used by both apps |

---

## 4. System Diagram

```mermaid
graph TB
    subgraph Repo["Monorepo"]
        Web["apps/web<br/>React + Vite"]
        Api["apps/api<br/>NestJS API + Socket.IO"]
        Config["packages/config"]
        Contracts["packages/contracts"]
    end

    subgraph Edge["Edge"]
        Nginx["Nginx"]
    end

    subgraph Data["Data Layer"]
        Postgres["PostgreSQL"]
        Redis["Redis"]
        S3["AWS S3"]
    end

    Web --> Config
    Web --> Contracts
    Api --> Config
    Api --> Contracts

    Web -->|"REST /api"| Nginx
    Web -->|"WebSocket /socket.io"| Nginx
    Nginx --> Api

    Api --> Postgres
    Api --> Redis
    Api --> S3
```

---

## 5. Workspace Responsibilities

### `apps/api`

Owns:

- REST controllers
- business services
- authentication and authorization
- TypeORM entities and migrations
- Socket.IO gateway
- Redis adapter and presence
- S3 presigned URL generation
- backend tests

May import:

- `@pms/config`
- `@pms/contracts`
- `@pms/utils`

Must not import:

- `@pms/web`
- React/Vite/browser-only code

### `apps/web`

Owns:

- app shell and routing
- pages and feature UI
- React Query hooks
- Zustand UI stores
- Socket.IO client lifecycle
- frontend tests

May import:

- `@pms/config`
- `@pms/contracts`
- `@pms/utils`

Must not import:

- `@pms/api`
- NestJS/TypeORM/server-only code

### `packages/config`

Owns shared config definitions:

- app name/version constants
- API prefix constants
- realtime event and room prefixes
- upload size/type limits
- env var names and validation helpers

It must be browser-safe. It must not contain secrets.

### `packages/contracts`

Owns shared types:

- API response wrappers
- auth/user/project/task DTO-like interfaces
- pagination types
- realtime event names
- realtime payload types

It must be framework-agnostic.

---

## 6. Backend Runtime Flow

```mermaid
sequenceDiagram
    participant Web as apps/web
    participant Api as apps/api
    participant DB as PostgreSQL
    participant Bus as Domain Event Bus
    participant RT as Realtime Gateway
    participant Redis as Redis Adapter

    Web->>Api: PATCH /api/tasks/:id
    Api->>Api: Validate JWT + permissions
    Api->>DB: Persist task change
    Api->>Bus: Publish TaskUpdated
    Bus->>RT: Map domain event to realtime event
    RT->>Redis: Broadcast to rooms
    Redis-->>Web: task:updated
    Api-->>Web: Updated task response
```

Rules:

- REST APIs are the write boundary.
- Services publish domain events after persistence.
- Realtime gateway broadcasts events to subscribed rooms.
- Web updates React Query cache from socket events.

---

## 7. Realtime Room Strategy

| Room | Format | Purpose |
|---|---|---|
| Project workspace | `workspace:{projectId}` | Project-level updates and presence |
| Board/channel view | `channel:{projectId}:{channelKey}` | Board/list/sprint/dashboard updates |
| Task thread | `thread:{taskId}` | Task comments, attachments, history |
| User room | `user:{userId}` | Personal notifications |

Room names and event names should be exported from `@pms/contracts` or `@pms/config` so both apps use the same constants.

---

## 8. Development Ports

| App | Default port |
|---|---|
| `apps/api` | `3000` or `3001` |
| `apps/web` | `5173` |
| PostgreSQL | `5432` |
| Redis | `6379` |

Root `.env.example` should document the values consumed by both apps. App-specific `.env.example` files may exist inside `apps/api` and `apps/web`.

---

## 9. Deployment Shape

Production builds two app images:

- API image from `apps/api/Dockerfile`
- Web image from `apps/web/Dockerfile`

Shared packages are copied or installed as workspace dependencies during Docker builds.

Nginx exposes:

- `/` -> web app
- `/api/*` -> API
- `/socket.io/*` -> API Socket.IO gateway

---

## 10. Architecture Decisions

### ADR-001: Use `apps/*` Instead of Root `frontend/` and `backend/`

**Decision:** Backend lives in `apps/api`; frontend lives in `apps/web`.

**Reason:**

- Clear monorepo convention.
- Easier to add more apps later.
- Shared packages can be managed consistently with npm workspaces.

### ADR-002: Shared Config Package

**Decision:** Shared cross-app configuration lives in `packages/config`.

**Reason:**

- Prevents duplicated constants between frontend and backend.
- Keeps env names, upload limits, API prefix, and realtime prefixes consistent.
- Makes root scripts and Docker builds more predictable.

### ADR-003: Shared Contracts Package

**Decision:** Shared TypeScript contracts live in `packages/contracts`.

**Reason:**

- API and web can agree on response shapes and event payloads.
- Reduces drift between DTOs and frontend types.
- Keeps contracts framework-agnostic.
