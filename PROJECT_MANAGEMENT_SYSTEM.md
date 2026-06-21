# Project Management System (Jira Clone)

## 1. Overview

### Project Name
Project Management System

### Objective
Build a project and task management system similar to Jira, supporting task management,
members, sprints, workflows and real-time project progress tracking.

### Target Users
* Project Manager
* Developer
* Tester
* Product Owner
* Administrator

---

# 2. Technology Stack

## Monorepo
* npm workspaces
* `apps/api` - NestJS backend application
* `apps/web` - React frontend application
* `packages/config` - shared configuration constants and env schemas used by both apps
* `packages/contracts` - shared API and realtime TypeScript contracts
* Root `npm start` starts both API and Web in development mode

## Frontend
* ReactJS + TypeScript
* Ant Design
* React Query - server state (API cache, mutations)
* Zustand - UI/local state only (modal open, sidebar, drag state)
* dnd-kit

## Backend
* NestJS + TypeScript
* TypeORM
* PostgreSQL
* Redis (session cache, pub/sub for Socket)
* Socket.IO

## Infrastructure
* Docker + Docker Compose
* Nginx
* GitHub Actions
* AWS S3 + Presigned URL (upload directly from client, not through backend)

---

# 3. MVP Scope

## Authentication

### Features
* Register / Login / Logout
* Refresh Token
* Change Password

### Checkpoint
* [ ] JWT Authentication (access token 15m, refresh token 7d)
* [ ] Refresh Token rotation
* [ ] Role-based Access Control (Admin, PM, Member, Viewer)
* [ ] Socket.IO JWT handshake authentication

---

## User Management

### Features
* User Profile / Avatar / User Search

### Checkpoint
* [ ] User CRUD
* [ ] Profile Management
* [ ] Avatar Upload (S3)

---

## Project Management

### Features
* Create / Edit / Delete Project
* Invite Members
* Project Key (Example: "PROJ" -> task will be PROJ-1, PROJ-2)

### Checkpoint
* [ ] Project CRUD
* [ ] Project Member Management (role per project)
* [ ] Project Settings
* [ ] Project Key auto-generate & unique validation

---

## Task Management

### Task Information
* Title, Description
* Status, Priority
* Assignee, Reporter
* Start Date, Due Date
* Sprint (optional), Epic (optional)
* Labels (multiple)

### Checkpoint
* [ ] Create / Update / Delete Task
* [ ] Assign Task
* [ ] Change Status (with validation workflow)
* [ ] Change Priority
* [ ] Filter tasks by: project, assignee, status, priority, sprint, epic, label
* [ ] Automatic task key (eg PROJ-1)

---

## Task Status Workflow

```
Backlog -> To Do -> In Progress -> Review -> Done
                                        ↑
(can reopen on In Progress)
```

