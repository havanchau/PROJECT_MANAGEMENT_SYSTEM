# TICKET-040: Frontend - Task Detail Modal/Page

| Field | Value |
|-------|-------|
| **Ticket ID** | TICKET-040 |
| **Title** | Frontend - Task Detail Modal/Page |
| **Phase** | Phase 2 - Core Task Features |
| **Module** | Task Management / Frontend |
| **Priority** | Critical |
| **Estimated Effort** | 8 Story Points |
| **Dependencies** | TICKET-032 (Task CRUD APIs), TICKET-035 (Task History), TICKET-036 (Comment APIs), TICKET-038 (Attachment APIs), TICKET-039 (Task List View) |

---

## Description

Build a task detail page/modal that displays full information and allows inline editing. This is the most complex page of the application, integrating many features: editable fields, comments, attachments, and activity history.

Can be implemented as full page or modal drawer (recommended drawer to not lose context board/list view). Layout similar to Jira task detail: main content on the left, sidebar fields on the right.

---

## Acceptance Criteria

### Layout
- [ ] 2-column layout: Main content (left, ~60%), Sidebar (right, ~40%)
- [ ] Header: Task key (PROJ-42), breadcrumb (Project > Tasks), close button
- [ ] Responsive: stack vertically on mobile

### Main Content Area
- [ ] **Title**: Editable inline (click to edit, Enter to save, Esc to cancel)
- [ ] **Description**: Rich text editor or Markdown editor
- Supports basic formatting: bold, italic, lists, code blocks, links
  - Edit mode toggle (view/edit)
- Auto-save or save button
- [ ] **Comments Section**: (integrate TICKET-042 component)
- [ ] **Attachments Section**: (integrate TICKET-043 component)
- [ ] **Activity/History Timeline**: 
- Display task change history
  - Format: `"John changed status from 'To Do' to 'In Progress' - 2 hours ago"`
- Toggle between "Comments" / "History" / "All Activity"

### Sidebar Fields
- [ ] **Status**: Dropdown select with colored badges, workflow validation
- [ ] **Priority**: Dropdown select with icons
- [ ] **Assignee**: User select with search + avatar (project members only)
- [ ] **Reporter**: Display only (name + avatar)
- [ ] **Sprint**: Select dropdown (sprints in project)
- [ ] **Epic**: Select dropdown (epics in project)
- [ ] **Labels**: Multi-select with colored tags
- [ ] **Start Date**: Date picker
- [ ] **Due Date**: Date picker (highlight red if overdue)
- [ ] **Created At**: Display only (formatted date)
- [ ] **Updated At**: Display only (formatted date)

### Inline Editing
- [ ] Each editable field automatically saves when changed (no explicit save button)
- [ ] Show loading spinner on the field being saved
- [ ] Show success check or error indicator
- [ ] Optimistic UI update
- [ ] Permission-based: disable fields if the user does not have edit rights

### Error & Loading States
- [ ] Loading skeleton for the entire detail view
- [ ] 404 page if task does not exist
- [ ] Error toast if save fails
- [ ] Confirmation dialog when deleting a task

---

## Technical Notes

### React Query Hooks

```typescript
// hooks/useTaskDetail.ts
export function useTaskDetail(taskId: string) {
  return useQuery({
    queryKey: ['task', taskId],
    queryFn: () => taskApi.getById(taskId),
    enabled: !!taskId,
  });
}

// hooks/useUpdateTask.ts
export function useUpdateTask(taskId: string) {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: (data: Partial<UpdateTaskDto>) => taskApi.update(taskId, data),
    onSuccess: (updatedTask) => {
      queryClient.setQueryData(['task', taskId], updatedTask);
      queryClient.invalidateQueries(['tasks']); // refresh list view
    },
  });
}
```

### Component Structure
```
TaskDetailDrawer
├── TaskDetailHeader (key, breadcrumb, close)
├── TaskDetailContent
│   ├── TaskTitleEditor (inline edit)
│   ├── TaskDescriptionEditor (rich text)
│   ├── TaskActivityTabs
│   │   ├── CommentsTab (TICKET-042)
│   │   ├── HistoryTab
│   │   └── AllActivityTab
│   └── TaskAttachmentSection (TICKET-043)
└── TaskDetailSidebar
    ├── StatusField
    ├── PriorityField
    ├── AssigneeField
    ├── SprintField
    ├── EpicField
    ├── LabelField
    ├── DateFields
    └── MetadataFields (reporter, dates)
```

### Rich Text / Markdown Editor
- Option 1: `react-quill` - WYSIWYG editor
- Option 2: `@uiw/react-md-editor` - Markdown editor
- Option 3: Ant Design `Input.TextArea` + markdown preview (simplest for MVP)

### Ant Design Components
- `Drawer` - container for detail view
- `Typography.Title` + `Typography.Paragraph` - editable text
- `Select` - dropdown fields
- `DatePicker` - date fields
- `Tag` - labels
- `Avatar` - user display
- `Tabs` - activity section
- `Timeline` - history display
- `Skeleton` - loading state

---

## Files to Create/Modify

### Create:
- `frontend/src/components/tasks/TaskDetailDrawer.tsx`
- `frontend/src/components/tasks/TaskDetailHeader.tsx`
- `frontend/src/components/tasks/TaskDetailContent.tsx`
- `frontend/src/components/tasks/TaskDetailSidebar.tsx`
- `frontend/src/components/tasks/TaskTitleEditor.tsx`
- `frontend/src/components/tasks/TaskDescriptionEditor.tsx`
- `frontend/src/components/tasks/TaskActivityTabs.tsx`
- `frontend/src/components/tasks/TaskHistoryTimeline.tsx`
- `frontend/src/components/tasks/fields/StatusField.tsx`
- `frontend/src/components/tasks/fields/PriorityField.tsx`
- `frontend/src/components/tasks/fields/AssigneeField.tsx`
- `frontend/src/components/tasks/fields/DateField.tsx`
- `frontend/src/components/tasks/fields/LabelField.tsx`
- `frontend/src/hooks/tasks/useTaskDetail.ts`
- `frontend/src/hooks/tasks/useUpdateTask.ts`
- `frontend/src/hooks/tasks/useTaskHistory.ts`

### Modify:
- `frontend/src/pages/tasks/TaskListPage.tsx` - integrate drawer open on row click
- `frontend/src/api/task.api.ts` - add getById, update, getHistory methods

---

## Testing Requirements

- [ ] Component test: TaskDetailDrawer renders all sections
- [ ] Component test: Inline title edit -> save -> display updated
- [ ] Component test: Status dropdown shows valid transitions only
- [ ] Component test: Sidebar fields render correct values
- [ ] Component test: Activity tabs switch correctly
- [ ] Component test: History timeline renders entries formatted
- [ ] Component test: Loading skeleton displays
- [ ] Component test: 404 state displays
- [ ] Hook test: useTaskDetail fetches correct data
- [ ] Hook test: useUpdateTask calls API and updates cache
- [ ] Integration test: open drawer from list -> edit field -> verify API called
