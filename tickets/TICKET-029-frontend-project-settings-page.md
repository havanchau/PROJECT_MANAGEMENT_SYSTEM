# TICKET-029: Frontend - Project Settings Page

| Field | Value |
|---|---|
| **Ticket ID** | TICKET-029 |
| **Phase** | Phase 1 - Foundation |
| **Module** | Frontend / Project Management |
| **Priority** | High |
| **Estimated Effort** | 5 story points |
| **Dependencies** | TICKET-024, TICKET-026, TICKET-028 |

---

## Description

Create a Project Settings page that allows PM/Admin to manage project information and members. The page has many tabs:

1. **General**: Project information (name, key, description)
2. **Members**: Manage members (list, invite, change role, remove)
3. **Danger Zone**: Delete project

---

## Acceptance Criteria

### General Tab
- [x] Displays and allows editing project name and description
- [x] Display project key (read-only after creation)
- [x] Save button with loading state
- [x] Success/error notifications

### Members Tab
- [x] List of members: avatar, name, email, role, join date
- [x] "Invite Member" button opens the modal
- [x] Invite modal: search user by name/email with autocomplete
- [x] Select role when inviting (PM, Member, Viewer)
- [x] Change role: dropdown inline or modal
- [x] Remove member: confirm dialog -> remove
- [x] Displays the owner badge for the project owner
- [x] Cannot remove project owner (button disabled or hidden)
- [x] Only PM/Admin can see invite/change role/remove buttons

### Danger Zone
- [x] "Delete Project" button (Admin only)
- [x] Confirm dialog requires typing project name to confirm
- [x] After delete -> redirect to project list

---

## Technical Notes

### Component Structure
```
src/pages/projects/settings/
├── ProjectSettingsPage.tsx
├── components/
│   ├── GeneralSettings.tsx
│   ├── MemberList.tsx
│   ├── InviteMemberModal.tsx
│   ├── ChangeMemberRoleModal.tsx
│   └── DangerZone.tsx
```

### Member Management
```typescript
// Fetch members
const { data: members, isLoading } = useQuery({
  queryKey: ['projects', projectId, 'members'],
  queryFn: () => projectService.getProjectMembers(projectId),
});

// Invite member
const inviteMutation = useMutation({
  mutationFn: (data: InviteMemberData) =>
    projectService.inviteMember(projectId, data),
  onSuccess: () => {
    queryClient.invalidateQueries({ queryKey: ['projects', projectId, 'members'] });
    message.success('Member invited successfully');
  },
});
```

### User Search Autocomplete
```typescript
<AutoComplete
  options={userSearchResults}
  onSearch={debounce((value) => {
    if (value.length >= 2) {
      searchUsers(value);
    }
  }, 300)}
  placeholder="Search user by name or email..."
>
  <Input prefix={<SearchOutlined />} />
</AutoComplete>
```

### Danger Zone
```typescript
const DeleteProjectSection: React.FC = () => {
  const [confirmName, setConfirmName] = useState('');
  
  return (
    <Card title="Danger Zone" style={{ border: '1px solid #ff4d4f' }}>
      <Typography.Text type="danger">
        Deleting a project is permanent. All tasks, comments, and attachments will be lost.
      </Typography.Text>
      <Popconfirm
        title="Type project name to confirm"
        description={
          <Input
            placeholder={project.name}
            onChange={(e) => setConfirmName(e.target.value)}
          />
        }
        onConfirm={handleDelete}
        okButtonProps={{ disabled: confirmName !== project.name, danger: true }}
      >
        <Button danger type="primary">Delete Project</Button>
      </Popconfirm>
    </Card>
  );
};
```

---

## Files to Create/Modify

| Action | File Path |
|--------|-----------|
| Create | `frontend/src/pages/projects/settings/ProjectSettingsPage.tsx` |
| Create | `frontend/src/pages/projects/settings/components/GeneralSettings.tsx` |
| Create | `frontend/src/pages/projects/settings/components/MemberList.tsx` |
| Create | `frontend/src/pages/projects/settings/components/InviteMemberModal.tsx` |
| Create | `frontend/src/pages/projects/settings/components/ChangeMemberRoleModal.tsx` |
| Create | `frontend/src/pages/projects/settings/components/DangerZone.tsx` |
| Modify | `frontend/src/routes/index.tsx` (add `/projects/:id/settings` route) |
| Modify | `frontend/src/services/project.service.ts` (add member APIs) |

---

## Testing Requirements

- [ ] General tab: edit project name -> save -> success
- [ ] General tab: project key displayed as read-only
- [ ] Members tab: member list renders correctly
- [ ] Members tab: invite member -> autocomplete search -> select -> invite -> member appears
- [ ] Members tab: change role -> dropdown -> select new role -> confirm -> role updated
- [ ] Members tab: remove member -> confirm -> member removed
- [ ] Members tab: owner cannot be removed (button disabled)
- [ ] Members tab: non-PM users don't see management buttons
- [ ] Danger zone: delete project -> type name -> confirm -> redirect
- [ ] Danger zone: only visible to admin users
- [ ] Responsive: tabs stack vertically on mobile
