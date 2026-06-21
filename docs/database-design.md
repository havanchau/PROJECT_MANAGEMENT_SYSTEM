# Database Design - Project Management System (Jira Clone)

> Document describing PostgreSQL database design, including ER Diagram, detailed descriptions of tables, relations, indexing, migration and seeding strategies.

---

## 1. ER Diagram

```mermaid
erDiagram
    users {
        UUID id PK
        VARCHAR name
        VARCHAR email UK
        VARCHAR password
        VARCHAR avatar
        ENUM role "admin | user"
        TIMESTAMP created_at
        TIMESTAMP updated_at
    }

    projects {
        UUID id PK
        VARCHAR name
        VARCHAR key UK "e.g. PROJ"
        TEXT description
        UUID owner_id FK
        TIMESTAMP created_at
        TIMESTAMP updated_at
    }

    project_members {
        UUID id PK
        UUID project_id FK
        UUID user_id FK
        ENUM role "pm | member | viewer"
        TIMESTAMP created_at
    }

    sprints {
        UUID id PK
        UUID project_id FK
        VARCHAR name
        TEXT goal
        ENUM status "planning | active | completed"
        DATE start_date
        DATE end_date
        TIMESTAMP created_at
        TIMESTAMP updated_at
    }

    epics {
        UUID id PK
        UUID project_id FK
        VARCHAR title
        TEXT description
        ENUM status "open | in_progress | done"
        TIMESTAMP created_at
        TIMESTAMP updated_at
    }

    labels {
        UUID id PK
        UUID project_id FK
        VARCHAR name
        VARCHAR color "hex e.g. #FF5733"
    }

    tasks {
        UUID id PK
        UUID project_id FK
        UUID sprint_id FK "nullable"
        UUID epic_id FK "nullable"
        VARCHAR key UK "e.g. PROJ-1"
        VARCHAR title
        TEXT description
        ENUM status "backlog | todo | in_progress | review | done"
        ENUM priority "lowest | low | medium | high | highest"
        UUID assignee_id FK "nullable"
        UUID reporter_id FK
        DATE start_date
        DATE due_date
        TIMESTAMP created_at
        TIMESTAMP updated_at
    }

    task_labels {
        UUID task_id FK "PK"
        UUID label_id FK "PK"
    }

    task_comments {
        UUID id PK
        UUID task_id FK
        UUID user_id FK
        UUID parent_id FK "nullable, self-ref"
        TEXT content
        TIMESTAMP created_at
        TIMESTAMP updated_at
    }

    task_attachments {
        UUID id PK
        UUID task_id FK
        VARCHAR file_name
        VARCHAR file_url
        BIGINT file_size "bytes"
        VARCHAR mime_type
        UUID uploaded_by FK
        TIMESTAMP created_at
    }

    task_histories {
        UUID id PK
        UUID task_id FK
        VARCHAR field_name
        TEXT old_value
        TEXT new_value
        UUID updated_by FK
        TIMESTAMP created_at
    }

    notifications {
        UUID id PK
        UUID user_id FK "recipient"
        UUID actor_id FK "trigger user"
        ENUM type "assignment | comment | mention | deadline"
        VARCHAR entity_type "task | comment"
        UUID entity_id
        BOOLEAN is_read "default false"
        TIMESTAMP created_at
    }

    users ||--o{ projects : "owns"
    users ||--o{ project_members : "belongs to"
    projects ||--o{ project_members : "has"
    projects ||--o{ sprints : "has"
    projects ||--o{ epics : "has"
    projects ||--o{ labels : "has"
    projects ||--o{ tasks : "has"
    sprints ||--o{ tasks : "contains"
    epics ||--o{ tasks : "groups"
    users ||--o{ tasks : "assigned to"
    users ||--o{ tasks : "reported by"
    tasks ||--o{ task_labels : "tagged with"
    labels ||--o{ task_labels : "applied to"
    tasks ||--o{ task_comments : "has"
    users ||--o{ task_comments : "writes"
    task_comments ||--o{ task_comments : "replies to"
    tasks ||--o{ task_attachments : "has"
    users ||--o{ task_attachments : "uploads"
    tasks ||--o{ task_histories : "tracks"
    users ||--o{ task_histories : "modified by"
    users ||--o{ notifications : "receives"
    users ||--o{ notifications : "triggers"
```

