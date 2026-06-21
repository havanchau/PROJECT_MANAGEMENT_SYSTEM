# File Upload Guide - Project Management System (Jira Clone)

> The document describes in detail the file upload flow using AWS S3 Presigned URL, including flow diagrams, validation, security, and frontend integration instructions.

---

## 1. Overview

The system uses **S3 Presigned URL** which allows clients to **upload files directly to AWS S3** without sending binary data through the backend API. Backend only plays the role of:

1. **Generate presigned URL** - Create a temporary URL with a time limit for uploading
2. **Validate metadata** - Check file type and size before allowing
3. **Save metadata** - Save file information to the database after successful upload

### Why use Presigned URL?

| Method | Advantages | Disadvantages |
|---|---|---|
| **Upload via Backend** | Full Control | Backend becomes a bottleneck, consuming bandwidth, timeout with large files |
| **Presigned URL ([yes])** | Reduce backend load, take advantage of S3 bandwidth, fast upload | Need S3 setup, a bit more complicated |

---

## 2. S3 Presigned URL Flow

### Flow Diagram

```mermaid
sequenceDiagram
    participant U as User
    participant C as Client (React)
    participant API as NestJS API
    participant S3 as AWS S3
    participant DB as PostgreSQL
    participant WS as Socket.IO

Note over U,WS: Step 1: Client-side Validation
U->>C: Select file (drag & drop or file picker)
    C->>C: Validate client-side<br/>(size <= 25MB, extension whitelist)
    
    alt File invalid
C->>U: Display error message
    end

Note over U,WS: Step 2: Request Presigned URL
    C->>API: POST /tasks/:taskId/attachments/presign<br/>{ fileName, contentType, fileSize }
    API->>API: JWT Auth Guard
    API->>API: Project Member Guard (role >= member)
    API->>API: Server-side validation<br/>(size, extension, mime type)
    
    alt Validation failed
        API-->>C: 400 Bad Request { error }
    end

    API->>API: Generate unique file key<br/>(attachments/{projectId}/{taskId}/{uuid}_{fileName})
    API->>S3: PutObjectCommand presign<br/>(key, contentType, expiry=15min)
    S3-->>API: Presigned URL + fields
    API-->>C: 200 OK<br/>{ uploadUrl, fileKey, fields }

Note over U,WS: Step 3: Direct Upload to S3
    C->>S3: PUT file via presigned URL
    Note over C,S3: Upload progress (XMLHttpRequest/fetch)
C->>U: Display progress bar (%)
    S3-->>C: 200 OK (upload complete [yes])

Note over U,WS: Step 4: Confirm Upload
    C->>API: POST /tasks/:taskId/attachments<br/>{ fileKey, fileName, fileSize, mimeType }
    API->>S3: HeadObject (verify file exists)
    S3-->>API: Object metadata [yes]
    API->>DB: INSERT INTO task_attachments
    API->>WS: Emit 'attachment:created'
    WS-->>C: Broadcast to project room
    API-->>C: 201 Created { attachment }
C->>U: Display files in attachment list
```

### Step-by-step explanation

#### Step 1: Client-side Validation

Before calling the API, the client validates the file right in the browser to avoid unnecessary requests.

```typescript
// src/utils/fileValidation.ts
const MAX_FILE_SIZE = 25 * 1024 * 1024; // 25MB

const ALLOWED_EXTENSIONS = [
  // Images
  'jpg', 'jpeg', 'png', 'gif', 'webp', 'svg', 'bmp',
  // Documents
  'pdf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx',
  'txt', 'csv', 'rtf',
  // Archives
  'zip', 'rar', '7z', 'tar', 'gz',
  // Code
  'json', 'xml', 'yaml', 'yml',
  // Design
  'fig', 'sketch', 'psd', 'ai',
];

const ALLOWED_MIME_TYPES = [
  'image/jpeg', 'image/png', 'image/gif', 'image/webp', 'image/svg+xml',
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'text/plain', 'text/csv',
  'application/zip', 'application/x-rar-compressed',
  'application/json', 'application/xml',
];

export interface FileValidationResult {
  valid: boolean;
  error?: string;
}

export function validateFile(file: File): FileValidationResult {
  // Check file size
  if (file.size > MAX_FILE_SIZE) {
    return {
      valid: false,
error: `File is too large. Maximum ${MAX_FILE_SIZE / 1024 / 1024}MB, current file ${(file.size / 1024 / 1024).toFixed(2)}MB`,
    };
  }

  // Check extension
  const extension = file.name.split('.').pop()?.toLowerCase();
  if (!extension || !ALLOWED_EXTENSIONS.includes(extension)) {
    return {
      valid: false,
error: `File format .${extension} is not supported`,
    };
  }

  // Check MIME type
  if (!ALLOWED_MIME_TYPES.includes(file.type)) {
    return {
      valid: false,
error: `MIME type ${file.type} is not supported`,
    };
  }

  return { valid: true };
}
```

