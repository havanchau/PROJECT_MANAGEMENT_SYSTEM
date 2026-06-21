# TICKET-067: Frontend - Epic Management UI

| Field              | Value                                      |
|--------------------|--------------------------------------------|
| **Ticket ID**      | TICKET-067                                 |
| **Phase**          | Phase 5 - Jira-like Features               |
| **Module**         | Frontend / Epics                           |
| **Priority**       | Medium                                     |
| **Estimated Effort** | 5 Story Points                           |
| **Dependencies**   | TICKET-066 (Epic CRUD APIs)                |

---

## Description

Build Epic Management UI on the frontend, including epic list page, create/edit forms, epic detail view with linked tasks, progress visualization, and link/unlink tasks capabilities.

### Main mission:
1. Epic list page/panel - displays all epics with progress bars
2. Create/edit epic form (modal)
3. Epic detail view - displays linked tasks with status grouping
4. Progress bar showing completion percentage
5. Link/unlink tasks to/from epic

---

## Acceptance Criteria

- [ ] Epic list page displays all epics in the project
- [ ] Each epic card displays: title, status badge, progress bar, task counts
- [ ] Progress bar visual: filled proportion = percentage complete, color coding
- [ ] Create epic form: title (required), description, status selector
- [ ] Edit epic form: inline edit or modal
- [ ] Epic detail view displays a list of linked tasks grouped by status
- [ ] Link task to epic: task selector dropdown/search
- [ ] Unlink task from epic: remove button on each task in epic detail
- [ ] Delete epic with confirmation (displays warning: tasks will be unlinked)
- [ ] Empty state for epic without tasks
- [ ] Status transition: open -> in_progress -> done
- [ ] Responsive design

---

## Technical Notes

### React Query Hooks:
```typescript
const useEpics = (projectId: string) => {
  return useQuery(['epics', projectId], () => epicApi.getEpics(projectId));
};

const useCreateEpic = (projectId: string) => {
  const queryClient = useQueryClient();
  return useMutation(
    (dto: CreateEpicDto) => epicApi.createEpic(projectId, dto),
    { onSuccess: () => queryClient.invalidateQueries(['epics', projectId]) }
  );
};

const useLinkTaskToEpic = () => {
  const queryClient = useQueryClient();
  return useMutation(
    ({ taskId, epicId }: { taskId: string; epicId: string }) =>
      taskApi.updateTask(taskId, { epic_id: epicId }),
    { onSuccess: () => queryClient.invalidateQueries(['epics']) }
  );
};
```

### Epic Card Layout:
```
┌─────────────────────────────────┐
│ 🎯 User Authentication         │
│ Status: 🟡 In Progress          │
│ ████████░░░░░░░ 70% (7/10)     │
│                                 │
│ [View Details] [Edit] [Delete]  │
└─────────────────────────────────┘
```

### Epic Detail View:
```
┌─────────────────────────────────┐
│ 🎯 User Authentication         │
│ ████████░░░░░░░ 70% (7/10)     │
│                                 │
│ Description: Complete auth...   │
│                                 │
│ ── Done (7) ────────────────── │
│ [yes] PROJ-1 | Login API           │
│ [yes] PROJ-2 | Register API        │
│ ...                             │
│                                 │
│ ── In Progress (2) ──────────  │
│ 🔵 PROJ-8 | OAuth integration  │
│ ...                             │
│                                 │
│ ── To Do (1) ───────────────── │
│ ⚪ PROJ-10 | Password reset    │
│                                 │
│ [+ Link Task]                   │
└─────────────────────────────────┘
```

### Ant Design Components:
- `Progress` - Progress bar with percentage
- `Tag` - Status badges with colors
- `Modal` - Create/edit forms
- `Select` with search - Task selector for linking
- `Popconfirm` - Delete confirmation
- `Collapse` - Grouped tasks by status
- `List` - Task list within epic

### Color Mapping:
| Status | Color | Ant Design Tag Color |
|--------|-------|---------------------|
| open | Gray | `default` |
| in_progress | Blue | `processing` |
| done | Green | `success` |

---

## API Endpoints

Use APIs from TICKET-066:
- `POST /projects/:id/epics`
- `GET /projects/:id/epics`
- `PATCH /epics/:id`
- `DELETE /epics/:id`

Linking tasks: `PATCH /tasks/:id` with `{ epic_id }` (existing Task API)

---

## Database Changes

There are no database changes.

---

## Files to Create/Modify

### Create new:
- `frontend/src/pages/Epic/EpicListPage.tsx` - Epic list page
- `frontend/src/pages/Epic/EpicDetailPage.tsx` - Epic detail page
- `frontend/src/components/epic/EpicCard.tsx` - Single epic card
- `frontend/src/components/epic/EpicProgressBar.tsx` - Progress visualization
- `frontend/src/components/epic/CreateEpicForm.tsx` - Create/edit form
- `frontend/src/components/epic/EpicTaskList.tsx` - Linked tasks list
- `frontend/src/components/epic/LinkTaskModal.tsx` - Task selector for linking
- `frontend/src/hooks/useEpics.ts` - React Query hooks
- `frontend/src/services/epic.api.ts` - API service
- `frontend/src/types/epic.ts` - TypeScript types

### Edit:
- `frontend/src/components/layout/ProjectSidebar.tsx` - Add epics navigation
- `frontend/src/router/index.tsx` - Add epic routes
- `frontend/src/components/task/TaskForm.tsx` - Add epic selector field

---

## Testing Requirements

### Unit Tests:
- [ ] Test EpicCard renders progress bar correctly
- [ ] Test progress bar colors (0% gray, >0% blue, 100% green)
- [ ] Test CreateEpicForm validation
- [ ] Test EpicTaskList groups tasks by status
- [ ] Test LinkTaskModal search and select

### Integration Tests:
- [ ] Test create epic -> appears in list
- [ ] Test link task to epic -> task appears in detail view
- [ ] Test unlink task -> task removed from epic, still exists
- [ ] Test delete epic -> confirmation -> tasks unlinked
