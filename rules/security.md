# Security Rules - Project Management System

> Security standards for the entire project. Any violations will be **REJECT** immediately in code review. Security **NEVER** should be ignored.

---

## 1. Input Validation

### 1.1. Golden rule

> **NEVER TRUST USER INPUT** - All data from the client must be validated.

### 1.2. Backend - DTO Validation (REQUIRED)

- **Every request body** must have a DTO corresponding to the `class-validator` decorators.
- **Enable `whitelist: true`** in `ValidationPipe` to strip unknown properties.
- **Enable `forbidNonWhitelisted: true`** to reject unknown properties.

```typescript
// main.ts - Global validation pipe
app.useGlobalPipes(
  new ValidationPipe({
whitelist: true, // Strip properties are not in the DTO
forbidNonWhitelisted: true, // Throw error if extra properties are present
    transform: true,              // Auto-transform types
    transformOptions: {
      enableImplicitConversion: true,
    },
    exceptionFactory: (errors) => {
      const details = errors.reduce((acc, err) => {
        acc[err.property] = Object.values(err.constraints || {});
        return acc;
      }, {} as Record<string, string[]>);

      return new BadRequestException({
        message: 'Validation failed',
        error: 'BadRequest',
        details,
      });
    },
  }),
);
```

### 1.3. Validate Everything

```typescript
// [yes] Validate UUID params
@Get(':id')
async findOne(@Param('id', ParseUUIDPipe) id: string) { ... }

// [yes] Validate query params
async findAll(@Query() filterDto: TaskFilterDto) { ... }

// [yes] Validate request body
async create(@Body() dto: CreateTaskDto) { ... }

// [yes] Validate file metadata
@IsString()
@Matches(/^[a-zA-Z0-9_\-\.]+$/)  // Prevent path traversal in filename
fileName: string;
```

### 1.4. String Validation Rules

```typescript
// [yes] MANDATORY set length limits for all string fields
@IsString()
@IsNotEmpty()
@MaxLength(500)
@Transform(({ value }) => value?.trim())  // Trim whitespace
title: string;

@IsString()
@MaxLength(10000)
description: string;

// [yes] Email validation
@IsEmail()
@MaxLength(255)
@Transform(({ value }) => value?.toLowerCase().trim())
email: string;

// [yes] Password validation
@IsString()
@MinLength(8)
@MaxLength(128)
@Matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/, {
  message: 'Password must contain at least 1 uppercase letter, 1 lowercase letter, and 1 number',
})
password: string;
```

---

## 2. SQL Injection Prevention

### 2.1. Principle

> **NEVER** use string concatenation or template literals for SQL queries.

### 2.2. Parameterized Queries (REQUIRED)

```typescript
// [no] EXTREMELY DANGEROUS - SQL Injection
const tasks = await this.dataSource.query(
  `SELECT * FROM tasks WHERE project_id = '${projectId}'`
);

// [no] STILL DANGEROUS - template literal
const tasks = await this.dataSource.query(
  `SELECT * FROM tasks WHERE title LIKE '%${searchTerm}%'`
);

// [yes] SAFE - parameterized query
const tasks = await this.dataSource.query(
  'SELECT * FROM tasks WHERE project_id = $1',
  [projectId],
);

// [yes] BEST - TypeORM QueryBuilder (auto-parameterize)
const tasks = await this.taskRepository
  .createQueryBuilder('task')
  .where('task.projectId = :projectId', { projectId })
  .andWhere('task.title ILIKE :search', { search: `%${searchTerm}%` })
  .getMany();

// [yes] BEST - TypeORM Repository
const task = await this.taskRepository.findOne({
  where: { id: taskId, projectId },
});
```

### 2.3. Rules

- **REQUIRED** to use TypeORM Repository or QueryBuilder.
- **DO NOT** use raw SQL in application code.
- If **must** use raw SQL (performance optimization), **MUST** use parameterized queries and be reviewed by >= 2 people.
- Escape search terms for LIKE queries.

---

## 3. XSS Prevention

### 3.1. Output Encoding

React automatically escapes output when rendering JSX (safe by default):

```tsx
// [yes] React escapes itself - safe
<p>{userInput}</p>

// [no] DANGER - bypass React escaping
<div dangerouslySetInnerHTML={{ __html: userInput }} />
```