---

## 2. Table Descriptions

### 2.1 `users` - System users

Stores user account information. Each user has a system-level role (`admin` or `user`).

| Columns | Type | Constraints | Description |
|---|---|---|---|
| `id` | `UUID` | `PK`, `DEFAULT gen_random_uuid()` | Primary key |
| `name` | `VARCHAR(100)` | `NOT NULL` | Display name |
| `email` | `VARCHAR(255)` | `NOT NULL`, `UNIQUE` | Login email (unique) |
| `password` | `VARCHAR(255)` | `NOT NULL` | Bcrypt hashed password |
| `avatar` | `VARCHAR(500)` | `NULLABLE` | Profile image URL (S3) |
| `role` | `ENUM('admin', 'user')` | `NOT NULL`, `DEFAULT 'user'` | System-level roles |
| `created_at` | `TIMESTAMP` | `NOT NULL`, `DEFAULT NOW()` | Creation time |
| `updated_at` | `TIMESTAMP` | `NOT NULL`, `DEFAULT NOW()` | Last update time |

### 2.2 `projects` - Projects

Each project has a unique key (eg `PROJ`) used to automatically generate task keys.

| Columns | Type | Constraints | Description |
|---|---|---|---|
| `id` | `UUID` | `PK` | Primary key |
| `name` | `VARCHAR(255)` | `NOT NULL` | Project name |
| `key` | `VARCHAR(10)` | `NOT NULL`, `UNIQUE` | Project code (uppercase, e.g. `PROJ`) |
| `description` | `TEXT` | `NULLABLE` | Project description |
| `owner_id` | `UUID` | `FK -> users(id)`, `NOT NULL` | Creator/owner |
| `created_at` | `TIMESTAMP` | `NOT NULL`, `DEFAULT NOW()` | Creation time |
| `updated_at` | `TIMESTAMP` | `NOT NULL`, `DEFAULT NOW()` | Last update time |

### 2.3 `project_members` - Project members

N-N relationship table between `users` and `projects`, each record contains a role in the project.

| Columns | Type | Constraints | Description |
|---|---|---|---|
| `id` | `UUID` | `PK` | Primary key |
| `project_id` | `UUID` | `FK -> projects(id)`, `NOT NULL` | Project |
| `user_id` | `UUID` | `FK -> users(id)`, `NOT NULL` | User |
| `role` | `ENUM('pm', 'member', 'viewer')` | `NOT NULL`, `DEFAULT 'member'` | Role in project |
| `created_at` | `TIMESTAMP` | `NOT NULL`, `DEFAULT NOW()` | Time added |

> **Constraint:** `UNIQUE(project_id, user_id)` - A user has only one role in each project.

### 2.4 `sprints` - Sprint

Each project can have many sprints, but only **1 sprint active** at a time.

| Columns | Type | Constraints | Description |
|---|---|---|---|
| `id` | `UUID` | `PK` | Primary key |
| `project_id` | `UUID` | `FK -> projects(id)`, `NOT NULL` | Project ownership |
| `name` | `VARCHAR(255)` | `NOT NULL` | Sprint name |
| `goal` | `TEXT` | `NULLABLE` | Sprint goal |
| `status` | `ENUM('planning', 'active', 'completed')` | `NOT NULL`, `DEFAULT 'planning'` | Status |
| `start_date` | `DATE` | `NULLABLE` | Start date |
| `end_date` | `DATE` | `NULLABLE` | End date |
| `created_at` | `TIMESTAMP` | `NOT NULL`, `DEFAULT NOW()` | Creation time |
| `updated_at` | `TIMESTAMP` | `NOT NULL`, `DEFAULT NOW()` | Last update time |

### 2.5 `epics` - Epic

Group related tasks into a larger epic.

