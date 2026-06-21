# TICKET-001: Initialize Monorepo Structure

| Field | Value |
|---|---|
| **Ticket ID** | TICKET-001 |
| **Phase** | Phase 0 - Infrastructure Setup |
| **Module** | Infrastructure |
| **Priority** | Critical |
| **Estimated Effort** | 2 story points |
| **Dependencies** | None |

---

## Description

Initialize the monorepo structure for the Project Management System. Create a root directory with application workspaces under `apps/`: `apps/api` for the NestJS backend and `apps/web` for the React frontend. Also create shared packages under `packages/`, including `packages/config` for configuration shared between backend and frontend.

Monorepo uses npm workspaces to manage dependencies between apps and shared packages. The root package.json will contain scripts such as `start`, `dev`, `build`, `lint`, `test`, and `format`. Running `npm start` from the root must start both backend and frontend together.

---

## Acceptance Criteria

- [ ] The `apps/api` and `apps/web` directories are created with a basic structure
- [ ] The `packages/config`, `packages/contracts`, and `packages/utils` directories are created
- [ ] Root `package.json` configured with workspaces: `apps/*`, `packages/*`
- [ ] Root `package.json` configured with workspace scripts (`start`, `dev`, `build`, `lint`, `test`, `format`)
- [ ] `npm start` starts both `apps/api` and `apps/web` concurrently
- [ ] Root `tsconfig.base.json` defines aliases for `@pms/config`, `@pms/contracts`, and `@pms/utils`
- [ ] File `.gitignore` includes rules for Node.js, TypeScript, IDE files, environment files, build outputs
- [ ] File `.editorconfig` configures indent style (2 spaces), charset (utf-8), end_of_line (lf), trim_trailing_whitespace
- [ ] File `README.md` contains project overview, tech stack, getting started guide, project structure
- [ ] Can run `npm install` (or `yarn`) from root without error
- [ ] Git repository was successfully initialized with initial commit

---

## Technical Notes

- **Package Manager**: Use npm workspaces
- **Workspace config**: In root `package.json`, declare `"workspaces": ["apps/*", "packages/*"]`
- **Scripts pattern**: Use `--workspace` flag and `concurrently` to run API and Web concurrently
- **Node version**: Requires Node.js >= 18 LTS, add `.nvmrc` file
- **Git hooks**: Consider adding `husky` + `lint-staged` for pre-commit hooks (can defer to another ticket)

```json
// Root package.json example structure
{
  "name": "project-management-system",
  "private": true,
  "workspaces": ["apps/*", "packages/*"],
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

## Files to Create/Modify

| Action | File Path |
|--------|-----------|
| Create | `package.json` (root) |
| Create | `.gitignore` |
| Create | `.editorconfig` |
| Create | `.nvmrc` |
| Create | `README.md` |
| Create | `tsconfig.base.json` |
| Create | `apps/api/.gitkeep` |
| Create | `apps/web/.gitkeep` |
| Create | `packages/config/package.json` |
| Create | `packages/config/src/index.ts` |
| Create | `packages/contracts/package.json` |
| Create | `packages/contracts/src/index.ts` |
| Create | `packages/utils/package.json` |
| Create | `packages/utils/src/index.ts` |

---

## Testing Requirements

- [ ] Verify `npm install` ran successfully from root directory
- [ ] Verify workspace scripts have no syntax errors
- [ ] Verify `npm start` starts both API and Web commands
- [ ] Verify `.gitignore` properly excluding `node_modules/`, `.env`, `dist/`, `build/`
- [ ] Verify `.editorconfig` is applied correctly in the IDE
