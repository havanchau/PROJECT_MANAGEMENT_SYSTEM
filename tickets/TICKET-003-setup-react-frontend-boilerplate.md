# TICKET-003: Setup React Frontend Boilerplate

| Field | Value |
|---|---|
| **Ticket ID** | TICKET-003 |
| **Phase** | Phase 0 - Infrastructure Setup |
| **Module** | Frontend / Infrastructure |
| **Priority** | Critical |
| **Estimated Effort** | 5 story points |
| **Dependencies** | TICKET-001 |

---

## Description

Initialize a React + TypeScript project using Vite in the `frontend/` directory. Full configuration of core libraries:

1. **Ant Design**: Main UI component library
2. **React Query (TanStack Query)**: Manage server state, API caching, and mutations
3. **Zustand**: Manage UI/local state (modal, sidebar, drag state)
4. **React Router v6**: Routing with lazy loading
5. **Axios**: HTTP client with interceptors for token auth and error handling

Organize folder structure clearly, scalable, suitable for large projects.

---

## Acceptance Criteria

- [ ] React + TypeScript project successfully initialized with Vite
- [ ] Ant Design is installed, theme configured, and sample component rendered
- [ ] React Query `QueryClientProvider` is setup with default options (staleTime, retry)
- [ ] Zustand store activity template (e.g. sidebar state)
- [ ] Complete folder structure: `components/`, `pages/`, `hooks/`, `services/`, `store/`, `types/`, `utils/`, `layouts/`, `routes/`
- [ ] ESLint + Prettier configuration for React + TypeScript
- [ ] Axios instance is created with base URL from env, interceptors for auth header and error handling
- [ ] React Router configured with basic routes: `/login`, `/register`, `/dashboard`, `/*` (404)
- [ ] `npm run dev` successfully started the dev server
- [ ] `npm run build` creates a production build without errors
- [ ] Path aliases configuration (`@/` -> `src/`)

---

## Technical Notes

### Vite Config
```typescript
// vite.config.ts
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: { '@': path.resolve(__dirname, './src') },
  },
  server: {
    port: 3000,
    proxy: {
      '/api': { target: 'http://localhost:3001', changeOrigin: true },
    },
  },
});
```

### React Query Setup
```typescript
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000, // 5 minutes
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});
```

### Axios Instance
```typescript
const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api/v1',
  timeout: 10000,
  headers: { 'Content-Type': 'application/json' },
});

// Request interceptor: attach access token
// Response interceptor: handle 401 -> refresh token -> retry
```

### Key Libraries
- `vite` + `@vitejs/plugin-react`
- `antd` + `@ant-design/icons`
- `@tanstack/react-query` + `@tanstack/react-query-devtools`
- `zustand`
- `react-router-dom`
- `axios`

---

## Files to Create/Modify

| Action | File Path |
|--------|-----------|
| Create | `frontend/package.json` |
| Create | `frontend/vite.config.ts` |
| Create | `frontend/tsconfig.json` |
| Create | `frontend/tsconfig.node.json` |
| Create | `frontend/.eslintrc.cjs` |
| Create | `frontend/.prettierrc` |
| Create | `frontend/index.html` |
| Create | `frontend/src/main.tsx` |
| Create | `frontend/src/App.tsx` |
| Create | `frontend/src/vite-env.d.ts` |
| Create | `frontend/src/routes/index.tsx` |
| Create | `frontend/src/services/api-client.ts` |
| Create | `frontend/src/store/ui.store.ts` |
| Create | `frontend/src/hooks/.gitkeep` |
| Create | `frontend/src/components/.gitkeep` |
| Create | `frontend/src/pages/NotFoundPage.tsx` |
| Create | `frontend/src/types/.gitkeep` |
| Create | `frontend/src/utils/.gitkeep` |
| Create | `frontend/src/layouts/MainLayout.tsx` |
| Create | `frontend/src/layouts/AuthLayout.tsx` |

---

## Testing Requirements

- [ ] Verify dev server starts and renders Ant Design component
- [ ] Verify proxy setting forward `/api` requests is correct
- [ ] Verify path alias `@/` resolve true
- [ ] Verify React Query devtools displays in development mode
- [ ] Verify axios interceptor attach token to request header