| Columns | Type | Constraints | Description |
|---|---|---|---|
| `id` | `UUID` | `PK` | Primary key |
| `project_id` | `UUID` | `FK -> projects(id)`, `NOT NULL` | Project ownership |
| `title` | `VARCHAR(255)` | `NOT NULL` | Epic title |
| `description` | `TEXT` | `NULLABLE` | Detailed description |
| `status` | `ENUM('open', 'in_progress', 'done')` | `NOT NULL`, `DEFAULT 'open'` | Status |
| `created_at` | `TIMESTAMP` | `NOT NULL`, `DEFAULT NOW()` | Creation time |
| `updated_at` | `TIMESTAMP` | `NOT NULL`, `DEFAULT NOW()` | Last update time |

### 2.6 `labels` - Labels

Labels are used to classify tasks, belonging to a specific project.

| Columns | Type | Constraints | Description |
|---|---|---|---|
| `id` | `UUID` | `PK` | Primary key |
| `project_id` | `UUID` | `FK -> projects(id)`, `NOT NULL` | Project ownership |
| `name` | `VARCHAR(100)` | `NOT NULL` | Label name |
| `color` | `VARCHAR(7)` | `NOT NULL` | Hex color code (e.g. `#FF5733`) |

### 2.7 `tasks` - Tasks

The central table of the system, containing all information about tasks.

| Columns | Type | Constraints | Description |
|---|---|---|---|
| `id` | `UUID` | `PK` | Primary key |
| `project_id` | `UUID` | `FK -> projects(id)`, `NOT NULL` | Project |
| `sprint_id` | `UUID` | `FK -> sprints(id)`, `NULLABLE` | Sprint (if any) |
| `epic_id` | `UUID` | `FK -> epics(id)`, `NULLABLE` | Epic (if any) |
| `key` | `VARCHAR(20)` | `NOT NULL`, `UNIQUE` | Task key (auto: `PROJ-1`) |
| `title` | `VARCHAR(500)` | `NOT NULL` | Task title |
| `description` | `TEXT` | `NULLABLE` | Detailed description |
| `status` | `ENUM(...)` | `NOT NULL`, `DEFAULT 'backlog'` | `backlog \| todo \| in_progress \| review \| done` |
| `priority` | `ENUM(...)` | `NOT NULL`, `DEFAULT 'medium'` | `lowest \| low \| medium \| high \| highest` |
| `assignee_id` | `UUID` | `FK -> users(id)`, `NULLABLE` | Assigned person |
| `reporter_id` | `UUID` | `FK -> users(id)`, `NOT NULL` | Creator / report |
| `start_date` | `DATE` | `NULLABLE` | Start date |
| `due_date` | `DATE` | `NULLABLE` | Expiry date |
| `created_at` | `TIMESTAMP` | `NOT NULL`, `DEFAULT NOW()` | Creation time |
| `updated_at` | `TIMESTAMP` | `NOT NULL`, `DEFAULT NOW()` | Last update time |

### 2.8 `task_labels` - Label the Task

N-N junction table between `tasks` and `labels`.

| Columns | Type | Constraints | Description |
|---|---|---|---|
| `task_id` | `UUID` | `FK -> tasks(id)`, `PK` | Task |
| `label_id` | `UUID` | `FK -> labels(id)`, `PK` | Label |

> **Primary Key:** Composite `(task_id, label_id)`

### 2.9 `task_comments` - Comments

Supports 1-level reply (simple thread) via `parent_id`.

| Columns | Type | Constraints | Description |
|---|---|---|---|
| `id` | `UUID` | `PK` | Primary key |
| `task_id` | `UUID` | `FK -> tasks(id)`, `NOT NULL` | Tasks are commented |
| `user_id` | `UUID` | `FK -> users(id)`, `NOT NULL` | Commenter |
| `parent_id` | `UUID` | `FK -> task_comments(id)`, `NULLABLE` | Reply to any comment (self-reference) |
| `content` | `TEXT` | `NOT NULL` | Comment content |
| `created_at` | `TIMESTAMP` | `NOT NULL`, `DEFAULT NOW()` | Creation time |
| `updated_at` | `TIMESTAMP` | `NOT NULL`, `DEFAULT NOW()` | Last update time |

