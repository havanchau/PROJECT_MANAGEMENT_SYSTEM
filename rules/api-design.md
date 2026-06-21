# API Design Rules - Project Management System

> API design standards for the entire project. All endpoints **REQUIRED** to follow this rule to ensure consistency.

---

## 1. RESTful Conventions

### 1.1. URL Pattern

```
Base URL: /api/v1
Pattern:  /api/v1/{resource}
Nested:   /api/v1/{parent-resource}/{parentId}/{child-resource}
```

### 1.2. Resource Naming Rules

| Rules | Correct example | Wrong example |
|---|---|---|
| Use **plural noun** | `/api/v1/tasks` | `/api/v1/task`, `/api/v1/getTask` |
| Use **kebab-case** | `/api/v1/project-members` | `/api/v1/projectMembers` |
| **Do not use verbs** in URL | `PATCH /tasks/:id` | `/api/v1/updateTask` |
| Nested resources max **2 levels** | `/projects/:id/tasks` | `/projects/:id/sprints/:id/tasks/:id/comments` |
| **No trailer slash** | `/api/v1/tasks` | `/api/v1/tasks/` |

### 1.3. HTTP Methods

| Method | Purpose | Idempotent | Request Body | Response |
|---|---|---|---|---|
| `GET` | Get resource(s) | [yes] | [no] | `200 OK` |
| `POST` | Create new resource | [no] | [yes] | `201 Created` |
| `PATCH` | Partial Update | [no] | [yes] | `200 OK` |
| `PUT` | Replace all | [yes] | [yes] | `200 OK` |
| `DELETE` | Delete resource | [yes] | [no] | `204 No Content` |

> **Note**: Use `PATCH` instead of `PUT` for most update operations (partial updates).

### 1.4. Special Actions

For non-CRUD actions, use POST with the sub-resource verb:

```
POST /api/v1/sprints/:id/start       # Start sprint
POST /api/v1/sprints/:id/complete    # Complete sprint
POST /api/v1/auth/login              # Login
POST /api/v1/auth/refresh            # Refresh token
POST /api/v1/notifications/read-all  # Mark all as read
```

---

## 2. HTTP Status Codes

### 2.1. Success Responses

| Code | Meaning | When to use |
|---|---|---|
| `200 OK` | Request successful | GET, PATCH, PUT, custom actions |
| `201 Created` | Resource created successfully | POST (create) |
| `204 No Content` | Successful, no response body | DELETE |

### 2.2. Client Error Responses

| Code | Meaning | When to use |
|---|---|---|
| `400 Bad Request` | Request is invalid | Validation failed, malformed request |
| `401 Unauthorized` | Unverified | Missing/invalid/expired token |
| `403 Forbidden` | No permissions | Authenticated but not enough permission |
| `404 Not Found` | Resource does not exist | Entity not found |
| `409 Conflict` | Conflict with current state | Duplicate key, concurrent modification |
| `422 Unprocessable Entity` | Request is valid but cannot be processed | Business rule violation |
| `429 Too Many Requests` | Rate limit exceeded | Too many requests |

### 2.3. Server Error Responses

| Code | Meaning | When to use |
|---|---|---|
| `500 Internal Server Error` | Unknown server error | Unexpected errors |
| `502 Bad Gateway` | Upstream service error | When calling external services fails |
| `503 Service Unavailable` | Service is temporarily unavailable | Maintenance, overloaded |

---

## 3. Request / Response Format Standards

### 3.1. Success Response - Single Resource

```json
{
  "statusCode": 200,
  "message": "Task retrieved successfully",
  "data": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "key": "PROJ-42",
    "title": "Implement Kanban drag and drop",
    "status": "in_progress",
    "priority": "high",
    "assignee": {
      "id": "user-uuid",
      "name": "Nguyen Van A",
      "avatar": "https://s3.../avatar.jpg"
    },
    "reporter": {
      "id": "user-uuid",
      "name": "Tran Van B",
      "avatar": null
    },
    "createdAt": "2026-06-15T10:30:00.000Z",
    "updatedAt": "2026-06-20T14:22:00.000Z"
  }
}
```

