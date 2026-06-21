# TICKET-045: Frontend - Drag & Drop Implementation

## General information

| Field | Value |
|-------|-------|
| **Ticket ID** | TICKET-045 |
| **Title** | Frontend - Drag & Drop Implementation (dnd-kit) |
| **Phase** | Phase 3 - Kanban Board |
| **Module** | Frontend / Board |
| **Priority** | Critical |
| **Estimated Effort** | 8 SP |
| **Dependencies** | TICKET-044, TICKET-034 |

---

## Describe

Implement drag & drop feature for task cards on Kanban Board using **dnd-kit** library. Users can drag the task card from one column to another to change the status. When releasing the task, the system will validate workflow rules (not allowing skip steps except for Admin/PM) and call the status update API.

This is the most important UX feature of the board, which should ensure a smooth experience and good visual feedback.

---

## Acceptance Criteria

- [ ] User can drag task card from one column to another
- [ ] Visual feedback while dragging: drag overlay displays a blurred copy of the card
- [ ] Placeholder/drop indicator displays the location where the card will be dropped
- [ ] When drop is successful: call API `PATCH /tasks/:id` with new status
- [ ] Optimistic update: card moves immediately, rollback if API fails
- [ ] Workflow validation: display error toast if transition is invalid
- Member: can only be transitioned in order (backlog -> todo -> in_progress -> review -> done, done -> in_progress)
- Admin/PM: can freely drag between any column
- [ ] Loading indicator on card while calling API
- [ ] Card animation is smooth when moving between columns
- [ ] Cannot drag without permission (Viewer role)
- [ ] Drag and drop in the same column (reorder) - optional, can only be added to the end of the column

---

## Technical Notes

### dnd-kit Setup
```bash
npm install @dnd-kit/core @dnd-kit/sortable @dnd-kit/utilities
```

### Component Architecture
```typescript
import { DndContext, DragOverlay, closestCorners } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';

// BoardPage wraps everything in DndContext
<DndContext
  sensors={sensors}
  collisionDetection={closestCorners}
  onDragStart={handleDragStart}
  onDragOver={handleDragOver}
  onDragEnd={handleDragEnd}
>
  {columns.map(column => (
    <SortableContext
      key={column.status}
      items={column.tasks.map(t => t.id)}
      strategy={verticalListSortingStrategy}
    >
      <BoardColumn status={column.status} tasks={column.tasks} />
    </SortableContext>
  ))}
  <DragOverlay>
    {activeTask ? <TaskCard task={activeTask} isDragOverlay /> : null}
  </DragOverlay>
</DndContext>
```

### Workflow Validation (Client-side)
```typescript
// utils/workflow.ts
const VALID_TRANSITIONS: Record<TaskStatus, TaskStatus[]> = {
  backlog: ['todo'],
  todo: ['in_progress'],
  in_progress: ['review'],
  review: ['done'],
  done: ['in_progress'], // reopen
};

const canTransition = (
  from: TaskStatus,
  to: TaskStatus,
  userRole: ProjectRole
): boolean => {
  if (userRole === 'pm' || userRole === 'admin') return true;
  return VALID_TRANSITIONS[from]?.includes(to) ?? false;
};
```

### Optimistic Update Pattern
```typescript
const handleDragEnd = async (event: DragEndEvent) => {
  const { active, over } = event;
  if (!over) return;

  const taskId = active.id;
  const newStatus = over.id as TaskStatus;
  const oldStatus = activeTask.status;

  if (!canTransition(oldStatus, newStatus, userRole)) {
message.error('Cannot change this state!');
    return;
  }

  // Optimistic update
  queryClient.setQueryData(['board', projectId], (old) => {
    // Move task in local state
    return moveTask(old, taskId, oldStatus, newStatus);
  });

  try {
    await taskService.updateTask(taskId, { status: newStatus });
  } catch (error) {
    // Rollback
    queryClient.setQueryData(['board', projectId], (old) => {
      return moveTask(old, taskId, newStatus, oldStatus);
    });
message.error('Update failed. Please try again.');
  }
};
```

### Sensors Configuration
```typescript
import { useSensor, useSensors, PointerSensor, KeyboardSensor } from '@dnd-kit/core';

const sensors = useSensors(
  useSensor(PointerSensor, {
    activationConstraint: {
      distance: 8, // Prevent accidental drags
    },
  }),
  useSensor(KeyboardSensor)
);
```

### Drag Overlay Styling
- Opacity 0.8 for drag overlay
- Outstanding box shadow
- Scale 1.05 while dragging
- Cursor: grabbing

---

## Files to Create/Modify

### New Files
- `frontend/src/utils/workflow.ts` - Workflow validation logic
- `frontend/src/hooks/useBoardDnD.ts` - Custom hook encapsulating dnd-kit logic

### Modified Files
- `frontend/src/pages/BoardPage/BoardPage.tsx` - Wrap with DndContext
- `frontend/src/components/Board/BoardColumn.tsx` - Add droppable area
- `frontend/src/components/Board/TaskCard.tsx` - Make draggable
- `frontend/src/components/Board/TaskCard.module.css` - Drag styles

---

## Testing Requirements

- [ ] Unit test: `canTransition` function with all status combinations
- [ ] Unit test: `canTransition` returns true for Admin/PM regardless of transition
- [ ] Unit test: `moveTask` utility function
- [ ] Integration test: Drag card from "To Do" to "In Progress" updates state
- [ ] Integration test: Invalid transition displays error message
- [ ] Integration test: API error triggers rollback
