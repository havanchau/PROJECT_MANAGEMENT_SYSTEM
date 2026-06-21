# TICKET-039: Frontend - Task List View

| Field | Value |
|-------|-------|
| **Ticket ID** | TICKET-039 |
| **Title** | Frontend - Task List View |
| **Phase** | Phase 2 - Core Task Features |
| **Module** | Task Management / Frontend |
| **Priority** | Critical |
| **Estimated Effort** | 5 Story Points |
| **Dependencies** | TICKET-032 (Task CRUD APIs), TICKET-015 (Frontend Project Pages) |

---

## Description

Build a task list page in the project as a table view. This is the main interface for managing tasks, allowing users to view, filter, sort, and access details of each task.

Use Ant Design Table component with features: pagination, sorting, filtering, and inline actions.

---

## Acceptance Criteria

### Table View
- [ ] Display tasks in Ant Design Table
- [ ] Columns: Key, Title, Status, Priority, Assignee, Due Date, Created At
- [ ] Column **Key**: text link, click to open task detail (eg: `PROJ-42`)
- [ ] Column **Status**: colored badge (backlog=gray, todo=blue, in_progress=orange, review=purple, done=green)
- [ ] Column **Priority**: icon + text color-coded (highest=red↑↑, high=red↑, medium=yellow–, low=blue↓, lowest=blue↓↓)
- [ ] Column **Assignee**: avatar + name (if available), "Unassigned" if null
- [ ] Column **Due Date**: formatted date, red text if overdue
- [ ] Click row -> navigate to task detail (or open modal, depending on design)

### Inline Status Change
- [ ] Dropdown on Status column allows to change status directly
- [ ] Only show valid transitions based on workflow rules + user role
- [ ] Optimistic update: UI updated immediately, rollback if API fails
- [ ] Show success/error notification

### Filter Bar
- [ ] Filter by Status: multi-select dropdown (show all status values)
- [ ] Filter by Priority: multi-select dropdown
- [ ] Filter by Assignee: user select with avatar (project members only)
- [ ] Filter by Sprint: single select dropdown
- [ ] Filter by Epic: single select dropdown
- [ ] Filter by Label: multi-select dropdown with colored dots
- [ ] Search by Title: text input with debounce (300ms)
- [ ] Clear all filters button
- [ ] Filter state persist in URL query params

### Pagination
- [ ] Page size selector: 10, 20, 50, 100
- [ ] Page navigation: first, prev, next, last
- [ ] Show total count: "Showing 1-20 of 156 tasks"

### Sorting
- [ ] Click column header to sort (toggle ASC/DESC)
- [ ] Sort indicator on active column
- [ ] Server-side sorting (send sort params to the API)

### Empty & Loading States
- [ ] Loading skeleton when fetch data
- [ ] Empty state when there are no tasks: illustration + "No tasks found" + "Create your first task" button
- [ ] Empty state when filter does not match: "No tasks match your filters" + clear filters link

---

## Technical Notes

### React Query Integration

```typescript
// hooks/useTaskList.ts
export function useTaskList(projectId: string, filters: TaskFilters) {
  return useQuery({
    queryKey: ['tasks', projectId, filters],
    queryFn: () => taskApi.getList(projectId, filters),
    keepPreviousData: true, // smooth pagination
  });
}

// hooks/useUpdateTaskStatus.ts
export function useUpdateTaskStatus() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: ({ taskId, status }) => taskApi.updateStatus(taskId, status),
    onMutate: async ({ taskId, status }) => {
      // Optimistic update
      await queryClient.cancelQueries(['tasks']);
      // ... update cache
    },
    onError: (err, vars, context) => {
      // Rollback
      message.error('Failed to update status');
    },
    onSettled: () => {
      queryClient.invalidateQueries(['tasks']);
    },
  });
}
```

### URL Query Params
```typescript
// Sync filters with URL
const [searchParams, setSearchParams] = useSearchParams();

const filters: TaskFilters = {
  status: searchParams.getAll('status'),
  priority: searchParams.getAll('priority'),
  assignee_id: searchParams.get('assignee'),
  sprint_id: searchParams.get('sprint'),
  page: Number(searchParams.get('page')) || 1,
  limit: Number(searchParams.get('limit')) || 20,
  sort_by: searchParams.get('sort_by') || 'created_at',
  sort_order: searchParams.get('sort_order') || 'DESC',
  search: searchParams.get('search'),
};
```

### Ant Design Components
- `Table` - main table with pagination, sorting
- `Select` - filter dropdowns
- `Input.Search` - search input
- `Tag` - status/priority badges
- `Avatar` - assignee display
- `Badge`, `Tooltip`, `Dropdown`

---

## Files to Create/Modify

### Create:
- `frontend/src/pages/tasks/TaskListPage.tsx`
- `frontend/src/components/tasks/TaskTable.tsx`
- `frontend/src/components/tasks/TaskFilterBar.tsx`
- `frontend/src/components/tasks/StatusBadge.tsx`
- `frontend/src/components/tasks/PriorityIcon.tsx`
- `frontend/src/hooks/tasks/useTaskList.ts`
- `frontend/src/hooks/tasks/useUpdateTaskStatus.ts`
- `frontend/src/api/task.api.ts`
- `frontend/src/types/task.types.ts`
- `frontend/src/constants/task.constants.ts` (status colors, priority icons)

### Modify:
- `frontend/src/routes/index.tsx` - add route `/projects/:projectId/tasks`
- `frontend/src/layouts/ProjectLayout.tsx` - add Tasks link to sidebar navigation

---

## Testing Requirements

- [ ] Component test: TaskTable renders columns correctly
- [ ] Component test: StatusBadge displays the correct color for each status
- [ ] Component test: PriorityIcon displays the correct icon for each priority
- [ ] Component test: TaskFilterBar emit filter changes
- [ ] Component test: Empty state displayed when no data
- [ ] Component test: Loading skeleton displayed when loading
- [ ] Hook test: useTaskList calls API with correct params
- [ ] Hook test: useUpdateTaskStatus optimistic update
- [ ] Integration test: filter -> URL params -> API call -> table update
