# System Architecture - Project Management System (Jira Clone)

> The document describes the overall architecture of the project management system, including the monorepo structure, technology stack, architecture diagram, and data flow for key operations.

---

## 1. Architectural Overview

### Monorepo Structure

The project is organized according to the **monorepo** model with 2 main packages:

```
project-management-system/
├── frontend/          # ReactJS + TypeScript (SPA)
├── backend/           # NestJS + TypeScript (REST API + WebSocket)
├── docker-compose.yml
├── docker-compose.prod.yml
├── .github/
│   └── workflows/     # CI/CD pipelines
├── docs/              # Documentation
└── README.md
```

### Design principles

| Principles | Description |
|---|---|
| **Separation of Concerns** | Frontend and Backend are completely separate, communicating via REST API and WebSocket |
| **Modular Architecture** | Backend uses NestJS modules, each domain has its own module |
| **Stateless API** | Use JWT, do not save session on server (except Redis for refresh token) |
| **Event-Driven Realtime** | Socket.IO for realtime updates, Redis Adapter for horizontal scaling |
| **Direct Upload** | Files are uploaded directly to S3 via presigned URL, without going through the backend |

---

## 2. Technology Stack

### Frontend

| Technology | Purpose | Recommended version |
|---|---|---|
| **ReactJS** | UI framework - SPA | 18.x |
| **TypeScript** | Type safety | 5.x |
| **Ant Design** | UI component library | 5.x |
| **React Query (TanStack Query)** | Server state management - API cache, mutations, polling | 5.x |
| **Zustand** | Client/UI state - modal, sidebar, drag state | 4.x |
| **dnd-kit** | Drag & Drop for Kanban board | 6.x |
| **Socket.IO Client** | WebSocket client for realtime | 4.x |
| **Axios** | HTTP client | 1.x |
| **React Router** | Client-side routing | 6.x |
| **Recharts / Ant Design Charts** | Dashboard charts | Latest |

### Backend

| Technology | Purpose | Recommended version |
|---|---|---|
| **NestJS** | Backend framework - modular, DI, decorators | 10.x |
| **TypeScript** | Type safety | 5.x |
| **TypeORM** | ORM - entity, migration, query builder | 0.3.x |
| **PostgreSQL** | Primary database - ACID, JSONB, full-text search | 16.x |
| **Redis** | Cache, refresh token store, Socket.IO adapter, pub/sub | 7.x |
| **Socket.IO** | WebSocket server - realtime events | 4.x |
| **Passport + JWT** | Authentication strategy | Latest |
| **class-validator** | DTO validation | Latest |
| **class-transformer** | DTO transformation / serialization | Latest |
| **AWS SDK v3** | S3 presigned URL generation | 3.x |

### Infrastructure

| Technology | Purpose |
|---|---|
| **Docker + Docker Compose** | Containerization & orchestration |
| **Nginx** | Reverse proxy, serve React build, SSL termination |
| **GitHub Actions** | CI/CD pipeline - lint, test, build, deploy |
| **AWS S3** | Object storage for file attachments |

---

## 3. System Architecture Diagram

```mermaid
graph TB
    subgraph Client["🖥️ Client Browser"]
        React["React SPA<br/>(TypeScript + Ant Design)"]
        SIO_Client["Socket.IO Client"]
    end

    subgraph Infrastructure["☁️ Infrastructure"]
        Nginx["Nginx<br/>(Reverse Proxy + Static)"]
        S3["AWS S3<br/>(File Storage)"]
    end

    subgraph Backend["⚙️ Backend Server"]
        NestJS["NestJS API<br/>(REST + WebSocket)"]
        SIO_Server["Socket.IO Server"]
        Guards["Auth Guards<br/>(JWT + RBAC)"]
    end

    subgraph DataLayer["💾 Data Layer"]
        PostgreSQL["PostgreSQL<br/>(Primary Database)"]
        Redis["Redis<br/>(Cache + Pub/Sub)"]
    end

    React -->|"HTTP requests<br/>(REST API)"| Nginx
    Nginx -->|"Proxy /api/*"| NestJS
    Nginx -->|"Serve static<br/>(React build)"| React

    React -->|"Presigned URL<br/>(Direct Upload)"| S3
    NestJS -->|"Generate<br/>Presigned URL"| S3

    SIO_Client <-->|"WebSocket<br/>(Realtime Events)"| SIO_Server
    SIO_Server -->|"Adapter<br/>(Pub/Sub)"| Redis

    NestJS --> Guards
    NestJS -->|"TypeORM"| PostgreSQL
    NestJS -->|"Cache / Session"| Redis
```

