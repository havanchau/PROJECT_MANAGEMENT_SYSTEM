# TICKET-028: Frontend - Project List Page

| Field | Value |
|---|---|
| **Ticket ID** | TICKET-028 |
| **Phase** | Phase 1 - Foundation |
| **Module** | Frontend / Project Management |
| **Priority** | Critical |
| **Estimated Effort** | 5 story points |
| **Dependencies** | TICKET-019, TICKET-024, TICKET-030 |

---

## Description

Create Project List page - main page after user logs in. Displays a list of projects that the user is a member of. Allows creating new projects, searching, and navigating into projects.

---

## Acceptance Criteria

- [ ] Displays a list of projects in cards or table format (toggle view)
- [ ] Each project card displays: name, key, description (truncated), member count, owner avatar, creation date
- [ ] Button "Create Project" opens the modal form
- [ ] Create Project modal: Name, Key (optional, auto-generated), Description
- [ ] Validation on form: Name required (min 2 chars), Key format (if entered)
- [ ] Search/filter projects by name
- [ ] Click on project card -> navigate to project board (`/projects/:id/board`)
- [ ] Empty state when there is no project (illustration + CTA button)
- [ ] Loading skeleton while fetching data
- [ ] Pagination or infinite scroll for long lists
- [ ] Responsive design

---

## Technical Notes

### Component Structure
```
src/pages/projects/
├── ProjectListPage.tsx
├── components/
│   ├── ProjectCard.tsx
│   ├── ProjectTable.tsx (optional)
│   ├── CreateProjectModal.tsx
│   └── ProjectEmptyState.tsx
```

### React Query Integration
```typescript
// Fetch projects
const { data, isLoading, fetchNextPage } = useInfiniteQuery({
  queryKey: ['projects', searchTerm],
  queryFn: ({ pageParam = 1 }) => projectService.getProjects({
    page: pageParam,
    limit: 12,
    search: searchTerm,
  }),
  getNextPageParam: (lastPage) => {
    const { page, totalPages } = lastPage.meta;
    return page < totalPages ? page + 1 : undefined;
  },
});

// Create project
const createMutation = useMutation({
  mutationFn: projectService.createProject,
  onSuccess: () => {
    queryClient.invalidateQueries({ queryKey: ['projects'] });
    message.success('Project created successfully');
    setIsModalOpen(false);
  },
});
```

### Project Card Design
```typescript
<Card hoverable onClick={() => navigate(`/projects/${project.id}/board`)}>
  <Card.Meta
    title={
      <Space>
        <Tag color="blue">{project.key}</Tag>
        <span>{project.name}</span>
      </Space>
    }
    description={
      <Typography.Paragraph ellipsis={{ rows: 2 }}>
        {project.description}
      </Typography.Paragraph>
    }
  />
  <Space style={{ marginTop: 16 }}>
    <Avatar.Group maxCount={3}>
      {/* Member avatars */}
    </Avatar.Group>
    <Text type="secondary">{project.memberCount} members</Text>
  </Space>
</Card>
```

### Design Notes
- Grid layout: 3 columns desktop, 2 columns tablet, 1 column mobile
- Search bar + Create button above
- Ant Design `Card` component for project cards
- Empty state: uses Ant Design `Empty` component with custom illustration

---

## Files to Create/Modify

| Action | File Path |
|--------|-----------|
| Create | `frontend/src/pages/projects/ProjectListPage.tsx` |
| Create | `frontend/src/pages/projects/components/ProjectCard.tsx` |
| Create | `frontend/src/pages/projects/components/CreateProjectModal.tsx` |
| Create | `frontend/src/pages/projects/components/ProjectEmptyState.tsx` |
| Create | `frontend/src/services/project.service.ts` |
| Create | `frontend/src/types/project.types.ts` |
| Modify | `frontend/src/routes/index.tsx` (add `/projects` route) |

---

## Testing Requirements

- [ ] Component renders project cards with correct data
- [ ] Empty state shown when no projects
- [ ] Create Project modal opens and submits successfully
- [ ] Create Project: validation errors displayed
- [ ] Search: filters projects by name
- [ ] Click project card -> navigate to project board
- [ ] Loading skeleton displayed while fetching
- [ ] Pagination/infinite scroll loads more projects
- [ ] Responsive: layout adapts to mobile viewport
