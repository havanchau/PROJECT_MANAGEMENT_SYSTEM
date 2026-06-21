# TICKET-055: Create Notifications Table Migration

| Field              | Value                                      |
|--------------------|--------------------------------------------|
| **Ticket ID**      | TICKET-055                                 |
| **Phase**          | Phase 4 - Collaboration & Realtime         |
| **Module**         | Database / Notifications                   |
| **Priority**       | High                                       |
| **Estimated Effort** | 1 Story Point                            |
| **Dependencies** | None |

---

## Description

Create migration and entity for `notifications` table. This table stores notifications for users when there are events related to them (assignment, comment, mention, deadline).

### Main mission:
1. Create TypeORM entity `Notification` with full columns according to spec
2. Create TypeORM migration file
3. Add indexes for performance optimization
4. Create enum types for notification types

---

## Acceptance Criteria

- [ ] Entity `Notification` is created with all columns according to database spec
- [ ] Migration file ran successfully without errors
- [ ] Indexes created on `user_id`, `is_read`, `created_at`
- [ ] Foreign keys to `users` table (user_id, actor_id) works properly
- [ ] Enum type for `type` column: 'assignment', 'comment', 'mention', 'deadline'
- [ ] Migration can rollback (down method)
- [ ] Entity relationships are defined correctly (ManyToOne with User)

---

## Technical Notes

### Entity Definition:
```typescript
@Entity('notifications')
export class Notification {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column('uuid')
  user_id: string;  // recipient

  @Column('uuid')
actor_id: string;  // person triggering notification

  @Column({
    type: 'enum',
    enum: NotificationType,
  })
  type: NotificationType;

  @Column({ type: 'varchar', length: 50 })
  entity_type: string;  // 'task', 'comment'

  @Column('uuid')
  entity_id: string;

  @Column({ type: 'boolean', default: false })
  is_read: boolean;

  @CreateDateColumn()
  created_at: Date;

  // Relations
  @ManyToOne(() => User)
  @JoinColumn({ name: 'user_id' })
  user: User;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'actor_id' })
  actor: User;
}
```

### Enum:
```typescript
export enum NotificationType {
  ASSIGNMENT = 'assignment',
  COMMENT = 'comment',
  MENTION = 'mention',
  DEADLINE = 'deadline',
}
```

### Indexes:
```sql
CREATE INDEX idx_notifications_user_id ON notifications(user_id);
CREATE INDEX idx_notifications_is_read ON notifications(user_id, is_read);
CREATE INDEX idx_notifications_created_at ON notifications(user_id, created_at DESC);
```

### Migration Generation:
```bash
npx typeorm migration:generate -d src/config/data-source.ts src/migrations/CreateNotificationsTable
```

---

## API Endpoints

There are no API endpoints - just database migration.

---

## Database Changes

### New table: `notifications`
| Column | Type | Constraints |
|--------|------|-------------|
| `id` | UUID | PK, auto-generated |
| `user_id` | UUID | FK -> users, NOT NULL |
| `actor_id` | UUID | FK -> users, NOT NULL |
| `type` | ENUM('assignment','comment','mention','deadline') | NOT NULL |
| `entity_type` | VARCHAR(50) | NOT NULL |
| `entity_id` | UUID | NOT NULL |
| `is_read` | BOOLEAN | DEFAULT false |
| `created_at` | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP |

### Indexes:
- `idx_notifications_user_id` on (`user_id`)
- `idx_notifications_user_read` on (`user_id`, `is_read`)
- `idx_notifications_user_created` on (`user_id`, `created_at` DESC)

---

## Files to Create/Modify

### Create new:
- `backend/src/notifications/entities/notification.entity.ts` - Notification entity
- `backend/src/notifications/enums/notification-type.enum.ts` - NotificationType enum
- `backend/src/migrations/XXXXXX-CreateNotificationsTable.ts` - Migration file

### Edit:
- `backend/src/config/data-source.ts` - Add Notification entity to entities list (if needed)

---

## Testing Requirements

### Migration Tests:
- [ ] Migration up ran successfully
- [ ] Migration down rollback successful
- [ ] Verify table structure after migration
- [ ] Verify indexes are created
- [ ] Verify foreign key constraints works (insert with invalid user_id -> fail)
