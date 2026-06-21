# Project Structure Rules - Project Management System

> Standard folder structure and code organization for the entire project. All new modules **REQUIRED** to follow this structure.

---

## 1. Monorepo Structure Overview

```
PROJECT_MANAGEMENT_SYSTEM/
├── frontend/                   # React + TypeScript application
├── backend/                    # NestJS + TypeScript application
├── shared/                     # Shared types, constants, utils (optional)
├── docker/                     # Docker configurations
│   ├── nginx/                  # Nginx config (reverse proxy)
│   ├── postgres/               # PostgreSQL init scripts
│   └── redis/                  # Redis config
├── docs/                       # Project documentation
├── rules/                      # Development rules & standards (this folder)
├── .github/                    # GitHub Actions, PR templates
│   ├── workflows/              # CI/CD workflows
│   └── pull_request_template.md
├── docker-compose.yml          # Development environment
├── docker-compose.prod.yml     # Production environment
├── .gitignore
├── .editorconfig
├── README.md
└── PROJECT_MANAGEMENT_SYSTEM.md  # Project specification
```

### 1.1. Monorepo Rules

- Frontend and Backend are **2 separate projects** with separate `package.json`.
- Shared code (if any) is placed in the `shared/` folder - mainly TypeScript types and constants.
- Docker configs are centralized in `docker/`.
- **DO NOT** put business logic or utilities at the root level.
- Each sub-project can be built and tested **independently**.

---

## 2. Frontend Structure

