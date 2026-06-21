# TICKET-054: Frontend - Realtime Board Updates

| Field              | Value                                      |
|--------------------|--------------------------------------------|
| **Ticket ID**      | TICKET-054                                 |
| **Phase**          | Phase 4 - Collaboration & Realtime         |
| **Module**         | Frontend / Kanban Board                    |
| **Priority**       | Critical                                   |
| **Estimated Effort** | 5 Story Points                           |
| **Dependencies**   | TICKET-053 (Frontend Socket Integration), TICKET-044 (Kanban Board UI) |

---

## Description

Integrate realtime updates into Kanban Board. When receiving task events from Socket.IO, the board will automatically update: add new cards, update card data, delete cards, or move cards between columns with animation.

### Main mission:
1. Listen to task events in board view:
- `task:created` -> add card to the correct column
- `task:updated` -> update card data in place
- `task:deleted` -> remove card from board
- `task:statusChanged` -> move card between columns with animation
2. Handling optimistic updates vs server updates:
- User's own changes: UI has been updated -> skip server event (avoid duplicate)
   - Other users' changes: apply server event -> update UI
3. Display toast notification when there are changes from other users
4. Integrate with React Query cache to sync data

---

## Acceptance Criteria

- [ ] When another user creates a task, a new card appears on the board (correct column according to status)
- [ ] When another user updates the task, card data updates in realtime (title, priority, assignee, etc.)
- [ ] When another user deletes the task, the card disappears from the board
- [ ] When another user changes status, the card moves between columns with smooth animation
- [ ] User's own changes are not duplicated (optimistic update handling)
- [ ] Toast notification displays for changes from other users: "{user} has {action} task {key}"
- [ ] Board state consistent between all viewing users
- [ ] Performance: realtime updates do not cause re-rendering of the entire board
- [ ] React Query cache is properly synchronized with realtime data

---

## Technical Notes

### Event Listener Hook:
```typescript
const useBoardRealtimeUpdates = (projectId: string) => {
  const { socket } = useProjectSocket(projectId);
  const queryClient = useQueryClient();
  const { user } = useAuth();

  useEffect(() => {
    if (!socket) return;

    const handleTaskCreated = (data: TaskCreatedEvent) => {
      // Skip if triggered by current user (optimistic update already applied)
      if (data.triggeredBy.id === user.id) return;
      
      // Update React Query cache
      queryClient.setQueryData(['tasks', projectId], (old: Task[]) => {
        return [...old, data.task];
      });
      
      // Show toast
      notification.info({
message: `${data.triggeredBy.name} created task ${data.task.key}`,
      });
    };

    const handleTaskStatusChanged = (data: TaskStatusChangedEvent) => {
      if (data.updatedBy.id === user.id) return;
      
      queryClient.setQueryData(['tasks', projectId], (old: Task[]) => {
        return old.map(task => 
          task.id === data.taskId 
            ? { ...task, status: data.newStatus }
            : task
        );
      });
    };

    socket.on('task:created', handleTaskCreated);
    socket.on('task:updated', handleTaskUpdated);
    socket.on('task:deleted', handleTaskDeleted);
    socket.on('task:statusChanged', handleTaskStatusChanged);

    return () => {
      socket.off('task:created', handleTaskCreated);
      socket.off('task:updated', handleTaskUpdated);
      socket.off('task:deleted', handleTaskDeleted);
      socket.off('task:statusChanged', handleTaskStatusChanged);
    };
  }, [socket, projectId, user.id]);
};
```

### Optimistic Update Strategy:
- Each action from current user: apply UI change immediately -> skip incoming socket event (using `triggeredBy.id`)
- Track pending operations by request ID if complex cases need to be handled
- If server operation fails -> rollback optimistic change

### Animation for card movement:
- Use CSS transitions or `framer-motion`
- Card animates from source column to target column
- Highlight the card briefly after the move is completed

### Ant Design Notifications:
```typescript
import { notification } from 'antd';

notification.info({
  message: 'Board Updated',
  description: `${userName} moved ${taskKey} to ${newStatus}`,
  placement: 'bottomRight',
  duration: 3,
});
```

---

## API Endpoints

There are no new REST API endpoints.

---

## Database Changes

There are no database changes.

---

## Files to Create/Modify

### Create new:
- `frontend/src/hooks/useBoardRealtimeUpdates.ts` - Hooks to handle realtime board events
- `frontend/src/utils/board-event-handlers.ts` - Handler functions for each event type

### Edit:
- `frontend/src/pages/Board/BoardPage.tsx` - Integrate useBoardRealtimeUpdates hook
- `frontend/src/components/board/TaskCard.tsx` - Add animation classes for realtime updates
- `frontend/src/store/boardStore.ts` (Zustand) - Update state management for realtime

---

## Testing Requirements

### Unit Tests:
- [ ] Test handleTaskCreated adds the card to the correct column
- [ ] Test handleTaskUpdated updates card data
- [ ] Test handleTaskDeleted deletes the card
- [ ] Test handleTaskStatusChanged moves card between columns
- [ ] Test optimistic update is not duplicated
- [ ] Test toast notification displays for changes from other users
- [ ] Test toast is NOT displayed for user's own changes

### Integration Tests:
- [ ] Test full realtime flow: 2 users on the same board -> user A creates task -> user B sees new card
- [ ] Test card animation when status changes from another user
