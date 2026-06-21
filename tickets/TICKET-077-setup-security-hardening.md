# TICKET-077: Setup Backend Security Hardening

| Field | Value |
|---|---|
| **Ticket ID** | TICKET-077 |
| **Phase** | Phase 0 - Infrastructure Setup |
| **Module** | Backend / Security |
| **Priority** | Critical |
| **Estimated Effort** | 5 Story Points |
| **Dependencies** | TICKET-002 (NestJS Backend Boilerplate), TICKET-009 (Global Error Handling & Logging) |
| **Blocks** | TICKET-012, TICKET-013, TICKET-021, TICKET-038, TICKET-073, TICKET-075 |

---

## Description

Establish a security baseline for the backend before expanding auth, upload, realtime, and production deployment APIs. The rules in `rules/security.md` and checklist in `docs/deployment.md` mention Helmet, CORS whitelist, rate limiting, input validation and environment validation, but do not have a separate implementation ticket.

This ticket focuses on hardening at the application bootstrap and config layer, and does not handle detailed business authorization of each module.

### Main mission:
1. Enable Helmet security headers
2. Configure CORS whitelist from env
3. Rate limiting for auth and API endpoints
4. Global validation pipe with whitelist/transform/forbidNonWhitelisted
5. Environment variable schema validation
6. Request body size limits match the file upload presigned flow
7. Secure cookie config if refresh token uses cookies
8. Do not log sensitive fields

---

## Acceptance Criteria

- [ ] Helmet enabled in `main.ts`
- [ ] CORS only allows origins from `CORS_ORIGINS`
- [ ] If the request origin is not in the whitelist, it will be rejected
- [ ] Global `ValidationPipe` enables `whitelist`, `forbidNonWhitelisted`, `transform`
- [ ] Rate limiting is enabled for the entire API with default configuration
- [ ] Auth endpoints have their own stricter rate limit
- [ ] Environment variables are validated when app starts using Joi/Zod or equivalent config validation
- [ ] Missing required env vars causes the app to fail quickly on startup
- [ ] Sensitive fields (`password`, `token`, `authorization`, `cookie`) are redacted from logs
- [ ] Body size limit does not allow binary uploads directly through the backend other than metadata requests
- [ ] There are unit/integration tests for CORS, validation pipe, rate limit config

---

## Technical Notes

### Recommended Libraries

```bash
npm install helmet @nestjs/throttler joi
```

### Environment Variables

```env
CORS_ORIGINS=http://localhost:5173,https://your-domain.com
RATE_LIMIT_TTL=60
RATE_LIMIT_MAX=100
AUTH_RATE_LIMIT_TTL=60
AUTH_RATE_LIMIT_MAX=10
REQUEST_BODY_LIMIT=1mb
```

### Bootstrap Example

```typescript
async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  app.use(helmet());
  app.enableCors({
    origin: corsConfig.allowedOrigins,
    credentials: true,
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  await app.listen(config.port);
}
```

### Config Validation Example

```typescript
export const envValidationSchema = Joi.object({
  NODE_ENV: Joi.string().valid('development', 'test', 'production').required(),
  PORT: Joi.number().default(3000),
  CORS_ORIGINS: Joi.string().required(),
  JWT_SECRET: Joi.string().min(32).required(),
  JWT_REFRESH_SECRET: Joi.string().min(32).required(),
  DB_HOST: Joi.string().required(),
  DB_PORT: Joi.number().required(),
  DB_USERNAME: Joi.string().required(),
  DB_PASSWORD: Joi.string().required(),
  DB_DATABASE: Joi.string().required(),
});
```

---

## Files to Create/Modify

### Create:
- `backend/src/config/security.config.ts`
- `backend/src/config/env.validation.ts`
- `backend/src/common/interceptors/redact-sensitive.interceptor.ts` or update logging interceptor
- `backend/src/common/decorators/skip-throttle.decorator.ts` if needed

### Modify:
- `backend/src/main.ts`
- `backend/src/app.module.ts`
- `backend/src/config/app.config.ts`
- `backend/.env.example`
- `docs/deployment.md`

---

## Testing Requirements

- [ ] Unit test env validation: missing JWT secret fail
- [ ] Unit test env validation: invalid CORS origins fail
- [ ] Integration test: extra DTO field rejected
- [ ] Integration test: request from disallowed origin rejected
- [ ] Integration test: repeated auth requests are rate limited
- [ ] Verify response headers have Helmet security headers
- [ ] Verify logs do not contain password/token/authorization header
