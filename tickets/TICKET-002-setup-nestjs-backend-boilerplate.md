# TICKET-002: Setup NestJS Backend Boilerplate

| Field | Value |
|---|---|
| **Ticket ID** | TICKET-002 |
| **Phase** | Phase 0 - Infrastructure Setup |
| **Module** | Backend / Infrastructure |
| **Priority** | Critical |
| **Estimated Effort** | 5 story points |
| **Dependencies** | TICKET-001 |

---

## Description

Initialize the NestJS project with TypeScript strict mode in the `backend/` directory. Full configuration of basic components includes:

1. **ESLint + Prettier**: Ensure consistent code quality and formatting
2. **Module structure**: Organize folders according to NestJS's modules pattern
3. **Global pipes**: ValidationPipe for automatic DTO validation
4. **Global filters**: Custom exception filter for uniform error response format
5. **Global interceptors**: Response transform interceptor for uniform API response format
6. **Configuration module**: Use `@nestjs/config` with `.env` validation using Joi

The goal is to create a solid foundation on which all future modules will build.

---

## Acceptance Criteria

- [ ] NestJS project is initialized with TypeScript strict mode (`strict: true` in tsconfig.json)
- [ ] ESLint + Prettier is configured and runs without errors on the current codebase
- [ ] Directory structure according to pattern: `src/modules/`, `src/common/`, `src/config/`, `src/database/`
- [ ] `app.module.ts` configured with global ValidationPipe (whitelist, forbidNonWhitelisted, transform)
- [ ] ConfigModule is setup with `.env` validation (using Joi schema)
- [ ] Custom HttpExceptionFilter returns format: `{ statusCode, message, error, timestamp, path }`
- [ ] Response interceptor wraps all successful responses into format: `{ statusCode, message, data }`
- [ ] `npm run dev` successfully started the server on port from env variable
- [ ] `npm run build` creates a production build without errors
- [ ] Health check endpoint `GET /health` returns `{ status: 'ok' }`

---

## Technical Notes

### TypeScript Config
```json
{
  "compilerOptions": {
    "strict": true,
    "strictNullChecks": true,
    "noImplicitAny": true,
    "esModuleInterop": true,
    "experimentalDecorators": true,
    "emitDecoratorMetadata": true
  }
}
```

### Global Pipes Setup
```typescript
app.useGlobalPipes(new ValidationPipe({
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
  transformOptions: { enableImplicitConversion: true },
}));
```

### Error Response Format
```json
{
  "statusCode": 400,
  "message": "Validation failed",
  "error": "Bad Request",
  "timestamp": "2026-06-21T08:00:00.000Z",
  "path": "/api/v1/users"
}
```

### Success Response Format
```json
{
  "statusCode": 200,
  "message": "Success",
  "data": { ... }
}
```

### Key Libraries
- `@nestjs/config` - configuration management
- `joi` - env validation schema
- `class-validator` + `class-transformer` - DTO validation
- `@nestjs/mapped-types` - DTO utilities (PartialType, PickType)

---

## Files to Create/Modify

| Action | File Path |
|--------|-----------|
| Create | `backend/package.json` |
| Create | `backend/tsconfig.json` |
| Create | `backend/tsconfig.build.json` |
| Create | `backend/.eslintrc.js` |
| Create | `backend/.prettierrc` |
| Create | `backend/nest-cli.json` |
| Create | `backend/src/main.ts` |
| Create | `backend/src/app.module.ts` |
| Create | `backend/src/app.controller.ts` (health check) |
| Create | `backend/src/config/configuration.ts` |
| Create | `backend/src/config/env.validation.ts` |
| Create | `backend/src/common/filters/http-exception.filter.ts` |
| Create | `backend/src/common/interceptors/transform.interceptor.ts` |
| Create | `backend/src/common/interfaces/api-response.interface.ts` |
| Create | `backend/src/common/dto/pagination.dto.ts` |

---

## Testing Requirements

- [ ] Unit test for `HttpExceptionFilter` - verify error response format
- [ ] Unit test for `TransformInterceptor` - verify response wrapping
- [ ] Verify ValidationPipe reject invalid DTOs with proper error messages
- [ ] Verify ConfigModule throws error when required env variables are missing
- [ ] E2E test for health check endpoint
