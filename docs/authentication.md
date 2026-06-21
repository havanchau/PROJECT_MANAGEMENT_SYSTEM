# Authentication & Authorization - Project Management System (Jira Clone)

> The document describes in detail the authentication and authorization system, including JWT flow, refresh token rotation, RBAC design, permission matrix, and guard implementation.

---

## 1. Overview

The system uses **JWT (JSON Web Token)** for authentication and **RBAC (Role-Based Access Control)** two levels for authorization:

- **System-level roles:** `admin`, `user` - applies system-wide
- **Project-level roles:** `pm`, `member`, `viewer` - applies to each project

```mermaid
graph LR
    subgraph Auth["🔐 Authentication"]
JWT["JWT Access Token<br/>(15 minutes)"]
RT["Refresh Token<br/>(7 days)"]
        Bcrypt["Bcrypt<br/>(Password Hash)"]
    end

    subgraph AuthZ["🛡️ Authorization"]
        SysRole["System Role<br/>(admin / user)"]
        ProjRole["Project Role<br/>(pm / member / viewer)"]
        Guards["NestJS Guards<br/>(JWT + RBAC + Member)"]
    end

    Auth --> AuthZ
```

---

## 2. JWT Authentication Flow

### 2.1 Token Specifications

| Tokens | Deadline | Archive | Payload |
|---|---|---|---|
| **Access Token** | 15 minutes | Client memory / `Authorization` header | `{ userId, email, role, iat, exp }` |
| **Refresh Token** | 7 days | httpOnly cookies or Redis | `{ userId, tokenId, iat, exp }` |

### 2.2 Register Flow

```mermaid
sequenceDiagram
    participant C as Client
    participant API as NestJS API
    participant DB as PostgreSQL
    participant Redis as Redis

    C->>API: POST /auth/register<br/>{ name, email, password }
    API->>API: Validate DTO (class-validator)
    API->>DB: Check email uniqueness
    
    alt Email exists
        API-->>C: 409 Conflict "Email already registered"
    end

    API->>API: Hash password (bcrypt, saltRounds=10)
    API->>DB: INSERT INTO users
    DB-->>API: User entity

    API->>API: Generate access token (15m)
    API->>API: Generate refresh token (7d)
    API->>Redis: Store refresh token hash<br/>Key: refresh:{userId}:{tokenId}

    API-->>C: 201 Created<br/>{ accessToken, refreshToken, user }
```

### 2.3 Login Flow

```mermaid
sequenceDiagram
    participant C as Client
    participant API as NestJS API
    participant DB as PostgreSQL
    participant Redis as Redis

    C->>API: POST /auth/login<br/>{ email, password }
    API->>DB: SELECT * FROM users WHERE email = ?
    
    alt User not found
        API-->>C: 401 Unauthorized "Invalid credentials"
    end

    API->>API: bcrypt.compare(password, user.password)
    
    alt Password mismatch
        API-->>C: 401 Unauthorized "Invalid credentials"
    end

    API->>API: Generate access token (15m)
    API->>API: Generate refresh token (7d)
    API->>Redis: Store refresh token hash<br/>TTL: 7 days

    API-->>C: 200 OK<br/>{ accessToken, refreshToken, user }
```

### 2.4 Refresh Token Flow (with Rotation)

```mermaid
sequenceDiagram
    participant C as Client
    participant API as NestJS API
    participant Redis as Redis

    Note over C: Access token expired

    C->>API: POST /auth/refresh<br/>{ refreshToken }
    API->>API: Verify refresh token (JWT verify)
    
    alt Token invalid / expired
        API-->>C: 401 Unauthorized "Invalid refresh token"
    end

    API->>Redis: GET refresh:{userId}:{tokenId}
    
    alt Token not in Redis (revoked)
        API->>Redis: DELETE ALL refresh:{userId}:*
        Note over API: Token reuse detected!<br/>Revoke ALL tokens for security
        API-->>C: 401 Unauthorized "Token reused - all sessions revoked"
    end

    API->>Redis: DELETE refresh:{userId}:{oldTokenId}
    Note over API: Rotate: invalidate old token

    API->>API: Generate NEW access token (15m)
    API->>API: Generate NEW refresh token (7d)
    API->>Redis: Store NEW refresh token hash<br/>TTL: 7 days

    API-->>C: 200 OK<br/>{ accessToken, refreshToken }
```

