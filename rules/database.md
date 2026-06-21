# Database Rules - Project Management System

> Database design and management standards. All database changes **REQUIRED** to go through migration and be thoroughly reviewed.

---

## 1. Naming Conventions

### 1.1. General Rules

| Object | Conventions | Example |
|---|---|---|
| **Table names** | `snake_case`, **plural** | `tasks`, `project_members`, `task_comments` |
| **Column names** | `snake_case` | `created_at`, `assignee_id`, `due_date` |
| **Primary key** | `id` | `id UUID PK` |
| **Foreign key** | `{referenced_table_singular}_id` | `project_id`, `user_id`, `sprint_id` |
| **Junction table** | `{table1}_{table2}` (alphabetical) | `task_labels` |
| **Index** | `idx_{table}_{column(s)}` | `idx_tasks_project_id`, `idx_tasks_status_priority` |
| **Unique constraint** | `uq_{table}_{column(s)}` | `uq_users_email`, `uq_projects_key` |
| **Check constraint** | `chk_{table}_{description}` | `chk_tasks_dates_valid` |
| **Enum types** | `snake_case` | `task_status`, `task_priority` |

### 1.2. Naming Anti-Patterns

```sql
-- [no] WRONG
CREATE TABLE Task ( ... );           -- PascalCase, singular
CREATE TABLE tbl_tasks ( ... );      -- Hungarian notation
CREATE TABLE projectMember ( ... );  -- camelCase

-- [no] WRONG columns
userId UUID,                          -- camelCase
ProjectID UUID,                       -- PascalCase
fk_user_id UUID,                      -- Hungarian notation

-- [yes] CORRECT
CREATE TABLE tasks ( ... );
CREATE TABLE project_members ( ... );
user_id UUID,
project_id UUID,
```

---

## 2. Primary Keys - UUID

### 2.1. Rules

- **MANDATORY** use **UUID v4** for all primary keys.
- **DO NOT** use auto-increment integer ID (unless there is a very special reason).
- UUID is generated at **application level** (TypeORM `@PrimaryGeneratedColumn('uuid')`).

### 2.2. Reason

- [yes] No information leaks (sequential IDs reveal the number of records).
- [yes] Safe when merging data between environments.
- [yes] Can generate on client-side (offline support).
- [yes] No conflicts when distributed systems.

### 2.3. TypeORM Entity

```typescript
import { PrimaryGeneratedColumn } from 'typeorm';

// Base Entity - all entities inherit from here
@Entity()
export abstract class BaseEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @CreateDateColumn({ name: 'created_at', type: 'timestamp with time zone' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamp with time zone' })
  updatedAt: Date;
}
```

---

## 3. Timestamps - REQUIRED

### 3.1. Rules

Every table **REQUIRED** has:

| Columns | Type | Description |
|---|---|---|
| `created_at` | `TIMESTAMP WITH TIME ZONE` | Record creation time |
| `updated_at` | `TIMESTAMP WITH TIME ZONE` | Last updated time |

Some tables need to be added:

| Columns | Type | When to use |
|---|---|---|
| `deleted_at` | `TIMESTAMP WITH TIME ZONE NULL` | Soft delete entities |

### 3.2. TypeORM Configuration

```typescript
// [yes] Use TypeORM decorators - auto-manage timestamps
@CreateDateColumn({
  name: 'created_at',
  type: 'timestamp with time zone',
  default: () => 'CURRENT_TIMESTAMP',
})
createdAt: Date;

@UpdateDateColumn({
  name: 'updated_at',
  type: 'timestamp with time zone',
  default: () => 'CURRENT_TIMESTAMP',
})
updatedAt: Date;

// Soft delete
@DeleteDateColumn({
  name: 'deleted_at',
  type: 'timestamp with time zone',
  nullable: true,
})
deletedAt: Date | null;
```

### 3.3. Timezone

- **REQUIRED** use `TIMESTAMP WITH TIME ZONE` (timestamptz).
- **Archive** is always in UTC.
- **Toggle** timezone in frontend when displayed.