#### Step 2: Request Presigned URL (Backend)

```typescript
// src/modules/attachments/attachments.service.ts
import { Injectable, BadRequestException } from '@nestjs/common';
import { S3Client, PutObjectCommand, HeadObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { v4 as uuidv4 } from 'uuid';

@Injectable()
export class AttachmentsService {
  private s3Client: S3Client;
  private bucketName: string;

  constructor() {
    this.s3Client = new S3Client({
      region: process.env.AWS_REGION || 'ap-southeast-1',
      credentials: {
        accessKeyId: process.env.AWS_ACCESS_KEY_ID!,
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY!,
      },
    });
    this.bucketName = process.env.AWS_S3_BUCKET!;
  }

  async generatePresignedUrl(dto: PresignDto, task: Task): Promise<PresignResponse> {
    // Server-side validation
    this.validateFileMetadata(dto);

    // Generate unique file key
    const fileExtension = dto.fileName.split('.').pop();
    const fileKey = `attachments/${task.projectId}/${task.id}/${uuidv4()}.${fileExtension}`;

    // Generate presigned URL (valid for 15 minutes)
    const command = new PutObjectCommand({
      Bucket: this.bucketName,
      Key: fileKey,
      ContentType: dto.contentType,
      ContentLength: dto.fileSize,
      Metadata: {
        'original-name': dto.fileName,
        'uploaded-by': dto.userId,
        'task-id': task.id,
      },
    });

    const uploadUrl = await getSignedUrl(this.s3Client, command, {
      expiresIn: 900, // 15 minutes
    });

    return {
      uploadUrl,
      fileKey,
      expiresIn: 900,
    };
  }

  private validateFileMetadata(dto: PresignDto) {
    const MAX_SIZE = 25 * 1024 * 1024; // 25MB

    if (dto.fileSize > MAX_SIZE) {
      throw new BadRequestException(
        `File size exceeds maximum of ${MAX_SIZE / 1024 / 1024}MB`,
      );
    }

    const extension = dto.fileName.split('.').pop()?.toLowerCase();
    if (!extension || !ALLOWED_EXTENSIONS.includes(extension)) {
      throw new BadRequestException(`File extension .${extension} is not allowed`);
    }

    if (!ALLOWED_MIME_TYPES.includes(dto.contentType)) {
      throw new BadRequestException(`Content type ${dto.contentType} is not allowed`);
    }
  }
}
```

#### Step 3: Direct Upload to S3 (Frontend)

```typescript
// src/services/attachmentService.ts
export async function uploadFileToS3(
  uploadUrl: string,
  file: File,
  onProgress?: (percent: number) => void,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();

    // Track upload progress
    xhr.upload.addEventListener('progress', (event) => {
      if (event.lengthComputable && onProgress) {
        const percent = Math.round((event.loaded / event.total) * 100);
        onProgress(percent);
      }
    });

    xhr.addEventListener('load', () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve();
      } else {
        reject(new Error(`Upload failed with status ${xhr.status}`));
      }
    });

    xhr.addEventListener('error', () => {
      reject(new Error('Upload failed: network error'));
    });

    xhr.addEventListener('abort', () => {
      reject(new Error('Upload aborted'));
    });

    // Send PUT request directly to S3
    xhr.open('PUT', uploadUrl);
    xhr.setRequestHeader('Content-Type', file.type);
    xhr.send(file);
  });
}
```

#### Step 4: Confirm Upload (Backend)