### Request Flow

```mermaid
sequenceDiagram
    participant C as Client (React)
    participant N as Nginx
    participant A as NestJS API
    participant DB as PostgreSQL
    participant R as Redis
    participant S3 as AWS S3

    Note over C,S3: REST API Request Flow
    C->>N: HTTP Request (Bearer Token)
    N->>A: Proxy /api/*
    A->>A: JWT Guard (verify token)
    A->>A: RBAC Guard (check permission)
    A->>DB: Query / Mutation
    A->>R: Cache (optional)
    A-->>N: JSON Response
    N-->>C: JSON Response

    Note over C,S3: File Upload Flow
    C->>A: POST /attachments/presign
    A->>S3: Generate Presigned URL
    A-->>C: { uploadUrl, fileKey }
    C->>S3: PUT file (direct upload)
    C->>A: POST /attachments (confirm)
    A->>DB: Save metadata
```

---

## 4. Project Folder Structure

### Frontend (`frontend/`)

```
frontend/
├── public/
│   ├── index.html
│   └── favicon.ico
├── src/
│   ├── components/          # Shared / Reusable components
│   │   ├── common/          # Button, Modal, Loading, Avatar...
│   │   ├── layout/          # MainLayout, Sidebar, Header, Footer
│   │   ├── board/           # KanbanBoard, BoardColumn, TaskCard
│   │   ├── task/            # TaskDetail, TaskForm, TaskStatusBadge
│   │   ├── comment/         # CommentList, CommentForm, CommentItem
│   │   └── notification/    # NotificationBell, NotificationList
│   │
│   ├── pages/               # Route-level page components
│   │   ├── auth/            # LoginPage, RegisterPage
│   │   ├── dashboard/       # DashboardPage
│   │   ├── projects/        # ProjectListPage, ProjectDetailPage
│   │   ├── board/           # BoardPage
│   │   ├── tasks/           # TaskDetailPage
│   │   ├── settings/        # ProjectSettingsPage
│   │   └── profile/         # ProfilePage
│   │
│   ├── hooks/               # Custom React hooks
│   │   ├── useAuth.ts       # Auth state & actions
│   │   ├── useSocket.ts     # Socket.IO connection & events
│   │   ├── useProjects.ts   # React Query hooks for projects
│   │   ├── useTasks.ts      # React Query hooks for tasks
│   │   └── useNotifications.ts
│   │
│   ├── services/            # API client functions
│   │   ├── api.ts           # Axios instance + interceptors
│   │   ├── authService.ts
│   │   ├── projectService.ts
│   │   ├── taskService.ts
│   │   ├── commentService.ts
│   │   ├── attachmentService.ts
│   │   ├── sprintService.ts
│   │   ├── epicService.ts
│   │   ├── labelService.ts
│   │   ├── notificationService.ts
│   │   └── dashboardService.ts
│   │
│   ├── store/               # Zustand stores (UI state only)
│   │   ├── useAuthStore.ts  # Token, current user
│   │   ├── useUIStore.ts    # Sidebar, modal, theme
│   │   └── useBoardStore.ts # Drag state, active column
│   │
│   ├── types/               # TypeScript type definitions
│   │   ├── auth.types.ts
│   │   ├── user.types.ts
│   │   ├── project.types.ts
│   │   ├── task.types.ts
│   │   ├── comment.types.ts
│   │   ├── sprint.types.ts
│   │   ├── epic.types.ts
│   │   ├── label.types.ts
│   │   ├── notification.types.ts
│   │   └── common.types.ts  # PaginatedResponse, ApiError...
│   │
│   ├── utils/               # Helper functions
│   │   ├── constants.ts     # API_BASE_URL, STATUS_LABELS...
│   │   ├── formatters.ts    # Date, number formatting
│   │   ├── validators.ts    # Form validation rules
│   │   └── permissions.ts   # Client-side permission checks
│   │
│   ├── App.tsx
│   ├── main.tsx
│   └── routes.tsx           # React Router config
│
├── Dockerfile
├── nginx.conf               # Nginx config for SPA routing
├── package.json
├── tsconfig.json
└── vite.config.ts
```