### 2.10 `task_attachments` - File attachments

Metadata of the file uploaded to S3. The actual file is on S3, only the URL reference is saved.

| Columns | Type | Constraints | Description |
|---|---|---|---|
| `id` | `UUID` | `PK` | Primary key |
| `task_id` | `UUID` | `FK -> tasks(id)`, `NOT NULL` | Related tasks |
| `file_name` | `VARCHAR(255)` | `NOT NULL` | Original file name |
| `file_url` | `VARCHAR(500)` | `NOT NULL` | S3 URL |
| `file_size` | `BIGINT` | `NOT NULL` | File size (bytes) |
| `mime_type` | `VARCHAR(100)` | `NOT NULL` | MIME type (e.g. `image/png`) |
| `uploaded_by` | `UUID` | `FK -> users(id)`, `NOT NULL` | Uploader |
| `created_at` | `TIMESTAMP` | `NOT NULL`, `DEFAULT NOW()` | Upload time |

### 2.11 `task_histories` - Change history

Automatically log all changes on tasks (status, assignee, priority, etc.).

| Columns | Type | Constraints | Description |
|---|---|---|---|
| `id` | `UUID` | `PK` | Primary key |
| `task_id` | `UUID` | `FK -> tasks(id)`, `NOT NULL` | Task is changed |
| `field_name` | `VARCHAR(100)` | `NOT NULL` | Change field name (e.g. `status`) |
| `old_value` | `TEXT` | `NULLABLE` | Old value |
| `new_value` | `TEXT` | `NULLABLE` | New value |
| `updated_by` | `UUID` | `FK -> users(id)`, `NOT NULL` | Implementer |
| `created_at` | `TIMESTAMP` | `NOT NULL`, `DEFAULT NOW()` | Time of change |

### 2.12 `notifications` - Notifications

Push notifications for important events. Realtime support via Socket.IO.

| Columns | Type | Constraints | Description |
|---|---|---|---|
| `id` | `UUID` | `PK` | Primary key |
| `user_id` | `UUID` | `FK -> users(id)`, `NOT NULL` | Notification recipient |
| `actor_id` | `UUID` | `FK -> users(id)`, `NOT NULL` | Action trigger |
| `type` | `ENUM(...)` | `NOT NULL` | `assignment \| comment \| mention \| deadline` |
| `entity_type` | `VARCHAR(50)` | `NOT NULL` | Entity type (`task`, `comment`) |
| `entity_id` | `UUID` | `NOT NULL` | ID of the related entity |
| `is_read` | `BOOLEAN` | `NOT NULL`, `DEFAULT false` | Have you read it yet |
| `created_at` | `TIMESTAMP` | `NOT NULL`, `DEFAULT NOW()` | Creation time |

---

## 3. Relationships - Explaining Relationships

### Key relationships

| Relationship | Type | Description |
|---|---|---|
| `users` -> `projects` | 1:N | One user owns many projects (owner) |
| `projects` ↔ `users` via `project_members` | N:N | Many users participate in many projects, each record has a role |
| `projects` -> `sprints` | 1:N | A project has many sprints |
| `projects` -> `epics` | 1:N | A project with many epics |
| `projects` -> `labels` | 1:N | A project has many labels |
| `projects` -> `tasks` | 1:N | A project has many tasks |
| `sprints` -> `tasks` | 1:N (optional) | A sprint contains many tasks, tasks may not belong to the sprint |
| `epics` -> `tasks` | 1:N (optional) | An epic groups many tasks, tasks may not belong to epic |
| `tasks` ↔ `labels` via `task_labels` | N:N | One task is attached to many labels, one label is attached to many tasks |
| `tasks` -> `task_comments` | 1:N | A task has many comments |
| `task_comments` -> `task_comments` | Self-ref 1:N | Reply 1 level (parent -> children) |
| `tasks` -> `task_attachments` | 1:N | A task has many attached files |
| `tasks` -> `task_histories` | 1:N | A task has many history records |
| `users` -> `notifications` | 1:N | One user receives many notifications |