### 2.5 Logout Flow

```mermaid
sequenceDiagram
    participant C as Client
    participant API as NestJS API
    participant Redis as Redis

    C->>API: POST /auth/logout<br/>Authorization: Bearer {accessToken}<br/>{ refreshToken }
    API->>API: Verify access token
    API->>Redis: DELETE refresh:{userId}:{tokenId}
    API-->>C: 200 OK "Logged out successfully"
    
    Note over C: Client removes tokens from storage
```

---

## 3. Refresh Token Rotation Strategy

### Why use Rotation?

Refresh Token Rotation is a security strategy in which **at each refresh, old tokens are invalidated and new tokens are issued**. If old tokens are stolen and reused, the system will detect and **revoke all sessions**.

```mermaid
graph TD
A["Client uses Refresh Token A"] -->|"POST /auth/refresh"| B["Server creates Refresh Token B"]
B --> C["Token A was removed from Redis"]
    
D["Attacker steals Token A"] -->|"POST /auth/refresh"| E["Server checks Redis"]
E --> F{"Token A exists?"}
F -->|"Not (used)"| G["🚨 Token Reuse Detected!"]
    G --> H["Revoke ALL tokens for user"]
H --> I["User must log in again"]
```

### Implementation

```typescript
// src/modules/auth/auth.service.ts
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Redis } from 'ioredis';
import { v4 as uuidv4 } from 'uuid';
import * as bcrypt from 'bcrypt';

@Injectable()
export class AuthService {
  constructor(
    private readonly jwtService: JwtService,
    private readonly redis: Redis,
    private readonly usersService: UsersService,
  ) {}

  async refresh(oldRefreshToken: string) {
    // 1. Verify JWT signature
    let payload: any;
    try {
      payload = this.jwtService.verify(oldRefreshToken, {
        secret: process.env.JWT_REFRESH_SECRET,
      });
    } catch {
      throw new UnauthorizedException('Invalid refresh token');
    }

    const { userId, tokenId } = payload;
    const redisKey = `refresh:${userId}:${tokenId}`;

    // 2. Check if token exists in Redis
    const storedHash = await this.redis.get(redisKey);

    if (!storedHash) {
      // TOKEN REUSE DETECTED - revoke all tokens
      const keys = await this.redis.keys(`refresh:${userId}:*`);
      if (keys.length > 0) {
        await this.redis.del(...keys);
      }
      throw new UnauthorizedException(
        'Refresh token reused - all sessions revoked',
      );
    }

    // 3. Verify token hash matches
    const isValid = await bcrypt.compare(oldRefreshToken, storedHash);
    if (!isValid) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    // 4. Rotate: delete old, create new
    await this.redis.del(redisKey);

    const user = await this.usersService.findById(userId);
    const tokens = await this.generateTokens(user);

    return tokens;
  }

  private async generateTokens(user: User) {
    const tokenId = uuidv4();

    // Access token (15 minutes)
    const accessToken = this.jwtService.sign(
      { userId: user.id, email: user.email, role: user.role },
      { secret: process.env.JWT_SECRET, expiresIn: '15m' },
    );

    // Refresh token (7 days)
    const refreshToken = this.jwtService.sign(
      { userId: user.id, tokenId },
      { secret: process.env.JWT_REFRESH_SECRET, expiresIn: '7d' },
    );

    // Store hash of refresh token in Redis
    const hash = await bcrypt.hash(refreshToken, 10);
    await this.redis.set(
      `refresh:${user.id}:${tokenId}`,
      hash,
      'EX',
      7 * 24 * 60 * 60, // 7 days TTL
    );

    return { accessToken, refreshToken };
  }
}
```

