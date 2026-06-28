# TICKET-007: Setup S3 Presigned URL Service

| Field | Value |
|---|---|
| **Ticket ID** | TICKET-007 |
| **Phase** | Phase 0 - Infrastructure Setup |
| **Module** | Backend / Infrastructure |
| **Priority** | High |
| **Estimated Effort** | 3 story points |
| **Dependencies** | TICKET-002 |

---

## Description

Create S3 module using AWS SDK v3 to manage file upload/download via Presigned URLs. According to the project's architecture, file uploads are done directly from the client to S3 (without going through the backend), reducing the load on the server.

Flow:
1. Client requests presigned URL from backend
2. Backend generate presigned URL (PUT for upload, GET for download)
3. Client upload/download directly to S3

Includes validation configuration for file type and file size.

---

## Acceptance Criteria

- [x] S3 module created with `S3Service` exportable
- [x] Generate presigned PUT URL for upload (expiry: 15 minutes)
- [x] Generate presigned GET URL for download (expiry: 1 hour)
- [x] Configuration from environment variables: bucket name, region, credentials
- [x] File type validation: whitelist allowed MIME types (configurable)
- [x] File size validation: configurable max size (default 25MB)
- [x] IAM policy documentation for S3 bucket access
- [x] Generate unique file key (UUID-based) to avoid filename conflicts
- [x] Support for subfolder structure: `avatars/`, `attachments/`, etc.

---

## Technical Notes

### Key Libraries
```bash
npm install @aws-sdk/client-s3 @aws-sdk/s3-request-presigner
```

### S3 Service
```typescript
@Injectable()
export class S3Service {
  private s3Client: S3Client;
  private bucketName: string;

  async generateUploadUrl(params: {
    key: string;
    contentType: string;
    folder?: string;
    expiresIn?: number;
  }): Promise<{ uploadUrl: string; fileKey: string }> {
    const fileKey = `${params.folder || 'uploads'}/${uuidv4()}-${params.key}`;
    const command = new PutObjectCommand({
      Bucket: this.bucketName,
      Key: fileKey,
      ContentType: params.contentType,
    });
    const uploadUrl = await getSignedUrl(this.s3Client, command, {
      expiresIn: params.expiresIn || 900,
    });
    return { uploadUrl, fileKey };
  }

  async generateDownloadUrl(fileKey: string): Promise<string> {
    const command = new GetObjectCommand({
      Bucket: this.bucketName,
      Key: fileKey,
    });
    return getSignedUrl(this.s3Client, command, { expiresIn: 3600 });
  }

  async deleteFile(fileKey: string): Promise<void> { ... }
}
```

### File Validation Config
```typescript
export const FILE_UPLOAD_CONFIG = {
  maxSize: 25 * 1024 * 1024, // 25MB
  avatar: {
    maxSize: 5 * 1024 * 1024, // 5MB
    allowedTypes: ['image/jpeg', 'image/png', 'image/webp'],
  },
  attachment: {
    maxSize: 25 * 1024 * 1024, // 25MB
    allowedTypes: [
      'image/jpeg', 'image/png', 'image/gif', 'image/webp',
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'text/plain',
    ],
  },
};
```

### IAM Policy (Documentation)
```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": ["s3:PutObject", "s3:GetObject", "s3:DeleteObject"],
      "Resource": "arn:aws:s3:::project-management-uploads/*"
    }
  ]
}
```

---

## Files to Create/Modify

| Action | File Path |
|--------|-----------|
| Create | `backend/src/common/s3/s3.module.ts` |
| Create | `backend/src/common/s3/s3.service.ts` |
| Create | `backend/src/common/s3/file-upload.config.ts` |
| Create | `docs/aws-iam-policy.json` |
| Create | `docs/s3-setup.md` |
| Modify | `backend/src/app.module.ts` (import S3Module) |
| Modify | `.env.example` (add AWS variables) |

---

## Testing Requirements

- [ ] Unit test for S3Service: mock AWS SDK, verify presigned URL generation
- [ ] Unit test for file type validation: reject disallowed types
- [ ] Unit test for file size validation: reject oversized files
- [ ] Verify unique file key generation (no collisions)
- [ ] Manual test: upload file to S3 using presigned URL (if you have an AWS account)