### 3.2. Success Response - Collection (Paginated)

```json
{
  "statusCode": 200,
  "message": "Tasks retrieved successfully",
  "data": [
    {
      "id": "uuid-1",
      "key": "PROJ-42",
      "title": "Task 1",
      "status": "in_progress"
    },
    {
      "id": "uuid-2",
      "key": "PROJ-43",
      "title": "Task 2",
      "status": "todo"
    }
  ],
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 156,
    "totalPages": 8
  }
}
```

### 3.3. Success Response - Create

```json
// HTTP 201 Created
{
  "statusCode": 201,
  "message": "Task created successfully",
  "data": {
    "id": "new-uuid",
    "key": "PROJ-44",
    "title": "New task",
    "status": "backlog"
  }
}
```

### 3.4. Success Response - Delete

```
HTTP 204 No Content
(empty body)
```

### 3.5. Error Response Format

**REQUIRED** all error responses in the format:

```json
{
  "statusCode": 400,
  "message": "Validation failed",
  "error": "BadRequest",
  "details": {
    "title": ["Title is required", "Title must not exceed 500 characters"],
    "priority": ["Priority must be one of: lowest, low, medium, high, highest"]
  },
  "timestamp": "2026-06-21T08:25:30.000Z"
}
```

```json
// 404 Not Found
{
  "statusCode": 404,
  "message": "Task with ID \"non-existent-uuid\" not found",
  "error": "NotFound",
  "timestamp": "2026-06-21T08:25:30.000Z"
}
```

```json
// 403 Forbidden
{
  "statusCode": 403,
  "message": "You do not have permission to delete this task",
  "error": "Forbidden",
  "timestamp": "2026-06-21T08:25:30.000Z"
}
```

```json
// 409 Conflict
{
  "statusCode": 409,
  "message": "Project key \"PROJ\" already exists",
  "error": "Conflict",
  "timestamp": "2026-06-21T08:25:30.000Z"
}
```

### 3.6. Implementation

```typescript
// common/dto/api-response.dto.ts
export class ApiResponse<T> {
  statusCode: number;
  message: string;
  data: T;
  meta?: PaginationMeta;

  static ok<T>(data: T, message = 'Success'): ApiResponse<T> {
    const response = new ApiResponse<T>();
    response.statusCode = 200;
    response.message = message;
    response.data = data;
    return response;
  }

  static created<T>(data: T, message = 'Created successfully'): ApiResponse<T> {
    const response = new ApiResponse<T>();
    response.statusCode = 201;
    response.message = message;
    response.data = data;
    return response;
  }

  static paginated<T>(
    data: T[],
    meta: PaginationMeta,
    message = 'Success',
  ): ApiResponse<T[]> {
    const response = new ApiResponse<T[]>();
    response.statusCode = 200;
    response.message = message;
    response.data = data;
    response.meta = meta;
    return response;
  }
}

interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}
```

---

## 4. Pagination Standard

### 4.1. Query Parameters

| Parameter | Type | Default | Description |
|---|---|---|---|
| `page` | number | `1` | Current page (1-indexed) |
| `limit` | number | `20` | Number of items per page |
| `sort` | string | `createdAt` | Field to sort |
| `order` | string | `DESC` | Order: `ASC` or `DESC` |

```
GET /api/v1/projects/uuid/tasks?page=2&limit=20&sort=updatedAt&order=DESC
```

### 4.2. Pagination DTO

```typescript
export class PaginationQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit: number = 20;

  @IsOptional()
  @IsString()
  sort: string = 'createdAt';

  @IsOptional()
  @IsIn(['ASC', 'DESC'])
  order: 'ASC' | 'DESC' = 'DESC';
}
```

### 4.3. Pagination Limits

| Resource | Max Limit | Default Limit |
|---|---|---|
| Tasks | 100 | 20 |
| Comments | 50 | 20 |
| Notifications | 50 | 20 |
| Project Members | 100 | 50 |
| Projects (list) | 50 | 20 |

---

## 5. Filtering & Searching

### 5.1. Filter Convention

Use query parameters, flat structure:

```
GET /api/v1/projects/:projectId/tasks?status=in_progress,review&priority=high&assigneeId=user-uuid&sprintId=sprint-uuid&search=kanban
```

### 5.2. Filter DTO

```typescript
export class TaskFilterDto extends PaginationQueryDto {
  @IsOptional()
  @Transform(({ value }) => value.split(','))
  @IsEnum(TaskStatus, { each: true })
  status?: TaskStatus[];

  @IsOptional()
  @IsEnum(TaskPriority)
  priority?: TaskPriority;

  @IsOptional()
  @IsUUID()
  assigneeId?: string;

  @IsOptional()
  @IsUUID()
  sprintId?: string;

  @IsOptional()
  @IsUUID()
  epicId?: string;

  @IsOptional()
  @IsUUID('4', { each: true })
  @Transform(({ value }) => value.split(','))
  labelIds?: string[];

  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;
}
```

### 5.3. Search Rules

- `search` parameter performs **partial match** (ILIKE) on fields: title, key.
- Use PostgreSQL `ILIKE` or full-text search for complex searches.
- **NOT** allows searching across the entire database - always scope by project.

---

## 6. API Versioning Strategy

### 6.1. URL-based Versioning

```
/api/v1/tasks      # Version 1
/api/v2/tasks # Version 2 (future)
```

### 6.2. Versioning Rules

- **Current Version**: `v1`
- **When bump version**: Breaking changes (delete field, change response structure, change behavior).
- **Non-breaking changes** (add field, add endpoint): **NO** new version needed.
- **Deprecation policy**: The old version is supported for at least **3 months** after the new version is released.
- Deprecation header: `Deprecation: true`, `Sunset: <date>`.

### 6.3. NestJS Implementation

```typescript
// main.ts
app.setGlobalPrefix('api/v1');

// Or per-controller versioning
@Controller({ path: 'tasks', version: '1' })
export class TaskV1Controller { ... }

@Controller({ path: 'tasks', version: '2' })
export class TaskV2Controller { ... }
```

---

## 7. Rate Limiting

### 7.1. Rate Limit Configuration

| Endpoint Category | Limit | Window |
|---|---|---|
| **Authentication** (login, register) | 5 requests | 1 minute |
| **Password Reset** | 3 requests | 15 minutes |
| **File Upload** (presigned URL) | 20 requests | 1 minute |
| **General API** | 100 requests | 1 minute |
| **Search/Filter** | 30 requests | 1 minute |

### 7.2. Implementation

```typescript
// main.ts or app.module.ts
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';

@Module({
  imports: [
    ThrottlerModule.forRoot([
      {
        name: 'short',
        ttl: 1000,   // 1 second
        limit: 3,
      },
      {
        name: 'medium',
        ttl: 10000,  // 10 seconds
        limit: 20,
      },
      {
        name: 'long',
        ttl: 60000,  // 1 minute
        limit: 100,
      },
    ]),
  ],
  providers: [
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
})
export class AppModule {}

// Per-endpoint override
@Controller('auth')
export class AuthController {
  @Post('login')
  @Throttle({ short: { limit: 5, ttl: 60000 } })  // 5 per minute
  async login(@Body() dto: LoginDto) { ... }
}
```

### 7.3. Rate Limit Response Headers

```
X-RateLimit-Limit: 100
X-RateLimit-Remaining: 95
X-RateLimit-Reset: 1719000060
```

When exceed limit:
```json
// HTTP 429
{
  "statusCode": 429,
  "message": "Too many requests. Please try again later.",
  "error": "TooManyRequests",
  "timestamp": "2026-06-21T08:25:30.000Z"
}
```

---

## 8. CORS Configuration

### 8.1. Development

```typescript
// cors.config.ts
export const corsConfig = {
  origin: process.env.CORS_ORIGINS?.split(',') || ['http://localhost:5173'],
  methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: [
    'Content-Type',
    'Authorization',
    'X-Requested-With',
    'X-Correlation-Id',
  ],
  exposedHeaders: [
    'X-RateLimit-Limit',
    'X-RateLimit-Remaining',
    'X-RateLimit-Reset',
    'X-Total-Count',
  ],
  credentials: true,
  maxAge: 86400, // 24 hours - preflight cache
};

// main.ts
app.enableCors(corsConfig);
```

