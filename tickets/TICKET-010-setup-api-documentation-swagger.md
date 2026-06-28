# TICKET-010: Setup API Documentation (Swagger)

| Field | Value |
|---|---|
| **Ticket ID** | TICKET-010 |
| **Phase** | Phase 0 - Infrastructure Setup |
| **Module** | Backend / Documentation |
| **Priority** | Medium |
| **Estimated Effort** | 2 story points |
| **Dependencies** | TICKET-002 |

---

## Description

Install and configure Swagger (OpenAPI) for NestJS backend. Swagger will automatically generate API documentation from decorators in the code, helping frontend developers easily understand and use the API.

Includes:
- Swagger UI at `/api/docs`
- API versioning (`/api/v1/`)
- Global API prefix
- Bearer token authentication in Swagger UI
- Base documentation with project info

---

## Acceptance Criteria

- [x] Swagger UI accessible at `http://localhost:3001/api/docs`
- [x] API prefix is set to `/api/v1`
- [x] Swagger displays project name, description, version
- [x] Bearer JWT authentication configured in Swagger ("Authorize" button)
- [x] Swagger is only enabled in `development` and `staging` environments (disabled in production)
- [x] API responses are documented with proper schema
- [x] DTOs automatically appear in Swagger schemas (via `@ApiProperty()`)

---

## Technical Notes

### Key Libraries
```bash
npm install @nestjs/swagger
```

### Swagger Setup (main.ts)
```typescript
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  
  // Global prefix
  app.setGlobalPrefix('api/v1');

  // Swagger
  if (process.env.NODE_ENV !== 'production') {
    const config = new DocumentBuilder()
      .setTitle('Project Management System API')
      .setDescription('API documentation for PMS (Jira Clone)')
      .setVersion('1.0')
      .addBearerAuth(
        { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
        'access-token',
      )
      .addTag('Auth', 'Authentication endpoints')
      .addTag('Users', 'User management endpoints')
      .addTag('Projects', 'Project management endpoints')
      .addTag('Tasks', 'Task management endpoints')
      .build();

    const document = SwaggerModule.createDocument(app, config);
    SwaggerModule.setup('api/docs', app, document, {
      swaggerOptions: {
        persistAuthorization: true,
      },
    });
  }

  await app.listen(3001);
}
```

### NestJS CLI Plugin (Optional)
In `nest-cli.json`, enable Swagger plugin to automatically infer from DTOs:
```json
{
  "compilerOptions": {
    "plugins": [
      {
        "name": "@nestjs/swagger",
        "options": {
          "classValidatorShim": true,
          "introspectComments": true
        }
      }
    ]
  }
}
```

---

## API Endpoints

This ticket does not create new API endpoints, but configures Swagger documentation infrastructure for all endpoints in the system.

---

## Files to Create/Modify

| Action | File Path |
|--------|-----------|
| Modify | `backend/src/main.ts` (add Swagger setup, global prefix) |
| Modify | `backend/nest-cli.json` (add Swagger plugin) |
| Modify | `backend/package.json` (install @nestjs/swagger) |

---

## Testing Requirements

- [ ] Verify Swagger UI accessible at `/api/docs` in development
- [ ] Verify Swagger UI NOT accessible in production (NODE_ENV=production)
- [ ] Verify "Authorize" button displays and accepts Bearer token
- [ ] Verify API responses schema displays correctly
- [ ] Manual test: make API call from Swagger UI