```
frontend/
├── public/                         # Static assets
│   ├── favicon.ico
│   └── index.html
├── src/
│   ├── api/                        # API layer - HTTP client & API functions
│   │   ├── axios-instance.ts       #   Axios config (base URL, interceptors)
│   │   ├── auth.api.ts             #   Auth API calls
│   │   ├── task.api.ts             #   Task API calls
│   │   ├── project.api.ts          #   Project API calls
│   │   └── ...
│   │
│   ├── assets/                     # Static resources
│   │   ├── images/                 #   Image files
│   │   ├── icons/                  #   Custom SVG icons
│ │ └── fonts/ # Custom fonts (if any)
│   │
│   ├── components/                 # Shared/reusable components
│   │   ├── common/                 #   Generic UI components
│   │   │   ├── AppLayout/          #     Main layout wrapper
│   │   │   │   ├── AppLayout.tsx
│   │   │   │   ├── AppLayout.module.css
│   │   │   │   └── Sidebar.tsx
│   │   │   ├── LoadingSpinner/
│   │   │   │   └── LoadingSpinner.tsx
│   │   │   ├── ErrorBoundary/
│   │   │   │   └── ErrorBoundary.tsx
│   │   │   ├── ConfirmModal/
│   │   │   │   └── ConfirmModal.tsx
│   │   │   └── UserAvatar/
│   │   │       └── UserAvatar.tsx
│   │   ├── task/                   #   Task-related shared components
│   │   │   ├── TaskCard/
│   │   │   │   ├── TaskCard.tsx
│   │   │   │   └── TaskCard.module.css
│   │   │   ├── TaskStatusBadge/
│   │   │   │   └── TaskStatusBadge.tsx
│   │   │   └── TaskPriorityIcon/
│   │   │       └── TaskPriorityIcon.tsx
│   │   └── project/                #   Project-related shared components
│   │       └── ProjectSelect/
│   │           └── ProjectSelect.tsx
│   │
│   ├── constants/                  # Application constants
│   │   ├── app.constants.ts        #   General app constants
│   │   ├── routes.constants.ts     #   Route path constants
│   │   ├── task.constants.ts       #   Task-related constants
│   │   └── api.constants.ts        #   API endpoint constants
│   │
│ ├──contexts/ # React Contexts (limited use)
│ │ └── AuthContext.tsx # Authentication context (if not using Zustand)
│   │
│   ├── hooks/                      # Global custom hooks
│   │   ├── useAuth.ts              #   Authentication hook
│   │   ├── useDebounce.ts          #   Debounce hook
│   │   ├── useSocket.ts            #   Socket.IO connection hook
│   │   ├── usePermission.ts        #   Permission check hook
│   │   └── useMediaQuery.ts        #   Responsive hook
│   │
│   ├── pages/                      # Page components (route-level)
│   │   ├── auth/                   #   Authentication pages
│   │   │   ├── LoginPage/
│   │   │   │   ├── LoginPage.tsx
│   │   │   │   ├── LoginPage.module.css
│   │   │   │   └── useLoginForm.ts
│   │   │   └── RegisterPage/
│   │   │       ├── RegisterPage.tsx
│   │   │       └── useRegisterForm.ts
│   │   ├── dashboard/              #   Dashboard page
│   │   │   ├── DashboardPage.tsx
│   │   │   ├── components/         #   Page-specific components
│   │   │   │   ├── StatsWidget.tsx
│   │   │   │   ├── TasksByStatusChart.tsx
│   │   │   │   └── TeamWorkload.tsx
│   │   │   └── useDashboard.ts
│   │   ├── project/                #   Project pages
│   │   │   ├── ProjectListPage/
│   │   │   ├── ProjectDetailPage/
│   │   │   └── ProjectSettingsPage/
│   │   ├── board/                  #   Kanban Board page
│   │   │   ├── BoardPage.tsx
│   │   │   ├── BoardPage.module.css
│   │   │   ├── components/
│   │   │   │   ├── BoardColumn.tsx
│   │   │   │   ├── BoardFilter.tsx
│   │   │   │   └── DraggableTaskCard.tsx
│   │   │   ├── useKanbanBoard.ts
│   │   │   └── useDragAndDrop.ts
│   │   ├── task/                   #   Task pages
│   │   │   ├── TaskDetailPage/
│   │   │   └── TaskCreatePage/
│   │   └── sprint/                 #   Sprint pages
│   │       └── SprintBoardPage/
│   │
│   ├── routes/                     # Route configuration
│   │   ├── AppRoutes.tsx           #   Main route definitions
│   │   ├── PrivateRoute.tsx        #   Auth-protected route wrapper
│   │   └── routes.config.ts        #   Route path config
│   │
│   ├── services/                   # Business logic services
│   │   └── socket.service.ts       #   Socket.IO client service
│   │
│   ├── stores/                     # Zustand stores (UI state ONLY)
│   │   ├── ui.store.ts             #   Sidebar, modal, theme state
│   │   └── board.store.ts          #   Board drag state, active filters
│   │
│   ├── styles/                     # Global styles
│   │   ├── global.css              #   Global CSS
│   │   ├── variables.css           #   CSS custom properties
│   │   ├── antd-overrides.css      #   Ant Design theme overrides
│   │   └── mixins.css              #   Reusable CSS mixins
│   │
│   ├── types/                      # TypeScript type definitions
│   │   ├── auth.types.ts           #   Auth-related types
│   │   ├── user.types.ts           #   User types
│   │   ├── project.types.ts        #   Project types
│   │   ├── task.types.ts           #   Task types
│   │   ├── comment.types.ts        #   Comment types
│   │   ├── api.types.ts            #   API response types
│   │   └── common.types.ts         #   Shared/generic types
│   │
│   ├── utils/                      # Utility functions
│   │   ├── date.utils.ts           #   Date formatting/manipulation
│   │   ├── string.utils.ts         #   String utilities
│   │   ├── validation.utils.ts     #   Frontend validation helpers
│   │   ├── storage.utils.ts        #   LocalStorage/SessionStorage helpers
│   │   └── permission.utils.ts     #   Permission check utilities
│   │
│   ├── App.tsx                     # Root App component
│   ├── main.tsx                    # Entry point
│   └── vite-env.d.ts              # Vite type declarations
│
├── .eslintrc.cjs                   # ESLint config
├── .prettierrc                     # Prettier config
├── tsconfig.json                   # TypeScript config
├── tsconfig.node.json              # Node TypeScript config
├── vite.config.ts                  # Vite config
├── package.json
└── package-lock.json
```

