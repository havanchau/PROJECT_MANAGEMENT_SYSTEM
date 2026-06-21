# Git Workflow - Project Management System

> Git process for the entire team. Strict compliance to ensure code quality and traceability.

---

## 1. Branch Strategy

### 1.1. Main Branches

| Branch | Purpose | Who gets pushed | Deploy to |
|---|---|---|---|
| `main` | Production-ready code | [no] Only through merge PR | Production |
| `develop` | Integration branch, staging | [no] Only through merge PR | Staging |
| `release/x.x.x` | Preparing for release | Release manager | Pre-production |

### 1.2. Working Branches

| Pattern | Purpose | Example |
|---|---|---|
| `feature/TICKET-ID-description` | New features | `feature/PMS-42-kanban-drag-drop` |
| `bugfix/TICKET-ID-description` | Fix bug on develop | `bugfix/PMS-105-task-filter-crash` |
| `hotfix/TICKET-ID-description` | Fix critical bug on production | `hotfix/PMS-200-login-token-expired` |
| `chore/description` | Maintenance (deps, config) | `chore/upgrade-nestjs-v10` |
| `docs/description` | Documentation only | `docs/api-swagger-update` |

### 1.3. Branch Rules

- **REQUIRED** create branch from `develop` (feature, bugfix).
- **Hotfix** creates from `main`, merges into both `main` AND `develop`.
- **Branch name must have TICKET-ID** (except chore and docs).
- **Brief descriptive name**, use kebab-case, maximum 50 characters in description.
- **Delete branch** after merging PR.

### 1.4. Git Flow Diagram

```
main ──────────●──────────────────────●──────── production
               ↑                      ↑
               │ merge                │ merge
               │                      │
release/1.0 ───●                      │
               ↑                      │
               │ merge                │
               │                      │
develop ──●────●────●────●────●───────●──────── staging
          ↑         ↑    ↑    ↑
          │         │    │    │
feature/  ●─────────●    │    │
                         │    │
bugfix/                  ●────●
```

---

## 2. Commit Message Convention

### 2.1. Format

```
<type>(<scope>): <description>

[optional body]

[optional footer]
```

### 2.2. Types

| Type | Description | Example |
|---|---|---|
| `feat` | New features | `feat(task): add drag and drop status change` |
| `fix` | Fix bug | `fix(auth): resolve token refresh race condition` |
| `docs` | Documentation | `docs(api): update swagger descriptions for task endpoints` |
| `style` | Code style (format, semicolons, etc.) | `style(global): apply prettier formatting` |
| `refactor` | Refactor (no change in behavior) | `refactor(task): extract workflow validation to separate service` |
| `test` | Add or edit tests | `test(task): add unit tests for task creation service` |
| `chore` | Maintenance, deps, config | `chore(deps): upgrade react-query to v5` |
| `ci` | CI/CD changes | `ci(github): add lint step to PR workflow` |
| `perf` | Performance improvements | `perf(board): optimize kanban re-render with useMemo` |
| `revert` | Revert previous commit | `revert: revert "feat(task): add batch delete"` |

### 2.3. Scope

Scope = module/feature is changing:

```
auth, user, project, task, board, comment, attachment,
sprint, epic, label, notification, dashboard,
api, db, config, docker, ci, deps
```

### 2.4. Rules

- **Description**: Written in English, lowercase, no final period, less than 72 characters.
- **Imperative mood**: "add feature" [yes], "added feature" [no], "adding feature" [no].
- **Body** (optional): Explain WHY, not WHAT. How to describe 1 blank line.
- **Footer**: `Closes #123`, `BREAKING CHANGE: description`.

### 2.5. Examples

