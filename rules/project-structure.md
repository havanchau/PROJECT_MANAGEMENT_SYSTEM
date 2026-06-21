# Project Structure Rules - Project Management System

> Required monorepo structure for the whole project. The repository uses an `apps/*` layout: `apps/api` for the NestJS backend, `apps/web` for the React frontend, and shared packages for configuration/contracts used by both apps.

---

## 1. Root Monorepo Structure

```text
PROJECT_MANAGEMENT_SYSTEM/
├── apps/
│   ├── api/                         # NestJS backend application
│   └── web/                         # React frontend application
├── packages/
│   ├── config/                      # Shared config constants/schemas for api + web
│   ├── contracts/                   # Shared TypeScript DTOs, API types, event names
│   └── utils/                       # Shared pure utilities only when used by both apps
├── infra/
│   ├── docker/
│   ├── nginx/
│   ├── postgres/
│   └── redis/
├── docs/
├── rules/
├── tickets/
├── .github/
│   ├── workflows/
│   └── pull_request_template.md
├── docker-compose.yml
├── docker-compose.prod.yml
├── package.json
├── package-lock.json
├── tsconfig.base.json
├── .editorconfig
├── .gitignore
├── README.md
└── PROJECT_MANAGEMENT_SYSTEM.md
```

### Root Rules

- Backend code lives in `apps/api`.
- Frontend code lives in `apps/web`.
- Shared configuration used by both apps lives in `packages/config`.
- Shared API contracts, DTO-like types, and realtime event names live in `packages/contracts`.
- Root `npm start` must start both backend and frontend together.
- Root scripts must orchestrate apps; root must not contain application business logic.
- App-specific config stays inside the app. Cross-app config goes into `packages/config`.

---

## 2. Root Workspace Scripts

Root `package.json` must use npm workspaces:

```json
{
  "name": "project-management-system",
  "private": true,
  "workspaces": [
    "apps/*",
    "packages/*"
  ],
  "scripts": {
    "start": "concurrently \"npm run start:dev --workspace=@pms/api\" \"npm run dev --workspace=@pms/web\"",
    "dev": "npm run start",
    "build": "npm run build --workspaces",
    "lint": "npm run lint --workspaces",
    "test": "npm run test --workspaces",
    "format": "prettier --write \"{apps,packages,docs,rules,tickets}/**/*.{ts,tsx,js,json,md,css}\""
  }
}
```

Workspace package names:

| Workspace | Package name |
|---|---|
| `apps/api` | `@pms/api` |
| `apps/web` | `@pms/web` |
| `packages/config` | `@pms/config` |
| `packages/contracts` | `@pms/contracts` |
| `packages/utils` | `@pms/utils` |

---

## 3. Shared Packages

### `packages/config`

Use this package for shared configuration that both apps need.

```text
packages/config/
├── src/
│   ├── app.config.ts              # app name, version, route defaults
│   ├── env.schema.ts              # shared env names and validation helpers
│   ├── api.config.ts              # API prefix, public API paths
│   ├── realtime.config.ts         # socket namespace, event room prefixes
│   ├── upload.config.ts           # shared upload limits/types for UI + API validation
│   └── index.ts
├── package.json
└── tsconfig.json
```

Rules:

- No secrets in `packages/config`.
- No environment-specific values hardcoded in `packages/config`.
- Runtime env values are still read by each app, but names/defaults/schemas can be shared.
- Config must be tree-shakeable and safe to import in the browser.

### `packages/contracts`

Use this package for stable cross-app contracts.

```text
packages/contracts/
├── src/
│   ├── api/
│   ├── auth/
│   ├── users/
│   ├── projects/
│   ├── tasks/
│   ├── notifications/
│   ├── realtime/
│   └── index.ts
├── package.json
└── tsconfig.json
```

Rules:

- Export TypeScript interfaces/types only.
- Do not import NestJS, React, TypeORM, or browser-only libraries.
- Realtime event names and payload types must be defined here.

---

## 4. Backend Structure - `apps/api`

```text
apps/api/
├── src/
│   ├── main.ts
│   ├── app.module.ts
│   ├── common/
│   ├── config/
│   ├── database/
│   │   ├── data-source.ts
│   │   ├── migrations/
│   │   └── seeds/
│   ├── realtime/
│   │   ├── realtime.module.ts
│   │   ├── realtime.gateway.ts
│   │   ├── redis-io.adapter.ts
│   │   ├── rooms/
│   │   ├── presence/
│   │   └── events/
│   └── modules/
│       ├── auth/
│       ├── users/
│       ├── projects/
│       ├── members/
│       ├── tasks/
│       ├── comments/
│       ├── attachments/
│       ├── workflow/
│       ├── sprints/
│       ├── epics/
│       ├── labels/
│       ├── notifications/
│       ├── dashboard/
│       └── health/
├── test/
├── Dockerfile
├── nest-cli.json
├── package.json
├── tsconfig.json
└── tsconfig.build.json
```