### Checkpoint
* [ ] Status Configuration per project
* [ ] Workflow Validation (don't skip steps except Admin/PM)
* [ ] Reopen task (Done -> In Progress)

---

## Kanban Board

### Features
* Drag & Drop Task
* Realtime Update
* Column by Status
* Filter by Assignee / Label / Priority

### Checkpoint
* [ ] Board UI
* [ ] Drag & Drop (dnd-kit)
* [ ] Realtime sync qua Socket.IO
* [ ] Filter panel

---

## Comment System

### Features
* Add / Edit / Delete Comment
* Reply (simple thread, 1 level)
* Mention User (@username)

### Checkpoint
* [ ] Comment CRUD
* [ ] Reply (parent_id)
* [ ] Mention User (parse @mention -> notification)

---

## Attachment Management

### Features
* Upload File (via Presigned URL directly to S3)
* Download / Delete File
* Preview (image, PDF)

### Checkpoint
* [ ] S3 Presigned URL Integration
* [ ] File type & size validation (max 25MB, whitelist extension)
* [ ] Preview Support (image inline, PDF link)
* [ ] Virus scan hook (optional, can use ClamAV or skip for MVP)

---

# 4. Database Design

## users
```sql
id            UUID PK
name          VARCHAR(100)
email         VARCHAR(255) UNIQUE
password      VARCHAR(255)
avatar        VARCHAR(500)
role          ENUM('admin', 'user')  -- system-level role
created_at    TIMESTAMP
updated_at    TIMESTAMP
```

## projects
```sql
id            UUID PK
name          VARCHAR(255)
key           VARCHAR(10) UNIQUE  -- VD: "PROJ"
description   TEXT
owner_id      UUID FK -> users
created_at    TIMESTAMP
updated_at    TIMESTAMP
```

## project_members
```sql
id            UUID PK
project_id    UUID FK -> projects
user_id       UUID FK -> users
role          ENUM('pm', 'member', 'viewer')
created_at    TIMESTAMP
UNIQUE(project_id, user_id)
```

## sprints
```sql
id            UUID PK
project_id    UUID FK -> projects
name          VARCHAR(255)
goal          TEXT
status        ENUM('planning', 'active', 'completed')
start_date    DATE
end_date      DATE
created_at    TIMESTAMP
updated_at    TIMESTAMP
```

## epics
```sql
id            UUID PK
project_id    UUID FK -> projects
title         VARCHAR(255)
description   TEXT
status        ENUM('open', 'in_progress', 'done')
created_at    TIMESTAMP
updated_at    TIMESTAMP
```

## labels
```sql
id            UUID PK
project_id    UUID FK -> projects
name          VARCHAR(100)
color         VARCHAR(7)  -- hex color
```

## tasks
```sql
id            UUID PK
project_id    UUID FK -> projects
sprint_id     UUID FK -> sprints (nullable)
epic_id       UUID FK -> epics (nullable)
key           VARCHAR(20)  -- VD: "PROJ-1", auto-generated
title         VARCHAR(500)
description   TEXT
status        ENUM('backlog','todo','in_progress','review','done')
priority      ENUM('lowest','low','medium','high','highest')
assignee_id   UUID FK -> users (nullable)
reporter_id   UUID FK -> users
start_date    DATE
due_date      DATE
created_at    TIMESTAMP
updated_at    TIMESTAMP
```

## task_labels
```sql
task_id       UUID FK -> tasks
label_id      UUID FK -> labels
PRIMARY KEY (task_id, label_id)
```

## task_comments
```sql
id            UUID PK
task_id       UUID FK -> tasks
user_id       UUID FK -> users
parent_id     UUID FK -> task_comments (nullable, reply)
content       TEXT
created_at    TIMESTAMP
updated_at    TIMESTAMP
```

## task_attachments
```sql
id            UUID PK
task_id       UUID FK -> tasks
file_name     VARCHAR(255)
file_url      VARCHAR(500)
file_size     BIGINT  -- bytes
mime_type     VARCHAR(100)
uploaded_by   UUID FK -> users
created_at    TIMESTAMP
```

## task_histories
```sql
id            UUID PK
task_id       UUID FK -> tasks
field_name    VARCHAR(100)
old_value     TEXT
new_value     TEXT
updated_by    UUID FK -> users
created_at    TIMESTAMP
```

## notifications
```sql
id            UUID PK
user_id       UUID FK -> users  -- recipient
actor_id UUID FK -> users -- trigger person
type          ENUM('assignment','comment','mention','deadline')
entity_type   VARCHAR(50)  -- 'task', 'comment'
entity_id     UUID
is_read       BOOLEAN DEFAULT false
created_at    TIMESTAMP
```

---

# 5. Permission Matrix

| Action                  | Admin | PM  | Member | Viewer |
|-------------------------|-------|-----|--------|--------|
| Create Project          | [yes]    | [yes]  | [no]     | [no]     |
| Edit Project            | [yes]    | [yes]  | [no]     | [no]     |
| Delete Project          | [yes]    | [no]  | [no]     | [no]     |
| Manage Members          | [yes]    | [yes]  | [no]     | [no]     |
| Create Task             | [yes]    | [yes]  | [yes]     | [no]     |
| Edit Task               | [yes]    | [yes]  | [yes]*    | [no]     |
| Delete Task             | [yes]    | [yes]  | [no]     | [no]     |
| Assign Task             | [yes]    | [yes]  | [yes]*    | [no]     |
| Change Task Status      | [yes]    | [yes]  | [yes]     | [no]     |
| Comment                 | [yes]    | [yes]  | [yes]     | [no]     |
| Edit/Delete Own Comment | [yes]    | [yes]  | [yes]     | [no]     |
| Delete Any Comment      | [yes]    | [yes]  | [no]     | [no]     |
| Upload Attachment       | [yes]    | [yes]  | [yes]     | [no]     |
| Delete Attachment       | [yes]    | [yes]  | own    | [no]     |
| Manage Sprint           | [yes]    | [yes]  | [no]     | [no]     |
| View Project/Tasks      | [yes]    | [yes]  | [yes]     | [yes]     |

> \* Members only edit/assign tasks created or assigned by themselves

---

# 6. API Modules

## Auth
```
POST /auth/register
POST /auth/login
POST /auth/refresh
POST /auth/logout
```

## Users
```
GET    /users
GET    /users/:id
PATCH  /users/:id
POST   /users/:id/avatar
```

## Projects
```
POST   /projects
GET    /projects
GET    /projects/:id
PATCH  /projects/:id
DELETE /projects/:id
```

## Project Members
```
GET    /projects/:id/members
POST   /projects/:id/members
PATCH  /projects/:id/members/:userId    -- change role
DELETE /projects/:id/members/:userId
```

## Tasks
```
POST   /projects/:projectId/tasks
GET    /projects/:projectId/tasks       -- filter: status, priority, assignee, sprint, epic, label
GET    /tasks/:id
PATCH  /tasks/:id
DELETE /tasks/:id
```

## Comments
```
POST   /tasks/:id/comments
GET    /tasks/:id/comments
PATCH  /comments/:id
DELETE /comments/:id
```

## Attachments
```
POST   /tasks/:id/attachments/presign   -- get presigned URL
POST /tasks/:id/attachments -- confirm upload after uploading to S3
DELETE /attachments/:id
```

## Sprints
```
POST   /projects/:id/sprints
GET    /projects/:id/sprints
PATCH  /sprints/:id
POST   /sprints/:id/start
POST   /sprints/:id/complete
```

## Epics
```
POST   /projects/:id/epics
GET    /projects/:id/epics
PATCH  /epics/:id
DELETE /epics/:id
```

## Labels
```
POST   /projects/:id/labels
GET    /projects/:id/labels
PATCH  /labels/:id
DELETE /labels/:id
```

## Notifications
```
GET /notifications -- of current user
PATCH  /notifications/:id/read
POST   /notifications/read-all
```

## Dashboard
```
GET    /projects/:id/dashboard     -- stats: total, completed, overdue, by-status
```

---

# 7. Realtime Features

## Socket.IO Setup
* Client authenticates with JWT in handshake query: `?token=<access_token>`
* Join room by project: `socket.join('project:' + projectId)`

## Events

### Server -> Client
```
task:created          { task }
task:updated          { taskId, changes }
task:deleted          { taskId }
task:statusChanged    { taskId, oldStatus, newStatus, updatedBy }
comment:created       { comment }
comment:updated       { comment }
comment:deleted       { commentId, taskId }
attachment:created    { attachment }
notification:new      { notification }
```

### Client -> Server
```
board:subscribe       { projectId }
board:unsubscribe     { projectId }
```

### Checkpoint
* [ ] Socket.IO Setup + JWT middleware
* [ ] Room By Project
* [ ] Realtime Board Update
* [ ] Reconnect handling (client automatically re-subscribes when reconnecting)

---

# 8. Advanced Features

## Sprint
* [ ] Create / Edit Sprint
* [ ] Start Sprint (only 1 sprint active at a time per project)
* [ ] Complete Sprint (move incomplete tasks -> backlog or new sprint)
* [ ] Sprint Backlog view

## Epic
* [ ] Create Epic
* [ ] Link Task To Epic
* [ ] Epic Progress (% completed based on tasks)

## Labels
* [ ] Label CRUD per project
* [ ] Assign multiple labels per task
* [ ] Filter by label

## Notification
* [ ] Assignment Notification
* [ ] Comment/Mention Notification
* [ ] Deadline Notification (cron job check daily)
* [ ] Mark as read / read all

---

# 9. Reporting

## Dashboard Widgets
* Total / Completed / Overdue Tasks
* Tasks by Status (pie chart)
* Active Sprint progress
* Team workload (tasks per assignee)

### Checkpoint
* [ ] Dashboard API
* [ ] Statistics Service
* [ ] Frontend Chart (Recharts or Ant Design Charts)

---

# 10. Deployment

## Docker Services
```
web         (React build from apps/web served by Nginx)
api         (NestJS app from apps/api)
postgres
redis
nginx       (reverse proxy)
```

### Checklist
* [ ] Dockerfile for `apps/web` and `apps/api`
* [ ] docker-compose.yml (dev + prod)
* [ ] .env management (no commit secrets)
* [ ] GitHub Actions CI: lint -> test -> build -> deploy
* [ ] Production: SSL/TLS, domain, health check endpoint
* [ ] DB migration strategy (TypeORM migrations, do not use sync: true on prod)

---

# 11. Development Roadmap

## Phase 0 - Infrastructure Setup (prerequisite)
* [ ] Monorepo with `apps/api`, `apps/web`, and shared packages
* [ ] Root start script starts API and Web together
* [ ] Shared config package for API and Web
* [ ] Docker Compose (postgres, redis)
* [ ] NestJS boilerplate in `apps/api` + TypeORM config
* [ ] React boilerplate in `apps/web` + Ant Design + React Query
* [ ] S3 bucket + IAM policy + Presigned URL flow
* [ ] Basic CI/CD pipeline

## Phase 1 - Foundation
* [ ] Authentication (JWT + Refresh Token)
* [ ] User Management
* [ ] Project Management + Project Key

## Phase 2 - Core Task Features
* [ ] Task CRUD + Task Key
* [ ] Task History auto-log
* [ ] Comment System (with reply)
* [ ] Attachment Upload (Presigned URL)

## Phase 3 - Kanban Board
* [ ] Board UI with status columns
* [ ] Drag & Drop (dnd-kit)
* [ ] Status Workflow validation
* [ ] Filter panel

## Phase 4 - Collaboration & Realtime
* [ ] Socket.IO setup + JWT auth
* [ ] Realtime board update
* [ ] Notification system
* [ ] Mention in comments

## Phase 5 - Jira-like Features
* [ ] Sprint (create, start, complete)
* [ ] Epic (create, link, progress)
* [ ] Labels
* [ ] Dashboard & Reports

---

# 12. Future Enhancements

## AI Assistant
* Generate Task Description
* Auto Assign based on workload
* Sprint Summary
* Risk Detection
* Project Health Analysis

## Integrations
* Slack / Discord webhook
* GitHub / GitLab (link PR to task)
* Google Calendar (sync deadline)

---

# Success Criteria

MVP is completed when:
* Users can register, log in, create projects
* Create and manage tasks with complete information
* Kanban Board works with drag & drop
* Role assignment works properly
* Comments, mentions, attachments work
* Realtime updates when tasks change
* Deploy production successfully with:
  * API response time < 500ms (p95)
* Uptime > 99% in the first 30 days
  * Unit test coverage > 60% for backend services
