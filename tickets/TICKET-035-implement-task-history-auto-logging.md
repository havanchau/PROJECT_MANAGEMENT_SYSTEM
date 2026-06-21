# TICKET-035: Implement Task History Auto-Logging

| Field | Value |
|-------|-------|
| **Ticket ID** | TICKET-035 |
| **Title** | Implement Task History Auto-Logging |
| **Phase** | Phase 2 - Core Task Features |
| **Module** | Task Management / Backend |
| **Priority** | High |
| **Estimated Effort** | 3 Story Points |
| **Dependencies** | TICKET-031 (Tasks Table Migration), TICKET-032 (Task CRUD APIs) |

---

## Description

Implement a mechanism to automatically record the task's change history. Every time a task is updated via the PATCH API, the system needs to compare the old and new values ​​of the tracked fields, and save it to the `task_histories` table.

This is an important feature for the audit trail and helps the team keep track of who changed what and when. History data will be displayed in the activity timeline on the task detail page.

### Fields to track:
- `status` - Task status
- `priority` - Priority level
- `assignee_id` - Assigned person
- `sprint_id` - Sprint
- `epic_id` - Epic
- `title` - Title
- `description` - Description
- `start_date` - Start date
- `due_date` - Due date

---

## Acceptance Criteria

- [ ] When PATCH task changes `status`, create history entry with `field_name='status'`, `old_value='backlog'`, `new_value='todo'`
- [ ] When PATCH task changes `assignee_id`, save user name (not UUID) in old_value/new_value for readability
- [ ] When the PATCH task changes multiple fields at the same time, multiple history entries are created (1 entry per field)
- [ ] When the field does not change (old value = new), do not create a history entry
- [ ] `updated_by` is properly set = current user ID
- [ ] Timestamp `created_at` is recorded correctly
- [ ] `old_value` and `new_value` are strings (convert UUID, enum, date to readable string)
- [ ] GET /tasks/:id/history returns a list of history entries, sorted by created_at DESC
- [ ] History entries include user info (name, avatar) of `updated_by`
- [ ] Pagination for history API (default limit 50)

---

## Technical Notes

### Implementation Pattern: Service-level Diff

```typescript
@Injectable()
export class TaskHistoryService {
  private readonly trackedFields = [
    'status', 'priority', 'assignee_id', 'sprint_id', 
    'epic_id', 'title', 'description', 'start_date', 'due_date'
  ];

  async logChanges(
task: Task, // tasks BEFORE update
    updateDto: UpdateTaskDto,
    userId: string,
    manager: EntityManager,
  ): Promise<void> {
    const entries: Partial<TaskHistory>[] = [];

    for (const field of this.trackedFields) {
      if (updateDto[field] !== undefined && updateDto[field] !== task[field]) {
        entries.push({
          taskId: task.id,
          fieldName: field,
          oldValue: await this.formatValue(field, task[field]),
          newValue: await this.formatValue(field, updateDto[field]),
          updatedBy: userId,
        });
      }
    }

    if (entries.length > 0) {
      await manager.save(TaskHistory, entries);
    }
  }

  private async formatValue(field: string, value: any): Promise<string> {
    if (value === null || value === undefined) return null;
    
    // For FK fields, resolve to readable names
    if (field === 'assignee_id') {
      const user = await this.userRepo.findOne({ where: { id: value } });
      return user?.name || value;
    }
    
    return String(value);
  }
}
```

- **Timing**: Call `logChanges()` BEFORE saving the update task, to get the correct old values
- **Transaction**: History logging should be in the same transaction as the update task
- **Performance**: Batch insert history entries (1 query for multiple entries)
- **Format**: Convert UUID to human-readable name for assignee, sprint, epic

---

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/tasks/:id/history` | Task change history list |

### GET /tasks/:id/history Response
```json
{
  "data": [
    {
      "id": "uuid",
      "fieldName": "status",
      "oldValue": "backlog",
      "newValue": "todo",
      "updatedBy": {
        "id": "uuid",
        "name": "John Doe",
        "avatar": "https://..."
      },
      "createdAt": "2024-01-15T10:30:00Z"
    }
  ],
  "meta": {
    "total": 25,
    "page": 1,
    "limit": 50
  }
}
```

---

## Files to Create/Modify

### Create:
- `backend/src/modules/tasks/services/task-history.service.ts`
- `backend/src/modules/tasks/dto/task-history-response.dto.ts`

### Modify:
- `backend/src/modules/tasks/task.service.ts` - inject TaskHistoryService, call logChanges in update method
- `backend/src/modules/tasks/task.controller.ts` - add GET /tasks/:id/history endpoint
- `backend/src/modules/tasks/task.module.ts` - register TaskHistoryService

---

## Testing Requirements

- [ ] Unit test: change 1 field -> create 1 history entry
- [ ] Unit test: change 3 fields -> create 3 history entries
- [ ] Unit test: do not change fields -> do not create entries
- [ ] Unit test: value formatting (UUID -> name)
- [ ] Unit test: null -> value and value -> null
- [ ] E2E test: PATCH task -> GET history -> verify entries
- [ ] E2E test: history pagination
- [ ] E2E test: history sorted by created_at DESC