### Backend (`backend/`)

```
backend/
├── src/
│   ├── modules/                  # Feature modules (domain-driven)
│   │   ├── auth/
│   │   │   ├── auth.module.ts
│   │   │   ├── auth.controller.ts
│   │   │   ├── auth.service.ts
│   │   │   ├── strategies/
│   │   │   │   ├── jwt.strategy.ts
│   │   │   │   └── jwt-refresh.strategy.ts
│   │   │   └── dto/
│   │   │       ├── register.dto.ts
│   │   │       ├── login.dto.ts
│   │   │       └── refresh-token.dto.ts
│   │   │
│   │   ├── users/
│   │   │   ├── users.module.ts
│   │   │   ├── users.controller.ts
│   │   │   ├── users.service.ts
│   │   │   ├── entities/
│   │   │   │   └── user.entity.ts
│   │   │   └── dto/
│   │   │       ├── update-user.dto.ts
│   │   │       └── user-response.dto.ts
│   │   │
│   │   ├── projects/
│   │   │   ├── projects.module.ts
│   │   │   ├── projects.controller.ts
│   │   │   ├── projects.service.ts
│   │   │   ├── entities/
│   │   │   │   ├── project.entity.ts
│   │   │   │   └── project-member.entity.ts
│   │   │   └── dto/
│   │   │
│   │   ├── tasks/
│   │   │   ├── tasks.module.ts
│   │   │   ├── tasks.controller.ts
│   │   │   ├── tasks.service.ts
│   │   │   ├── entities/
│   │   │   │   ├── task.entity.ts
│   │   │   │   ├── task-label.entity.ts
│   │   │   │   └── task-history.entity.ts
│   │   │   └── dto/
│   │   │
│   │   ├── comments/
│   │   │   ├── comments.module.ts
│   │   │   ├── comments.controller.ts
│   │   │   ├── comments.service.ts
│   │   │   ├── entities/
│   │   │   │   └── comment.entity.ts
│   │   │   └── dto/
│   │   │
│   │   ├── attachments/
│   │   │   ├── attachments.module.ts
│   │   │   ├── attachments.controller.ts
│   │   │   ├── attachments.service.ts
│   │   │   ├── entities/
│   │   │   │   └── attachment.entity.ts
│   │   │   └── dto/
│   │   │
│   │   ├── sprints/
│   │   │   ├── sprints.module.ts
│   │   │   ├── sprints.controller.ts
│   │   │   ├── sprints.service.ts
│   │   │   ├── entities/
│   │   │   │   └── sprint.entity.ts
│   │   │   └── dto/
│   │   │
│   │   ├── epics/
│   │   │   ├── epics.module.ts
│   │   │   ├── epics.controller.ts
│   │   │   ├── epics.service.ts
│   │   │   ├── entities/
│   │   │   │   └── epic.entity.ts
│   │   │   └── dto/
│   │   │
│   │   ├── labels/
│   │   │   ├── labels.module.ts
│   │   │   ├── labels.controller.ts
│   │   │   ├── labels.service.ts
│   │   │   ├── entities/
│   │   │   │   └── label.entity.ts
│   │   │   └── dto/
│   │   │
│   │   ├── notifications/
│   │   │   ├── notifications.module.ts
│   │   │   ├── notifications.controller.ts
│   │   │   ├── notifications.service.ts
│   │   │   ├── notifications.gateway.ts   # Socket.IO Gateway
│   │   │   ├── entities/
│   │   │   │   └── notification.entity.ts
│   │   │   └── dto/
│   │   │
│   │   └── dashboard/
│   │       ├── dashboard.module.ts
│   │       ├── dashboard.controller.ts
│   │       └── dashboard.service.ts
│   │
│   ├── common/                   # Shared utilities & cross-cutting concerns
│   │   ├── guards/
│   │   │   ├── jwt-auth.guard.ts
│   │   │   ├── roles.guard.ts
│   │   │   └── project-member.guard.ts
│   │   ├── decorators/
│   │   │   ├── current-user.decorator.ts
│   │   │   ├── roles.decorator.ts
│   │   │   └── api-paginated.decorator.ts
│   │   ├── filters/
│   │   │   └── http-exception.filter.ts
│   │   ├── interceptors/
│   │   │   ├── transform.interceptor.ts
│   │   │   └── logging.interceptor.ts
│   │   ├── pipes/
│   │   │   └── validation.pipe.ts
│   │   ├── dto/
│   │   │   ├── pagination.dto.ts
│   │   │   └── api-response.dto.ts
│   │   └── enums/
│   │       ├── role.enum.ts
│   │       ├── task-status.enum.ts
│   │       ├── task-priority.enum.ts
│   │       └── notification-type.enum.ts
│   │
│   ├── config/                   # Application configuration
│   │   ├── app.config.ts
│   │   ├── database.config.ts
│   │   ├── redis.config.ts
│   │   ├── jwt.config.ts
│   │   └── s3.config.ts
│   │
│   ├── database/                 # Database setup
│   │   ├── migrations/           # TypeORM migration files
│   │   ├── seeds/                # Seed data
│   │   └── data-source.ts        # TypeORM DataSource config
│   │
│   ├── gateway/                  # WebSocket gateway
│   │   ├── events.gateway.ts     # Main Socket.IO gateway
│   │   └── ws-jwt.guard.ts       # WebSocket JWT authentication
│   │
│   ├── app.module.ts
│   └── main.ts
│
├── test/
│   ├── unit/
│   └── e2e/
│
├── Dockerfile
├── package.json
├── tsconfig.json
├── tsconfig.build.json
├── nest-cli.json
├── .env.example
└── ormconfig.ts
```