### 2.1. Frontend Folder Rules

| Folders | Purpose | Rules |
|---|---|---|
| `api/` | API communication layer | 1 file per module. Contains only HTTP calls, no business logic |
| `components/` | Shared, reusable components | Organized by domain (task/, project/, common/). Each component has 1 folder |
| `constants/` | Application constants | Group by domain. Export named constants, UPPER_SNAKE_CASE |
| `hooks/` | Global custom hooks | Contains only shared hooks. Page-specific hooks are placed in the page folder |
| `pages/` | Route-level page components | Each page has 1 folder. Page-specific components are placed in the `components/` subfolder |
| `routes/` | Route configuration | Contains only route definitions and wrappers |
| `stores/` | Zustand stores | **UI state ONLY**. Server state uses React Query |
| `styles/` | Global styles | Variables, mixins, Ant Design overrides |
| `types/` | TypeScript types | Group by domain. Export interfaces & types |
| `utils/` | Pure utility functions | Stateless, no side effects, easy to test |

---

## 3. Backend Structure

```
backend/
├── src/
│   ├── common/                         # Shared code across modules
│   │   ├── constants/                  #   Application constants
│   │   │   ├── app.constants.ts
│   │   │   └── error-messages.constants.ts
│   │   ├── decorators/                 #   Custom decorators
│   │   │   ├── current-user.decorator.ts    #   @CurrentUser() param decorator
│   │   │   ├── roles.decorator.ts           #   @Roles() decorator
│   │   │   └── api-paginated.decorator.ts   #   Swagger pagination decorator
│   │   ├── dto/                        #   Shared DTOs
│   │   │   ├── pagination.dto.ts       #     PaginationQueryDto (page, limit)
│   │   │   └── api-response.dto.ts     #     ApiResponse wrapper
│   │   ├── entities/                   #   Base entities
│   │   │   └── base.entity.ts          #     BaseEntity (id, createdAt, updatedAt)
│   │   ├── enums/                      #   Shared enums
│   │   │   ├── role.enum.ts
│   │   │   ├── task-status.enum.ts
│   │   │   └── task-priority.enum.ts
│   │   ├── exceptions/                 #   Custom exceptions
│   │   │   ├── business.exception.ts
│   │   │   └── not-found.exception.ts
│   │   ├── filters/                    #   Exception filters
│   │   │   ├── global-exception.filter.ts
│   │   │   └── validation-exception.filter.ts
│   │   ├── guards/                     #   Shared guards
│   │   │   ├── jwt-auth.guard.ts
│   │   │   ├── roles.guard.ts
│   │   │   └── project-member.guard.ts
│   │   ├── interceptors/              #   Shared interceptors
│   │   │   ├── transform.interceptor.ts     #   Response transform
│   │   │   └── logging.interceptor.ts       #   Request logging
│   │   ├── interfaces/                 #   Shared interfaces
│   │   │   ├── auth-user.interface.ts
│   │   │   └── pagination.interface.ts
│   │   ├── middleware/                 #   Shared middleware
│   │   │   └── correlation-id.middleware.ts
│   │   ├── pipes/                      #   Custom pipes
│   │   │   └── parse-uuid.pipe.ts
│   │   └── utils/                      #   Utility functions
│   │       ├── hash.utils.ts
│   │       ├── slug.utils.ts
│   │       └── pagination.utils.ts
│   │
│   ├── config/                         # Configuration
│   │   ├── app.config.ts               #   App configuration
│   │   ├── database.config.ts          #   TypeORM configuration
│   │   ├── redis.config.ts             #   Redis configuration
│   │   ├── jwt.config.ts               #   JWT configuration
│   │   ├── s3.config.ts                #   AWS S3 configuration
│   │   └── cors.config.ts              #   CORS configuration
│   │
│   ├── database/                       # Database related
│   │   ├── migrations/                 #   TypeORM migrations
│   │   │   ├── 1719000000000-CreateUsersTable.ts
│   │   │   ├── 1719000001000-CreateProjectsTable.ts
│   │   │   └── ...
│   │   ├── seeds/                      #   Seed data (development)
│   │   │   ├── seed.ts
│   │   │   └── user.seed.ts
│   │   └── data-source.ts             #   TypeORM DataSource config
│   │
│   ├── modules/                        # Feature modules
│   │   ├── auth/                       #   Authentication module
│   │   │   ├── auth.module.ts
│   │   │   ├── auth.controller.ts
│   │   │   ├── auth.service.ts
│   │   │   ├── auth.service.spec.ts
│   │   │   ├── dto/
│   │   │   │   ├── login.dto.ts
│   │   │   │   ├── register.dto.ts
│   │   │   │   └── token-response.dto.ts
│   │   │   ├── guards/
│   │   │   │   └── refresh-token.guard.ts
│   │   │   └── strategies/
│   │   │       ├── jwt.strategy.ts
│   │   │       └── refresh-jwt.strategy.ts
│   │   │
│   │   ├── user/                       #   User module
│   │   │   ├── user.module.ts
│   │   │   ├── user.controller.ts
│   │   │   ├── user.service.ts
│   │   │   ├── user.service.spec.ts
│   │   │   ├── user.repository.ts
│   │   │   ├── entities/
│   │   │   │   └── user.entity.ts
│   │   │   └── dto/
│   │   │       ├── update-user.dto.ts
│   │   │       └── user-response.dto.ts
│   │   │
│   │   ├── project/                    #   Project module
│   │   │   ├── project.module.ts
│   │   │   ├── project.controller.ts
│   │   │   ├── project.service.ts
│   │   │   ├── project.service.spec.ts
│   │   │   ├── project.repository.ts
│   │   │   ├── entities/
│   │   │   │   ├── project.entity.ts
│   │   │   │   └── project-member.entity.ts
│   │   │   ├── dto/
│   │   │   │   ├── create-project.dto.ts
│   │   │   │   ├── update-project.dto.ts
│   │   │   │   ├── add-member.dto.ts
│   │   │   │   └── project-response.dto.ts
│   │   │   └── guards/
│   │   │       └── project-owner.guard.ts
│   │   │
│   │   ├── task/                       #   Task module
│   │   │   ├── task.module.ts
│   │   │   ├── task.controller.ts
│   │   │   ├── task.service.ts
│   │   │   ├── task.service.spec.ts
│   │   │   ├── task.repository.ts
│   │   │   ├── entities/
│   │   │   │   ├── task.entity.ts
│   │   │   │   ├── task-label.entity.ts
│   │   │   │   └── task-history.entity.ts
│   │   │   ├── dto/
│   │   │   │   ├── create-task.dto.ts
│   │   │   │   ├── update-task.dto.ts
│   │   │   │   ├── task-filter.dto.ts
│   │   │   │   └── task-response.dto.ts
│   │   │   └── services/
│   │   │       ├── workflow.service.ts      # Status transition validation
│   │   │       └── task-key.service.ts      # Task key generation
│   │   │
│   │   ├── comment/                    #   Comment module
│   │   │   ├── comment.module.ts
│   │   │   ├── comment.controller.ts
│   │   │   ├── comment.service.ts
│   │   │   ├── entities/
│   │   │   │   └── comment.entity.ts
│   │   │   └── dto/
│   │   │       ├── create-comment.dto.ts
│   │   │       └── comment-response.dto.ts
│   │   │
│   │   ├── attachment/                 #   Attachment module
│   │   │   ├── attachment.module.ts
│   │   │   ├── attachment.controller.ts
│   │   │   ├── attachment.service.ts
│   │   │   ├── entities/
│   │   │   │   └── attachment.entity.ts
│   │   │   └── dto/
│   │   │       ├── presign-url.dto.ts
│   │   │       └── attachment-response.dto.ts
│   │   │
│   │   ├── sprint/                     #   Sprint module
│   │   │   ├── sprint.module.ts
│   │   │   ├── sprint.controller.ts
│   │   │   ├── sprint.service.ts
│   │   │   ├── entities/
│   │   │   │   └── sprint.entity.ts
│   │   │   └── dto/
│   │   │       ├── create-sprint.dto.ts
│   │   │       └── sprint-response.dto.ts
│   │   │
│   │   ├── epic/                       #   Epic module
│   │   ├── label/                      #   Label module
│   │   ├── notification/               #   Notification module
│   │   │   ├── notification.module.ts
│   │   │   ├── notification.controller.ts
│   │   │   ├── notification.service.ts
│   │   │   ├── notification.gateway.ts  #   Socket.IO gateway
│   │   │   └── entities/
│   │   │       └── notification.entity.ts
│   │   │
│   │   └── dashboard/                  #   Dashboard/Statistics module
│   │       ├── dashboard.module.ts
│   │       ├── dashboard.controller.ts
│   │       └── dashboard.service.ts
│   │
│   ├── gateway/                        # Socket.IO gateways
│   │   ├── board.gateway.ts            #   Board realtime events
│   │   └── gateway.module.ts
│   │
│   ├── app.module.ts                   # Root module
│   ├── app.controller.ts               # Health check
│   └── main.ts                         # Entry point
│
├── test/                               # E2E tests
│   ├── auth.e2e-spec.ts
│   ├── task.e2e-spec.ts
│   ├── project.e2e-spec.ts
│   └── jest-e2e.json
│
├── .env                                # Environment variables (gitignored)
├── .env.example                        # Environment template
├── .eslintrc.js                        # ESLint config
├── .prettierrc                         # Prettier config
├── nest-cli.json                       # NestJS CLI config
├── tsconfig.json                       # TypeScript config
├── tsconfig.build.json                 # Build TypeScript config
├── jest.config.ts                      # Jest config
├── package.json
└── package-lock.json
```

