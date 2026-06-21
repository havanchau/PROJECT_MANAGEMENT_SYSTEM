# TICKET-065: Create Epics Table Migration

| Field              | Value                                      |
|--------------------|--------------------------------------------|
| **Ticket ID**      | TICKET-065                                 |
| **Phase**          | Phase 5 - Jira-like Features               |
| **Module**         | Database / Epics                           |
| **Priority**       | Medium                                     |
| **Estimated Effort** | 1 Story Point                            |
| **Dependencies** | None |

---

## Description

Create migrations and entities for the `epics` table. Epics is a large feature divided into multiple tasks, allowing progress to be tracked at a higher level.

### Main mission:
1. Create TypeORM entity `Epic` with full columns according to spec
2. Create TypeORM migration file
3. Add index on `project_id`
4. Define relationships: Epic belongsTo Project, Epic hasMany Tasks

---

## Acceptance Criteria

- [ ] Entity `Epic` is created with all columns: id, project_id, title, description, status, created_at, updated_at
- [ ] Migration file ran successfully without errors
- [ ] Index on `project_id` is created
- [ ] Foreign key to `projects` table works properly
- [ ] Enum type for `status`: 'open', 'in_progress', 'done'
- [ ] Migration can rollback (down method)
- [ ] Entity relationships: Epic belongsTo Project, Epic hasMany Tasks
- [ ] Task entity updated with ManyToOne -> Epic relationship (if not already there)

---

## Technical Notes

### Entity Definition:
```typescript
export enum EpicStatus {
  OPEN = 'open',
  IN_PROGRESS = 'in_progress',
  DONE = 'done',
}

@Entity('epics')
export class Epic {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column('uuid')
  project_id: string;

  @Column({ type: 'varchar', length: 255 })
  title: string;

  @Column({ type: 'text', nullable: true })
  description: string;

  @Column({
    type: 'enum',
    enum: EpicStatus,
    default: EpicStatus.OPEN,
  })
  status: EpicStatus;

  @CreateDateColumn()
  created_at: Date;

  @UpdateDateColumn()
  updated_at: Date;

  // Relations
  @ManyToOne(() => Project, project => project.epics)
  @JoinColumn({ name: 'project_id' })
  project: Project;

  @OneToMany(() => Task, task => task.epic)
  tasks: Task[];
}
```

### Migration SQL:
```sql
CREATE TABLE epics (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  title VARCHAR(255) NOT NULL,
  description TEXT,
  status VARCHAR(20) NOT NULL DEFAULT 'open',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_epics_project_id ON epics(project_id);
```

---

## API Endpoints

There are no API endpoints - just database migration.

---

## Database Changes

### New table: `epics`
| Column | Type | Constraints |
|--------|------|-------------|
| `id` | UUID | PK, auto-generated |
| `project_id` | UUID | FK -> projects, NOT NULL, ON DELETE CASCADE |
| `title` | VARCHAR(255) | NOT NULL |
| `description` | TEXT | NULLABLE |
| `status` | ENUM('open','in_progress','done') | DEFAULT 'open' |
| `created_at` | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP |
| `updated_at` | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP |

### Indexes:
- `idx_epics_project_id` on (`project_id`)

---

## Files to Create/Modify

### Create new:
- `backend/src/epics/entities/epic.entity.ts` - Epic entity
- `backend/src/epics/enums/epic-status.enum.ts` - EpicStatus enum
- `backend/src/migrations/XXXXXX-CreateEpicsTable.ts` - Migration file

### Edit:
- `backend/src/tasks/entities/task.entity.ts` - Add ManyToOne -> Epic (if not already there)
- `backend/src/projects/entities/project.entity.ts` - Add OneToMany -> Epic

---

## Testing Requirements

### Migration Tests:
- [ ] Migration up ran successfully
- [ ] Migration down rollback successful
- [ ] Verify table structure
- [ ] Verify index is created
- [ ] Verify FK ​​constraint works
- [ ] Verify CASCADE delete: delete project -> epics are deleted