```typescript
// [no] WRONG
@Column({ type: 'timestamp' }) // no timezone

// [yes] CORRECT
@Column({ type: 'timestamp with time zone' })
```

---

## 4. Soft Delete vs Hard Delete

### 4.1. Strategy

| Entities | Delete Strategy | Reason |
|---|---|---|
| `users` | **Soft delete** | Retain history, audit trail |
| `projects` | **Soft delete** | Data recovery, audit |
| `tasks` | **Soft delete** | Task history, reporting |
| `task_comments` | **Soft delete** | Moderation, audit |
| `task_attachments` | **Hard delete** | Delete files from S3, free up storage |
| `task_labels` (junction) | **Hard delete** | Relationship only, no audit needed |
| `project_members` (junction) | **Hard delete** | Relationship only |
| `notifications` | **Hard delete** | Ephemeral data, no audit needed |
| `task_histories` | **Hard delete** (only when purge) | Audit log, should not be deleted |

### 4.2. Soft Delete Implementation

```typescript
// Entity
@Entity('tasks')
export class Task extends BaseEntity {
  @DeleteDateColumn({ name: 'deleted_at', nullable: true })
  deletedAt: Date | null;

  // ... other columns
}

// Service - soft delete
async softDelete(id: string): Promise<void> {
  const task = await this.taskRepository.findOneBy({ id });
  if (!task) throw new TaskNotFoundException(id);

  await this.taskRepository.softDelete(id);
// task.deletedAt will be set, but the record still exists in the DB
}

// Repository - auto-filter soft deleted records
// TypeORM automatically excludes records with deleted_at != null when using find()
const activeTasks = await this.taskRepository.find({
  where: { projectId },
}); // Only returns tasks that have not been soft deleted

// If you need to get deleted records as well
const allTasks = await this.taskRepository.find({
  where: { projectId },
  withDeleted: true,
});

// Restore soft deleted record
await this.taskRepository.restore(id);
```

### 4.3. Cascade Rules

```typescript
@Entity('projects')
export class Project extends BaseEntity {
  // When soft delete project -> NOT cascade delete tasks
// Tasks still exist, just not accessible via project
  @OneToMany(() => Task, (task) => task.project)
  tasks: Task[];
}

@Entity('tasks')
export class Task extends BaseEntity {
  // When hard delete task -> cascade delete task_labels
  @ManyToMany(() => Label, { onDelete: 'CASCADE' })
  @JoinTable({ name: 'task_labels' })
  labels: Label[];

// When soft delete task -> comments still exist
  @OneToMany(() => TaskComment, (comment) => comment.task)
  comments: TaskComment[];
}
```

---

## 5. Migration Rules

### 5.1. GOLDEN rule

> **NEVER** modify migration has been run on any environment.
> Always create NEW migrations for every change.

### 5.2. Rules

| Rule | Details |
|---|---|
| **Create new migration** | Use `npm run migration:generate` or `npm run migration:create` |
| **DO NOT modify** existing migration | If need to rollback -> create new migration to revert |
| **DO NOT use `synchronize: true`** on production | For initial development use only |
| **Test migration** | Test both `up()` AND `down()` before committing |
| **Give a descriptive name** | `CreateTasksTable`, `AddStatusColumnToTasks`, `AddIndexOnTasksProjectId` |
| **Backup before migration** | Production MUST backup the database before migrating |

### 5.3. Migration Commands

```bash
# Generate migration from entity changes
npm run migration:generate -- -n CreateTasksTable

# Create empty migration (for complex changes)
npm run migration:create -- -n AddFullTextSearchIndex

# Run migrations
npm run migration:run

# Revert last migration
npm run migration:revert

# Show migration status
npm run migration:show
```

### 5.4. Migration Example

