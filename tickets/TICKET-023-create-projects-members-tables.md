# TICKET-023: Create Projects & Project Members Table Migrations

| Field | Value |
|---|---|
| **Ticket ID** | TICKET-023 |
| **Phase** | Phase 1 - Foundation |
| **Module** | Project Management / Database |
| **Priority** | Critical |
| **Estimated Effort** | 2 story points |
| **Dependencies** | TICKET-005, TICKET-011 |

---

## Description

Create entities and migration files for the `projects` and `project_members` tables. This is the foundation for the entire project management module.

- **projects**: Save project information (name, key, description, owner)
- **project_members**: Store many-to-many relationships between users and projects, including roles in the project

---

## Acceptance Criteria

- [x] Project entity is created with full columns: `id`, `name`, `key`, `description`, `owner_id`, `created_at`, `updated_at`
- [x] ProjectMember entities created: `id`, `project_id`, `user_id`, `role`, `created_at`
- [x] `projects.key` has a unique constraint (VARCHAR 10)
- [x] `project_members` has a unique constraint on `(project_id, user_id)`
- [x] Foreign keys are generated correctly:
  - `projects.owner_id` -> `users.id`
  - `project_members.project_id` -> `projects.id` (CASCADE DELETE)
  - `project_members.user_id` -> `users.id` (CASCADE DELETE)
- [x] `project_members.role` uses enum: `pm`, `member`, `viewer`
- [x] Migration file ran successfully
- [ ] Migration revert successfully deleted tables
- [x] Relations are defined in entities (OneToMany, ManyToOne)

---

## Technical Notes

### Project Entity
```typescript
@Entity('projects')
export class Project {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 255 })
  name: string;

  @Column({ type: 'varchar', length: 10, unique: true })
  key: string;

  @Column({ type: 'text', nullable: true })
  description: string;

  @Column({ type: 'uuid' })
  ownerId: string;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'owner_id' })
  owner: User;

  @OneToMany(() => ProjectMember, (member) => member.project)
  members: ProjectMember[];

  @CreateDateColumn({ type: 'timestamp' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamp' })
  updatedAt: Date;
}
```

### ProjectMember Entity
```typescript
export enum ProjectRole {
  PM = 'pm',
  MEMBER = 'member',
  VIEWER = 'viewer',
}

@Entity('project_members')
@Unique(['projectId', 'userId'])
export class ProjectMember {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  projectId: string;

  @Column({ type: 'uuid' })
  userId: string;

  @Column({ type: 'enum', enum: ProjectRole, default: ProjectRole.MEMBER })
  role: ProjectRole;

  @ManyToOne(() => Project, (project) => project.members, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'project_id' })
  project: Project;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: User;

  @CreateDateColumn({ type: 'timestamp' })
  createdAt: Date;
}
```

---

## Database Changes

### Table: `projects`

| Column | Type | Constraints |
|--------|------|------------|
| `id` | UUID | PK, auto-generated |
| `name` | VARCHAR(255) | NOT NULL |
| `key` | VARCHAR(10) | NOT NULL, UNIQUE |
| `description` | TEXT | NULLABLE |
| `owner_id` | UUID | NOT NULL, FK -> users(id) |
| `created_at` | TIMESTAMP | NOT NULL, DEFAULT NOW() |
| `updated_at` | TIMESTAMP | NOT NULL, DEFAULT NOW() |

### Table: `project_members`

| Column | Type | Constraints |
|--------|------|------------|
| `id` | UUID | PK, auto-generated |
| `project_id` | UUID | NOT NULL, FK -> projects(id) CASCADE |
| `user_id` | UUID | NOT NULL, FK -> users(id) CASCADE |
| `role` | ENUM('pm','member','viewer') | NOT NULL, DEFAULT 'member' |
| `created_at` | TIMESTAMP | NOT NULL, DEFAULT NOW() |

**Unique constraint**: `(project_id, user_id)`

---

## Files to Create/Modify

| Action | File Path |
|--------|-----------|
| Create | `backend/src/modules/projects/entities/project.entity.ts` |
| Create | `backend/src/modules/projects/entities/project-member.entity.ts` |
| Create | `backend/src/database/migrations/XXXXXX-CreateProjectsTables.ts` |

---

## Testing Requirements

- [x] Verify migration created both tables successfully
- [x] Verify unique constraint on `projects.key`
- [x] Verify unique constraint on `(project_id, user_id)` in project_members
- [ ] Verify foreign key cascade: delete project -> delete related project_members
- [ ] Verify foreign key cascade: delete user -> delete related project_members
- [x] Verify enum constraint on `project_members.role`
- [ ] Verify migration revert deletes both tables