```bash
# [yes] Good
feat(task): add drag and drop status change on kanban board
fix(auth): prevent refresh token reuse after rotation
refactor(project): extract member validation to guard
test(comment): add unit tests for mention parsing
chore(deps): upgrade typeorm from 0.3.17 to 0.3.20

# [yes] With body
feat(notification): implement real-time notification via socket.io

Notifications are pushed to connected clients immediately when triggered.
Uses Redis pub/sub to handle multi-instance deployments.

Closes #PMS-89

# [no] Sai
Fixed bug # No type, scope, description unclear
feat: stuff # Description is unclear
FEAT(TASK): ADD NEW FEATURE # No lowercase
feat(task): added the new feature.  # Past tense, with periods
update files # Does not follow format
WIP # Do not commit WIP to remote
```

---

## 3. Pull Request (PR) Rules

### 3.1. PR Template

Each PR **MANDATORY** uses the following template (create file `.github/pull_request_template.md`):

```markdown
## Description
<!-- Brief description of the change and reason -->

## Ticket
<!-- Link to ticket: PMS-XXX -->

## Type of Change
- [ ] 🚀 Feature (new feature)
- [ ] 🐛 Bug Fix (fix bug, no other behavior changes)
- [ ] ♻️ Refactor (change code, do not change behavior)
- [ ] 📝 Documentation (only change docs)
- [ ] 🔧 Chore (deps, config, CI)
- [ ] ⚡ Performance (improve performance)
- [ ] 🧪 Test (add/edit tests)

## Screenshots / Videos
<!-- If there are UI changes, attach screenshots or videos -->

## Checklist
- [ ] Code complies with coding standards
- [ ] Reviewed my code myself
- [ ] Added/updated tests (if needed)
- [ ] All test passes
- [ ] No console.log/debugger
- [ ] Updated documentation (if needed)
- [ ] PR title by commit convention format
- [ ] No breaking changes (or specified)

## Breaking Changes
<!-- List breaking changes if any -->
N/A

## Testing Instructions
<!-- Instructions for reviewer testing -->
1. ...
2. ...
```

### 3.2. PR Rules

| Rule | Request |
|---|---|
| **Title** | According to commit convention: `feat(task): add drag and drop` |
| **Reviewers** | Minimum **1 reviewer** approve |
| **CI Checks** | **MUST pass** all: lint, test, build |
| **Branch** | **DO NOT direct push** to `main` or `develop` |
| **Size** | Maximum **400 lines changed** (except generated files) |
| **Conflicts** | Must resolve conflicts before merging |
| **Merge Strategy** | **Squash and Merge** for feature/bugfix -> develop |
| **Labels** | Attach appropriate labels (feature, bugfix, hotfix, chore) |

### 3.3. PR Size Guidelines

| Size | Lines Changed | Reviews |
|---|---|---|
| 🟢 Small | 1–100 | Ideal, easy to review |
| 🟡 Medium | 101–300 | Acceptable |
| 🟠 Large | 301–400 | Consider separating PR |
| 🔴 X-Large | > 400 | **REQUIRED PR separation** (except in special cases) |

### 3.4. Review Turnaround

- **Respond** to PR review request: within **4 hours** (working day).
- **Complete** review: within **1 working day**.
- If the review is large/complex, comment "will review at [time]".

---

## 4. Git Hooks (Husky + lint-staged)

### 4.1. Setup

```json
// package.json
{
  "scripts": {
    "prepare": "husky install"
  },
  "lint-staged": {
    "*.{ts,tsx}": [
      "eslint --fix",
      "prettier --write"
    ],
    "*.{json,md,yml,yaml}": [
      "prettier --write"
    ]
  }
}
```

### 4.2. Git Hooks Configuration

```bash
# .husky/pre-commit
#!/usr/bin/env sh
. "$(dirname -- "$0")/_/husky.sh"

npx lint-staged

# .husky/commit-msg
#!/usr/bin/env sh
. "$(dirname -- "$0")/_/husky.sh"

npx --no -- commitlint --edit ${1}

# .husky/pre-push
#!/usr/bin/env sh
. "$(dirname -- "$0")/_/husky.sh"

npm run test:ci
npm run build
```

