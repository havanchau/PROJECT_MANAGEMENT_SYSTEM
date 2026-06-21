# TICKET-031: Create Tasks Table Migration

| Field | Value |
|-------|-------|
| **Ticket ID** | TICKET-031 |
| **Title** | Create Tasks Table Migration |
| **Phase** | Phase 2 - Core Task Features |
| **Module** | Task Management / Database |
| **Priority** | Critical |
| **Estimated Effort** | 3 Story Points |
| **Dependencies** | TICKET-007 (Projects Table Migration), TICKET-019 (Sprints Table), TICKET-021 (Epics Table), TICKET-023 (Labels Table) |

---

## Description

Create migrations for all tables related to Task Management. This is the most important foundation step of Phase 2, all other tickets in this phase depend on this migration.

Need to create the following tables:
1. **tasks** - Main table stores task information
2. **task_labels** - Junction table for many-to-many relationships between tasks and labels
3. **task_comments** - Table to store comments on tasks (supports 1-level reply)
4. **task_attachments** - Attachment metadata table
5. **task_histories** - Table to store task change history

All tables need to have proper indexes to ensure performance for common queries.

---

## Acceptance Criteria

- [ ] Table `tasks` is created with full columns according to spec:
  - `id` (UUID PK), `project_id` (UUID FK -> projects), `sprint_id` (UUID FK -> sprints, nullable), `epic_id` (UUID FK -> epics, nullable)
  - `key` (VARCHAR(20), unique), `title` (VARCHAR(500)), `description` (TEXT)
  - `status` ENUM('backlog','todo','in_progress','review','done') DEFAULT 'backlog'
  - `priority` ENUM('lowest','low','medium','high','highest') DEFAULT 'medium'
  - `assignee_id` (UUID FK -> users, nullable), `reporter_id` (UUID FK -> users, NOT NULL)
  - `start_date` (DATE, nullable), `due_date` (DATE, nullable)
  - `deleted_at` (TIMESTAMP, nullable) - for soft delete
  - `created_at` (TIMESTAMP), `updated_at` (TIMESTAMP)
- [ ] Table `task_labels` created with composite PK (task_id, label_id)
- [ ] Table `task_comments` created with `parent_id` self-referential FK (nullable)
- [ ] `task_attachments` table is created with metadata fields (file_name, file_url, file_size, mime_type, uploaded_by)
- [ ] Table `task_histories` is created with fields: field_name, old_value, new_value, updated_by
- [ ] Indexes created on: `tasks.project_id`, `tasks.assignee_id`, `tasks.sprint_id`, `tasks.epic_id`, `tasks.status`, `tasks.priority`, `tasks.key`
- [ ] Index on `task_comments.task_id` and `task_comments.parent_id`
- [ ] Index on `task_attachments.task_id`
- [ ] Index on `task_histories.task_id`
- [ ] Migration can run up/down successfully
- [ ] Foreign key constraints are correct with appropriate ON DELETE behavior

---

## Technical Notes

- **Framework**: TypeORM migrations (NestJS)
- **UUID**: Use `uuid_generate_v4()` or `gen_random_uuid()` for PostgreSQL
- **Enum**: Use PostgreSQL ENUM type or TypeORM enum
- **Soft Delete**: Add `deleted_at` column to `tasks` table to support soft delete (using TypeORM `@DeleteDateColumn()`)
- **ON DELETE behavior**:
- `tasks.project_id` -> CASCADE (deleting project will delete tasks)
- `tasks.assignee_id` -> SET NULL (deleting user does not delete task)
- `tasks.reporter_id` -> RESTRICT (do not allow users to be deleted if there are still tasks)
  - `task_comments.task_id` -> CASCADE
  - `task_attachments.task_id` -> CASCADE
  - `task_histories.task_id` -> CASCADE
- **Pattern**: Create TypeORM Entity first, then generate migration from entity

---

## Database Changes

### Table: `tasks`
```sql
id            UUID PK DEFAULT gen_random_uuid()
project_id    UUID FK -> projects NOT NULL
sprint_id     UUID FK -> sprints (nullable)
epic_id       UUID FK -> epics (nullable)
key           VARCHAR(20) UNIQUE NOT NULL
title         VARCHAR(500) NOT NULL
description   TEXT
status        ENUM('backlog','todo','in_progress','review','done') DEFAULT 'backlog'
priority      ENUM('lowest','low','medium','high','highest') DEFAULT 'medium'
assignee_id   UUID FK -> users (nullable)
reporter_id   UUID FK -> users NOT NULL
start_date    DATE
due_date      DATE
deleted_at    TIMESTAMP (nullable)
created_at    TIMESTAMP DEFAULT NOW()
updated_at    TIMESTAMP DEFAULT NOW()
```

### Table: `task_labels`
```sql
task_id       UUID FK -> tasks NOT NULL
label_id      UUID FK -> labels NOT NULL
PRIMARY KEY (task_id, label_id)
```

### Table: `task_comments`
```sql
id            UUID PK DEFAULT gen_random_uuid()
task_id       UUID FK -> tasks NOT NULL
user_id       UUID FK -> users NOT NULL
parent_id     UUID FK -> task_comments (nullable)
content       TEXT NOT NULL
created_at    TIMESTAMP DEFAULT NOW()
updated_at    TIMESTAMP DEFAULT NOW()
```

### Table: `task_attachments`
```sql
id            UUID PK DEFAULT gen_random_uuid()
task_id       UUID FK -> tasks NOT NULL
file_name     VARCHAR(255) NOT NULL
file_url      VARCHAR(500) NOT NULL
file_size     BIGINT NOT NULL
mime_type     VARCHAR(100) NOT NULL
uploaded_by   UUID FK -> users NOT NULL
created_at    TIMESTAMP DEFAULT NOW()
```

### Table: `task_histories`
```sql
id            UUID PK DEFAULT gen_random_uuid()
task_id       UUID FK -> tasks NOT NULL
field_name    VARCHAR(100) NOT NULL
old_value     TEXT
new_value     TEXT
updated_by    UUID FK -> users NOT NULL
created_at    TIMESTAMP DEFAULT NOW()
```

---

## Files to Create/Modify

### Create:
- `backend/src/modules/tasks/entities/task.entity.ts`
- `backend/src/modules/tasks/entities/task-label.entity.ts`
- `backend/src/modules/comments/entities/task-comment.entity.ts`
- `backend/src/modules/attachments/entities/task-attachment.entity.ts`
- `backend/src/modules/tasks/entities/task-history.entity.ts`
- `backend/src/database/migrations/XXXXXX-CreateTasksTables.ts`

### Modify:
- `backend/src/modules/projects/entities/project.entity.ts` - add relation `tasks`
- `backend/src/modules/sprints/entities/sprint.entity.ts` - add relation `tasks`
- `backend/src/modules/epics/entities/epic.entity.ts` - add relation `tasks`
- `backend/src/modules/labels/entities/label.entity.ts` - add relation `tasks`

---

## Testing Requirements

- [ ] Migration ran successfully on an empty PostgreSQL database
- [ ] Migration rollback (down) without error
- [ ] All FK constraints work properly
- [ ] Indexes are created correctly (verify with `\di` in psql)
- [ ] Soft delete works (deleted_at is set, record is not physically deleted)
- [ ] Enum values ​​are correct for status and priority
- [ ] Composite PK on task_labels works (no duplicates)
