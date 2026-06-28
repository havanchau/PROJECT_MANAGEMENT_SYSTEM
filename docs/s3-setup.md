# S3 Setup

## Required resources

- One S3 bucket for direct client uploads
- IAM principal with `s3:PutObject`, `s3:GetObject`, and `s3:DeleteObject`
- Bucket CORS that allows the frontend origin to `PUT`, `GET`, and `HEAD`

## Recommended folder layout

- `avatars/`
- `attachments/`

## Environment variables

```env
AWS_REGION=ap-southeast-1
S3_BUCKET_NAME=project-management-uploads
AWS_ACCESS_KEY_ID=your-access-key-id
AWS_SECRET_ACCESS_KEY=your-secret-access-key
```

## Upload flow

1. Web requests a presigned upload URL from the API.
2. API validates content type and size, then signs a `PUT` URL.
3. Web uploads the file directly to S3.
4. Web confirms metadata back to the API in a later attachment-specific endpoint.
