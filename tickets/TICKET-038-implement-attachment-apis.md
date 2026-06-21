# TICKET-038: Implement Attachment APIs (Presigned URL Flow)

| Field | Value |
|-------|-------|
| **Ticket ID** | TICKET-038 |
| **Title** | Implement Attachment APIs (Presigned URL Flow) |
| **Phase** | Phase 2 - Core Task Features |
| **Module** | Attachment Management / Backend |
| **Priority** | High |
| **Estimated Effort** | 5 Story Points |
| **Dependencies** | TICKET-031 (Tasks Table Migration), TICKET-032 (Task CRUD APIs), TICKET-005 (S3 Setup) |

---

## Description

Implement Attachment Management APIs using AWS S3 Presigned URL flow. Client uploads files directly to S3 (without going through the backend) to reduce server load and increase upload performance.

**Flow:**
1. Client calls API to get presigned PUT URL
2. Client uploads files directly to S3 using presigned URL
3. Client calls API confirm upload (save metadata to DB)

Need to create separate NestJS modules: AttachmentModule, AttachmentController, AttachmentService.

---

## Acceptance Criteria

### POST /tasks/:id/attachments/presign - Generate Presigned PUT URL
- [ ] Validate file type by whitelist: jpg, jpeg, png, gif, pdf, doc, docx, xls, xlsx, zip, txt
- [ ] Validate file size (max 25MB) - validate intended size from client
- [ ] Generate unique S3 key: `attachments/{projectId}/{taskId}/{uuid}-{filename}`
- [ ] Generate presigned PUT URL with 15 minute expiry
- [ ] Returns `{ presignedUrl, fileKey, expiresIn }`
- [ ] Permission: Admin, PM, Member (Viewer cannot be uploaded)

### POST /tasks/:id/attachments - Confirm Upload
- [ ] Save attachment metadata to database
- [ ] Required fields: `file_name`, `file_key` (S3 key), `file_size`, `mime_type`
- [ ] Auto-set `uploaded_by` = current user
- [ ] Verify file exists on S3 (HEAD object) before confirming
- [ ] Generate `file_url` from S3 key (presigned GET URL or CloudFront URL)
- [ ] Returns the created attachment record

### GET /tasks/:id/attachments - List Attachments
- [ ] Returns the list of attachments of the task
- [ ] Include: file_name, file_url (presigned GET URL), file_size, mime_type, uploaded_by (user info), created_at
- [ ] Sort by created_at DESC (newest first)
- [ ] Presigned GET URLs have an expiry of 1 hour

### DELETE /attachments/:id - Delete Attachment
- [ ] Delete files from S3
- [ ] Delete record from database
- [ ] Permission: upload owner (uploaded_by = current user), Admin, or PM
- [ ] 403 if Member tries to delete another person's attachment
- [ ] Returns success message

---

## Technical Notes

### S3 Service

```typescript
@Injectable()
export class S3Service {
  private s3Client: S3Client;
  
  constructor(private configService: ConfigService) {
    this.s3Client = new S3Client({
      region: configService.get('AWS_REGION'),
      credentials: {
        accessKeyId: configService.get('AWS_ACCESS_KEY_ID'),
        secretAccessKey: configService.get('AWS_SECRET_ACCESS_KEY'),
      },
    });
  }

  async generatePresignedPutUrl(key: string, contentType: string): Promise<string> {
    const command = new PutObjectCommand({
      Bucket: this.configService.get('AWS_S3_BUCKET'),
      Key: key,
      ContentType: contentType,
    });
    return getSignedUrl(this.s3Client, command, { expiresIn: 900 }); // 15 min
  }

  async generatePresignedGetUrl(key: string): Promise<string> {
    const command = new GetObjectCommand({
      Bucket: this.configService.get('AWS_S3_BUCKET'),
      Key: key,
    });
    return getSignedUrl(this.s3Client, command, { expiresIn: 3600 }); // 1 hour
  }

  async headObject(key: string): Promise<boolean> {
    try {
      await this.s3Client.send(new HeadObjectCommand({
        Bucket: this.configService.get('AWS_S3_BUCKET'),
        Key: key,
      }));
      return true;
    } catch {
      return false;
    }
  }

  async deleteObject(key: string): Promise<void> {
    await this.s3Client.send(new DeleteObjectCommand({
      Bucket: this.configService.get('AWS_S3_BUCKET'),
      Key: key,
    }));
  }
}
```

### Libraries
- `@aws-sdk/client-s3` - S3 client
- `@aws-sdk/s3-request-presigner` - Presigned URL generation
- `uuid` - unique file key generation

### File Type Validation
```typescript
const ALLOWED_EXTENSIONS = ['jpg', 'jpeg', 'png', 'gif', 'pdf', 'doc', 'docx', 'xls', 'xlsx', 'zip', 'txt'];
const MAX_FILE_SIZE = 25 * 1024 * 1024; // 25MB in bytes

const MIME_TYPE_MAP: Record<string, string> = {
  'jpg': 'image/jpeg',
  'jpeg': 'image/jpeg',
  'png': 'image/png',
  'gif': 'image/gif',
  'pdf': 'application/pdf',
  // ...
};
```

### Environment Variables
```
AWS_REGION=ap-southeast-1
AWS_ACCESS_KEY_ID=xxx
AWS_SECRET_ACCESS_KEY=xxx
AWS_S3_BUCKET=project-management-attachments
```

---

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/tasks/:id/attachments/presign` | Get the presigned PUT URL |
| POST | `/tasks/:id/attachments` | Confirm upload (save metadata) |
| GET | `/tasks/:id/attachments` | List of attachments |
| DELETE | `/attachments/:id` | Delete attachment |

---

## Files to Create/Modify

### Create:
- `backend/src/modules/attachments/attachment.module.ts`
- `backend/src/modules/attachments/attachment.controller.ts`
- `backend/src/modules/attachments/attachment.service.ts`
- `backend/src/modules/attachments/dto/presign-request.dto.ts`
- `backend/src/modules/attachments/dto/confirm-upload.dto.ts`
- `backend/src/modules/attachments/dto/attachment-response.dto.ts`
- `backend/src/shared/services/s3.service.ts` (or `backend/src/modules/s3/s3.service.ts`)
- `backend/src/shared/constants/file-types.constant.ts`

### Modify:
- `backend/src/app.module.ts` - import AttachmentModule
- `backend/.env` / `backend/.env.example` - add AWS configs

---

## Testing Requirements

- [ ] Unit test: validate file extension (allowed vs rejected)
- [ ] Unit test: validate file size (under/over 25MB)
- [ ] Unit test: S3 key generation format is correct
- [ ] Unit test: presigned URL generation (mock S3 client)
- [ ] Unit test: confirm upload - verify S3 HEAD object called
- [ ] Unit test: delete - verify S3 DELETE + DB delete
- [ ] Unit test: permission check (own upload vs Admin/PM vs other Member)
- [ ] E2E test: full presign -> upload -> confirm -> list -> delete flow
- [ ] E2E test: 403 when Viewer tries to upload
- [ ] E2E test: 400 when invalid file type
- [ ] Mock S3 in tests (use `aws-sdk-client-mock` or `jest.mock`)