```typescript
// migrations/1719000002000-CreateTasksTable.ts
import { MigrationInterface, QueryRunner, Table, TableForeignKey, TableIndex } from 'typeorm';

export class CreateTasksTable1719000002000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    // Create enum types
    await queryRunner.query(`
      CREATE TYPE task_status AS ENUM ('backlog', 'todo', 'in_progress', 'review', 'done')
    `);
    await queryRunner.query(`
      CREATE TYPE task_priority AS ENUM ('lowest', 'low', 'medium', 'high', 'highest')
    `);

    // Create table
    await queryRunner.createTable(
      new Table({
        name: 'tasks',
        columns: [
          { name: 'id', type: 'uuid', isPrimary: true, default: 'uuid_generate_v4()' },
          { name: 'project_id', type: 'uuid', isNullable: false },
          { name: 'sprint_id', type: 'uuid', isNullable: true },
          { name: 'epic_id', type: 'uuid', isNullable: true },
          { name: 'key', type: 'varchar', length: '20', isNullable: false },
          { name: 'title', type: 'varchar', length: '500', isNullable: false },
          { name: 'description', type: 'text', isNullable: true },
          { name: 'status', type: 'task_status', default: "'backlog'" },
          { name: 'priority', type: 'task_priority', default: "'medium'" },
          { name: 'assignee_id', type: 'uuid', isNullable: true },
          { name: 'reporter_id', type: 'uuid', isNullable: false },
          { name: 'start_date', type: 'date', isNullable: true },
          { name: 'due_date', type: 'date', isNullable: true },
          { name: 'created_at', type: 'timestamp with time zone', default: 'CURRENT_TIMESTAMP' },
          { name: 'updated_at', type: 'timestamp with time zone', default: 'CURRENT_TIMESTAMP' },
          { name: 'deleted_at', type: 'timestamp with time zone', isNullable: true },
        ],
      }),
      true,
    );

    // Add foreign keys
    await queryRunner.createForeignKey('tasks', new TableForeignKey({
      columnNames: ['project_id'],
      referencedTableName: 'projects',
      referencedColumnNames: ['id'],
      onDelete: 'CASCADE',
    }));

    await queryRunner.createForeignKey('tasks', new TableForeignKey({
      columnNames: ['assignee_id'],
      referencedTableName: 'users',
      referencedColumnNames: ['id'],
      onDelete: 'SET NULL',
    }));

    await queryRunner.createForeignKey('tasks', new TableForeignKey({
      columnNames: ['reporter_id'],
      referencedTableName: 'users',
      referencedColumnNames: ['id'],
      onDelete: 'RESTRICT',
    }));

    // Add indexes
    await queryRunner.createIndex('tasks', new TableIndex({
      name: 'idx_tasks_project_id',
      columnNames: ['project_id'],
    }));

    await queryRunner.createIndex('tasks', new TableIndex({
      name: 'idx_tasks_assignee_id',
      columnNames: ['assignee_id'],
    }));

    await queryRunner.createIndex('tasks', new TableIndex({
      name: 'idx_tasks_status',
      columnNames: ['status'],
    }));

    await queryRunner.createIndex('tasks', new TableIndex({
      name: 'idx_tasks_project_status',
      columnNames: ['project_id', 'status'],
    }));
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropTable('tasks');
    await queryRunner.query('DROP TYPE IF EXISTS task_status');
    await queryRunner.query('DROP TYPE IF EXISTS task_priority');
  }
}
```

### 5.5. Dangerous Migration Checklist

**DANGEROUS** migrations that require special review:

| Operation | Risk Level | Solution |
|---|---|---|
| Drop columns | 🔴 High | Backup data, verify no more code reference |
| Drop table | 🔴 High | Backup, verify dependencies |
| Rename column | 🟠 Medium | Multi-step migration (add -> copy -> drop) |
| Change column type | 🟠 Medium | Verify data compatibility |
| Add NOT NULL column | 🟡 Medium | Add with default value first |
| Add index on large table | 🟡 Medium | Use `CONCURRENTLY` |
| Add column | 🟢 Low | Normal migration |
| Add table | 🟢 Low | Normal migration |

---

## 6. No Raw SQL in Application Code

### 6.1. Rules

- **REQUIRED** to use TypeORM Repository or QueryBuilder.
- **DO NOT** use `dataSource.query()` or `queryRunner.query()` in service/controller.
- **EXCEPTION**: Migration files (because raw SQL is needed for DDL operations).