```typescript
// src/modules/attachments/attachments.service.ts
async confirmUpload(dto: ConfirmUploadDto, taskId: string, userId: string) {
  // Verify file exists on S3
  try {
    await this.s3Client.send(
      new HeadObjectCommand({
        Bucket: this.bucketName,
        Key: dto.fileKey,
      }),
    );
  } catch (error) {
    throw new BadRequestException('File not found on S3. Upload may have failed.');
  }

  // Generate public URL (or use CloudFront URL)
  const fileUrl = `https://${this.bucketName}.s3.${process.env.AWS_REGION}.amazonaws.com/${dto.fileKey}`;

  // Save metadata to database
  const attachment = this.attachmentRepository.create({
    taskId,
    fileName: dto.fileName,
    fileUrl,
    fileSize: dto.fileSize,
    mimeType: dto.mimeType,
    uploadedBy: userId,
  });

  return this.attachmentRepository.save(attachment);
}
```

---

## 3. File Validation

### Validation Rules

| Rule | Client-side | Server-side | Description |
|---|---|---|---|
| **Max file size** | [yes] | [yes] | Maximum 25MB |
| **Extension whitelist** | [yes] | [yes] | Only safe extensions are allowed |
| **MIME type check** | [yes] | [yes] | Verify content type |
| **File name sanitization** | [no] | [yes] | Remove special characters, path traversal |
| **S3 file verification** | [no] | [yes] | HeadObject check after upload |

### Blocked File Types

> [!CAUTION]
> The following file types are **NOT allowed** to be uploaded:

| Extension | Reason |
|---|---|
| `.exe`, `.bat`, `.cmd`, `.sh` | Executable files |
| `.js`, `.vbs`, `.ps1` | Script files |
| `.php`, `.jsp`, `.aspx` | Server-side scripts |
| `.dll`, `.sys`, `.com` | System files |
| `.scr`, `.msi`, `.app` | Installer/screensaver |

### File Name Sanitization

```typescript
// Server-side: Sanitize file name
function sanitizeFileName(fileName: string): string {
  return fileName
    .replace(/[^\w\s.-]/g, '')           // Remove special chars
    .replace(/\s+/g, '_')                // Replace spaces with underscore
    .replace(/\.{2,}/g, '.')             // Remove consecutive dots
    .replace(/^\.+|\.+$/g, '')           // Trim dots
    .substring(0, 200);                  // Max length
}
```

---

## 4. Security Considerations

### S3 Bucket Policy

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "AllowPresignedUploads",
      "Effect": "Allow",
      "Principal": {
        "AWS": "arn:aws:iam::ACCOUNT_ID:role/backend-role"
      },
      "Action": [
        "s3:PutObject",
        "s3:GetObject",
        "s3:HeadObject",
        "s3:DeleteObject"
      ],
      "Resource": "arn:aws:s3:::project-mgmt-attachments/attachments/*"
    }
  ]
}
```

### IAM Policy for Backend

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": [
        "s3:PutObject",
        "s3:GetObject",
        "s3:HeadObject",
        "s3:DeleteObject"
      ],
      "Resource": "arn:aws:s3:::project-mgmt-attachments/*"
    }
  ]
}
```

### Security Checklist

| Item | Description |
|---|---|
| [yes] Presigned short expiry URL | 15 minutes - enough to upload, not too long |
| [yes] Content-Type restriction | Presigned URL only allows uploading the correct content type declared |
| [yes] Content-Length restriction | Limit file size in presigned URL |
| [yes] Unique file keys | Use UUID in paths - avoid overwriting |
| [yes] Private bucket | No public access, use presigned GET URL to download |
| [yes] Server-side validation | Validate the metadata file on the backend |
| [yes] HeadObject verification | Verify the file exists on S3 before saving metadata |
| [yes] Separate S3 path per project/task | Isolate files by project/task structure |
| [warning] Virus scan (optional) | ClamAV or S3 Object Lambda - can be skipped for MVP |

### CORS Configuration for S3 Bucket

```json
[
  {
    "AllowedHeaders": ["*"],
    "AllowedMethods": ["PUT", "GET", "HEAD"],
    "AllowedOrigins": [
      "https://your-domain.com",
      "http://localhost:3000"
    ],
    "ExposeHeaders": [
      "ETag",
      "x-amz-request-id"
    ],
    "MaxAgeSeconds": 3600
  }
]
```

---

## 5. Frontend Implementation

### 5.1 Upload Component

```typescript
// src/components/task/AttachmentUpload.tsx
import { useState, useRef } from 'react';
import { Upload, Button, Progress, message, List, Typography } from 'antd';
import {
  UploadOutlined,
  PaperClipOutlined,
  DeleteOutlined,
  FileOutlined,
  FilePdfOutlined,
  FileImageOutlined,
} from '@ant-design/icons';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { attachmentService } from '../../services/attachmentService';
import { validateFile } from '../../utils/fileValidation';