### 3.1. Backend Folder Rules

| Folders | Purpose | Rules |
|---|---|---|
| `common/` | Shared code, base classes | Does not contain business logic. Infrastructure code only |
| `config/` | Configuration files | Each service/feature has 1 config file. Use `@nestjs/config` |
| `database/` | Migrations & seeds | **DO NOT modify** existing migrations. Always create new |
| `modules/` | Feature modules | 1 module per domain. Follows the NestJS module pattern |
| `gateway/` | WebSocket gateways | Socket.IO event handlers |
| `test/` | E2E tests | Integration tests for API endpoints |

---

## 4. Module Creation Guidelines

### 4.1. When to create a New Module

Create a new module when:

- [yes] Clear **New Domain** (eg: Sprint, Epic, Label)
- [yes] **There is a separate entity/table** in the database
- [yes] **Have separate API endpoints** (separate controller)
- [yes] **Business logic is separate** and can be developed independently

### 4.2. When Is Extend Module Available?

Extend an existing module when:

- [yes] Feature **depends closely** on the current module
- [yes] No separate entity/table
- [yes] Only add **new endpoints** to existing resources
- [yes] Simple logic, no need to separate services

### 4.3. For example Decision

| Features | Decision | Reason |
|---|---|---|
| Task History | [no] Do not create new modules | Closely tied to Task, just a sub-feature |
| Sprint | [yes] Create new module | Has its own entity, separate API, complex logic |
| Task Labels (assign) | [no] Extend Task module | Just a relationship, simple logic |
| Label CRUD | [yes] Create new module | Has its own entity, its own CRUD API |
| Workflow Validation | [no] Create service in Task module | The logic is complex but belongs to Task domain |
| Dashboard | [yes] Create new module | Cross-domain aggregation, private API |

