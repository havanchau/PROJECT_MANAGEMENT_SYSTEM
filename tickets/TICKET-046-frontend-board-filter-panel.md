# TICKET-046: Frontend - Board Filter Panel

## General information

| Field | Value |
|-------|-------|
| **Ticket ID** | TICKET-046 |
| **Title** | Frontend - Board Filter Panel |
| **Phase** | Phase 3 - Kanban Board |
| **Module** | Frontend / Board |
| **Priority** | High |
| **Estimated Effort** | 3 SP |
| **Dependencies** | TICKET-044 |

---

## Describe

Build a filter panel for Kanban Board, allowing users to filter tasks displayed on the board according to many criteria: assignee, priority, label, search text. Includes quick filter "Only my tasks" to quickly view your tasks. Filter state is saved in URL query params so the link can be shared.

---

## Acceptance Criteria

- [ ] Filter bar displays above the board with filter options
- [ ] **Assignee filter**: Multi-select dropdown displays avatars + names of project members
- [ ] **Priority filter**: Dropdown selects 1 or more priority levels (Lowest -> Highest)
- [ ] **Label filter**: Multi-select dropdown displays labels with color indicator
- [ ] **Search**: Text input searched by task title (debounce 300ms)
- [ ] **Quick filter**: Button/toggle "Only my tasks" - filter task assignee = current user
- [ ] **Clear all**: Button clears all filters
- [ ] Filter state reflected on URL query params (e.g., `?assignee=user1,user2&priority=high&search=login`)
- [ ] Board automatically re-render when filter changes
- [ ] Number of active filters displayed on filter icon/badge
- [ ] Filters work client-side (filter fetched data) for good performance

---

## Technical Notes

### Filter State Management
```typescript
// hooks/useBoardFilters.ts
import { useSearchParams } from 'react-router-dom';

interface BoardFilters {
  assignees: string[];      // user IDs
  priorities: TaskPriority[];
  labels: string[];          // label IDs
  search: string;
  onlyMyTasks: boolean;
}

const useBoardFilters = () => {
  const [searchParams, setSearchParams] = useSearchParams();

  const filters: BoardFilters = {
    assignees: searchParams.getAll('assignee'),
    priorities: searchParams.getAll('priority') as TaskPriority[],
    labels: searchParams.getAll('label'),
    search: searchParams.get('search') || '',
    onlyMyTasks: searchParams.get('mine') === 'true',
  };

  const setFilter = (key: string, value: string | string[]) => {
    // Update search params
  };

  const clearFilters = () => setSearchParams({});

  return { filters, setFilter, clearFilters, hasActiveFilters };
};
```

### Filter Logic (Client-side)
```typescript
// utils/board.ts
const filterTasks = (tasks: Task[], filters: BoardFilters, currentUserId: string): Task[] => {
  return tasks.filter(task => {
    if (filters.onlyMyTasks && task.assignee_id !== currentUserId) return false;
    if (filters.assignees.length && !filters.assignees.includes(task.assignee_id)) return false;
    if (filters.priorities.length && !filters.priorities.includes(task.priority)) return false;
    if (filters.labels.length && !task.labels?.some(l => filters.labels.includes(l.id))) return false;
    if (filters.search && !task.title.toLowerCase().includes(filters.search.toLowerCase())) return false;
    return true;
  });
};
```

### UI Components
- Use Ant Design `Select` with `mode="multiple"` for multi-select filters
- `Input.Search` for search field
- `Button` with `Switch` for "Only my tasks"
- `Badge` displays the number of active filters
- Layout: inline flex, wrap on mobile

---

## Files to Create/Modify

### New Files
- `frontend/src/components/Board/BoardFilterPanel.tsx`
- `frontend/src/components/Board/BoardFilterPanel.module.css`
- `frontend/src/hooks/useBoardFilters.ts`

### Modified Files
- `frontend/src/pages/BoardPage/BoardPage.tsx` - Integrate filter panel
- `frontend/src/utils/board.ts` - Add `filterTasks` function

---

## Testing Requirements

- [ ] Unit test: `filterTasks` with each individual filter
- [ ] Unit test: `filterTasks` with combination of multiple filters
- [ ] Unit test: `useBoardFilters` hook parse URL params is correct
- [ ] Unit test: Search debounce works properly (300ms)
- [ ] Integration test: Filter panel renders and filter tasks on board