---

## 5. Module Dependency Diagram

```mermaid
graph TB
    subgraph Core["🔒 Core Modules"]
        Auth["Auth Module<br/>(JWT, Refresh Token)"]
        Users["Users Module<br/>(Profile, Avatar)"]
    end

    subgraph Project["📁 Project Domain"]
        Projects["Projects Module<br/>(CRUD, Settings)"]
        Members["Project Members<br/>(Invite, Roles)"]
        Sprints["Sprints Module<br/>(Planning, Active)"]
        Epics["Epics Module<br/>(Tracking)"]
        Labels["Labels Module<br/>(Tagging)"]
    end

    subgraph Task["📋 Task Domain"]
        Tasks["Tasks Module<br/>(CRUD, Workflow)"]
        Comments["Comments Module<br/>(Thread, Mention)"]
        Attachments["Attachments Module<br/>(S3 Upload)"]
    end

    subgraph Support["🔔 Support"]
        Notifications["Notifications Module<br/>(Realtime, DB)"]
        Dashboard["Dashboard Module<br/>(Statistics)"]
        Gateway["Socket.IO Gateway<br/>(Realtime Events)"]
    end

    subgraph Shared["⚙️ Common"]
        Guards["Guards<br/>(JWT, RBAC, Member)"]
        Config["Config Module"]
        Database["Database<br/>(TypeORM)"]
    end

    Auth --> Users
    Projects --> Members
    Projects --> Users
    Members --> Users

    Tasks --> Projects
    Tasks --> Users
    Tasks --> Sprints
    Tasks --> Epics
    Tasks --> Labels

    Comments --> Tasks
    Comments --> Users
    Comments --> Notifications

    Attachments --> Tasks
    Attachments --> Users

    Sprints --> Projects
    Epics --> Projects
    Labels --> Projects

    Notifications --> Users
    Notifications --> Gateway
    Dashboard --> Tasks
    Dashboard --> Projects

    Tasks --> Notifications
    Tasks --> Gateway

    Guards --> Auth
    Guards --> Members
```

