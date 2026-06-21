# TICKET-005: Configure TypeORM with PostgreSQL

| Field | Value |
|---|---|
| **Ticket ID** | TICKET-005 |
| **Phase** | Phase 0 - Infrastructure Setup |
| **Module** | Backend / Database |
| **Priority** | Critical |
| **Estimated Effort** | 3 story points |
| **Dependencies** | TICKET-002, TICKET-004 |

---

## Description

Configure TypeORM to connect to PostgreSQL in the NestJS backend. Includes:

1. **Database module**: Create a separate module for database configuration, use `TypeOrmModule.forRootAsync()` with config from environment variables
2. **Connection pooling**: Configure pool size suitable for development and production
3. **Migration support**: Setup CLI commands and npm scripts for creating and running migrations
4. **Naming strategy**: Use snake_case for all database columns/tables (PostgreSQL convention)
5. **Initial migration**: Create an empty migration to verify setup works

> **IMPORTANT**: DO NOT use `synchronize: true` in production. Always use migrations.

---

## Acceptance Criteria

- [ ] TypeORM successfully connected to PostgreSQL container
- [ ] Connection pooling configured (min: 2, max: 10 for dev)
- [ ] Migration CLI works: `npm run migration:generate`, `npm run migration:run`, `npm run migration:revert`
- [ ] Naming strategy automatically converts camelCase -> snake_case for DB columns
- [ ] Initial migration (empty) was created and run successfully
- [ ] `synchronize: false` in all environments (migrations only)
- [ ] Database module is imported in `AppModule`
- [ ] TypeORM logging configured (enable in development, disabled in production)
- [ ] Graceful shutdown - closes the connection pool when the app shuts down

---

## Technical Notes

### Key Libraries
```bash
npm install @nestjs/typeorm typeorm pg
npm install -D typeorm-naming-strategies
```

### Database Module Config
```typescript
// src/database/database.module.ts
@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: 'postgres',
        host: config.get('DB_HOST'),
        port: config.get('DB_PORT'),
        username: config.get('DB_USER'),
        password: config.get('DB_PASSWORD'),
        database: config.get('DB_NAME'),
        entities: [__dirname + '/../**/*.entity{.ts,.js}'],
        migrations: [__dirname + '/migrations/*{.ts,.js}'],
        synchronize: false,
        logging: config.get('NODE_ENV') === 'development',
        namingStrategy: new SnakeNamingStrategy(),
        extra: {
          max: config.get('DB_POOL_MAX', 10),
          min: config.get('DB_POOL_MIN', 2),
        },
      }),
    }),
  ],
})
export class DatabaseModule {}
```

### Migration Scripts (package.json)
```json
{
  "scripts": {
    "typeorm": "ts-node -r tsconfig-paths/register ./node_modules/typeorm/cli.js",
    "migration:generate": "npm run typeorm -- migration:generate -d src/database/data-source.ts",
    "migration:run": "npm run typeorm -- migration:run -d src/database/data-source.ts",
    "migration:revert": "npm run typeorm -- migration:revert -d src/database/data-source.ts",
    "migration:create": "npm run typeorm -- migration:create"
  }
}
```

### Data Source File (for CLI)
```typescript
// src/database/data-source.ts
import { DataSource } from 'typeorm';
import { SnakeNamingStrategy } from 'typeorm-naming-strategies';

export default new DataSource({
  type: 'postgres',
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '5432'),
  // ... rest of config
  namingStrategy: new SnakeNamingStrategy(),
});
```

---

## Database Changes

No tables have been created in this ticket. Initial migration will be an empty migration for the verification pipeline to work.

---

## Files to Create/Modify

| Action | File Path |
|--------|-----------|
| Create | `backend/src/database/database.module.ts` |
| Create | `backend/src/database/data-source.ts` |
| Create | `backend/src/database/migrations/.gitkeep` |
| Modify | `backend/src/app.module.ts` (import DatabaseModule) |
| Modify | `backend/package.json` (add migration scripts) |
| Modify | `backend/tsconfig.json` (make sure paths config) |

---

## Testing Requirements

- [ ] Integration test: verify successful database connection
- [ ] Verify migration:generate creates a new migration file
- [ ] Verify migration:run executes migration successfully
- [ ] Verify migration:revert rollback migration successful
- [ ] Verify naming strategy convert `createdAt` -> `created_at` in DB
- [ ] Verify connection pool works properly (no leak connections)