Backend rules:

- NestJS source must stay under `apps/api/src`.
- Domain modules live under `apps/api/src/modules`.
- Socket.IO gateway, rooms, presence, and event fanout live under `apps/api/src/realtime`.
- TypeORM migrations live under `apps/api/src/database/migrations`.
- API can import from `@pms/config`, `@pms/contracts`, and `@pms/utils`.
- API must not import from `@pms/web`.

---

## 5. Frontend Structure - `apps/web`

```text
apps/web/
├── public/
├── src/
│   ├── app/
│   │   ├── App.tsx
│   │   ├── providers/
│   │   └── routes/
│   ├── shell/
│   │   ├── WorkspaceShell/
│   │   ├── WorkspaceSwitcher/
│   │   ├── ChannelSidebar/
│   │   ├── MemberPanel/
│   │   └── CommandPalette/
│   ├── features/
│   │   ├── auth/
│   │   ├── projects/
│   │   ├── members/
│   │   ├── board/
│   │   ├── tasks/
│   │   ├── comments/
│   │   ├── attachments/
│   │   ├── workflow/
│   │   ├── sprints/
│   │   ├── epics/
│   │   ├── labels/
│   │   ├── notifications/
│   │   └── dashboard/
│   ├── shared/
│   │   ├── api/
│   │   ├── components/
│   │   ├── hooks/
│   │   ├── realtime/
│   │   ├── stores/
│   │   ├── types/
│   │   └── utils/
│   ├── styles/
│   └── main.tsx
├── Dockerfile
├── index.html
├── package.json
├── tsconfig.json
└── vite.config.ts
```

Frontend rules:

- React source must stay under `apps/web/src`.
- Persistent app layout lives under `apps/web/src/shell`.
- Business feature slices live under `apps/web/src/features`.
- Shared frontend-only UI infrastructure lives under `apps/web/src/shared`.
- Web can import from `@pms/config`, `@pms/contracts`, and `@pms/utils`.
- Web must not import from `@pms/api`.

---

## 6. TypeScript Path Aliases

Root `tsconfig.base.json`:

```jsonc
{
  "compilerOptions": {
    "baseUrl": ".",
    "paths": {
      "@pms/config": ["packages/config/src/index.ts"],
      "@pms/config/*": ["packages/config/src/*"],
      "@pms/contracts": ["packages/contracts/src/index.ts"],
      "@pms/contracts/*": ["packages/contracts/src/*"],
      "@pms/utils": ["packages/utils/src/index.ts"],
      "@pms/utils/*": ["packages/utils/src/*"]
    }
  }
}
```

`apps/api/tsconfig.json` may add:

```jsonc
{
  "compilerOptions": {
    "paths": {
      "@api/*": ["src/*"],
      "@common/*": ["src/common/*"],
      "@modules/*": ["src/modules/*"],
      "@realtime/*": ["src/realtime/*"]
    }
  }
}
```

`apps/web/tsconfig.json` may add:

```jsonc
{
  "compilerOptions": {
    "paths": {
      "@app/*": ["src/app/*"],
      "@shell/*": ["src/shell/*"],
      "@features/*": ["src/features/*"],
      "@shared/*": ["src/shared/*"]
    }
  }
}
```

---

## 7. Module and Feature Creation Checklist

Backend module checklist:

- [ ] Create files under `apps/api/src/modules/<domain>`
- [ ] Add module, controller, service, DTOs, tests
- [ ] Add entities and migrations if schema changes are required
- [ ] Export domain events through contracts when frontend/realtime needs them
- [ ] Use shared config from `@pms/config` when config is shared

Frontend feature checklist:

- [ ] Create files under `apps/web/src/features/<domain>`
- [ ] Add API client and React Query hooks
- [ ] Add UI components and route/channel integration
- [ ] Add realtime subscription when the feature needs live updates
- [ ] Use shared contracts from `@pms/contracts`

Shared package checklist:

- [ ] Keep shared packages framework-agnostic
- [ ] Do not import React, NestJS, TypeORM, or Node-only APIs in browser-safe packages
- [ ] Do not put business logic in `packages/config`
- [ ] Add tests for non-trivial utilities