### 4.3. Commitlint Configuration

```javascript
// commitlint.config.js
module.exports = {
  extends: ['@commitlint/config-conventional'],
  rules: {
    'type-enum': [
      2,
      'always',
      ['feat', 'fix', 'docs', 'style', 'refactor', 'test', 'chore', 'ci', 'perf', 'revert'],
    ],
    'scope-enum': [
      1,
      'always',
      [
        'auth', 'user', 'project', 'task', 'board', 'comment',
        'attachment', 'sprint', 'epic', 'label', 'notification',
        'dashboard', 'api', 'db', 'config', 'docker', 'ci', 'deps',
      ],
    ],
    'subject-max-length': [2, 'always', 72],
    'subject-case': [2, 'always', 'lower-case'],
    'body-max-line-length': [1, 'always', 100],
  },
};
```

---

## 5. Release Process

### 5.1. Versioning

Use **Semantic Versioning** (SemVer): `MAJOR.MINOR.PATCH`

| Change | Version bump | Example |
|---|---|---|
| Breaking change (API change) | MAJOR | `1.0.0` -> `2.0.0` |
| New feature (backward compatible) | MINOR | `1.0.0` -> `1.1.0` |
| Bug fix | PATCH | `1.0.0` -> `1.0.1` |

### 5.2. Release Flow

```
1. Create branch release/x.x.x from develop
2. Bump version (package.json)
3. Update CHANGELOG.md
4. Testing on staging environment
5. Fix bugs on release branch (if any)
6. Merge release branch -> main (tag vx.x.x)
7. Merge release branch -> develop
8. Delete release branch
9. Deploy main -> production
```

### 5.3. Hotfix Flow

```
1. Create branch hotfix/TICKET-ID-description from main
2. Fix bug, commit
3. Bump PATCH version
4. Create PR -> main
5. After merge: tag version, merge main -> develop
6. Deploy -> production
```

### 5.4. CHANGELOG Format

```markdown
# Changelog

## [1.2.0] - 2026-06-21

### Added
- feat(board): Kanban board with drag and drop (PMS-42)
- feat(notification): Real-time notifications via Socket.IO (PMS-89)

### Fixed
- fix(auth): Refresh token race condition (PMS-105)
- fix(task): Filter reset on page change (PMS-112)

### Changed
- refactor(project): Extract member guard to shared module

### Removed
- chore: Remove deprecated v1 task endpoints
```

---

## 6. GitHub Actions CI

### 6.1. PR Workflow

```yaml
# .github/workflows/pr-check.yml
name: PR Check

on:
  pull_request:
    branches: [develop, main]

jobs:
  lint:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '20'
          cache: 'npm'
      - run: npm ci
      - run: npm run lint

  test:
    runs-on: ubuntu-latest
    needs: lint
    services:
      postgres:
        image: postgres:16
        env:
          POSTGRES_DB: pms_test
          POSTGRES_USER: test
          POSTGRES_PASSWORD: test
        ports:
          - 5432:5432
      redis:
        image: redis:7
        ports:
          - 6379:6379
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '20'
          cache: 'npm'
      - run: npm ci
      - run: npm run test:cov
      - name: Check coverage threshold
        run: |
          # Ensure minimum 60% coverage for services

  build:
    runs-on: ubuntu-latest
    needs: test
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '20'
          cache: 'npm'
      - run: npm ci
      - run: npm run build
```

### 6.2. Branch Protection Rules (GitHub Settings)

```
Branch: main, develop
├── Require pull request reviews: [yes] (minimum 1)
├── Dismiss stale PR reviews: [yes]
├── Require status checks: [yes]
│   ├── lint
│   ├── test
│   └── build
├── Require branches to be up to date: [yes]
├── Require signed commits: [no] (optional)
├── Require linear history: [yes] (squash merge)
├── Include administrators: [yes]
└── Allow force pushes: [no]
```