### Cascade Rules

| Parent | Child | ON DELETE |
|---|---|---|
| `projects` | `project_members` | `CASCADE` |
| `projects` | `sprints` | `CASCADE` |
| `projects` | `epics` | `SET NULL` (keep tasks) |
| `projects` | `labels` | `CASCADE` |
| `projects` | `tasks` | `CASCADE` |
| `tasks` | `task_labels` | `CASCADE` |
| `tasks` | `task_comments` | `CASCADE` |
| `tasks` | `task_attachments` | `CASCADE` (+ delete S3 file) |
| `tasks` | `task_histories` | `CASCADE` |
| `users` | `tasks.assignee_id` | `SET NULL` |
| `users` | `notifications` | `CASCADE` |

---

## 4. Index Recommendations

### Primary Indexes (automatic)

Each table has an index on `PK (id)`.

### Unique Indexes

```sql
-- Users
CREATE UNIQUE INDEX idx_users_email ON users(email);

-- Projects
CREATE UNIQUE INDEX idx_projects_key ON projects(key);

-- Tasks
CREATE UNIQUE INDEX idx_tasks_key ON tasks(key);

-- Project Members (composite unique)
CREATE UNIQUE INDEX idx_project_members_unique
    ON project_members(project_id, user_id);
```

### Foreign Key Indexes

```sql
-- Projects
CREATE INDEX idx_projects_owner_id ON projects(owner_id);

-- Project Members
CREATE INDEX idx_project_members_project_id ON project_members(project_id);
CREATE INDEX idx_project_members_user_id ON project_members(user_id);

-- Sprints
CREATE INDEX idx_sprints_project_id ON sprints(project_id);

-- Epics
CREATE INDEX idx_epics_project_id ON epics(project_id);

-- Labels
CREATE INDEX idx_labels_project_id ON labels(project_id);

-- Tasks
CREATE INDEX idx_tasks_project_id ON tasks(project_id);
CREATE INDEX idx_tasks_sprint_id ON tasks(sprint_id);
CREATE INDEX idx_tasks_epic_id ON tasks(epic_id);
CREATE INDEX idx_tasks_assignee_id ON tasks(assignee_id);
CREATE INDEX idx_tasks_reporter_id ON tasks(reporter_id);

-- Comments
CREATE INDEX idx_comments_task_id ON task_comments(task_id);
CREATE INDEX idx_comments_user_id ON task_comments(user_id);
CREATE INDEX idx_comments_parent_id ON task_comments(parent_id);

-- Attachments
CREATE INDEX idx_attachments_task_id ON task_attachments(task_id);

-- Histories
CREATE INDEX idx_histories_task_id ON task_histories(task_id);

-- Notifications
CREATE INDEX idx_notifications_user_id ON notifications(user_id);
```

### Composite Indexes (for filtering & sorting)

```sql
-- Task filtering: Most common query - filtering tasks by project + filters
CREATE INDEX idx_tasks_project_status
    ON tasks(project_id, status);

CREATE INDEX idx_tasks_project_priority
    ON tasks(project_id, priority);

CREATE INDEX idx_tasks_project_assignee
    ON tasks(project_id, assignee_id);

CREATE INDEX idx_tasks_project_sprint
    ON tasks(project_id, sprint_id);

CREATE INDEX idx_tasks_project_epic
    ON tasks(project_id, epic_id);

-- Task listing sorted by creation date
CREATE INDEX idx_tasks_project_created
    ON tasks(project_id, created_at DESC);

-- Notifications: Get unread notifications for users, sorted newest first
CREATE INDEX idx_notifications_user_unread
    ON notifications(user_id, is_read, created_at DESC);

-- Sprints: Active sprint per project
CREATE INDEX idx_sprints_project_status
    ON sprints(project_id, status);

-- Task Labels: Lookup by label
CREATE INDEX idx_task_labels_label_id
    ON task_labels(label_id);
```

