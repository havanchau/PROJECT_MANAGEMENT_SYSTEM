# TICKET-021: Implement Avatar Upload

| Field | Value |
|---|---|
| **Ticket ID** | TICKET-021 |
| **Phase** | Phase 1 - Foundation |
| **Module** | User Management |
| **Priority** | Medium |
| **Estimated Effort** | 3 story points |
| **Dependencies** | TICKET-007, TICKET-020 |

---

## Description

Implement avatar upload for users via S3 Presigned URL pattern. Flow:

1. Client calls `POST /users/:id/avatar` with file information (filename, contentType)
2. Backend validates file type and size -> generate presigned PUT URL
3. Client uploads files directly to S3 using presigned URL
4. The client calls the confirm endpoint (or the backend updates itself) to save the avatar URL into the user record

Only accept image files: `jpg`, `png`, `webp`. Max size: 5MB.

---

## Acceptance Criteria

- [ ] `POST /api/v1/users/:id/avatar` returns presigned upload URL
- [ ] Only accept image types: `image/jpeg`, `image/png`, `image/webp`
- [ ] Reject file > 5MB
- [ ] Users can only upload avatars for themselves
- [ ] After successful upload, `user.avatar` field is updated with S3 URL/key
- [ ] Old avatar is deleted from S3 when uploading new avatar (optional - avoid orphan files)
- [ ] Presigned URL expires after 15 minutes

---

## Technical Notes

### Avatar Upload Flow
```
Client                    Backend                     S3
  |                         |                          |
  |-- POST /users/id/avatar -->                        |
  |   { fileName, contentType }                        |
  |                         |                          |
  |<-- { uploadUrl, fileKey } --                       |
  |                         |                          |
  |-- PUT uploadUrl (file binary) ------------------->|
  |                         |                          |
  |<-- 200 OK ----------------------------------------|
  |                         |                          |
  |-- PATCH /users/id ------>                          |
  |   { avatar: fileKey }   |                          |
  |                         |-- Update DB              |
  |<-- 200 OK --------------|                          |
```

### Controller
```typescript
@Post(':id/avatar')
@UseGuards(JwtAuthGuard)
async getAvatarUploadUrl(
  @Param('id', ParseUUIDPipe) id: string,
  @Body() dto: AvatarUploadDto,
  @CurrentUser() currentUser: JwtPayload,
) {
  if (currentUser.id !== id) {
    throw new ForbiddenException('You can only upload your own avatar');
  }

  return this.usersService.getAvatarUploadUrl(id, dto);
}
```

### Avatar Upload DTO
```typescript
export class AvatarUploadDto {
  @IsString()
  fileName: string;

  @IsString()
  @IsIn(['image/jpeg', 'image/png', 'image/webp'])
  contentType: string;

  @IsNumber()
  @Max(5 * 1024 * 1024) // 5MB
  fileSize: number;
}
```

### Service
```typescript
async getAvatarUploadUrl(userId: string, dto: AvatarUploadDto) {
  // Validate file
  if (dto.fileSize > FILE_UPLOAD_CONFIG.avatar.maxSize) {
    throw new BadRequestException('File size exceeds 5MB limit');
  }

  const { uploadUrl, fileKey } = await this.s3Service.generateUploadUrl({
    key: dto.fileName,
    contentType: dto.contentType,
    folder: 'avatars',
  });

  // Update user avatar field with the S3 key
  await this.usersRepository.update(userId, { avatar: fileKey });

  return { uploadUrl, fileKey };
}
```

---

## API Endpoints

| Method | Endpoint | Description | Auth | Roles |
|--------|----------|-------------|------|-------|
| POST | `/api/v1/users/:id/avatar` | Get presigned URL for avatar upload | Yes | Self only |

### Request Body
```json
{
  "fileName": "avatar.jpg",
  "contentType": "image/jpeg",
  "fileSize": 245760
}
```

### Success Response (200)
```json
{
  "statusCode": 200,
  "message": "Upload URL generated",
  "data": {
    "uploadUrl": "https://s3.amazonaws.com/bucket/avatars/uuid-avatar.jpg?...",
    "fileKey": "avatars/uuid-avatar.jpg"
  }
}
```

---

## Files to Create/Modify

| Action | File Path |
|--------|-----------|
| Create | `backend/src/modules/users/dto/avatar-upload.dto.ts` |
| Modify | `backend/src/modules/users/users.controller.ts` (add avatar endpoint) |
| Modify | `backend/src/modules/users/users.service.ts` (add avatar logic) |
| Modify | `backend/src/modules/users/users.module.ts` (import S3Module) |

---

## Testing Requirements

- [ ] Unit test: valid image type -> returns presigned URL
- [ ] Unit test: invalid file type (e.g., `application/pdf`) -> 400
- [ ] Unit test: file too large (> 5MB) -> 400
- [ ] Unit test: upload avatar for another user -> 403
- [ ] Unit test: user.avatar field is updated after upload
- [ ] E2E test: full flow - get URL -> upload to S3 -> verify avatar updated