---

## 6. Data Flow - Key Operations

### 6.1 Create Task

```mermaid
sequenceDiagram
    participant C as Client (React)
    participant API as NestJS API
    participant Guard as JWT + RBAC Guard
    participant TaskSvc as Tasks Service
    participant DB as PostgreSQL
    participant WS as Socket.IO Gateway
    participant NotifSvc as Notification Service
    participant R as Redis

    C->>API: POST /projects/:projectId/tasks
    API->>Guard: Verify JWT Token
    Guard->>Guard: Check project membership
    Guard->>Guard: Check role (Admin/PM/Member)
    Guard-->>API: Authorized [yes]

    API->>TaskSvc: createTask(dto, currentUser)
    TaskSvc->>TaskSvc: Generate task key (PROJ-N)
    TaskSvc->>DB: INSERT INTO tasks
    DB-->>TaskSvc: Task entity

    alt Assignee provided
        TaskSvc->>NotifSvc: Create assignment notification
        NotifSvc->>DB: INSERT INTO notifications
        NotifSvc->>WS: Emit 'notification:new'
        WS->>R: Publish to user channel
    end

    TaskSvc->>WS: Emit 'task:created' to project room
    WS->>R: Publish to project channel
    R-->>C: Realtime update (all project members)

    TaskSvc-->>API: Task response
    API-->>C: 201 Created { task }
```

### 6.2 Drag & Drop - Status Change (Kanban Board)

```mermaid
sequenceDiagram
    participant C as Client (React)
    participant DnD as dnd-kit
    participant Store as Zustand Store
    participant RQ as React Query
    participant API as NestJS API
    participant TaskSvc as Tasks Service
    participant DB as PostgreSQL
    participant WS as Socket.IO Gateway

    C->>DnD: User drags task card
    DnD->>Store: Update drag state (optimistic)
    DnD->>C: onDragEnd(event)
    
    C->>Store: Optimistic UI update (move card)
    C->>RQ: mutation.mutate({ taskId, newStatus })

    RQ->>API: PATCH /tasks/:id { status: newStatus }
    API->>TaskSvc: updateTaskStatus(id, newStatus)
    TaskSvc->>TaskSvc: Validate workflow transition
    
    alt Invalid transition
        TaskSvc-->>API: 400 Bad Request
        API-->>RQ: Error response
        RQ->>Store: Rollback optimistic update
        RQ->>C: Show error toast
    end

    TaskSvc->>DB: UPDATE tasks SET status = newStatus
    TaskSvc->>DB: INSERT INTO task_histories
    TaskSvc->>WS: Emit 'task:statusChanged'
    WS-->>C: Broadcast to project room (other clients update)

    TaskSvc-->>API: Updated task
    API-->>RQ: 200 OK { task }
    RQ->>C: Confirm optimistic update
```

### 6.3 File Upload via Presigned URL