interface AttachmentUploadProps {
  taskId: string;
}

export function AttachmentUpload({ taskId }: AttachmentUploadProps) {
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [dragActive, setDragActive] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const queryClient = useQueryClient();

  const uploadMutation = useMutation({
    mutationFn: async (file: File) => {
      setUploading(true);
      setProgress(0);

      // Step 1: Validate
      const validation = validateFile(file);
      if (!validation.valid) {
        throw new Error(validation.error);
      }

      // Step 2: Get presigned URL
      const presignResponse = await attachmentService.getPresignedUrl(taskId, {
        fileName: file.name,
        contentType: file.type,
        fileSize: file.size,
      });

      // Step 3: Upload to S3
      await attachmentService.uploadToS3(
        presignResponse.uploadUrl,
        file,
        (percent) => setProgress(percent),
      );

      // Step 4: Confirm upload
      const attachment = await attachmentService.confirmUpload(taskId, {
        fileKey: presignResponse.fileKey,
        fileName: file.name,
        fileSize: file.size,
        mimeType: file.type,
      });

      return attachment;
    },
    onSuccess: () => {
      message.success('File uploaded successfully');
      queryClient.invalidateQueries({ queryKey: ['attachments', taskId] });
    },
    onError: (error: Error) => {
      message.error(error.message || 'Upload failed');
    },
    onSettled: () => {
      setUploading(false);
      setProgress(0);
    },
  });

  const handleFileSelect = (file: File) => {
    uploadMutation.mutate(file);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragActive(false);
    const files = Array.from(e.dataTransfer.files);
    if (files.length > 0) {
      handleFileSelect(files[0]);
    }
  };

  return (
    <div>
      {/* Drop zone */}
      <div
        onDragOver={(e) => { e.preventDefault(); setDragActive(true); }}
        onDragLeave={() => setDragActive(false)}
        onDrop={handleDrop}
        style={{
          border: `2px dashed ${dragActive ? '#1890ff' : '#d9d9d9'}`,
          borderRadius: 8,
          padding: 24,
          textAlign: 'center',
          cursor: 'pointer',
          backgroundColor: dragActive ? '#e6f7ff' : '#fafafa',
          transition: 'all 0.3s',
        }}
        onClick={() => fileInputRef.current?.click()}
      >
        <UploadOutlined style={{ fontSize: 24, color: '#1890ff' }} />
<p>Drag and drop files here or click to select files</p>
        <p style={{ color: '#999', fontSize: 12 }}>
Maximum 25MB - Supports: images, PDF, Office, archives
        </p>
      </div>

      {/* Hidden file input */}
      <input
        ref={fileInputRef}
        type="file"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) handleFileSelect(file);
        }}
      />

      {/* Upload progress */}
      {uploading && (
        <Progress
          percent={progress}
          status="active"
          style={{ marginTop: 16 }}
        />
      )}
    </div>
  );
}
```

### 5.2 Attachment List with Preview

```typescript
// src/components/task/AttachmentList.tsx
import { List, Image, Typography, Button, Popconfirm, Space } from 'antd';
import {
  FileOutlined,
  FilePdfOutlined,
  FileImageOutlined,
  DeleteOutlined,
  DownloadOutlined,
  EyeOutlined,
} from '@ant-design/icons';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { attachmentService } from '../../services/attachmentService';

interface AttachmentListProps {
  taskId: string;
  canDelete: boolean;
}