---

## 4. Token Storage - Trade-offs

### Option A: httpOnly Cookie (Recommended for Production)

```typescript
// Backend: Set refresh token as httpOnly cookie
response.cookie('refreshToken', refreshToken, {
httpOnly: true, // JavaScript cannot read
secure: true, // Only send over HTTPS
sameSite: 'strict', // Anti-CSRF
maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
path: '/auth/refresh', // Only send refresh to endpoint
});
```

| Advantages | Disadvantages |
|---|---|
| [yes] Anti-XSS (unreadable JS) | [no] More complicated for CORS config |
| [yes] Automatically sent upon request | [no] Need CSRF protection |
| [yes] Secure + SameSite flags | [no] Doesn't work cross-domain easily |

### Option B: localStorage (Simple for Development)

```typescript
// Frontend: Store tokens
localStorage.setItem('accessToken', accessToken);
localStorage.setItem('refreshToken', refreshToken);
```

| Advantages | Disadvantages |
|---|---|
| [yes] Simple, easy to implement | [no] Vulnerable to XSS attacks |
| [yes] Cross-domain operations | [no] JS can read tokens |
| [yes] Persistent across tabs | [no] Does not automatically clear when closing the browser |

### Recommended

> [!IMPORTANT]
> **Production:** Use httpOnly cookie for refresh token, in-memory (React state) for access token.
> **Development:** localStorage for both (simple).

### Axios Interceptor for Token Refresh

```typescript
// src/services/api.ts
import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
});

// Request interceptor: attach access token
api.interceptors.request.use((config) => {
  const token = useAuthStore.getState().accessToken;
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Response interceptor: handle 401 -> auto refresh
let isRefreshing = false;
let failedQueue: Array<{
  resolve: (token: string) => void;
  reject: (error: any) => void;
}> = [];

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    if (error.response?.status === 401 && !originalRequest._retry) {
      if (isRefreshing) {
        // Queue this request while refresh is in progress
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        }).then((token) => {
          originalRequest.headers.Authorization = `Bearer ${token}`;
          return api(originalRequest);
        });
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        const { accessToken } = await authService.refresh();
        useAuthStore.getState().setAccessToken(accessToken);

        // Process queued requests
        failedQueue.forEach((req) => req.resolve(accessToken));
        failedQueue = [];

        originalRequest.headers.Authorization = `Bearer ${accessToken}`;
        return api(originalRequest);
      } catch (refreshError) {
        failedQueue.forEach((req) => req.reject(refreshError));
        failedQueue = [];
        useAuthStore.getState().logout();
        window.location.href = '/login';
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(error);
  },
);

export default api;
```

---

## 5. RBAC (Role-Based Access Control) Design

### 5.1 Two levels of roles

```mermaid
graph TB
    subgraph SystemLevel["🏢 System Level"]
Admin["Admin<br/>Full system rights"]
User["User<br/>Regular User"]
    end

    subgraph ProjectLevel["📁 Project Level"]
PM["PM (Project Manager)<br/>Project Management"]
Member["Member<br/>Development Member"]
Viewer["Viewer<br/>View only"]
    end

Admin -->|"Always has the highest authority<br/>in every project"| PM
User -->|"Role in project<br/>assigned by PM/Admin"| PM
    User --> Member
    User --> Viewer
```

### 5.2 System-level Roles

| Role | Description | Special rights |
|---|---|---|
| `admin` | System Administrator | Full control over all projects, delete projects, manage users |
| `user` | Regular users | Permissions depend on project role |

### 5.3 Project-level Roles

| Role | Description | Main rights |
|---|---|---|
| `pm` | Project Manager | Manage members, tasks, sprints, settings |
| `member` | Developer / Tester | Create tasks, comment, upload files, edit tasks you create/assigned |
| `viewer` | Observer | Only view projects and tasks, no operations |

---

