# TICKET-011: Create Users Table Migration

| Field | Value |
|---|---|
| **Ticket ID** | TICKET-011 |
| **Phase** | Phase 1 - Foundation |
| **Module** | Authentication / Database |
| **Priority** | Critical |
| **Estimated Effort** | 2 story points |
| **Dependencies** | TICKET-005 |

---

## Description

Create User entity and migration file for `users` table in PostgreSQL. This is the foundation table for the entire authentication and user management system.

The `users` table stores user information including: personal information (name, email, avatar), authentication information (password hash), and system permissions (role: admin/user).

---

## Acceptance Criteria

- [ ] User entity is created with full columns according to spec: `id`, `name`, `email`, `password`, `avatar`, `role`, `created_at`, `updated_at`
- [ ] `id` uses UUID (auto-generated)
- [ ] `email` has a unique index
- [ ] `role` uses enum with values `admin` and `user`, default is `user`
- [ ] `avatar` nullable (VARCHAR 500)
- [ ] `created_at` and `updated_at` automatically set/update (TypeORM decorators)
- [ ] Migration file was successfully generated
- [ ] Migration ran successfully, creating table `users` in the database
- [ ] Migration revert successfully deleted the table

---

## Technical Notes

### User Entity
```typescript
// src/modules/users/entities/user.entity.ts
import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn } from 'typeorm';

export enum SystemRole {
  ADMIN = 'admin',
  USER = 'user',
}

@Entity('users')
export class User {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 100 })
  name: string;

  @Column({ type: 'varchar', length: 255, unique: true })
  email: string;

  @Column({ type: 'varchar', length: 255 })
  password: string;

  @Column({ type: 'varchar', length: 500, nullable: true })
  avatar: string;

  @Column({ type: 'enum', enum: SystemRole, default: SystemRole.USER })
  role: SystemRole;

  @CreateDateColumn({ type: 'timestamp' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamp' })
  updatedAt: Date;
}
```

### Exclude Password
Create a utility or use `class-transformer` `@Exclude()` to never return password in API response:
```typescript
import { Exclude } from 'class-transformer';

@Exclude()
@Column({ type: 'varchar', length: 255 })
password: string;
```

---

## Database Changes

| Table | Column | Type | Constraints |
|-------|--------|------|------------|
| `users` | `id` | UUID | PK, auto-generated |
| `users` | `name` | VARCHAR(100) | NOT NULL |
| `users` | `email` | VARCHAR(255) | NOT NULL, UNIQUE INDEX |
| `users` | `password` | VARCHAR(255) | NOT NULL |
| `users` | `avatar` | VARCHAR(500) | NULLABLE |
| `users` | `role` | ENUM('admin','user') | NOT NULL, DEFAULT 'user' |
| `users` | `created_at` | TIMESTAMP | NOT NULL, DEFAULT NOW() |
| `users` | `updated_at` | TIMESTAMP | NOT NULL, DEFAULT NOW(), auto-update |

---

## Files to Create/Modify

| Action | File Path |
|--------|-----------|
| Create | `backend/src/modules/users/entities/user.entity.ts` |
| Create | `backend/src/database/migrations/XXXXXX-CreateUsersTable.ts` |
| Create | `backend/src/modules/users/users.module.ts` (basic, expanded in TICKET-020) |

---

## Testing Requirements

- [ ] Verify migration creates `users` table with correct columns and types
- [ ] Verify unique index on `email` column
- [ ] Verify enum constraint on `role` column
- [ ] Verify migration revert successfully deleted the table
- [ ] Verify `created_at` is automatically set when inserting
- [ ] Verify `updated_at` is automatically updated when updating