### Partial Indexes (optimal)

```sql
-- Index only unfinished tasks (most common query)
CREATE INDEX idx_tasks_active
    ON tasks(project_id, status)
    WHERE status != 'done';

-- Overdue tasks (dashboard query)
CREATE INDEX idx_tasks_overdue
    ON tasks(project_id, due_date)
    WHERE status != 'done' AND due_date IS NOT NULL;

-- Unread notifications only
CREATE INDEX idx_notifications_unread
    ON notifications(user_id, created_at DESC)
    WHERE is_read = false;
```

---

## 5. Migration Strategy

### Principles

> [!CAUTION]
> **NEVER** use `synchronize: true` on production. It can automatically delete columns/tables when entities change.

### TypeORM Migration Workflow

```bash
# 1. Create new migration from entity changes
npx typeorm migration:generate -d src/database/data-source.ts src/database/migrations/AddSprintGoalColumn

#2. Create empty migration (for custom SQL)
npx typeorm migration:create src/database/migrations/AddCustomIndexes

#3. Run migrations
npx typeorm migration:run -d src/database/data-source.ts

#4. Rollback migration at the end
npx typeorm migration:revert -d src/database/data-source.ts

# 5. Xem migration status
npx typeorm migration:show -d src/database/data-source.ts
```

### Migration File Example

```typescript
// src/database/migrations/1700000000001-CreateUsersTable.ts
import { MigrationInterface, QueryRunner, Table } from 'typeorm';

export class CreateUsersTable1700000000001 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    // Create enum type
    await queryRunner.query(`
      CREATE TYPE "user_role_enum" AS ENUM ('admin', 'user')
    `);

    // Create table
    await queryRunner.createTable(
      new Table({
        name: 'users',
        columns: [
          {
            name: 'id',
            type: 'uuid',
            isPrimary: true,
            generationStrategy: 'uuid',
            default: 'gen_random_uuid()',
          },
          { name: 'name', type: 'varchar', length: '100' },
          { name: 'email', type: 'varchar', length: '255', isUnique: true },
          { name: 'password', type: 'varchar', length: '255' },
          { name: 'avatar', type: 'varchar', length: '500', isNullable: true },
          { name: 'role', type: 'user_role_enum', default: "'user'" },
          { name: 'created_at', type: 'timestamp', default: 'NOW()' },
          { name: 'updated_at', type: 'timestamp', default: 'NOW()' },
        ],
      }),
      true,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropTable('users');
    await queryRunner.query(`DROP TYPE "user_role_enum"`);
  }
}
```

### DataSource Configuration

```typescript
// src/database/data-source.ts
import { DataSource } from 'typeorm';
import { config } from 'dotenv';

config(); // Load .env

export const AppDataSource = new DataSource({
  type: 'postgres',
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '5432'),
  username: process.env.DB_USERNAME || 'postgres',
  password: process.env.DB_PASSWORD || 'postgres',
  database: process.env.DB_DATABASE || 'project_management',
  entities: ['src/**/*.entity.ts'],
  migrations: ['src/database/migrations/*.ts'],
  synchronize: false, // ALWAYS false
  logging: process.env.NODE_ENV === 'development',
});
```

### Migration Order (recommended)

Run migrations in order of dependencies:

| Order | Migration | Depends |
|---|---|---|
| 1 | `CreateUsersTable` | - |
| 2 | `CreateProjectsTable` | `users` |
| 3 | `CreateProjectMembersTable` | `projects`, `users` |
| 4 | `CreateSprintsTable` | `projects` |
| 5 | `CreateEpicsTable` | `projects` |
| 6 | `CreateLabelsTable` | `projects` |
| 7 | `CreateTasksTable` | `projects`, `sprints`, `epics`, `users` |
| 8 | `CreateTaskLabelsTable` | `tasks`, `labels` |
| 9 | `CreateTaskCommentsTable` | `tasks`, `users` |
| 10 | `CreateTaskAttachmentsTable` | `tasks`, `users` |
| 11 | `CreateTaskHistoriesTable` | `tasks`, `users` |
| 12 | `CreateNotificationsTable` | `users` |
| 13 | `AddIndexes` | All tables |