export function AttachmentList({ taskId, canDelete }: AttachmentListProps) {
  const queryClient = useQueryClient();

  const { data: attachments, isLoading } = useQuery({
    queryKey: ['attachments', taskId],
    queryFn: () => attachmentService.getByTaskId(taskId),
  });

  const deleteMutation = useMutation({
    mutationFn: (attachmentId: string) =>
      attachmentService.delete(attachmentId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['attachments', taskId] });
    },
  });

  const getFileIcon = (mimeType: string) => {
    if (mimeType.startsWith('image/')) return <FileImageOutlined />;
    if (mimeType === 'application/pdf') return <FilePdfOutlined />;
    return <FileOutlined />;
  };

  const isImage = (mimeType: string) => mimeType.startsWith('image/');

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  return (
    <List
      loading={isLoading}
      dataSource={attachments?.data || []}
      renderItem={(attachment) => (
        <List.Item
          actions={[
            // Preview (images only)
            isImage(attachment.mimeType) && (
              <Image
                src={attachment.fileUrl}
                width={0}
                style={{ display: 'none' }}
                preview={{
                  visible: false,
                  src: attachment.fileUrl,
                }}
              />
            ),
            // Download
            <Button
              type="link"
              icon={<DownloadOutlined />}
              href={attachment.fileUrl}
              target="_blank"
            >
              Download
            </Button>,
            // Delete
            canDelete && (
              <Popconfirm
title="Delete this file?"
                onConfirm={() => deleteMutation.mutate(attachment.id)}
              >
                <Button type="link" danger icon={<DeleteOutlined />} />
              </Popconfirm>
            ),
          ].filter(Boolean)}
        >
          <List.Item.Meta
            avatar={getFileIcon(attachment.mimeType)}
            title={attachment.fileName}
            description={`${formatFileSize(attachment.fileSize)} • ${attachment.uploadedBy.name}`}
          />

          {/* Inline preview for images */}
          {isImage(attachment.mimeType) && (
            <Image
              src={attachment.fileUrl}
              width={80}
              height={80}
              style={{ objectFit: 'cover', borderRadius: 4 }}
              alt={attachment.fileName}
            />
          )}
        </List.Item>
      )}
    />
  );
}
```

### 5.3 API Service

```typescript
// src/services/attachmentService.ts
import api from './api';

interface PresignRequest {
  fileName: string;
  contentType: string;
  fileSize: number;
}

interface PresignResponse {
  uploadUrl: string;
  fileKey: string;
  expiresIn: number;
}

interface ConfirmRequest {
  fileKey: string;
  fileName: string;
  fileSize: number;
  mimeType: string;
}

export const attachmentService = {
  // Step 2: Get presigned URL from backend
  async getPresignedUrl(
    taskId: string,
    data: PresignRequest,
  ): Promise<PresignResponse> {
    const response = await api.post(
      `/tasks/${taskId}/attachments/presign`,
      data,
    );
    return response.data;
  },

  // Step 3: Upload file directly to S3
  async uploadToS3(
    uploadUrl: string,
    file: File,
    onProgress?: (percent: number) => void,
  ): Promise<void> {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();

      xhr.upload.addEventListener('progress', (event) => {
        if (event.lengthComputable && onProgress) {
          const percent = Math.round((event.loaded / event.total) * 100);
          onProgress(percent);
        }
      });

      xhr.addEventListener('load', () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          resolve();
        } else {
          reject(new Error(`Upload failed: ${xhr.status}`));
        }
      });

      xhr.addEventListener('error', () => reject(new Error('Network error')));
      xhr.addEventListener('abort', () => reject(new Error('Upload aborted')));

      xhr.open('PUT', uploadUrl);
      xhr.setRequestHeader('Content-Type', file.type);
      xhr.send(file);
    });
  },

  // Step 4: Confirm upload
  async confirmUpload(taskId: string, data: ConfirmRequest) {
    const response = await api.post(`/tasks/${taskId}/attachments`, data);
    return response.data;
  },

  // Get attachments for a task
  async getByTaskId(taskId: string) {
    const response = await api.get(`/tasks/${taskId}/attachments`);
    return response.data;
  },

  // Delete attachment
  async delete(attachmentId: string) {
    const response = await api.delete(`/attachments/${attachmentId}`);
    return response.data;
  },
};
```

---

## 6. S3 Key Structure

### File Path Convention

```
{bucket}/
├── attachments/
│   ├── {projectId}/
│   │   ├── {taskId}/
│   │   │   ├── {uuid}.png
│   │   │   ├── {uuid}.pdf
│   │   │   └── {uuid}.docx
│   │   └── {taskId-2}/
│   │       └── {uuid}.xlsx
│   └── {projectId-2}/
│       └── ...
├── avatars/
│   ├── {userId}/
│   │   └── {uuid}.jpg
│   └── ...
└── temp/
    └── ... (auto-cleanup after 24h)
