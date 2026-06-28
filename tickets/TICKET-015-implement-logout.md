# TICKET-015: Implement Logout (POST /auth/logout)

| Field | Value |
|---|---|
| **Ticket ID** | TICKET-015 |
| **Phase** | Phase 1 - Foundation |
| **Module** | Authentication |
| **Priority** | High |
| **Estimated Effort** | 2 story points |
| **Dependencies** | TICKET-013 |

---

## Description

Implement logout endpoint. When user logout:
1. Invalidate refresh token in database (set `refresh_token_hash` = null)
2. Client-side: delete access token and refresh token from storage

Access token (JWT) is stateless so it cannot be invalidated directly. Given the short lifetime (15 minutes), this is acceptable. If you need to invalidate immediately, you can use Redis token blacklist (optional enhancement).

---

## Acceptance Criteria

- [x] `POST /api/v1/auth/logout` invalidate refresh token in database
- [x] Endpoint requires authentication (JwtAuthGuard)
- [x] After logout, renewing old tokens cannot be used to get new tokens
- [x] Response: `{ statusCode: 200, message: 'Logged out successfully' }`
- [x] Calling logout multiple times does not cause an error (idempotent)

---

## Technical Notes

### Logout Service
```typescript
async logout(userId: string): Promise<void> {
  await this.usersRepository.update(userId, { refreshTokenHash: null });
}
```

### Logout Controller
```typescript
@Post('logout')
@UseGuards(JwtAuthGuard)
@HttpCode(HttpStatus.OK)
async logout(@CurrentUser() user: JwtPayload) {
  await this.authService.logout(user.id);
  return { message: 'Logged out successfully' };
}
```

### Optional: Token Blacklist (Redis)
If you need to invalidate the access token immediately:
```typescript
// Add access token to blacklist with TTL = remaining expiry time
await this.redisService.set(`blacklist:${accessToken}`, '1', remainingTTL);
```
> Can be implemented in a separate ticket if needed.

---

## API Endpoints

| Method | Endpoint | Description | Auth Required |
|--------|----------|-------------|---------------|
| POST | `/api/v1/auth/logout` | Sign out | Yes (Bearer Token) |

### Request Headers
```
Authorization: Bearer <access_token>
```

### Success Response (200)
```json
{
  "statusCode": 200,
  "message": "Logged out successfully",
  "data": null
}
```

---

## Files to Create/Modify

| Action | File Path |
|--------|-----------|
| Modify | `backend/src/modules/auth/auth.controller.ts` (add logout endpoint) |
| Modify | `backend/src/modules/auth/auth.service.ts` (add logout method) |

---

## Testing Requirements

- [ ] Unit test: logout sets refreshTokenHash to null
- [ ] Unit test: logout with valid user -> success
- [ ] E2E test: `POST /auth/logout` with valid token -> 200
- [ ] E2E test: `POST /auth/logout` without token -> 401
- [ ] E2E test: After logout, `POST /auth/refresh` with old refresh token -> 401
- [ ] E2E test: Multiple logout calls -> all return 200 (idempotent)
