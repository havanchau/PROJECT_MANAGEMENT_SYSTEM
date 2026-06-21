# TICKET-048: Frontend - Task Card Component

## General information

| Field | Value |
|-------|-------|
| **Ticket ID** | TICKET-048 |
| **Title** | Frontend - Task Card Component |
| **Phase** | Phase 3 - Kanban Board |
| **Module** | Frontend / Board |
| **Priority** | High |
| **Estimated Effort** | 3 SP |
| **Dependencies** | TICKET-044 |

---

## Describe

Build a compact Task Card component for board view. The card displays the most important summary information of the task: key, title, priority, assignee, labels, and due date indicator. The card needs to be beautifully designed, compact, easily recognizable visually and support interaction (click to open details, hover effects).

---

## Acceptance Criteria

- [ ] Display card **task key** (e.g., "PROJ-42") - small, gray text
- [ ] Display card **title** - truncate if too long (max 2 lines)
- [ ] Display card **priority icon** - color-coded:
- Highest: 🔴 red / arrow up double
  - High: 🟠 cam / arrow up
- Medium: 🟡 yellow / equals
  - Low: 🔵 xanh / arrow down
- Lowest: ⚪ gray / arrow down double
- [ ] Display card **assignee avatar** - small circle (24px) lower right corner, tooltip showing name
- [ ] Display card **labels** - colored dots or small chips (max 3, "+N" for the rest)
- [ ] Display card **due date indicator**:
- Overdue: red badge with warning icon
  - Due today: badge cam
- Due within 3 days: yellow badge
- No due date or > 3 days: not displayed
- [ ] **Click** card -> open task detail modal (TICKET-040)
- [ ] **Hover** effect: subtle shadow lift, cursor pointer
- [ ] Card background: white (light mode) / dark surface (dark mode)
- [ ] Card has border-left color according to priority (optional enhancement)

---

## Technical Notes

### Component Interface
```typescript
interface TaskCardProps {
  task: BoardTask;
  isDragOverlay?: boolean;  // Styling for when being dragged
  onClick?: (taskId: string) => void;
}

interface BoardTask {
  id: string;
  key: string;
  title: string;
  status: TaskStatus;
  priority: TaskPriority;
  dueDate: string | null;
  isOverdue: boolean;
  assignee: {
    id: string;
    name: string;
    avatar: string | null;
  } | null;
  labels: Array<{
    id: string;
    name: string;
    color: string;
  }>;
}
```

### Priority Icon Mapping
```typescript
// components/common/PriorityIcon.tsx
const PRIORITY_CONFIG: Record<TaskPriority, { icon: ReactNode; color: string }> = {
  highest: { icon: <DoubleArrowUp />, color: '#CD1317' },
  high:    { icon: <ArrowUp />,       color: '#E97F33' },
  medium:  { icon: <Equals />,        color: '#E2B203' },
  low:     { icon: <ArrowDown />,     color: '#2D8738' },
  lowest:  { icon: <DoubleArrowDown />,color: '#57A55A' },
};
```

### Due Date Logic
```typescript
const getDueDateStatus = (dueDate: string | null): 'overdue' | 'today' | 'soon' | null => {
  if (!dueDate) return null;
  const due = dayjs(dueDate);
  const today = dayjs().startOf('day');
  const diff = due.diff(today, 'day');

  if (diff < 0) return 'overdue';
  if (diff === 0) return 'today';
  if (diff <= 3) return 'soon';
  return null;
};
```

### Styling
```css
.taskCard {
  background: var(--card-bg);
  border-radius: 8px;
  padding: 12px;
  margin-bottom: 8px;
  cursor: pointer;
  transition: box-shadow 0.2s ease, transform 0.15s ease;
  border: 1px solid var(--border-color);
}

.taskCard:hover {
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
  transform: translateY(-1px);
}

.taskCard.dragOverlay {
  opacity: 0.85;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.2);
  transform: rotate(3deg) scale(1.02);
}

.taskKey {
  font-size: 12px;
  color: var(--text-secondary);
  font-weight: 500;
}

.taskTitle {
  font-size: 14px;
  font-weight: 500;
  line-height: 1.4;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  margin: 4px 0 8px;
}
```

---

## Files to Create/Modify

### New Files
- `frontend/src/components/Board/TaskCard.tsx` (or modify if created in TICKET-044)
- `frontend/src/components/Board/TaskCard.module.css`
- `frontend/src/components/common/PriorityIcon.tsx`
- `frontend/src/components/common/PriorityIcon.module.css`
- `frontend/src/components/common/DueDateBadge.tsx`
- `frontend/src/utils/date.ts` - `getDueDateStatus` helper

### Modified Files
- `frontend/src/types/task.ts` - Ensure `BoardTask` interface

---

## Testing Requirements

- [ ] Unit test: TaskCard renders task key, title correctly
- [ ] Unit test: Priority icon renders correct color for each priority level
- [ ] Unit test: Assignee avatar renders with tooltip
- [ ] Unit test: Labels render (max 3 + overflow indicator)
- [ ] Unit test: Due date badge renders correctly for overdue, today, soon, no-date
- [ ] Unit test: `getDueDateStatus` utility function
- [ ] Unit test: Click handler fires with correct task ID
- [ ] Snapshot test: Card appearance consistency