### 3.2. Rules

- **NEVER** use `dangerouslySetInnerHTML` with user input.
- If you need to render rich text (description, comments), use **DOMPurify** to sanitize.
- **Sanitize both backend** before saving to database.

```typescript
// Backend - sanitize HTML before saving
import * as DOMPurify from 'isomorphic-dompurify';

const sanitizedContent = DOMPurify.sanitize(dto.content, {
  ALLOWED_TAGS: ['b', 'i', 'em', 'strong', 'a', 'p', 'br', 'ul', 'ol', 'li', 'code', 'pre'],
  ALLOWED_ATTR: ['href', 'target'],
});
```

### 3.3. Content Security Policy

```typescript
// Helmet.js automatically sets CSP headers
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
styleSrc: ["'self'", "'unsafe-inline'"], // Ant Design needs inline styles
      imgSrc: ["'self'", 'data:', 'https://*.amazonaws.com'],
      connectSrc: ["'self'", process.env.API_URL, 'wss:'],
      fontSrc: ["'self'"],
      objectSrc: ["'none'"],
      frameAncestors: ["'none'"],
    },
  },
}));
```

---

## 4. CSRF Protection

### 4.1. Strategy

The project uses JWT Bearer Token (stateless) instead of cookie-based session, so CSRF risk is lower. However, it is still necessary:

- **Refresh token** stored in `httpOnly` cookie -> needs CSRF protection for refresh endpoint.
- Use **SameSite cookie attribute**.
- **Double Submit Cookie** pattern for refresh token endpoint.

```typescript
// Cookie config for refresh token
response.cookie('refreshToken', refreshToken, {
httpOnly: true, // [yes] Cannot be accessed from JavaScript
secure: true, // [yes] Only send over HTTPS
sameSite: 'strict', // [yes] Do not submit cross-site
  maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
path: '/api/v1/auth/refresh', // [yes] Send only to refresh endpoint
});
```

---

## 5. Rate Limiting

### 5.1. Configuration

```typescript
// See details in api-design.md - Section 7
```

| Endpoints | Limit | Windows | Reason |
|---|---|---|---|
| `POST /auth/login` | 5 | 1 min | Anti-brute force |
| `POST /auth/register` | 3 | 15 min | Anti-spam accounts |
| `POST /auth/refresh` | 10 | 1 min | Prevent token abuse |
| Upload presigned URL | 20 | 1 min | Anti-abuse storage |
| General API | 100 | 1 min | General protection |

### 5.2. Account Lockout

```typescript
// After 5 consecutive incorrect logins -> locked for 15 minutes
const MAX_LOGIN_ATTEMPTS = 5;
const LOCKOUT_DURATION_MINUTES = 15;

async validateLogin(email: string, password: string): Promise<User> {
  const user = await this.userRepository.findOne({ where: { email } });

  if (user.loginAttempts >= MAX_LOGIN_ATTEMPTS) {
    const lockoutExpiry = addMinutes(user.lastFailedLogin, LOCKOUT_DURATION_MINUTES);
    if (new Date() < lockoutExpiry) {
      throw new TooManyRequestsException(
        `Account locked. Try again after ${LOCKOUT_DURATION_MINUTES} minutes.`,
      );
    }
    // Reset counter after lockout period
    await this.userRepository.update(user.id, { loginAttempts: 0 });
  }

  const isPasswordValid = await bcrypt.compare(password, user.password);
  if (!isPasswordValid) {
    await this.userRepository.update(user.id, {
      loginAttempts: user.loginAttempts + 1,
      lastFailedLogin: new Date(),
    });
    throw new UnauthorizedException('Invalid credentials');
  }

  // Reset on successful login
  await this.userRepository.update(user.id, { loginAttempts: 0 });
  return user;
}
```

---

## 6. Password Security

### 6.1. Hashing

```typescript
import * as bcrypt from 'bcrypt';

const BCRYPT_SALT_ROUNDS = 10; // Minimum 10 rounds, recommend 12

// Hash password
const hashedPassword = await bcrypt.hash(plainPassword, BCRYPT_SALT_ROUNDS);

// Verify password
const isValid = await bcrypt.compare(plainPassword, hashedPassword);
```

### 6.2. Password Rules