## 6. Permission Matrix

### Full permissions table

| Action | Admin | PM | Member | Viewer | Notes |
|---|---|---|---|---|---|
| **Project** | | | | | |
| Create project | [yes] | [yes] | [no] | [no] | User creates project automatically into PM |
| View project | [yes] | [yes] | [yes] | [yes] | Only the project I am a member |
| Edit project | [yes] | [yes] | [no] | [no] | |
| Delete project | [yes] | [no] | [no] | [no] | Admin only |
| **Members** | | | | | |
| Manage members | [yes] | [yes] | [no] | [no] | Invite, remove, change role |
| **Tasks** | | | | | |
| Xem tasks | [yes] | [yes] | [yes] | [yes] | |
| Create task | [yes] | [yes] | [yes] | [no] | |
| Edit tasks | [yes] | [yes] | [yes]* | [no] | *Members can only edit tasks they create/assign to
| Delete tasks | [yes] | [yes] | [no] | [no] | |
| Assign tasks | [yes] | [yes] | [yes]* | [no] | *Members only assign tasks they create/are assigned |
| Change status | [yes] | [yes] | [yes] | [no] | Follow the validation workflow |
| **Comments** | | | | | |
| Create a comment | [yes] | [yes] | [yes] | [no] | |
| Edit/delete your comment | [yes] | [yes] | [yes] | [no] | |
| Delete other people's comments | [yes] | [yes] | [no] | [no] | |
| **Attachments** | | | | | |
| Upload file | [yes] | [yes] | [yes] | [no] | |
| Delete file | [yes] | [yes] | own | [no] | Members only delete files they upload |
| **Sprints** | | | | | |
| Sprint management | [yes] | [yes] | [no] | [no] | Create, start, complete sprint |
| **Epics** | | | | | |
| Epic Management | [yes] | [yes] | [no] | [no] | |
| **Labels** | | | | | |
| Manage labels | [yes] | [yes] | [no] | [no] | |

> [!NOTE]
> **Admin** has system-level role `admin` - bypassing all project-level checks.
> **PM, Member, Viewer** are project-level roles, stored in the `project_members` table.

---

## 7. Guard Implementation Strategy

### 7.1 Guard Pipeline

```mermaid
graph LR
    Request["HTTP Request"] --> JWTGuard["JWT Auth Guard<br/>(Verify Token)"]
    JWTGuard --> RolesGuard["Roles Guard<br/>(System Role)"]
    RolesGuard --> MemberGuard["Project Member Guard<br/>(Project Role)"]
    MemberGuard --> Controller["Controller"]

    JWTGuard -->|"401 Unauthorized"| Reject1["Reject"]
    RolesGuard -->|"403 Forbidden"| Reject2["Reject"]
    MemberGuard -->|"403 Forbidden"| Reject3["Reject"]
```

### 7.2 JWT Auth Guard

```typescript
// src/common/guards/jwt-auth.guard.ts
import { Injectable, ExecutionContext } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { Reflector } from '@nestjs/core';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';

@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  constructor(private reflector: Reflector) {
    super();
  }

  canActivate(context: ExecutionContext) {
    // Skip auth for public endpoints
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isPublic) {
      return true;
    }

    return super.canActivate(context);
  }
}
```

### 7.3 Roles Guard (System-level)

```typescript
// src/common/guards/roles.guard.ts
import { Injectable, CanActivate, ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ROLES_KEY } from '../decorators/roles.decorator';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<string[]>(
      ROLES_KEY,
      [context.getHandler(), context.getClass()],
    );

    // No roles specified -> allow all authenticated users
    if (!requiredRoles) {
      return true;
    }

    const { user } = context.switchToHttp().getRequest();
    return requiredRoles.includes(user.role);
  }
}
```

### 7.4 Project Member Guard (Project-level)