```mermaid
sequenceDiagram
    participant C as Client (React)
    participant API as NestJS API
    participant S3Svc as S3 Service
    participant S3 as AWS S3
    participant DB as PostgreSQL
    participant WS as Socket.IO Gateway

    Note over C: User selects file

    C->>C: Client-side validation<br/>(size <= 25MB, extension whitelist)

    C->>API: POST /tasks/:id/attachments/presign<br/>{ fileName, contentType, fileSize }
    API->>API: Server-side validation
    API->>S3Svc: generatePresignedUrl(key, contentType)
    S3Svc->>S3: createPresignedPost()
    S3-->>S3Svc: Presigned URL + fields
    S3Svc-->>API: { uploadUrl, fileKey, fields }
    API-->>C: 200 OK { uploadUrl, fileKey, fields }

Note over C,S3: Direct upload (not through backend)
    C->>S3: PUT file (with presigned URL)
    Note over C: Show upload progress bar
    S3-->>C: 200 OK (upload complete)

    C->>API: POST /tasks/:id/attachments<br/>{ fileKey, fileName, fileSize, mimeType }
    API->>DB: INSERT INTO task_attachments
    API->>WS: Emit 'attachment:created'
    WS-->>C: Broadcast to project room
    API-->>C: 201 Created { attachment }
```

---

## 7. Key Architecture Decisions

### ADR-001: Monorepo vs Separate Repos

**Decision:** Monorepo  
**Reason:**
- Shared TypeScript types between frontend and backend
- Simplify CI/CD pipeline
- A `docker-compose.yml` manages all services
- Easily refactor cross-cutting changes

### ADR-002: React Query for Server State, Zustand for UI State

**Decision:** Separate server state and UI state
**Reason:**
- React Query automatically handles caching, refetching, optimistic updates
- Zustand only manages ephemeral UI state (modal open, sidebar collapsed)
- Avoid duplicate state management (don't cache API data in Zustand)

### ADR-003: Direct Upload to S3 via Presigned URL

**Decision:** Client uploads directly to S3
**Reason:**
- Reduce the load on the backend server (does not process binary data)
- Take advantage of S3 bandwidth, no bottleneck via API server
- Supports large files without timeout
- Backend only generates URL and saves metadata

### ADR-004: Redis Adapter for Socket.IO

**Decision:** Use Redis Adapter
**Reason:**
- Supports horizontal scaling (multiple NestJS instances)
- Instances share events via Redis pub/sub
- Session stickiness is not required

### ADR-005: TypeORM Migrations (don't use synchronize)

**Decision:** Always use migration files
**Reason:**
- `synchronize: true` is dangerous in production (can drop columns)
- Migration files allow version control schema changes
- Can rollback if needed
- Only enable `synchronize: true` in development mode

---

## 8. Scalability Considerations

```mermaid
graph LR
    subgraph LoadBalancer["Load Balancer"]
        LB["Nginx / ALB"]
    end

    subgraph AppTier["Application Tier (Scalable)"]
        API1["NestJS Instance 1"]
        API2["NestJS Instance 2"]
        API3["NestJS Instance N"]
    end

    subgraph DataTier["Data Tier"]
        PG["PostgreSQL<br/>(Primary + Read Replicas)"]
        RD["Redis Cluster<br/>(Cache + Pub/Sub)"]
        S3x["AWS S3<br/>(Object Storage)"]
    end

    LB --> API1
    LB --> API2
    LB --> API3

    API1 --> PG
    API2 --> PG
    API3 --> PG

    API1 --> RD
    API2 --> RD
    API3 --> RD

    API1 --> S3x
    API2 --> S3x
    API3 --> S3x
```

| Ingredients | Scale Strategy |
|---|---|
| **NestJS API** | Horizontal scaling with multiple containers, Redis adapter for Socket.IO |
| **PostgreSQL** | Read replicas for query-heavy operations, connection pooling |
| **Redis** | Redis Cluster for high availability |
| **S3** | Automatic scaling (AWS managed), CloudFront CDN for static files |
| **Nginx** | Load balancing across API instances |