| Rule | Requirement |
|---|---|
| Minimum length | **8 characters** |
| Maximum length | **128 characters** |
| Complexity | At least 1 uppercase, 1 lowercase, 1 number |
| Storage | **bcrypt** hash, minimum **10 rounds** |
| Transmission | **HTTPS only** |
| Display | **NEVER** log or return password in response |
| Comparison | Use **bcrypt.compare()** (constant-time) |

### 6.3. Password Change

```typescript
async changePassword(userId: string, dto: ChangePasswordDto): Promise<void> {
  const user = await this.userRepository.findOneBy({ id: userId });

  // [yes] Verify current password
  const isCurrentValid = await bcrypt.compare(dto.currentPassword, user.password);
  if (!isCurrentValid) {
    throw new BadRequestException('Current password is incorrect');
  }

  // [yes] Ensure new password is different
  const isSamePassword = await bcrypt.compare(dto.newPassword, user.password);
  if (isSamePassword) {
    throw new BadRequestException('New password must be different from current password');
  }

  // [yes] Hash and save
  const hashedPassword = await bcrypt.hash(dto.newPassword, BCRYPT_SALT_ROUNDS);
  await this.userRepository.update(userId, { password: hashedPassword });

  // [yes] Invalidate all existing refresh tokens
  await this.refreshTokenRepository.delete({ userId });
}
```

---

## 7. JWT Security

### 7.1. Token Configuration

| Token | Expiry | Storage | Refresh |
|---|---|---|---|
| **Access Token** | **15 minutes** | Memory (Frontend state) | Via Refresh Token |
| **Refresh Token** | **7 days** | `httpOnly` cookie | Rotation |

### 7.2. Access Token

```typescript
// Generate
const accessToken = this.jwtService.sign(
  {
    sub: user.id,
    email: user.email,
    role: user.role,
    type: 'access',
  },
  {
    secret: this.configService.get('JWT_ACCESS_SECRET'),
    expiresIn: '15m',
  },
);
```

### 7.3. Refresh Token Rotation

```typescript
// Each refresh -> issue new token, invalidate old token
async refreshTokens(oldRefreshToken: string): Promise<TokenPair> {
  // 1. Verify token
  const payload = this.jwtService.verify(oldRefreshToken, {
    secret: this.configService.get('JWT_REFRESH_SECRET'),
  });

// 2. Check token exists in database (anti-reuse)
  const storedToken = await this.refreshTokenRepository.findOne({
    where: { token: oldRefreshToken, userId: payload.sub },
  });

  if (!storedToken) {
// [warning] Token has been reused -> possible theft
// Invalidate ALL refresh tokens of the user
    await this.refreshTokenRepository.delete({ userId: payload.sub });
    throw new UnauthorizedException('Token reuse detected. All sessions invalidated.');
  }

  // 3. Delete old token
  await this.refreshTokenRepository.delete({ id: storedToken.id });

  // 4. Issue new token pair
  const newAccessToken = this.generateAccessToken(payload.sub);
  const newRefreshToken = this.generateRefreshToken(payload.sub);

  // 5. Store new refresh token
  await this.refreshTokenRepository.save({
    token: newRefreshToken,
    userId: payload.sub,
    expiresAt: addDays(new Date(), 7),
  });

  return { accessToken: newAccessToken, refreshToken: newRefreshToken };
}
```

### 7.4. JWT Security Rules

- [no] **DO NOT** store access tokens in `localStorage` or `sessionStorage`.
- [yes] Save access token in **React state** (memory).
- [yes] Save refresh token in **httpOnly secure cookie**.
- [no] **NOT** put sensitive data in JWT payload (password, full permissions).
- [yes] JWT payload only contains: `sub` (userId), `email`, `role`, `type`.
- [yes] Use **different secrets** for access token and refresh token.
- [yes] **Rotate refresh tokens** - each time you use it, a new token will be issued.
- [yes] **Detect token reuse** - if the refresh token is reused -> invalidate all sessions.

### 7.5. Socket.IO JWT Authentication