```typescript
// [no] WRONG - raw SQL in service
async getTasksByProject(projectId: string): Promise<Task[]> {
  return this.dataSource.query(
    'SELECT * FROM tasks WHERE project_id = $1 AND deleted_at IS NULL ORDER BY created_at DESC',
    [projectId],
  );
}

// [yes] CORRECT - TypeORM Repository
async getTasksByProject(projectId: string): Promise<Task[]> {
  return this.taskRepository.find({
    where: { projectId },
    order: { createdAt: 'DESC' },
  });
}

// [yes] CORRECT - TypeORM QueryBuilder (complex queries)
async getFilteredTasks(projectId: string, filters: TaskFilterDto): Promise<[Task[], number]> {
  const qb = this.taskRepository
    .createQueryBuilder('task')
    .leftJoinAndSelect('task.assignee', 'assignee')
    .leftJoinAndSelect('task.reporter', 'reporter')
    .leftJoinAndSelect('task.labels', 'labels')
    .where('task.projectId = :projectId', { projectId });

  if (filters.status?.length) {
    qb.andWhere('task.status IN (:...statuses)', { statuses: filters.status });
  }

  if (filters.assigneeId) {
    qb.andWhere('task.assigneeId = :assigneeId', { assigneeId: filters.assigneeId });
  }

  if (filters.search) {
    qb.andWhere('(task.title ILIKE :search OR task.key ILIKE :search)', {
      search: `%${filters.search}%`,
    });
  }

  return qb
    .orderBy(`task.${filters.sort || 'createdAt'}`, filters.order || 'DESC')
    .skip((filters.page - 1) * filters.limit)
    .take(filters.limit)
    .getManyAndCount();
}
```

---

## 7. Index Strategy

### 7.1. REQUIRED Index

| Column(s) | Reason |
|---|---|
| **Foreign keys** (all) | JOIN performance |
| `tasks.project_id` | Filter tasks by project |
| `tasks.assignee_id` | Filter tasks by assignee |
| `tasks.status` | Filter by status |
| `tasks.project_id + status` | Composite: board query |
| `tasks.project_id + sprint_id` | Sprint backlog query |
| `tasks.key` | Unique, lookup by key |
| `users.email` | Unique, login lookup |
| `projects.key` | Unique, project key lookup |
| `notifications.user_id + is_read` | Notification query |
| `task_comments.task_id` | Load comments per task |
| `task_histories.task_id` | Load history per task |

### 7.2. TypeORM Index Definition

```typescript
@Entity('tasks')
@Index('idx_tasks_project_id', ['projectId'])
@Index('idx_tasks_assignee_id', ['assigneeId'])
@Index('idx_tasks_status', ['status'])
@Index('idx_tasks_project_status', ['projectId', 'status'])
@Index('idx_tasks_project_sprint', ['projectId', 'sprintId'])
export class Task extends BaseEntity {
  @Column({ name: 'project_id' })
  projectId: string;

  @Column({ unique: true })
  key: string;

  // ...
}
```

### 7.3. Index Guidelines

| Guideline | Details |
|---|---|
| **Index FK columns** | Always index foreign keys |
| **Composite index order** | Column high selectivity (less distinct values) placed after |
| **Covering index** | If the query only needs a few columns, use covering index |
| **Partial index** | Used for filtered queries (e.g. `WHERE deleted_at IS NULL`) |
| **No over-index** | Each index adds write overhead. Only index when needed |
| **Monitor index usage** | Periodically check for unused indexes |

```sql
-- Partial index - only index active records
CREATE INDEX idx_tasks_active_project ON tasks (project_id)
WHERE deleted_at IS NULL;

-- Composite index for board query
CREATE INDEX idx_tasks_board ON tasks (project_id, status, updated_at DESC)
WHERE deleted_at IS NULL;
```

---

## 8. N+1 Query Prevention

### 8.1. Problem

```typescript
// [no] N+1 Problem - 1 query for tasks + N queries for assignees
const tasks = await this.taskRepository.find({ where: { projectId } });
for (const task of tasks) {
  task.assignee = await this.userRepository.findOneBy({ id: task.assigneeId });
// ← Each task = 1 query -> N tasks = N queries
}
```