### 4.4. Module Creation Checklist

When creating a new module, **REQUIRED** to create all the following files:

```
modules/new-module/
├── new-module.module.ts # [yes] Required
├── new-module.controller.ts # [yes] Required (if API is available)
├── new-module.service.ts # [yes] Required
├── new-module.service.spec.ts # [yes] Required (unit test)
├── new-module.repository.ts # ⚡ If there are custom queries
├── entities/
│ └── new-module.entity.ts # [yes] Required (if there is a table)
├── dto/
│ ├── create-new-module.dto.ts # [yes] Required (if POST occurs)
│ ├── update-new-module.dto.ts # ⚡ If there is PATCH
│ └── new-module-response.dto.ts # [yes] Required
└── guards/ # ⚡ If permission is needed, check separately
    └── new-module.guard.ts
```

---

## 5. Shared Code Rules

### 5.1. When to put code in `common/`

- **Utilities** are used by >= 2 modules.
- **Base classes** (BaseEntity, BaseRepository).
- **Guards, Filters, Interceptors, Pipes** are shared.
- **Shared DTOs** (PaginationDto, ApiResponse).
- **Interfaces** are shared (AuthUser).

### 5.2. When NOT to put code in `common/`

- [no] Business logic specific to a module -> placed in that module.
- [no] Types/interfaces are only used by one module -> placed in that module.
- [no] Guards only need 1 module -> put in that module.

