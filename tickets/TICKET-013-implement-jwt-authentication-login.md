# TICKET-013: Implement JWT Authentication (POST /auth/login)

| Field | Value |
|---|---|
| **Ticket ID** | TICKET-013 |
| **Phase** | Phase 1 - Foundation |
| **Module** | Authentication |
| **Priority** | Critical |
| **Estimated Effort** | 5 story points |
| **Dependencies** | TICKET-012 |

---

## Description

Implement JWT-based authentication for the system. Includes login endpoint, JWT strategy (Passport), and auth guard.

Login flow:
1. Client sends `email` + `password`
2. Validate credentials (find user by email, compare password hash)
3. Generate access token (JWT, expire 15 minutes) and refresh token (JWT, expire 7 days)
4. Save the refresh token hash to the database
5. Returns `{ accessToken, refreshToken, user }`

Includes setup JwtStrategy and JwtAuthGuard to protect routes that need authentication.

---

## Acceptance Criteria

- [x] `POST /api/v1/auth/login` returns access token + refresh token when credentials are valid
- [x] Access token expires after 15 minutes
- [x] Refresh token expires after 7 days
- [x] Refresh token hash is stored in the database (column `refresh_token_hash` in table `users` or separate table `refresh_tokens`)
- [x] JwtStrategy validates the token and attaches the user to the request object
- [x] JwtAuthGuard protect routes - returns `401 Unauthorized` when there is no token or the token is expired
- [x] Response DOES NOT contain password
- [x] Invalid credentials (wrong email/password) returned `401 Unauthorized`
- [x] Token payload contains: `{ sub: userId, email, role }`

---

## Technical Notes

### Key Libraries
```bash
npm install @nestjs/jwt @nestjs/passport passport passport-jwt
npm install -D @types/passport-jwt
```

### JWT Module Config
```typescript
// auth.module.ts
JwtModule.registerAsync({
  imports: [ConfigModule],
  inject: [ConfigService],
  useFactory: (config: ConfigService) => ({
    secret: config.get('JWT_SECRET'),
    signOptions: { expiresIn: '15m' },
  }),
}),
```

### Login Service
```typescript
async login(dto: LoginDto): Promise<AuthResponse> {
  // 1. Find user by email
  const user = await this.usersRepository.findOne({ where: { email: dto.email } });
  if (!user) throw new UnauthorizedException('Invalid credentials');

  // 2. Compare password
  const isMatch = await bcrypt.compare(dto.password, user.password);
  if (!isMatch) throw new UnauthorizedException('Invalid credentials');

  // 3. Generate tokens
  const payload = { sub: user.id, email: user.email, role: user.role };
  const accessToken = this.jwtService.sign(payload);
  const refreshToken = this.jwtService.sign(payload, {
    secret: this.config.get('JWT_REFRESH_SECRET'),
    expiresIn: '7d',
  });

  // 4. Save refresh token hash
  const refreshTokenHash = await bcrypt.hash(refreshToken, 10);
  await this.usersRepository.update(user.id, { refreshTokenHash });

  // 5. Return response
  const { password, refreshTokenHash: _, ...userData } = user;
  return { accessToken, refreshToken, user: userData };
}
```

### JWT Strategy
```typescript
@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(private config: ConfigService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: config.get('JWT_SECRET'),
    });
  }

  async validate(payload: JwtPayload) {
    return { id: payload.sub, email: payload.email, role: payload.role };
  }
}
```

---

## API Endpoints

| Method | Endpoint | Description | Auth Required |
|--------|----------|-------------|---------------|
| POST | `/api/v1/auth/login` | Sign in | No |

### Request Body
```json
{
  "email": "john@example.com",
  "password": "Password123"
}
```

### Success Response (200)
```json
{
  "statusCode": 200,
  "message": "Login successful",
  "data": {
    "accessToken": "eyJhbGciOiJIUzI1NiIs...",
    "refreshToken": "eyJhbGciOiJIUzI1NiIs...",
    "user": {
      "id": "uuid-here",
      "name": "John Doe",
      "email": "john@example.com",
      "avatar": null,
      "role": "user",
      "createdAt": "2026-06-21T08:00:00.000Z"
    }
  }
}
```

### Error Response (401)
```json
{
  "statusCode": 401,
  "message": "Invalid credentials",
  "error": "Unauthorized"
}
```

---

## Database Changes

| Table | Column | Type | Constraints |
|-------|--------|------|------------|
| `users` | `refresh_token_hash` | VARCHAR(255) | NULLABLE |

> Create a migration that adds the `refresh_token_hash` column to the `users` table.

---

## Files to Create/Modify

| Action | File Path |
|--------|-----------|
| Create | `backend/src/modules/auth/dto/login.dto.ts` |
| Create | `backend/src/modules/auth/strategies/jwt.strategy.ts` |
| Create | `backend/src/modules/auth/guards/jwt-auth.guard.ts` |
| Create | `backend/src/modules/auth/interfaces/jwt-payload.interface.ts` |
| Create | `backend/src/modules/auth/interfaces/auth-response.interface.ts` |
| Create | `backend/src/database/migrations/XXXXXX-AddRefreshTokenToUsers.ts` |
| Modify | `backend/src/modules/auth/auth.module.ts` (add JwtModule, PassportModule) |
| Modify | `backend/src/modules/auth/auth.controller.ts` (add login endpoint) |
| Modify | `backend/src/modules/auth/auth.service.ts` (add login method) |
| Modify | `backend/src/modules/users/entities/user.entity.ts` (add refreshTokenHash) |

---

## Testing Requirements

- [ ] Unit test `AuthService.login`: successful login with valid credentials
- [ ] Unit test `AuthService.login`: invalid email -> UnauthorizedException
- [ ] Unit test `AuthService.login`: wrong password -> UnauthorizedException
- [ ] Unit test: verify access token contains correct payload (sub, email, role)
- [ ] Unit test: verify refresh token hash is saved in database
- [ ] Unit test `JwtStrategy.validate`: valid token -> return user object
- [ ] E2E test: `POST /auth/login` -> 200 with tokens
- [ ] E2E test: Access protected route with valid token -> 200
- [ ] E2E test: Access protected route without token -> 401
- [ ] E2E test: Access protected route with expired token -> 401