---

## 6. Seeding Strategy

### Development Seeds

```typescript
// src/database/seeds/seed.ts
import { AppDataSource } from '../data-source';
import * as bcrypt from 'bcrypt';

async function seed() {
  const dataSource = await AppDataSource.initialize();

  // 1. Create Admin User
  const adminPassword = await bcrypt.hash('admin123', 10);
  const admin = await dataSource.query(`
    INSERT INTO users (name, email, password, role)
    VALUES ('Admin User', 'admin@example.com', $1, 'admin')
    RETURNING id
  `, [adminPassword]);

  // 2. Create Sample Users
  const userPassword = await bcrypt.hash('user123', 10);
  const users = [];
  const sampleUsers = [
    { name: 'John PM', email: 'john@example.com' },
    { name: 'Jane Dev', email: 'jane@example.com' },
    { name: 'Bob Tester', email: 'bob@example.com' },
  ];

  for (const u of sampleUsers) {
    const result = await dataSource.query(`
      INSERT INTO users (name, email, password, role)
      VALUES ($1, $2, $3, 'user')
      RETURNING id
    `, [u.name, u.email, userPassword]);
    users.push(result[0]);
  }

  // 3. Create Sample Project
  const project = await dataSource.query(`
    INSERT INTO projects (name, key, description, owner_id)
    VALUES ('Demo Project', 'DEMO', 'A sample project for testing', $1)
    RETURNING id
  `, [admin[0].id]);

  // 4. Add Members
  await dataSource.query(`
    INSERT INTO project_members (project_id, user_id, role)
    VALUES ($1, $2, 'pm'), ($1, $3, 'member'), ($1, $4, 'viewer')
  `, [project[0].id, users[0].id, users[1].id, users[2].id]);

  // 5. Create Sample Labels
  await dataSource.query(`
    INSERT INTO labels (project_id, name, color)
    VALUES ($1, 'Bug', '#FF0000'),
           ($1, 'Feature', '#00FF00'),
           ($1, 'Enhancement', '#0000FF'),
           ($1, 'Documentation', '#FFD700')
  `, [project[0].id]);

  // 6. Create Sample Sprint
  await dataSource.query(`
    INSERT INTO sprints (project_id, name, goal, status, start_date, end_date)
    VALUES ($1, 'Sprint 1', 'MVP Features', 'active', CURRENT_DATE, CURRENT_DATE + INTERVAL '14 days')
  `, [project[0].id]);

  console.log('[yes] Seed completed successfully!');
  await dataSource.destroy();
}

seed().catch(console.error);
```

### Run Seeds

```bash
# Run seed (development only)
npx ts-node src/database/seeds/seed.ts

# Or add script to package.json
npm run seed
```

### Production Seeds

In production, only seed essential data:
- Admin user account (email/password from env vars)
- Default system configurations

> [!WARNING]
> Never seed fake/test data on production. Use environment variables for admin credentials.

---

## 7. Performance Considerations

### Query Optimization Tips

| Scenario | Recommendation |
|---|---|
| Get task list with relations | Use `leftJoinAndSelect` for assignee, labels - avoid N+1 |
| Board view (tasks by status) | Group by status in 1 query, do not query each column separately |
| Dashboard stats | Use `COUNT` + `GROUP BY` in a query aggregate |
| Comment thread | Eager load `parent_id` relations, limit depth = 1 |
| Notification count | Use partial index `WHERE is_read = false` |
| Task history | Only query when the user opens task details, paginate |

### Connection Pooling

```typescript
// TypeORM connection pool settings
{
  type: 'postgres',
  extra: {
    max: 20,                    // Max connections in pool
    min: 5,                     // Min connections
    idleTimeoutMillis: 30000,   // Close idle connections after 30s
    connectionTimeoutMillis: 5000,
  },
}
```