```typescript
// Gateway - verify JWT in handshake
@WebSocketGateway({
  cors: { origin: process.env.CORS_ORIGINS?.split(',') },
})
export class BoardGateway implements OnGatewayConnection {
  async handleConnection(client: Socket): Promise<void> {
    try {
      const token = client.handshake.query.token as string;
      if (!token) {
        throw new UnauthorizedException('Token missing');
      }

      const payload = this.jwtService.verify(token, {
        secret: this.configService.get('JWT_ACCESS_SECRET'),
      });

      client.data.userId = payload.sub;
      client.data.email = payload.email;
    } catch (error) {
      client.emit('error', { message: 'Authentication failed' });
      client.disconnect();
    }
  }
}
```

---

## 8. File Upload Security

### 8.1. Validation Rules

| Rule | Value | Reason |
|---|---|---|
| Max file size | **25 MB** | Prevent storage abuse |
| Allowed extensions | Whitelist (see below) | Prevent executable upload |
| Filename sanitization | Strip special chars | Prevent path traversal |
| Content-Type validation | Verify actual content | Prevent MIME spoofing |

### 8.2. Allowed File Types

```typescript
const ALLOWED_MIME_TYPES = [
  // Images
  'image/jpeg',
  'image/png',
  'image/gif',
  'image/webp',
  'image/svg+xml',

  // Documents
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',

  // Text
  'text/plain',
  'text/csv',
  'text/markdown',

  // Archives
  'application/zip',
  'application/x-rar-compressed',
];

const BLOCKED_EXTENSIONS = [
  '.exe', '.bat', '.cmd', '.sh', '.ps1', '.msi',
  '.dll', '.com', '.scr', '.vbs', '.js', '.jar',
  '.php', '.py', '.rb', '.pl',
];

const MAX_FILE_SIZE = 25 * 1024 * 1024; // 25 MB
const MAX_FILENAME_LENGTH = 255;
```

### 8.3. Presigned URL Flow

```typescript
async generatePresignedUrl(dto: PresignUrlDto, user: AuthUser): Promise<PresignedUrlResponse> {
  // 1. Validate file type
  if (!ALLOWED_MIME_TYPES.includes(dto.mimeType)) {
    throw new BadRequestException(`File type "${dto.mimeType}" is not allowed`);
  }

  // 2. Validate extension
  const extension = path.extname(dto.fileName).toLowerCase();
  if (BLOCKED_EXTENSIONS.includes(extension)) {
    throw new BadRequestException(`File extension "${extension}" is not allowed`);
  }

  // 3. Validate file size
  if (dto.fileSize > MAX_FILE_SIZE) {
    throw new BadRequestException(`File size exceeds ${MAX_FILE_SIZE / 1024 / 1024}MB limit`);
  }

  // 4. Sanitize filename
  const sanitizedFileName = this.sanitizeFileName(dto.fileName);

// 5. Generate unique S3 key - DO NOT use original filename in path
  const key = `attachments/${user.id}/${uuidv4()}/${sanitizedFileName}`;

  // 6. Generate presigned URL
  const url = await this.s3Service.getPresignedPutUrl(key, {
    contentType: dto.mimeType,
    contentLength: dto.fileSize,
    expiresIn: 300, // 5 minutes
  });

  return { url, key };
}

private sanitizeFileName(fileName: string): string {
  return fileName
    .replace(/[^a-zA-Z0-9._-]/g, '_')  // Replace special chars
    .replace(/\.{2,}/g, '.')             // No double dots (path traversal)
    .substring(0, MAX_FILENAME_LENGTH);
}
```

---

## 9. Environment Variables & Secrets

### 9.1. Rules

- [no] **NEVER commit secrets** (passwords, API keys, JWT secrets) to Git.
- [yes] Use `.env` files (gitignored) for local development.
- [yes] Use **GitHub Secrets** / **AWS Secrets Manager** for CI/CD and production.
- [yes] **ALWAYS have `.env.example`** with all required variables (empty values).
- [yes] Validate environment variables at startup.

### 9.2. .gitignore

```gitignore
# Environment variables
.env
.env.local
.env.development
.env.production
.env.test
!.env.example
```

### 9.3. Environment Validation

