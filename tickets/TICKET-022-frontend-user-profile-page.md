# TICKET-022: Frontend - User Profile Page

| Field | Value |
|---|---|
| **Ticket ID** | TICKET-022 |
| **Phase** | Phase 1 - Foundation |
| **Module** | Frontend / User Management |
| **Priority** | High |
| **Estimated Effort** | 5 story points |
| **Dependencies** | TICKET-019, TICKET-020, TICKET-021 |

---

## Description

Create a User Profile page that allows users to view and edit personal information. Includes:
- View profile information (avatar, name, email, role)
- Edit profile form (name)
- Upload avatar with preview
- Change password form
- Responsive design

---

## Acceptance Criteria

- [x] Profile page displays: avatar, name, email, role, account creation date
- [x] Avatar is displayed in circle format, click to upload a new avatar
- [ ] Avatar upload: select file -> preview -> upload to S3 -> update UI
- [x] Edit name: inline edit or modal form
- [x] Change password form: current password, new password, confirm new password
- [x] Validation for change password: same rules as registration
- [x] Success/error notifications using Ant Design message
- [x] Loading states for all async operations
- [x] Responsive layout
- [x] Breadcrumb navigation: Home > Profile

---

## Technical Notes

### Component Structure
```
src/pages/profile/
├── ProfilePage.tsx
├── components/
│   ├── ProfileHeader.tsx (avatar + basic info)
│   ├── ProfileForm.tsx (edit name)
│   ├── AvatarUpload.tsx
│   └── ChangePasswordForm.tsx
```

### React Query Integration
```typescript
// Fetch user profile
const { data: user, isLoading } = useQuery({
  queryKey: ['user', 'me'],
  queryFn: () => userService.getProfile(),
});

// Update profile
const updateMutation = useMutation({
  mutationFn: (data: UpdateProfileData) => userService.updateProfile(data),
  onSuccess: () => {
    queryClient.invalidateQueries({ queryKey: ['user', 'me'] });
    message.success('Profile updated successfully');
  },
});
```

### Avatar Upload Component
```typescript
const AvatarUpload: React.FC = () => {
  const uploadMutation = useMutation({
    mutationFn: async (file: File) => {
      // 1. Get presigned URL from backend
      const { uploadUrl, fileKey } = await userService.getAvatarUploadUrl({
        fileName: file.name,
        contentType: file.type,
        fileSize: file.size,
      });
      // 2. Upload directly to S3
      await axios.put(uploadUrl, file, {
        headers: { 'Content-Type': file.type },
      });
      return fileKey;
    },
  });

  return (
    <Upload
      showUploadList={false}
      beforeUpload={(file) => {
        // Validate type and size
        const isImage = ['image/jpeg', 'image/png', 'image/webp'].includes(file.type);
        const isLt5M = file.size / 1024 / 1024 < 5;
        if (!isImage) message.error('Only JPG/PNG/WebP images allowed');
        if (!isLt5M) message.error('Image must be smaller than 5MB');
        if (isImage && isLt5M) uploadMutation.mutate(file);
        return false; // Prevent default upload
      }}
    >
      <Avatar size={100} src={user?.avatar} icon={<UserOutlined />} />
    </Upload>
  );
};
```

### Design Notes
- Layout: 2-column on desktop (avatar/info on left, forms on right), 1-column on mobile
- Use Ant Design `Descriptions` component for profile info
- Use Ant Design `Tabs` to separate "Profile" and "Security" (change password)
- Avatar upload uses Ant Design `Upload` component with custom request

---

## Files to Create/Modify

| Action | File Path |
|--------|-----------|
| Create | `frontend/src/pages/profile/ProfilePage.tsx` |
| Create | `frontend/src/pages/profile/components/ProfileHeader.tsx` |
| Create | `frontend/src/pages/profile/components/ProfileForm.tsx` |
| Create | `frontend/src/pages/profile/components/AvatarUpload.tsx` |
| Create | `frontend/src/pages/profile/components/ChangePasswordForm.tsx` |
| Create | `frontend/src/services/user.service.ts` |
| Create | `frontend/src/types/user.types.ts` |
| Modify | `frontend/src/routes/index.tsx` (add `/profile` route) |

---

## Testing Requirements

- [ ] Component renders profile info correctly
- [ ] Avatar upload: select image -> preview -> upload -> avatar updates
- [ ] Avatar upload: reject non-image file -> error message
- [ ] Avatar upload: reject > 5MB file -> error message
- [ ] Edit name: submit -> API call -> success message -> UI updates
- [ ] Change password: validation rules enforced
- [ ] Change password: current password mismatch -> error from API
- [ ] Loading states display correctly during async operations
- [ ] Responsive: layout adapts to mobile viewport