### 8.2. Production

```bash
# .env.production - ONLY whitelist specific domains
CORS_ORIGINS=https://pms.example.com,https://www.pms.example.com
```

> [warning] **NEVER** set `origin: '*'` or `origin: true` on production.

---

## 9. API Documentation (Swagger)

### 9.1. Setup

```typescript
// main.ts
const config = new DocumentBuilder()
  .setTitle('Project Management System API')
  .setDescription('Jira Clone - API Documentation')
  .setVersion('1.0')
  .addBearerAuth()
  .addTag('Auth', 'Authentication endpoints')
  .addTag('Users', 'User management')
  .addTag('Projects', 'Project management')
  .addTag('Tasks', 'Task management')
  .addTag('Comments', 'Comment system')
  .addTag('Sprints', 'Sprint management')
  .build();

const document = SwaggerModule.createDocument(app, config);
SwaggerModule.setup('api/docs', app, document);
```

### 9.2. Controller Decorators

```typescript
@ApiTags('Tasks')
@ApiBearerAuth()
@Controller('projects/:projectId/tasks')
export class TaskController {
  @Post()
  @ApiOperation({ summary: 'Create a new task' })
  @ApiParam({ name: 'projectId', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 201, description: 'Task created', type: TaskResponseDto })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 403, description: 'Insufficient permissions' })
  async create(...) { ... }
}
```

### 9.3. Rules

- **All endpoints ARE REQUIRED** to have Swagger decorators.
- **All REQUIRED DTOs** have `@ApiProperty()` decorators.
- Swagger UI is accessible at `/api/docs` (non-production environments only).
- Production: disable Swagger or protect with auth.

---

## 10. API Endpoint Reference

Summary of all project endpoints:

```
Auth:
  POST   /api/v1/auth/register
  POST   /api/v1/auth/login
  POST   /api/v1/auth/refresh
  POST   /api/v1/auth/logout

Users:
  GET    /api/v1/users
  GET    /api/v1/users/:id
  PATCH  /api/v1/users/:id
  POST   /api/v1/users/:id/avatar

Projects:
  POST   /api/v1/projects
  GET    /api/v1/projects
  GET    /api/v1/projects/:id
  PATCH  /api/v1/projects/:id
  DELETE /api/v1/projects/:id

Project Members:
  GET    /api/v1/projects/:id/members
  POST   /api/v1/projects/:id/members
  PATCH  /api/v1/projects/:id/members/:userId
  DELETE /api/v1/projects/:id/members/:userId

Tasks:
  POST   /api/v1/projects/:projectId/tasks
  GET    /api/v1/projects/:projectId/tasks
  GET    /api/v1/tasks/:id
  PATCH  /api/v1/tasks/:id
  DELETE /api/v1/tasks/:id

Comments:
  POST   /api/v1/tasks/:id/comments
  GET    /api/v1/tasks/:id/comments
  PATCH  /api/v1/comments/:id
  DELETE /api/v1/comments/:id

Attachments:
  POST   /api/v1/tasks/:id/attachments/presign
  POST   /api/v1/tasks/:id/attachments
  DELETE /api/v1/attachments/:id

Sprints:
  POST   /api/v1/projects/:id/sprints
  GET    /api/v1/projects/:id/sprints
  PATCH  /api/v1/sprints/:id
  POST   /api/v1/sprints/:id/start
  POST   /api/v1/sprints/:id/complete

Epics:
  POST   /api/v1/projects/:id/epics
  GET    /api/v1/projects/:id/epics
  PATCH  /api/v1/epics/:id
  DELETE /api/v1/epics/:id

Labels:
  POST   /api/v1/projects/:id/labels
  GET    /api/v1/projects/:id/labels
  PATCH  /api/v1/labels/:id
  DELETE /api/v1/labels/:id

Notifications:
  GET    /api/v1/notifications
  PATCH  /api/v1/notifications/:id/read
  POST   /api/v1/notifications/read-all

Dashboard:
  GET    /api/v1/projects/:id/dashboard
```
