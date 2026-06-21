# TICKET-034: Implement Task Status Workflow Validation

| Field | Value |
|-------|-------|
| **Ticket ID** | TICKET-034 |
| **Title** | Implement Task Status Workflow Validation |
| **Phase** | Phase 2 - Core Task Features |
| **Module** | Task Management / Backend |
| **Priority** | High |
| **Estimated Effort** | 3 Story Points |
| **Dependencies** | TICKET-031 (Tasks Table Migration), TICKET-032 (Task CRUD APIs) |

---

## Description

Implement validation workflow for changing task status. The system needs to enforce transition rules - Members can only switch statuses in the specified order, while Admin/PM can skip steps (freely switch between any statuses).

Default workflow:
```
Backlog -> To Do -> In Progress -> Review -> Done
                                          ↓
                                   In Progress (reopen)
```

Create a separate `WorkflowService` for future extension (e.g. custom workflow per project).

---

## Acceptance Criteria

### Valid Transitions (for Member role)
- [ ] `backlog` -> `todo` [yes]
- [ ] `todo` -> `in_progress` [yes]
- [ ] `in_progress` -> `review` [yes]
- [ ] `review` -> `done` [yes]
- [ ] `done` -> `in_progress` [yes] (reopen)

### Invalid Transitions (for Member role)
- [ ] `backlog` -> `in_progress` [no] (skip step)
- [ ] `backlog` -> `done` [no] (skip step)
- [ ] `todo` -> `review` [no] (skip step)
- [ ] `done` -> `backlog` [no] (invalid reopen target)
- [ ] `review` -> `todo` [no] (backward invalid)

### Admin/PM Override
- [ ] Admin can switch from any status to any status
- [ ] PM can switch from any status to any status
- [ ] Member is restricted according to the workflow rules above

### Error Handling
- [ ] Returns 400 Bad Request when the transition is invalid
- [ ] Explicit Error message: `"Invalid status transition from '{current}' to '{target}'. Allowed transitions: [...]"`
- [ ] Returns the list of allowed transitions in the error response

---

## Technical Notes

### WorkflowService Design

```typescript
@Injectable()
export class WorkflowService {
  // Define valid transitions map
  private readonly transitions: Record<TaskStatus, TaskStatus[]> = {
    [TaskStatus.BACKLOG]: [TaskStatus.TODO],
    [TaskStatus.TODO]: [TaskStatus.IN_PROGRESS],
    [TaskStatus.IN_PROGRESS]: [TaskStatus.REVIEW],
    [TaskStatus.REVIEW]: [TaskStatus.DONE],
    [TaskStatus.DONE]: [TaskStatus.IN_PROGRESS], // reopen
  };

  validateTransition(
    currentStatus: TaskStatus,
    newStatus: TaskStatus,
    userRole: ProjectRole,
  ): void {
    // Admin/PM can skip workflow
    if (userRole === ProjectRole.PM || userRole === ProjectRole.ADMIN) {
      return;
    }

    const allowed = this.transitions[currentStatus] || [];
    if (!allowed.includes(newStatus)) {
      throw new BadRequestException(
        `Invalid status transition from '${currentStatus}' to '${newStatus}'. ` +
        `Allowed transitions: [${allowed.join(', ')}]`
      );
    }
  }

  getAllowedTransitions(currentStatus: TaskStatus, userRole: ProjectRole): TaskStatus[] {
    if (userRole === ProjectRole.PM || userRole === ProjectRole.ADMIN) {
      return Object.values(TaskStatus);
    }
    return this.transitions[currentStatus] || [];
  }
}
```

- **Integration**: Call `WorkflowService.validateTransition()` in `TaskService.update()` when detecting status change
- **API Enhancement**: Endpoint GET `/tasks/:id` should include `allowedTransitions` array in response based on current user role
- **Future**: Can be expanded into custom workflow per project (save transition rules in DB)

---

## Files to Create/Modify

### Create:
- `backend/src/modules/tasks/services/workflow.service.ts`
- `backend/src/modules/tasks/constants/task-status.enum.ts` (if not already there)

### Modify:
- `backend/src/modules/tasks/task.service.ts` - inject WorkflowService, call validate when updating status
- `backend/src/modules/tasks/task.module.ts` - register WorkflowService

---

## Testing Requirements

- [ ] Unit tests for `WorkflowService`:
- Test all valid transitions (5 cases)
- Test all invalid transitions (at least 5 cases)
  - Test Admin/PM bypass workflow
- Test `getAllowedTransitions()` returns true for each status/role combination
- [ ] Integration test: PATCH task status via API with Member role -> blocked if invalid
- [ ] Integration test: PATCH task status via API with PM role -> always success
- [ ] Edge case: same status (backlog -> backlog) - should it be allowed or not? (recommendation: allow, no-op)