```typescript
// config/app.config.ts - Validate when the app starts
import * as Joi from 'joi';

export const validationSchema = Joi.object({
  NODE_ENV: Joi.string().valid('development', 'production', 'test').required(),
  PORT: Joi.number().default(3000),

  DB_HOST: Joi.string().required(),
  DB_PORT: Joi.number().required(),
  DB_USERNAME: Joi.string().required(),
  DB_PASSWORD: Joi.string().required(),
  DB_DATABASE: Joi.string().required(),

  REDIS_HOST: Joi.string().required(),
  REDIS_PORT: Joi.number().required(),

  JWT_ACCESS_SECRET: Joi.string().min(32).required(),
  JWT_REFRESH_SECRET: Joi.string().min(32).required(),

  AWS_REGION: Joi.string().required(),
  AWS_ACCESS_KEY_ID: Joi.string().required(),
  AWS_SECRET_ACCESS_KEY: Joi.string().required(),
  S3_BUCKET_NAME: Joi.string().required(),

  CORS_ORIGINS: Joi.string().required(),
});

// app.module.ts
@Module({
  imports: [
    ConfigModule.forRoot({
      validationSchema,
      validationOptions: {
        abortEarly: true,  // Fail fast
      },
    }),
  ],
})
export class AppModule {}
```

---

## 10. CORS Whitelist

```typescript
// See details in api-design.md - Section 8
```

**Rules:**
- [no] **DO NOT** use `origin: '*'` or `origin: true` on production.
- [yes] **Specific Whitelist** for each allowed domain.
- [yes] `credentials: true` for cookie-based refresh token.
- [yes] Limit `methods` and `allowedHeaders`.

---

## 11. Helmet.js Security Headers

### 11.1. Setup

```typescript
import helmet from 'helmet';

// main.ts
app.use(helmet());
```

### 11.2. Headers are set by Helmet

| Headers | Value | Purpose |
|---|---|---|
| `X-Content-Type-Options` | `nosniff` | Anti MIME sniffing |
| `X-Frame-Options` | `DENY` | Anti-clickjacking |
| `X-XSS-Protection` | `0` | Disable browser XSS filter (alternative CSP) |
| `Strict-Transport-Security` | `max-age=31536000` | Force HTTPS |
| `X-DNS-Prefetch-Control` | `off` | Anti DNS prefetch |
| `X-Download-Options` | `noopen` | Anti-download auto-open (IE) |
| `X-Permitted-Cross-Domain-Policies` | `none` | Anti-cross-domain |
| `Referrer-Policy` | `no-referrer` | Control referrer info |
| `Content-Security-Policy` | (configured) | Anti-XSS, injection |

---

## 12. Logging & Monitoring

### 12.1. Sensitive Data Logging Rules

```typescript
// [no] NEVER log sensitive data
this.logger.log(`User login: ${email}, password: ${password}`);  // [no]
this.logger.log(`Token: ${accessToken}`);                         // [no]
this.logger.log(`Credit card: ${cardNumber}`);                    // [no]

// [yes] Log enough information to debug, DO NOT log sensitive data
this.logger.log(`User login attempt: ${email}`);
this.logger.log(`Token generated for user: ${userId}`);
this.logger.warn(`Failed login attempt for: ${email}, IP: ${ip}`);
```

### 12.2. Audit Logging

```typescript
// Log security-relevant events
this.logger.log(`[AUTH] User ${userId} logged in from IP ${ip}`);
this.logger.log(`[AUTH] User ${userId} logged out`);
this.logger.warn(`[AUTH] Failed login for ${email} from IP ${ip} (attempt ${attempts})`);
this.logger.warn(`[AUTH] Account locked for ${email} after ${MAX_ATTEMPTS} failed attempts`);
this.logger.log(`[ACCESS] User ${userId} accessed project ${projectId}`);
this.logger.warn(`[ACCESS] Unauthorized access attempt by ${userId} to ${resource}`);
```

---

## 13. Security Checklist

Each PR is **REQUIRED** to be reviewed according to the checklist:

- [ ] All inputs are validated (DTO with class-validator)
- [ ] No raw SQL (use TypeORM Repository/QueryBuilder)
- [ ] No `dangerouslySetInnerHTML` for user input
- [ ] Sensitive data does not appear in logs
- [ ] Do not commit secrets/credentials
- [ ] API endpoints have authentication guard
- [ ] API endpoints have authorization checks (role/permission)
- [ ] File upload validate type, size, extension
- [ ] Rate limiting for sensitive endpoints
- [ ] Error messages do not leak internal details
