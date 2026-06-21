# TICKET-079: Provision S3 Bucket, IAM Policy, CORS and Lifecycle

| Field | Value |
|---|---|
| **Ticket ID** | TICKET-079 |
| **Phase** | Phase 0 - Infrastructure Setup |
| **Module** | Infrastructure / AWS S3 |
| **Priority** | High |
| **Estimated Effort** | 3 Story Points |
| **Dependencies** | None |
| **Blocks** | TICKET-007, TICKET-021, TICKET-038, TICKET-043 |

---

## Description

Prepare the actual AWS S3 bucket for avatar and attachment uploads. TICKET-007 creates an S3 service in the backend, but requires a separate ticket for the bucket/IAM/CORS/lifecycle infrastructure for presigned uploads to work properly and securely.

This ticket can be implemented using Terraform, AWS CLI script, or documentation checklist depending on the project's options. With MVP, at least there needs to be a policy file, CORS config, lifecycle cleanup for temporary objects and reproducible setup instructions.

---

## Acceptance Criteria

- [ ] S3 bucket is created with block public access enabled
- [ ] Bucket versioning is enabled or has a clear decision if it is not enabled
- [ ] Server-side encryption is enabled (`SSE-S3` or `SSE-KMS`)
- [ ] IAM policy only allows minimum actions: `s3:PutObject`, `s3:GetObject`, `s3:DeleteObject`, `s3:HeadObject`
- [ ] IAM policy scope according to project bucket/prefix
- [ ] CORS allows frontend origin to upload directly using presigned PUT
- [ ] CORS methods include `PUT`, `GET`, `HEAD`
- [ ] CORS allowed headers are sufficient for uploading metadata/content-type
- [ ] Lifecycle rule cleanup objects in `temp/` or unconfirmed uploads
- [ ] Document S3 key structure: `avatars/{userId}/...`, `attachments/{projectId}/{taskId}/...`
- [ ] `.env.example` has full S3 variables
- [ ] There are manual verification steps for presigned PUT/GET

---

## Technical Notes

### Required Environment Variables

```env
AWS_REGION=ap-southeast-1
AWS_ACCESS_KEY_ID=
AWS_SECRET_ACCESS_KEY=
S3_BUCKET_NAME=
S3_PRESIGNED_URL_EXPIRY=900
S3_DOWNLOAD_URL_EXPIRY=3600
S3_TEMP_PREFIX=temp/
```

### IAM Policy Template

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": [
        "s3:PutObject",
        "s3:GetObject",
        "s3:DeleteObject",
        "s3:HeadObject"
      ],
      "Resource": "arn:aws:s3:::${S3_BUCKET_NAME}/*"
    }
  ]
}
```

### CORS Template

```json
[
  {
    "AllowedOrigins": ["https://your-domain.com", "http://localhost:5173"],
    "AllowedMethods": ["GET", "PUT", "HEAD"],
    "AllowedHeaders": ["*"],
    "ExposeHeaders": ["ETag"],
    "MaxAgeSeconds": 3000
  }
]
```

### Lifecycle Rule

```json
{
  "Rules": [
    {
      "ID": "cleanup-temp-uploads",
      "Status": "Enabled",
      "Filter": { "Prefix": "temp/" },
      "Expiration": { "Days": 1 }
    }
  ]
}
```

---

## Files to Create/Modify

### Create:
- `docs/s3-setup.md`
- `docs/aws/s3-cors.json`
- `docs/aws/s3-iam-policy.json`
- `docs/aws/s3-lifecycle.json`
- `scripts/verify-s3-presigned-upload.md` or `scripts/verify-s3-presigned-upload.sh`

### Modify:
- `.env.example`
- `backend/.env.example`
- `docs/file-upload.md`
- `docs/deployment.md`

---

## Testing Requirements

- [ ] Verify bucket blocks public access
- [ ] Verify IAM user/role can PUT object only inside target bucket
- [ ] Verify presigned PUT upload works from browser origin
- [ ] Verify presigned GET download works
- [ ] Verify disallowed origin is rejected by S3 CORS
- [ ] Verify lifecycle rule exists for temp uploads
- [ ] Verify backend fails fast if required S3 env vars are missing