### 5.3. Frontend Shared Components Rules

```
components/
├── common/ # UI primitives, not tied to business domain
│                # VD: LoadingSpinner, ConfirmModal, EmptyState
├── task/ # Task-related components used on >= 2 pages
│                # VD: TaskCard, TaskStatusBadge, TaskPriorityIcon
├── project/     # Project-related shared components
│                # VD: ProjectSelect, ProjectAvatar
└── user/        # User-related shared components
                 # VD: UserAvatar, UserSelect, UserMention
```

**Rules**:
- Components are only used on **1 page** -> placed in `pages/<page>/components/`.
- Component used in **>= 2 pages** -> move to `components/<domain>/`.
- Component **not attached to domain** (generic UI) -> placed in `components/common/`.

---

## 6. Path Aliases

### 6.1. Frontend (Vite)

```typescript
// vite.config.ts
export default defineConfig({
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
});

// tsconfig.json
{
  "compilerOptions": {
    "paths": {
      "@/*": ["./src/*"]
    }
  }
}
```

Usage:
```typescript
import { TaskCard } from '@/components/task/TaskCard';
import { useAuth } from '@/hooks/useAuth';
import { Task } from '@/types/task.types';
```

### 6.2. Backend (NestJS)

```jsonc
// tsconfig.json
{
  "compilerOptions": {
    "paths": {
      "@common/*": ["./src/common/*"],
      "@config/*": ["./src/config/*"],
      "@modules/*": ["./src/modules/*"]
    }
  }
}
```

Usage:
```typescript
import { CurrentUser } from '@common/decorators/current-user.decorator';
import { JwtAuthGuard } from '@common/guards/jwt-auth.guard';
import { TaskService } from '@modules/task/task.service';
```

---

## 7. Environment Files

```
.env                    # Local development (GITIGNORED)
.env.example            # Template with all required vars (COMMITTED)
.env.test               # Test environment (GITIGNORED)
.env.production         # Production vars (GITIGNORED, managed by CI/CD)
```

### 7.1. .env.example Template

```bash
# Application
NODE_ENV=development
PORT=3000
API_PREFIX=api/v1

# Database
DB_HOST=localhost
DB_PORT=5432
DB_USERNAME=postgres
DB_PASSWORD=
DB_DATABASE=pms_dev

# Redis
REDIS_HOST=localhost
REDIS_PORT=6379

# JWT
JWT_ACCESS_SECRET=
JWT_ACCESS_EXPIRY=15m
JWT_REFRESH_SECRET=
JWT_REFRESH_EXPIRY=7d

# AWS S3
AWS_REGION=
AWS_ACCESS_KEY_ID=
AWS_SECRET_ACCESS_KEY=
S3_BUCKET_NAME=
S3_PRESIGNED_URL_EXPIRY=300

# CORS
CORS_ORIGINS=http://localhost:5173

# Frontend
VITE_API_URL=http://localhost:3000/api/v1
VITE_SOCKET_URL=http://localhost:3000
```
