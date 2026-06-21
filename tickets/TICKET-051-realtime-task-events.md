# TICKET-051: Implement Realtime Task Events

| Field              | Value                                      |
|--------------------|--------------------------------------------|
| **Ticket ID**      | TICKET-051                                 |
| **Phase**          | Phase 4 - Collaboration & Realtime         |
| **Module**         | WebSocket / Tasks                          |
| **Priority**       | Critical                                   |
| **Estimated Effort** | 5 Story Points                           |
| **Dependencies**   | TICKET-050 (Room Management), TICKET-032 (Task CRUD APIs) |

---

## Description

Integrate Socket.IO events into TaskService to emit realtime updates when tasks change. All users subscribed to the project room will receive corresponding events, helping the Kanban board update realtime.

### Main mission:
1. Emit `task:created` - when a new task is created in the project
2. Emit `task:updated` - when the task's fields are updated
3. Emit `task:deleted` - when the task is deleted
4. Emit `task:statusChanged` - when status changes (with `oldStatus`, `newStatus`, `updatedBy`)
5. All events emit to project room `project:{projectId}`
6. Integrate into TaskService - emit after successful DB operation

---

## Acceptance Criteria

- [ ] When creating a new task, the `task:created` event is emitted to the project room with complete task data
- [ ] When updating a task, the `task:updated` event is emitted with the `taskId` and `changes` object
- [ ] When deleting a task, the event `task:deleted` is emitted with `taskId`
- [ ] When changing status, event `task:statusChanged` is emitted with `{ taskId, oldStatus, newStatus, updatedBy }`
- [ ] Events only emit to the correct project room (do not leak to other projects)
- [ ] Events includes information about the user performing the action (`updatedBy`)
- [ ] Emit only occurs after DB operation is successful (do not emit if there is an error)
- [ ] Performance: emit does not block the response returned to the client
- [ ] Unit tests for all event emissions

---

## Technical Notes

### Event Payloads:
```typescript
// task:created
{
  task: TaskResponseDto,  // Full task object
  triggeredBy: { id: string, name: string }
}

// task:updated
{
  taskId: string,
  changes: Partial<TaskResponseDto>,  // Only changed fields
  triggeredBy: { id: string, name: string }
}

// task:deleted
{
  taskId: string,
  projectId: string,
  triggeredBy: { id: string, name: string }
}

// task:statusChanged
{
  taskId: string,
  oldStatus: TaskStatus,
  newStatus: TaskStatus,
  updatedBy: { id: string, name: string }
}
```

### Integration Pattern:
```typescript
// In TaskService
async createTask(dto: CreateTaskDto, user: User): Promise<Task> {
  const task = await this.taskRepository.save(newTask);
  
  // Emit realtime event (non-blocking)
  this.socketGateway.emitToProject(task.projectId, 'task:created', {
    task: this.mapToDto(task),
    triggeredBy: { id: user.id, name: user.name },
  });
  
  return task;
}
```

### Design Decisions:
- Use `SocketGateway` directly or create an intermediate `EventEmitterService`
- Recommend using NestJS `EventEmitter2` to decouple:
  ```typescript
  // TaskService emits internal event
  this.eventEmitter.emit('task.created', { task, user });
  
  // SocketGateway listens and broadcasts
  @OnEvent('task.created')
  handleTaskCreated(payload) {
    this.emitToProject(payload.task.projectId, 'task:created', payload);
  }
  ```
- This method helps separate business logic and realtime delivery

---

## API Endpoints

No new REST API endpoints - integration into existing Task APIs.

### WebSocket Events (Server -> Client):
| Event Name | Trigger | Payload |
|------------|---------|---------|
| `task:created` | POST /projects/:id/tasks | `{ task, triggeredBy }` |
| `task:updated` | PATCH /tasks/:id | `{ taskId, changes, triggeredBy }` |
| `task:deleted` | DELETE /tasks/:id | `{ taskId, projectId, triggeredBy }` |
| `task:statusChanged` | PATCH /tasks/:id (status field) | `{ taskId, oldStatus, newStatus, updatedBy }` |

---

## Database Changes

There are no database changes.

---

## Files to Create/Modify

### Create new:
- `backend/src/socket/events/task-events.listener.ts` - Event listener for task events
- `backend/src/socket/dto/task-event.dto.ts` - DTOs for task events

### Edit:
- `backend/src/tasks/tasks.service.ts` - Emit events after each DB operation
- `backend/src/socket/socket.gateway.ts` - Add event broadcast methods
- `backend/src/socket/socket.module.ts` - Import EventEmitterModule if used

---

## Testing Requirements

### Unit Tests:
- [ ] Test task:created event is emitted when creating a new task
- [ ] Test task:updated event is emitted when updating the task
- [ ] Test task:deleted event is emitted when deleting the task
- [ ] Test task:statusChanged event is emitted when status changes
- [ ] Test event payload contains correct data
- [ ] Test event emit to correct project room
- [ ] Test does not emit event when DB operation fails

### Integration Tests:
- [ ] Test end-to-end: client subscribes -> creates task via API -> client receives task:created event
- [ ] Test multiple clients receiving events in the same project room