```

### Lifecycle Rule (automatic cleanup)

```json
{
  "Rules": [
    {
      "ID": "CleanupTempFiles",
      "Filter": { "Prefix": "temp/" },
      "Status": "Enabled",
      "Expiration": { "Days": 1 }
    },
    {
      "ID": "CleanupIncompleteUploads",
      "Status": "Enabled",
      "AbortIncompleteMultipartUpload": {
        "DaysAfterInitiation": 1
      }
    }
  ]
}
```

---

## 7. Delete File Flow

```mermaid
sequenceDiagram
    participant C as Client
    participant API as NestJS API
    participant DB as PostgreSQL
    participant S3 as AWS S3
    participant WS as Socket.IO

    C->>API: DELETE /attachments/:id
API->>API: Auth + Permission check<br/>(Admin/PM or uploader)
    API->>DB: SELECT * FROM task_attachments WHERE id = :id
    
    alt Not found
        API-->>C: 404 Not Found
    end

    API->>S3: DeleteObjectCommand(fileKey)
    S3-->>API: 204 No Content
    API->>DB: DELETE FROM task_attachments WHERE id = :id
    API->>WS: Emit 'attachment:deleted'
    API-->>C: 200 OK { message: "Attachment deleted" }
```

---

## 8. Avatar Upload

Avatar upload uses a similar but simpler flow:

```mermaid
sequenceDiagram
    participant C as Client
    participant API as NestJS API
    participant S3 as AWS S3
    participant DB as PostgreSQL

    C->>API: POST /users/:id/avatar<br/>{ fileName, contentType }
    API->>API: Validate (image only, max 5MB)
    API->>S3: Generate presigned URL<br/>(key: avatars/{userId}/{uuid}.jpg)
    API-->>C: { uploadUrl, fileKey }
    C->>S3: PUT image
    C->>API: PATCH /users/:id<br/>{ avatar: fileUrl }
    API->>DB: UPDATE users SET avatar = fileUrl
    
Note over API: Delete old avatar on S3 (if any)
    API->>S3: DeleteObject(oldAvatarKey)
```

### Avatar Restrictions

| Rule | Value |
|---|---|
| Max size | 5MB |
| Allowed types | `image/jpeg`, `image/png`, `image/webp` |
| Recommended size | 256x256px |

---

## 9. Error Handling

### Error Response Format

```typescript
// 400 Bad Request - Validation errors
{
  "statusCode": 400,
  "message": "File size exceeds maximum of 25MB",
  "error": "Bad Request"
}

// 413 Payload Too Large
{
  "statusCode": 413,
  "message": "File too large",
  "error": "Payload Too Large"
}

// 404 Not Found - File not on S3
{
  "statusCode": 404,
  "message": "File not found on S3. Upload may have failed.",
  "error": "Not Found"
}
```

### Frontend Error Handling

```typescript
// Comprehensive error handling
try {
  await uploadMutation.mutateAsync(file);
} catch (error) {
  if (error.response?.status === 400) {
    message.error(error.response.data.message);
  } else if (error.response?.status === 413) {
message.error('File is too large. Please choose a file smaller than 25MB.');
  } else if (error.message.includes('network')) {
message.error('Network error. Please check your connection and try again.');
  } else {
message.error('Upload failed. Please try again.');
  }
}
```

---

## 10. Performance Optimization

| Optimization | Description |
|---|---|
| **Direct upload** | Files do not go through the backend -> reduces latency, reduces server load |
| **CloudFront CDN** | Serve files via CDN -> reduce download latency |
| **Thumbnail generation** | Lambda trigger after upload -> create thumbnails for images |
| **Lazy loading** | Only load file previews when scrolling into viewport |
| **Multipart upload** | For files > 100MB (using S3 multipart upload API) |
| **Upload cancellation** | XMLHttpRequest.abort() - allows users to cancel upload |
