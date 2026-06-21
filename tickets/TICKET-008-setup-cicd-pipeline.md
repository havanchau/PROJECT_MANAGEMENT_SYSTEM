# TICKET-008: Setup CI/CD Pipeline (GitHub Actions)

| Field | Value |
|---|---|
| **Ticket ID** | TICKET-008 |
| **Phase** | Phase 0 - Infrastructure Setup |
| **Module** | DevOps / Infrastructure |
| **Priority** | Medium |
| **Estimated Effort** | 3 story points |
| **Dependencies** | TICKET-001, TICKET-002, TICKET-003 |

---

## Description

Create a CI/CD pipeline using GitHub Actions to automate code quality testing. The pipeline will run on each Pull Request to branches `develop` and `main`.

Includes:
- **Backend CI**: Install -> Lint -> Test -> Build
- **Frontend CI**: Install -> Lint -> Test -> Build
- **Caching**: Cache `node_modules` to speed up the pipeline
- **Path filtering**: Only run the corresponding workflow when there are changes in that folder

---

## Acceptance Criteria

- [ ] GitHub Actions workflow file created at `.github/workflows/ci.yml`
- [ ] Pipeline runs automatically when creating a PR to `develop` or `main`
- [ ] Backend pipeline: install -> lint -> test -> build (only runs when `backend/` changes)
- [ ] Frontend pipeline: install -> lint -> test -> build (only runs when `frontend/` changes)
- [ ] `node_modules` is cached between runs (reduces install time)
- [ ] Pipeline fails if lint has errors
- [ ] Pipeline fails if tests fail
- [ ] Pipeline fails if build fails
- [ ] Status checks are displayed on the PR page

---

## Technical Notes

### Workflow Structure
```yaml
# .github/workflows/ci.yml
name: CI

on:
  pull_request:
    branches: [develop, main]

jobs:
  backend:
    runs-on: ubuntu-latest
    if: |
      contains(github.event.pull_request.changed_files, 'backend/') ||
      github.event_name == 'workflow_dispatch'
    
    services:
      postgres:
        image: postgres:16-alpine
        env:
          POSTGRES_DB: test_db
          POSTGRES_USER: test_user
          POSTGRES_PASSWORD: test_pass
        ports: ['5432:5432']
        options: >-
          --health-cmd pg_isready
          --health-interval 10s
          --health-timeout 5s
          --health-retries 5

    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 18
          cache: 'npm'
          cache-dependency-path: backend/package-lock.json
      - run: npm ci
        working-directory: backend
      - run: npm run lint
        working-directory: backend
      - run: npm run test
        working-directory: backend
      - run: npm run build
        working-directory: backend

  frontend:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 18
          cache: 'npm'
          cache-dependency-path: frontend/package-lock.json
      - run: npm ci
        working-directory: frontend
      - run: npm run lint
        working-directory: frontend
      - run: npm run build
        working-directory: frontend
```

### Path Filtering
Use the `paths` filter in `on.pull_request` or use the `dorny/paths-filter` action for more flexibility.

---

## Files to Create/Modify

| Action | File Path |
|--------|-----------|
| Create | `.github/workflows/ci.yml` |
| Create | `.github/workflows/backend-ci.yml` (optional: separate workflow) |
| Create | `.github/workflows/frontend-ci.yml` (optional: separate workflow) |

---

## Testing Requirements

- [ ] Verify valid workflow syntax (use `act` locally or push test PR)
- [ ] Verify caching works (2nd run is significantly faster)
- [ ] Verify path filtering: changes only in `frontend/` do not trigger backend job
- [ ] Verify pipeline fails properly when lint fails or test fails
