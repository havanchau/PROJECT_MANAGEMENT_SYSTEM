# TICKET-006: Setup Redis Connection

| Field | Value |
|---|---|
| **Ticket ID** | TICKET-006 |
| **Phase** | Phase 0 - Infrastructure Setup |
| **Module** | Backend / Infrastructure |
| **Priority** | High |
| **Estimated Effort** | 2 story points |
| **Dependencies** | TICKET-002, TICKET-004 |

---

## Description

Install and configure Redis connection for NestJS backend using `ioredis`. Redis will be used for:
- Session cache / Token blacklist
- Pub/Sub for Socket.IO (Phase 4)
- Caching layer (future use)

Create a Redis module/service that can be injected into any module that needs to use Redis. Includes health check endpoint for monitoring.

---

## Acceptance Criteria

- [x] Redis module created and exported `RedisService`
- [x] Redis connection successful with configuration from environment variables
- [x] Health check for Redis operation (`GET /health` includes Redis status)
- [x] RedisService provides basic methods: `get`, `set`, `del`, `setex` (set with expiry)
- [x] Graceful shutdown - closes Redis connection when app shutdown
- [x] Retry logic when Redis connection is lost
- [x] Error handling when Redis is not available (app still starts but logs warning)

---

## Technical Notes

### Key Libraries
```bash
npm install ioredis
npm install -D @types/ioredis # if needed
```

### Redis Module
```typescript
// src/common/redis/redis.module.ts
@Global()
@Module({
  providers: [RedisService],
  exports: [RedisService],
})
export class RedisModule {}
```

### Redis Service
```typescript
@Injectable()
export class RedisService implements OnModuleDestroy {
  private client: Redis;

  constructor(private config: ConfigService) {
    this.client = new Redis({
      host: config.get('REDIS_HOST', 'localhost'),
      port: config.get('REDIS_PORT', 6379),
      retryStrategy: (times) => Math.min(times * 50, 2000),
    });
  }

  async get(key: string): Promise<string | null> { ... }
  async set(key: string, value: string, ttl?: number): Promise<void> { ... }
  async del(key: string): Promise<void> { ... }
  async isHealthy(): Promise<boolean> { ... }

  async onModuleDestroy() {
    await this.client.quit();
  }
}
```

---

## Files to Create/Modify

| Action | File Path |
|--------|-----------|
| Create | `backend/src/common/redis/redis.module.ts` |
| Create | `backend/src/common/redis/redis.service.ts` |
| Modify | `backend/src/app.module.ts` (import RedisModule) |
| Modify | `backend/src/app.controller.ts` (add Redis health check) |

---

## Testing Requirements

- [ ] Unit test for RedisService: mock ioredis client, verify get/set/del
- [ ] Integration test: verify real Redis container connection
- [x] Verify health check endpoint returns Redis status
- [ ] Verify graceful shutdown closes the connection
- [ ] Verify retry logic when Redis restart
