# TICKET-014: Implement Token Refresh (POST /auth/refresh)

| Field | Value |
|---|---|
| **Ticket ID** | TICKET-014 |
| **Phase** | Phase 1 - Foundation |
| **Module** | Authentication |
| **Priority** | Critical |
| **Estimated Effort** | 3 story points |
| **Dependencies** | TICKET-013 |

---

## Description

Implement refresh token endpoint to allow the client to get a new access token without needing to log in again. Use **refresh token rotation** pattern to increase security:

- Every time you refresh, invalidate refresh the old token and issue the new token pair (access + refresh)
- If the old refresh token is reused (rotated), it is considered compromised -> invalidate all tokens of that user

Flow:
1. Client sends refresh token
2. Validate refresh token (not expired, hash match with DB)
3. Generate new token pair (access + refresh)
4. Save new refresh token hash to DB (replace old)
5. Returns the new token pair

---

## Acceptance Criteria

- [x] `POST /api/v1/auth/refresh` returns new token pair when refresh token is valid
- [x] Refresh old invalidated token after rotation (new hash is saved)
- [x] Expired refresh token returns `401 Unauthorized`
- [x] Invalid refresh token (hash does not match) returns `401 Unauthorized`
- [x] Refresh token rotation: each refresh creates a completely new pair of tokens
- [x] Response format is the same as login response: `{ accessToken, refreshToken, user }`

---

## Technical Notes

### Refresh Service
```typescript
async refreshTokens(refreshToken: string): Promise<AuthResponse> {
  // 1. Verify refresh token
  let payload: JwtPayload;
  try {
    payload = this.jwtService.verify(refreshToken, {
      secret: this.config.get('JWT_REFRESH_SECRET'),
    });
  } catch {
    throw new UnauthorizedException('Invalid refresh token');
  }

  // 2. Find user and validate stored hash
  const user = await this.usersRepository.findOne({ where: { id: payload.sub } });
  if (!user || !user.refreshTokenHash) {
    throw new UnauthorizedException('Invalid refresh token');
  }

  const isMatch = await bcrypt.compare(refreshToken, user.refreshTokenHash);
  if (!isMatch) {
    // Possible token reuse attack - invalidate all tokens
    await this.usersRepository.update(user.id, { refreshTokenHash: null });
    throw new UnauthorizedException('Refresh token has been revoked');
  }

  // 3. Generate new token pair
  const newPayload = { sub: user.id, email: user.email, role: user.role };
  const newAccessToken = this.jwtService.sign(newPayload);
  const newRefreshToken = this.jwtService.sign(newPayload, {
    secret: this.config.get('JWT_REFRESH_SECRET'),
    expiresIn: '7d',
  });

  // 4. Save new refresh token hash
  const newHash = await bcrypt.hash(newRefreshToken, 10);
  await this.usersRepository.update(user.id, { refreshTokenHash: newHash });

  const { password, refreshTokenHash, ...userData } = user;
  return { accessToken: newAccessToken, refreshToken: newRefreshToken, user: userData };
}
```

---

## API Endpoints

| Method | Endpoint | Description | Auth Required |
|--------|----------|-------------|---------------|
| POST | `/api/v1/auth/refresh` | Refresh tokens | No (uses refresh token in body) |

### Request Body
```json
{
  "refreshToken": "eyJhbGciOiJIUzI1NiIs..."
}
```

### Success Response (200)
```json
{
  "statusCode": 200,
  "message": "Tokens refreshed successfully",
  "data": {
    "accessToken": "new-access-token...",
    "refreshToken": "new-refresh-token...",
    "user": { ... }
  }
}
```

### Error Response (401)
```json
{
  "statusCode": 401,
  "message": "Invalid refresh token",
  "error": "Unauthorized"
}
```

---

## Files to Create/Modify

| Action | File Path |
|--------|-----------|
| Create | `backend/src/modules/auth/dto/refresh-token.dto.ts` |
| Modify | `backend/src/modules/auth/auth.controller.ts` (add refresh endpoint) |
| Modify | `backend/src/modules/auth/auth.service.ts` (add refreshTokens method) |

---

## Testing Requirements

- [ ] Unit test: successful token refresh with valid refresh token
- [ ] Unit test: expired refresh token -> UnauthorizedException
- [ ] Unit test: invalid refresh token (hash mismatch) -> UnauthorizedException
- [ ] Unit test: verify old refresh token hash is replaced with new one
- [ ] Unit test: verify token reuse detection (using rotated refresh token)
- [ ] E2E test: `POST /auth/refresh` with valid token -> 200 with new token pair
- [ ] E2E test: `POST /auth/refresh` with expired token -> 401
- [ ] E2E test: Use new access token from refresh -> access protected route successfully
