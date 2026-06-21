# TICKET-061: Create Sprints Table Migration

| Field              | Value                                      |
|--------------------|--------------------------------------------|
| **Ticket ID**      | TICKET-061                                 |
| **Phase**          | Phase 5 - Jira-like Features               |
| **Module**         | Database / Sprints                         |
| **Priority**       | High                                       |
| **Estimated Effort** | 1 Story Point                            |
| **Dependencies** | None |

---

## Description

Create migrations and entities for the `sprints` table. This board manages sprint cycles within each project, allowing the team to organize work into iterations with clear deadlines.

### Main mission:
1. Create TypeORM entity `Sprint` with full columns according to spec
2. Create TypeORM migration file
3. Add indexes on `project_id` and `status`
4. Define relationship with `Project` entity
5. Update `Task` entity to associate with `Sprint` (if not already there)

---

## Acceptance Criteria

- [ ] Entity `Sprint` is created with all columns: id, project_id, name, goal, status, start_date, end_date, created_at, updated_at
- [ ] Migration file ran successfully without errors
- [ ] Index on `project_id` is created
- [ ] Index on `status` is created
- [ ] Composite index on (`project_id`, `status`) for query optimization
- [ ] Foreign key to `projects` table works properly
- [ ] Enum type for `status`: 'planning', 'active', 'completed'
- [ ] Migration can rollback (down method)
- [ ] Entity relationships: Sprint belongsTo Project, Sprint hasMany Tasks

---

## Technical Notes

### Entity Definition:
```typescript
export enum SprintStatus {
  PLANNING = 'planning',
  ACTIVE = 'active',
  COMPLETED = 'completed',
}

@Entity('sprints')
export class Sprint {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column('uuid')
  project_id: string;

  @Column({ type: 'varchar', length: 255 })
  name: string;

  @Column({ type: 'text', nullable: true })
  goal: string;

  @Column({
    type: 'enum',
    enum: SprintStatus,
    default: SprintStatus.PLANNING,
  })
  status: SprintStatus;

  @Column({ type: 'date' })
  start_date: Date;

  @Column({ type: 'date' })
  end_date: Date;

  @CreateDateColumn()
  created_at: Date;

  @UpdateDateColumn()
  updated_at: Date;

  // Relations
  @ManyToOne(() => Project, project => project.sprints)
  @JoinColumn({ name: 'project_id' })
  project: Project;

  @OneToMany(() => Task, task => task.sprint)
  tasks: Task[];
}
```

### Migration:
```sql
CREATE TABLE sprints (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  name VARCHAR(255) NOT NULL,
  goal TEXT,
  status VARCHAR(20) NOT NULL DEFAULT 'planning',
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_sprints_project_id ON sprints(project_id);
CREATE INDEX idx_sprints_status ON sprints(status);
CREATE INDEX idx_sprints_project_status ON sprints(project_id, status);
```

---

## API Endpoints

There are no API endpoints - just database migration.

---

## Database Changes

### New table: `sprints`
| Column | Type | Constraints |
|--------|------|-------------|
| `id` | UUID | PK, auto-generated |
| `project_id` | UUID | FK -> projects, NOT NULL, ON DELETE CASCADE |
| `name` | VARCHAR(255) | NOT NULL |
| `goal` | TEXT | NULLABLE |
| `status` | ENUM('planning','active','completed') | DEFAULT 'planning' |
| `start_date` | DATE | NOT NULL |
| `end_date` | DATE | NOT NULL |
| `created_at` | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP |
| `updated_at` | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP |

### Indexes:
- `idx_sprints_project_id` on (`project_id`)
- `idx_sprints_status` on (`status`)
- `idx_sprints_project_status` on (`project_id`, `status`)

---

## Files to Create/Modify

### Create new:
- `backend/src/sprints/entities/sprint.entity.ts` - Sprint entity
- `backend/src/sprints/enums/sprint-status.enum.ts` - SprintStatus enum
- `backend/src/migrations/XXXXXX-CreateSprintsTable.ts` - Migration file

### Edit:
- `backend/src/tasks/entities/task.entity.ts` - Add relationship ManyToOne -> Sprint (if not already there)
- `backend/src/projects/entities/project.entity.ts` - Add relationship OneToMany -> Sprint

---

## Testing Requirements

### Migration Tests:
- [ ] Migration up ran successfully
- [ ] Migration down rollback successful
- [ ] Verify table structure after migration
- [ ] Verify indexes are created
- [ ] Verify FK ​​constraint: insert sprint with invalid project_id -> fail
- [ ] Verify CASCADE delete: delete project -> sprints are deleted
