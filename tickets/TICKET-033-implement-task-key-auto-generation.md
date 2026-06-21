# TICKET-033: Implement Task Key Auto-Generation

| Field | Value |
|-------|-------|
| **Ticket ID** | TICKET-033 |
| **Title** | Implement Task Key Auto-Generation |
| **Phase** | Phase 2 - Core Task Features |
| **Module** | Task Management / Backend |
| **Priority** | High |
| **Estimated Effort** | 2 Story Points |
| **Dependencies** | TICKET-031 (Tasks Table Migration), TICKET-007 (Projects Table Migration) |

---

## Description

Implement a mechanism to automatically generate task keys in the format `PROJECT_KEY-NUMBER` (for example: PROJ-1, PROJ-42, DEV-100). Each project has its own counter, the counter increases each time a new task is created.

The most important requirement is **thread-safety**: when multiple users create tasks at the same time in the same project, there cannot be two tasks with the same key. Need to use DB transaction or atomic update to ensure.

---

## Acceptance Criteria

- [ ] Each project has a counter (`task_counter` column in table `projects`)
- [ ] When creating a task, the counter is automatically increased by 1 and task key = `PROJECT_KEY-COUNTER`
- [ ] Task key is unique across the system (unique constraint on `tasks.key`)
- [ ] Thread-safe: 10 requests create tasks at the same time without duplicate keys
- [ ] Counter only increases, never decreases (even when the task is deleted)
- [ ] Task keys cannot be edited by users
- [ ] Format key is always correct: `[A-Z]+-[0-9]+` (eg: PROJ-1, no PROJ-01)

---

## Technical Notes

### Approach: Atomic UPDATE + RETURNING

Use atomic SQL update on `projects.task_counter` in transaction:

```typescript
async generateTaskKey(projectId: string): Promise<string> {
  return this.dataSource.transaction(async (manager) => {
    // Atomic increment + get new value
    const result = await manager.query(
      `UPDATE projects 
       SET task_counter = task_counter + 1 
       WHERE id = $1 
       RETURNING key, task_counter`,
      [projectId]
    );
    
    const { key, task_counter } = result[0];
    return `${key}-${task_counter}`;
  });
}
```

### Alternative: SELECT FOR UPDATE
```typescript
// Pessimistic locking approach
const project = await manager.findOne(Project, {
  where: { id: projectId },
  lock: { mode: 'pessimistic_write' },
});
project.taskCounter += 1;
await manager.save(project);
return `${project.key}-${project.taskCounter}`;
```

- **Recommend**: Use the `UPDATE + RETURNING` approach because it is more atomic and has less locking
- **New Column**: Add `task_counter` (INTEGER DEFAULT 0) to `projects` table
- **Create separate migration** for adding column `task_counter`

---

## Database Changes

### Modify Table: `projects`
```sql
ALTER TABLE projects ADD COLUMN task_counter INTEGER NOT NULL DEFAULT 0;
```

---

## Files to Create/Modify

### Create:
- `backend/src/modules/tasks/services/task-key.service.ts`
- `backend/src/database/migrations/XXXXXX-AddTaskCounterToProjects.ts`

### Modify:
- `backend/src/modules/projects/entities/project.entity.ts` - add `taskCounter` column
- `backend/src/modules/tasks/task.service.ts` - use `TaskKeyService` when creating tasks

---

## Testing Requirements

- [ ] Unit test: generate correct key format `PROJECT_KEY-NUMBER`
- [ ] Unit test: counters increase in correct order (1, 2, 3...)
- [ ] Integration test: concurrent task creation (10 concurrent tasks) no duplicates
- [ ] Test: counter does not reset when task is deleted
- [ ] Test: migration adding `task_counter` column runs correctly
- [ ] Test: new project has `task_counter = 0`
