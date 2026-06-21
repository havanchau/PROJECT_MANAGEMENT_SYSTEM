# TICKET-068: Create Labels Table Migration

| Field              | Value                                      |
|--------------------|--------------------------------------------|
| **Ticket ID**      | TICKET-068                                 |
| **Phase**          | Phase 5 - Jira-like Features               |
| **Module**         | Database / Labels                          |
| **Priority**       | Medium                                     |
| **Estimated Effort** | 1 Story Point                            |
| **Dependencies** | None |

---

## Description

Create migrations and entities for table `labels` and junction table `task_labels`. Labels allow categorizing tasks using colored tags in each project.

### Main mission:
1. Create TypeORM entity `Label` with columns according to spec
2. Create junction table `task_labels` for many-to-many relationship
3. Create migration file
4. Update Task entity with ManyToMany -> Label relationship

---

## Acceptance Criteria

- [ ] Entity `Label` is created with columns: id, project_id, name, color
- [ ] Junction table `task_labels` is created with composite PK (task_id, label_id)
- [ ] Migration file ran successfully
- [ ] Foreign keys work properly: labels -> projects, task_labels -> tasks/labels
- [ ] Color column contains hex color code (VARCHAR(7))
- [ ] Migration can rollback
- [ ] Task entity updated with ManyToMany relationship to Label
- [ ] CASCADE delete: delete labels -> delete records in task_labels
- [ ] CASCADE delete: delete task -> delete records in task_labels

---

## Technical Notes

### Label Entity:
```typescript
@Entity('labels')
export class Label {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column('uuid')
  project_id: string;

  @Column({ type: 'varchar', length: 100 })
  name: string;

  @Column({ type: 'varchar', length: 7 })
  color: string;  // hex color, e.g., '#FF5733'

  // Relations
  @ManyToOne(() => Project)
  @JoinColumn({ name: 'project_id' })
  project: Project;

  @ManyToMany(() => Task, task => task.labels)
  tasks: Task[];
}
```

### Task Entity Update:
```typescript
// In Task entity
@ManyToMany(() => Label, label => label.tasks)
@JoinTable({
  name: 'task_labels',
  joinColumn: { name: 'task_id', referencedColumnName: 'id' },
  inverseJoinColumn: { name: 'label_id', referencedColumnName: 'id' },
})
labels: Label[];
```

### Migration SQL:
```sql
CREATE TABLE labels (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  name VARCHAR(100) NOT NULL,
  color VARCHAR(7) NOT NULL
);

CREATE TABLE task_labels (
  task_id UUID NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  label_id UUID NOT NULL REFERENCES labels(id) ON DELETE CASCADE,
  PRIMARY KEY (task_id, label_id)
);

CREATE INDEX idx_labels_project_id ON labels(project_id);
```

---

## API Endpoints

There are no API endpoints - just database migration.

---

## Database Changes

### New table: `labels`
| Column | Type | Constraints |
|--------|------|-------------|
| `id` | UUID | PK, auto-generated |
| `project_id` | UUID | FK -> projects, NOT NULL, ON DELETE CASCADE |
| `name` | VARCHAR(100) | NOT NULL |
| `color` | VARCHAR(7) | NOT NULL |

### New table: `task_labels`
| Column | Type | Constraints |
|--------|------|-------------|
| `task_id` | UUID | FK -> tasks, ON DELETE CASCADE |
| `label_id` | UUID | FK -> labels, ON DELETE CASCADE |
| Composite PK | | (task_id, label_id) |

### Indexes:
- `idx_labels_project_id` on labels(`project_id`)

---

## Files to Create/Modify

### Create new:
- `backend/src/labels/entities/label.entity.ts` - Label entity
- `backend/src/migrations/XXXXXX-CreateLabelsTable.ts` - Migration file

### Edit:
- `backend/src/tasks/entities/task.entity.ts` - Add ManyToMany relationship to Label

---

## Testing Requirements

### Migration Tests:
- [ ] Migration up ran successfully
- [ ] Migration down rollback successful
- [ ] Verify labels table structure
- [ ] Verify task_labels table structure
- [ ] Verify composite PK on task_labels
- [ ] Verify CASCADE delete: delete label -> task_labels rows removed
- [ ] Verify CASCADE delete: delete task -> task_labels rows removed
- [ ] Verify FK ​​constraint: insert label with invalid project_id -> fail