```typescript
// src/common/guards/project-member.guard.ts
import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ProjectMembersService } from '../../modules/projects/project-members.service';
import { PROJECT_ROLES_KEY } from '../decorators/project-roles.decorator';

@Injectable()
export class ProjectMemberGuard implements CanActivate {
  constructor(
    private reflector: Reflector,
    private projectMembersService: ProjectMembersService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const user = request.user;

    // Admin bypasses project-level checks
    if (user.role === 'admin') {
      return true;
    }

    // Extract projectId from params
    const projectId =
      request.params.projectId ||
      request.params.id;

    if (!projectId) {
      return true; // No project context
    }

    // Get user's role in this project
    const membership = await this.projectMembersService.findMembership(
      projectId,
      user.userId,
    );

    if (!membership) {
      throw new ForbiddenException('Not a member of this project');
    }

    // Attach project role to request for downstream use
    request.projectRole = membership.role;

    // Check required project roles
    const requiredProjectRoles = this.reflector.getAllAndOverride<string[]>(
      PROJECT_ROLES_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!requiredProjectRoles) {
      return true; // Any member can access
    }

    if (!requiredProjectRoles.includes(membership.role)) {
      throw new ForbiddenException(
        `Requires project role: ${requiredProjectRoles.join(' or ')}`,
      );
    }

    return true;
  }
}
```

### 7.5 Custom Decorators

```typescript
// src/common/decorators/roles.decorator.ts
import { SetMetadata } from '@nestjs/common';
export const ROLES_KEY = 'roles';
export const Roles = (...roles: string[]) => SetMetadata(ROLES_KEY, roles);

// src/common/decorators/project-roles.decorator.ts
import { SetMetadata } from '@nestjs/common';
export const PROJECT_ROLES_KEY = 'projectRoles';
export const ProjectRoles = (...roles: string[]) =>
  SetMetadata(PROJECT_ROLES_KEY, roles);

// src/common/decorators/current-user.decorator.ts
import { createParamDecorator, ExecutionContext } from '@nestjs/common';
export const CurrentUser = createParamDecorator(
  (data: string, ctx: ExecutionContext) => {
    const request = ctx.switchToHttp().getRequest();
    return data ? request.user?.[data] : request.user;
  },
);

// src/common/decorators/public.decorator.ts
import { SetMetadata } from '@nestjs/common';
export const IS_PUBLIC_KEY = 'isPublic';
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
```

### 7.6 Controller Usage Examples

```typescript
// src/modules/projects/projects.controller.ts
import { Controller, Post, Get, Patch, Delete, Body, Param } from '@nestjs/common';
import { Roles } from '../../common/decorators/roles.decorator';
import { ProjectRoles } from '../../common/decorators/project-roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';

@Controller('projects')
export class ProjectsController {
// Anyone can create a project (admin or user)
  @Post()
  create(@Body() dto: CreateProjectDto, @CurrentUser() user: User) {
    return this.projectsService.create(dto, user);
  }

// Only Admin or PM can edit the project
  @Patch(':id')
  @ProjectRoles('pm')
  update(@Param('id') id: string, @Body() dto: UpdateProjectDto) {
    return this.projectsService.update(id, dto);
  }

// Only Admin can delete projects
  @Delete(':id')
  @Roles('admin')
  delete(@Param('id') id: string) {
    return this.projectsService.delete(id);
  }

// Only PM and above can manage members
  @Post(':id/members')
  @ProjectRoles('pm')
  addMember(@Param('id') id: string, @Body() dto: AddMemberDto) {
    return this.membersService.add(id, dto);
  }
}
```

```typescript
// src/modules/tasks/tasks.controller.ts
@Controller()
export class TasksController {
// Member or higher can create a task
  @Post('projects/:projectId/tasks')
  @ProjectRoles('pm', 'member')
  create(
    @Param('projectId') projectId: string,
    @Body() dto: CreateTaskDto,
    @CurrentUser() user: User,
  ) {
    return this.tasksService.create(projectId, dto, user);
  }

// Viewer can also view
  @Get('projects/:projectId/tasks')
  @ProjectRoles('pm', 'member', 'viewer')
  findAll(@Param('projectId') projectId: string, @Query() query: TaskFilterDto) {
    return this.tasksService.findAll(projectId, query);
  }
}
```

