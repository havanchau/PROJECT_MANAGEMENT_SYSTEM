# TICKET-043: Frontend - File Upload Component

| Field | Value |
|-------|-------|
| **Ticket ID** | TICKET-043 |
| **Title** | Frontend - File Upload Component |
| **Phase** | Phase 2 - Core Task Features |
| **Module** | Attachment Management / Frontend |
| **Priority** | High |
| **Estimated Effort** | 5 Story Points |
| **Dependencies** | TICKET-038 (Attachment APIs), TICKET-040 (Task Detail Modal) |

---

## Description

Build File Upload component with presigned URL flow to integrate into Task Detail view. Component processing: select file -> validate -> get presigned URL from backend -> upload directly to S3 -> confirm upload -> display in attachment list.

Needs support for upload progress bar, file type/size validation client-side, and preview for images/PDFs.

---

## Acceptance Criteria

### Upload Button & File Picker
- [ ] Upload button with icon (📎 or Ant Design upload icon)
- [ ] Click button -> open file picker (native browser dialog)
- [ ] Supports selecting multiple files at the same time
- [ ] Drag & drop zone (optional): drag and drop files into the upload area
- [ ] Accept filter only shows allowed file types

### Client-side Validation
- [ ] Validate file type: jpg, jpeg, png, gif, pdf, doc, docx, xls, xlsx, zip, txt
- [ ] Validate file size: max 25MB per file
- [ ] Show error message clearly if file is rejected:
  - "File type .exe is not allowed. Supported: jpg, png, pdf, ..."
  - "File size 30MB exceeds maximum 25MB"
- [ ] Validate BEFORE calling the API (do not upload invalid files)

### Presigned URL Upload Flow
- [ ] Step 1: Call POST /tasks/:id/attachments/presign -> get presigned URL
- [ ] Step 2: PUT file directly to S3 using presigned URL (XMLHttpRequest or fetch)
- [ ] Step 3: Call POST /tasks/:id/attachments -> confirm upload metadata
- [ ] Handle errors at each step with appropriate message

### Upload Progress
- [ ] Progress bar for each file being uploaded
- [ ] Display: filename, file size, progress percentage, speed (optional)
- [ ] Cancel upload button (abort XMLHttpRequest)
- [ ] States: pending -> uploading (progress) -> processing -> done / error
- [ ] Retry button for failed uploads

### Attachment List
- [ ] Displays the list of uploaded files
- [ ] Each attachment displays: icon (by file type), filename, file size, uploader, upload date
- [ ] **Download**: Click filename -> download file (open presigned GET URL)
- [ ] **Delete**: Delete button (with confirmation) - only visible to owner or Admin/PM
- [ ] **Preview**:
- Image files (jpg, png, gif): inline thumbnail preview, click to open full-size modal
- PDF: link icon, click to open in new tab
- Other files: only shows file icon + download link
- [ ] Sort by upload date (newest first)

---

## Technical Notes

### Presigned URL Upload

```typescript
async function uploadFileToS3(
  file: File,
  presignedUrl: string,
  onProgress: (percent: number) => void,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    
    xhr.upload.addEventListener('progress', (event) => {
      if (event.lengthComputable) {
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
    
    xhr.addEventListener('error', () => reject(new Error('Upload failed')));
    xhr.addEventListener('abort', () => reject(new Error('Upload cancelled')));
    
    xhr.open('PUT', presignedUrl);
    xhr.setRequestHeader('Content-Type', file.type);
    xhr.send(file);
  });
}
```

### Full Upload Flow

```typescript
const useUploadAttachment = (taskId: string) => {
  const queryClient = useQueryClient();
  
  const upload = async (file: File, onProgress: (p: number) => void) => {
    // Step 1: Get presigned URL
    const { presignedUrl, fileKey } = await attachmentApi.getPresignedUrl(taskId, {
      fileName: file.name,
      fileSize: file.size,
      mimeType: file.type,
    });
    
    // Step 2: Upload to S3
    await uploadFileToS3(file, presignedUrl, onProgress);
    
    // Step 3: Confirm upload
    const attachment = await attachmentApi.confirmUpload(taskId, {
      fileName: file.name,
      fileKey,
      fileSize: file.size,
      mimeType: file.type,
    });
    
    queryClient.invalidateQueries(['attachments', taskId]);
    return attachment;
  };
  
  return { upload };
};
```

### File Type Icons
```typescript
const FILE_ICONS: Record<string, ReactNode> = {
  'image/jpeg': <FileImageOutlined />,
  'image/png': <FileImageOutlined />,
  'application/pdf': <FilePdfOutlined />,
  'application/msword': <FileWordOutlined />,
  'application/vnd.ms-excel': <FileExcelOutlined />,
  'application/zip': <FileZipOutlined />,
  'text/plain': <FileTextOutlined />,
};
```

### Ant Design Components
- `Upload` - can be used partially, but customize the flow (presigned URL)
- `Progress` - upload progress bar
- `Image` - image preview with zoom
- `Modal` - full-size image preview
- `List` - attachment list
- `Popconfirm` - delete confirmation

### File Size Formatting
```typescript
function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
```

---

## Files to Create/Modify

### Create:
- `frontend/src/components/attachments/AttachmentSection.tsx`
- `frontend/src/components/attachments/AttachmentList.tsx`
- `frontend/src/components/attachments/AttachmentItem.tsx`
- `frontend/src/components/attachments/FileUploadButton.tsx`
- `frontend/src/components/attachments/UploadProgressItem.tsx`
- `frontend/src/components/attachments/ImagePreviewModal.tsx`
- `frontend/src/hooks/attachments/useAttachments.ts`
- `frontend/src/hooks/attachments/useUploadAttachment.ts`
- `frontend/src/hooks/attachments/useDeleteAttachment.ts`
- `frontend/src/api/attachment.api.ts`
- `frontend/src/types/attachment.types.ts`
- `frontend/src/utils/fileUtils.ts` (validation, size format, icon mapping)
- `frontend/src/utils/s3Upload.ts` (presigned URL upload logic)
- `frontend/src/constants/file.constants.ts` (allowed types, max size)

### Modify:
- `frontend/src/components/tasks/TaskDetailContent.tsx` - integrate AttachmentSection

---

## Testing Requirements

- [ ] Component test: FileUploadButton renders and opens file picker
- [ ] Component test: client-side file type validation (reject .exe, accept .pdf)
- [ ] Component test: client-side file size validation (reject > 25MB)
- [ ] Component test: upload progress bar updates
- [ ] Component test: cancel upload aborts request
- [ ] Component test: attachment list renders items correctly
- [ ] Component test: image preview modal opens
- [ ] Component test: delete confirmation popover
- [ ] Component test: file size formatting (1.5 MB, 256 KB)
- [ ] Hook test: useUploadAttachment calls presign -> S3 -> confirm flow
- [ ] Hook test: useDeleteAttachment calls API + invalidates cache
- [ ] Utility test: file validation functions
- [ ] Utility test: formatFileSize function