### 8.2. Solution - Eager Loading

```typescript
// [yes] CORRECT - Load relations at the same time (1 query with JOINs)
const tasks = await this.taskRepository.find({
  where: { projectId },
  relations: ['assignee', 'reporter', 'labels'],
});

// [yes] CORRECT - QueryBuilder with explicit joins
const tasks = await this.taskRepository
  .createQueryBuilder('task')
  .leftJoinAndSelect('task.assignee', 'assignee')
  .leftJoinAndSelect('task.reporter', 'reporter')
  .leftJoinAndSelect('task.labels', 'labels')
  .where('task.projectId = :projectId', { projectId })
  .getMany();
```

### 8.3. Selective Loading

```typescript
// [yes] Only load relations when needed
// List view - just assignee avatar/name
const tasks = await this.taskRepository.find({
  where: { projectId },
  relations: ['assignee'],
  select: {
    assignee: { id: true, name: true, avatar: true },
  },
});

// Detail view - load all relations
const task = await this.taskRepository.findOne({
  where: { id: taskId },
  relations: ['assignee', 'reporter', 'labels', 'sprint', 'epic', 'comments'],
});
```

### 8.4. Rules

| Rule | Details |
|---|---|
| **DO NOT use `eager: true`** in entity | Causing unnecessary load |
| **Explicit relations** | Always specify relations to load |
| **Select fields** | Only select columns needed for use case |
| **Pagination** | ALWAYS paginate for list queries |
| **Monitor queries** | Enable query logging in development |

```typescript
// Enable query logging - development only
// ormconfig
{
  logging: process.env.NODE_ENV === 'development' ? ['query', 'error'] : ['error'],
  maxQueryExecutionTime: 1000, // Log slow queries > 1s
}
```

---

## 9. Data Integrity Rules

### 9.1. Foreign Key Constraints

```typescript
// ON DELETE strategies
@ManyToOne(() => User, { onDelete: 'SET NULL' }) // When user is deleted -> task.assignee = null
@JoinColumn({ name: 'assignee_id' })
assignee: User;

@ManyToOne(() => User, { onDelete: 'RESTRICT' }) // Do not allow users to be deleted if there are still reported tasks
@JoinColumn({ name: 'reporter_id' })
reporter: User;

@ManyToOne(() => Project, { onDelete: 'CASCADE' }) // Delete project -> delete all tasks
@JoinColumn({ name: 'project_id' })
project: Project;
```

### 9.2. Check Constraints

```sql
-- Ensure due_date >= start_date
ALTER TABLE tasks ADD CONSTRAINT chk_tasks_dates_valid
  CHECK (due_date IS NULL OR start_date IS NULL OR due_date >= start_date);

-- Ensure project key format
ALTER TABLE projects ADD CONSTRAINT chk_projects_key_format
  CHECK (key ~ '^[A-Z]{2,10}$');
```

### 9.3. Default Values

```typescript
@Column({ type: 'enum', enum: TaskStatus, default: TaskStatus.BACKLOG })
status: TaskStatus;

@Column({ type: 'enum', enum: TaskPriority, default: TaskPriority.MEDIUM })
priority: TaskPriority;

@Column({ name: 'is_read', type: 'boolean', default: false })
isRead: boolean;
```

---

## 10. Performance Guidelines

### 10.1. Query Optimization Checklist

- [ ] Use `EXPLAIN ANALYZE` for slow queries
- [ ] Verify indexes are used (no sequential scan on large tables)
- [ ] Pagination for all list queries
- [ ] Limit `relations` loading for specific use cases
- [ ] No `SELECT *` - only select necessary columns
- [ ] Connection pooling configured properly
- [ ] Monitor query execution time

### 10.2. Connection Pool

```typescript
// database.config.ts
{
  type: 'postgres',
  host: process.env.DB_HOST,
  port: parseInt(process.env.DB_PORT, 10),
  username: process.env.DB_USERNAME,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_DATABASE,

  // Connection pool
  extra: {
    max: 20,              // Max connections
    min: 5,               // Min connections
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 5000,
  },
}
```
