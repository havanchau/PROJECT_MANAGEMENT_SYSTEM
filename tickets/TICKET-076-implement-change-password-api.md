# TICKET-076: Implement Change Password API

| Field | Value |
|---|---|
| **Ticket ID** | TICKET-076 |
| **Phase** | Phase 1 - Foundation |
| **Module** | Authentication / User Security |
| **Priority** | High |
| **Estimated Effort** | 3 Story Points |
| **Dependencies** | TICKET-013 (JWT Authentication Login), TICKET-020 (User CRUD APIs) |
| **Blocks** | TICKET-022 (Frontend User Profile Page) |

---

## Description

Implement API to change password for logged in user. The spec in `PROJECT_MANAGEMENT_SYSTEM.md` has the **Change Password** feature, and the frontend profile page has a password change form, but the backend does not have a separate ticket to handle this flow.

The endpoint needs to authenticate the JWT, check the current password, validate the new password, hash it with bcrypt, update the database, and revoke/rotate refresh existing tokens so the user has to log in again on old sessions.

### Main mission:
1. Create DTO for change password request
2. Add endpoint `PATCH /auth/change-password` or `PATCH /users/me/password`
3. Verify `currentPassword` with bcrypt
4. Validate `newPassword` according to the existing password policy
5. Do not reuse old passwords
6. Hash the new password and update the user
7. Revoke refreshes the user's current tokens
8. Log security event does not contain password/token

---

## Acceptance Criteria

- [x] Endpoint only for authenticated users to call
- [x] Request body includes `currentPassword`, `newPassword`, `confirmPassword`
- [x] `currentPassword` false returns `400 Bad Request`
- [x] `newPassword` must meet password policy: minimum 8 characters, with uppercase letters, lowercase letters, numbers, and special characters
- [x] `confirmPassword` must match `newPassword`
- [x] `newPassword` cannot match the current password
- [x] The new password is hashed with bcrypt before saving
- [x] Response never returns password hash
- [x] Refresh existing tokens of revoke or versioned users so that the old session is no longer valid
- [ ] There are unit tests for success, wrong current password, weak password, password reuse
- [ ] There is e2e test for full change password flow

---

## Technical Notes

### API Endpoint

```http
PATCH /api/v1/auth/change-password
Authorization: Bearer <access_token>
Content-Type: application/json
```

### Request Body

```json
{
  "currentPassword": "OldPassword@123",
  "newPassword": "NewPassword@456",
  "confirmPassword": "NewPassword@456"
}
```

### Response Body

```json
{
  "statusCode": 200,
  "message": "Password changed successfully",
  "data": {
    "changedAt": "2026-06-21T00:00:00.000Z"
  }
}
```

### DTO Example

```typescript
export class ChangePasswordDto {
  @IsString()
  @IsNotEmpty()
  currentPassword: string;

  @IsString()
  @MinLength(8)
  @Matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z\d]).+$/)
  newPassword: string;

  @IsString()
  @IsNotEmpty()
  confirmPassword: string;
}
```

### Service Flow

```typescript
async changePassword(userId: string, dto: ChangePasswordDto): Promise<void> {
  const user = await this.usersService.findByIdWithPassword(userId);

  const isCurrentValid = await bcrypt.compare(dto.currentPassword, user.password);
  if (!isCurrentValid) {
    throw new BadRequestException('Current password is incorrect');
  }

  const isSamePassword = await bcrypt.compare(dto.newPassword, user.password);
  if (isSamePassword) {
    throw new BadRequestException('New password must be different from current password');
  }

  if (dto.newPassword !== dto.confirmPassword) {
    throw new BadRequestException('Password confirmation does not match');
  }

  const hashedPassword = await bcrypt.hash(dto.newPassword, PASSWORD_SALT_ROUNDS);
  await this.usersService.updatePassword(userId, hashedPassword);
  await this.authService.revokeRefreshTokens(userId);
}
```

---

## Files to Create/Modify

### Create:
- `backend/src/modules/auth/dto/change-password.dto.ts`

### Modify:
- `backend/src/modules/auth/auth.controller.ts`
- `backend/src/modules/auth/auth.service.ts`
- `backend/src/modules/users/users.service.ts`
- `backend/src/modules/auth/auth.service.spec.ts`
- `backend/test/auth.e2e-spec.ts`

---

## Testing Requirements

- [ ] Unit test: changed password successfully
- [ ] Unit test: current password is wrong returns BadRequestException
- [ ] Unit test: confirm password does not match
- [ ] Unit test: new weak password rejected by validation
- [ ] Unit test: new password identical to old password rejected
- [ ] Unit test: refresh tokens are revoke after changing password
- [x] E2E test: login with old password, change password, login again with new password
- [ ] E2E test: refresh the old token that can no longer be used after changing the password