---

## 8. Socket.IO JWT Middleware

### WebSocket also requires authentication

```typescript
// src/gateway/ws-jwt.guard.ts
import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { WsException } from '@nestjs/websockets';
import { Socket } from 'socket.io';

@Injectable()
export class WsJwtGuard implements CanActivate {
  constructor(private readonly jwtService: JwtService) {}

  canActivate(context: ExecutionContext): boolean {
    const client: Socket = context.switchToWs().getClient();
    const token = client.handshake.query.token as string;

    if (!token) {
      throw new WsException('Missing authentication token');
    }

    try {
      const payload = this.jwtService.verify(token, {
        secret: process.env.JWT_SECRET,
      });
      client.data.user = payload;
      return true;
    } catch (error) {
      throw new WsException('Invalid authentication token');
    }
  }
}
```

### Client-side Socket Connection

```typescript
// Frontend: Connect with JWT
import { io } from 'socket.io-client';

const socket = io(SOCKET_URL, {
  query: {
token: accessToken, // Send access token in query
  },
// When the token refreshes, reconnect with the new token
});
```

---

## 9. Password Security

### Hashing Strategy

```typescript
import * as bcrypt from 'bcrypt';

// Hash password
const SALT_ROUNDS = 10;
const hashedPassword = await bcrypt.hash(plainPassword, SALT_ROUNDS);

// Verify password
const isMatch = await bcrypt.compare(plainPassword, hashedPassword);
```

### Password Requirements

| Rule | Value |
|---|---|
| Minimum length | 8 characters |
| Maximum length | 128 characters |
| Require uppercase | Options (recommended) |
| Require number | Options (recommended) |
| Require special char | Options (recommended) |
| Salt rounds (bcrypt) | 10 |

### Change Password Flow

```mermaid
sequenceDiagram
    participant C as Client
    participant API as NestJS API
    participant DB as PostgreSQL
    participant Redis as Redis

    C->>API: PATCH /users/:id<br/>{ currentPassword, newPassword }
    API->>DB: Get user by ID
    API->>API: bcrypt.compare(currentPassword, user.password)
    
    alt Current password wrong
        API-->>C: 400 Bad Request "Current password is incorrect"
    end

    API->>API: bcrypt.hash(newPassword, 10)
    API->>DB: UPDATE users SET password = hashedNew
    API->>Redis: DELETE ALL refresh:{userId}:*
    Note over API: Revoke all sessions<br/>(force re-login)
    API-->>C: 200 OK "Password changed. Please login again."
```

---

## 10. Security Best Practices

### Checklist [yes]

| Practice | Description |
|---|---|
| Use httpOnly cookies for refresh token | Anti-XSS |
| Short-lived access tokens (15m) | Reduce risk if tokens are exposed |
| Refresh token rotation | Detect token reuse |
| Rate limiting on auth endpoints | Anti-brute force |
| strict CORS configuration | Only frontend origin | is allowed
| Bcrypt with salt rounds >= 10 | Anti rainbow table |
| Do not store plain-text tokens in DB | Hash refresh tokens before saving |
| Validate input (class-validator) | Anti-injection |
| Helmet middleware | Security headers |
| HTTPS enforced | Encrypt traffic |

### Rate Limiting Configuration

```typescript
// src/main.ts
import { ThrottlerModule } from '@nestjs/throttler';

@Module({
  imports: [
    ThrottlerModule.forRoot({
ttl: 60, // 60 seconds
      limit: 10,   // 10 requests / 60s for auth endpoints
    }),
  ],
})
export class AppModule {}
```

```typescript
// On auth controller
@UseGuards(ThrottlerGuard)
@Throttle(5, 60) // 5 login attempts / 60s
@Post('login')
login(@Body() dto: LoginDto) { ... }
```
