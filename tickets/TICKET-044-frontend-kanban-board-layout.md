# TICKET-044: Frontend - Kanban Board Layout

## General information

| Field | Value |
|-------|-------|
| **Ticket ID** | TICKET-044 |
| **Title** | Frontend - Kanban Board Layout |
| **Phase** | Phase 3 - Kanban Board |
| **Module** | Frontend / Board |
| **Priority** | Critical |
| **Estimated Effort** | 5 SP |
| **Dependencies** | TICKET-003, TICKET-032, TICKET-030 |

---

## Describe

Build the Kanban Board interface - the project's main page displays all tasks as columns according to status. Each column represents a status in the workflow: **Backlog -> To Do -> In Progress -> Review -> Done**.

Board is the core feature, the heart of the application, where people track and manage work progress.

---

## Acceptance Criteria

- [ ] Board page displays 5 columns corresponding to 5 statuses: Backlog, To Do, In Progress, Review, Done
- [ ] Each column header displays the status name and number of tasks (e.g., "In Progress (5)")
- [ ] Task cards are displayed in the column corresponding to the current status
- [ ] Each task card displays: task key, title, priority icon, assignee avatar, labels
- [ ] Board loads tasks from API `GET /projects/:projectId/tasks` or `GET /projects/:projectId/board`
- [ ] Loading skeleton while fetching data
- [ ] Empty state for column without tasks
- [ ] Empty state for project has no tasks
- [ ] Responsive: horizontal scroll on mobile/tablet
- [ ] Board URL: `/projects/:projectId/board`

---

## Technical Notes

### Component Structure
```
BoardPage/
├── BoardPage.tsx              # Main board page component
├── BoardPage.module.css       # Board layout styles
├── BoardColumn/
│   ├── BoardColumn.tsx        # Single column component
│   └── BoardColumn.module.css
└── TaskCard/
    ├── TaskCard.tsx            # Task card for board view
    └── TaskCard.module.css
```

### Layout Strategy
- Use CSS `display: flex` with `overflow-x: auto` for horizontal scrolling
- Each column has `min-width: 280px` and `max-width: 320px`
- Column has `overflow-y: auto` with max-height to scroll vertically when there are many tasks
- Use `position: sticky` for column headers

### Data Fetching
```typescript
// hooks/useBoard.ts
const useBoard = (projectId: string) => {
  return useQuery({
    queryKey: ['board', projectId],
    queryFn: () => boardService.getBoardData(projectId),
  });
};
```

### Task Grouping
```typescript
// utils/board.ts
const groupTasksByStatus = (tasks: Task[]): Record<TaskStatus, Task[]> => {
  return {
    backlog: tasks.filter(t => t.status === 'backlog'),
    todo: tasks.filter(t => t.status === 'todo'),
    in_progress: tasks.filter(t => t.status === 'in_progress'),
    review: tasks.filter(t => t.status === 'review'),
    done: tasks.filter(t => t.status === 'done'),
  };
};
```

### Styling
- Column background: subtle gray (`#f4f5f7` light, `#1a1a2e` dark)
- Column header: bold text + count badge
- Smooth transitions for card appearance
- Column spacing: `8px` gap between columns

---

## Files to Create/Modify

### New Files
- `frontend/src/pages/BoardPage/BoardPage.tsx`
- `frontend/src/pages/BoardPage/BoardPage.module.css`
- `frontend/src/components/Board/BoardColumn.tsx`
- `frontend/src/components/Board/BoardColumn.module.css`
- `frontend/src/components/Board/TaskCard.tsx`
- `frontend/src/components/Board/TaskCard.module.css`
- `frontend/src/hooks/useBoard.ts`
- `frontend/src/services/boardService.ts`
- `frontend/src/utils/board.ts`

### Modified Files
- `frontend/src/router.tsx` - Add board route
- `frontend/src/types/task.ts` - Ensure Task, TaskStatus types exist

---

## Testing Requirements

- [ ] Unit test: `groupTasksByStatus` utility function
- [ ] Unit test: `BoardColumn` renders correct number of cards
- [ ] Unit test: `TaskCard` renders task key, title, priority, assignee
- [ ] Unit test: Empty state renders when no tasks
- [ ] Integration test: Board page fetches and displays tasks correctly
