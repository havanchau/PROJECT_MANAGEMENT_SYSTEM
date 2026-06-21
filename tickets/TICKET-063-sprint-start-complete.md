# TICKET-063: Implement Sprint Start & Complete

| Field              | Value                                      |
|--------------------|--------------------------------------------|
| **Ticket ID**      | TICKET-063                                 |
| **Phase**          | Phase 5 - Jira-like Features               |
| **Module**         | Backend / Sprints                          |
| **Priority**       | High                                       |
| **Estimated Effort** | 5 Story Points                           |
| **Dependencies**   | TICKET-062 (Sprint CRUD APIs)              |

---

## Description

Implement sprint lifecycle management: start sprint and complete sprint. Business rules include: only 1 active sprint per project, sprint must have tasks before starting, and when completed must handle incomplete tasks.

### Main mission:
1. `POST /sprints/:id/start` - Start the sprint
- Only 1 active sprint per project at a time
- Sprint must be in 'planning' status to start
- Sprint must have at least 1 task
   - Move status sang 'active'
2. `POST /sprints/:id/complete` - Complete the sprint
- Sprint must be in 'active' status to be completed
   - Move status sang 'completed'
- Option to handle incomplete tasks:
     - Move to backlog (`sprint_id = null`)
- Move to next sprint (specify target sprint ID)
   - Return summary: `{ completedTasks, incompleteTasks, movedTo }`

---

## Acceptance Criteria

- [ ] `POST /sprints/:id/start` changes sprint status to 'active'
- [ ] Do not allow start if there is already another active sprint in the same project -> 400 error
- [ ] Do not start sprint if sprint status is not 'planning' -> 400 error
- [ ] Do not start sprint if there are no tasks -> 400 error
- [ ] Only PM/Admin has the right to start sprint
- [ ] `POST /sprints/:id/complete` changes sprint status to 'completed'
- [ ] Do not allow complete sprint if status is not 'active' -> 400 error
- [ ] Request body for complete: `{ moveIncompleteTo: 'backlog' | 'sprint', targetSprintId?: string }`
- [ ] When `moveIncompleteTo = 'backlog'`: set `sprint_id = null` for incomplete tasks
- [ ] When `moveIncompleteTo = 'sprint'`: move incomplete tasks sang target sprint
- [ ] Response summary: `{ completedTasks: number, incompleteTasks: number, movedTo: string }`
- [ ] Incomplete tasks = tasks with status != 'done'
- [ ] Only PM/Admin has the right to complete the sprint

---

## Technical Notes

### Sprint Start Logic:
```typescript
async startSprint(sprintId: string, user: User): Promise<SprintResponseDto> {
  const sprint = await this.sprintRepo.findOne({ 
    where: { id: sprintId },
    relations: ['project', 'tasks'],
  });

  if (!sprint) throw new NotFoundException('Sprint not found');
  if (sprint.status !== SprintStatus.PLANNING) {
    throw new BadRequestException('Only planning sprints can be started');
  }

  // Check no active sprint in project
  const activeSprint = await this.sprintRepo.findOne({
    where: { project_id: sprint.project_id, status: SprintStatus.ACTIVE },
  });
  if (activeSprint) {
    throw new BadRequestException(`Sprint "${activeSprint.name}" is already active`);
  }

  // Check has tasks
  const taskCount = await this.taskRepo.count({ where: { sprint_id: sprintId } });
  if (taskCount === 0) {
    throw new BadRequestException('Sprint must have at least one task to start');
  }

  sprint.status = SprintStatus.ACTIVE;
  return this.sprintRepo.save(sprint);
}
```

### Sprint Complete Logic:
```typescript
async completeSprint(
  sprintId: string,
  dto: CompleteSprintDto,
  user: User,
): Promise<SprintCompletionSummary> {
  const sprint = await this.sprintRepo.findOne({ where: { id: sprintId } });
  
  if (sprint.status !== SprintStatus.ACTIVE) {
    throw new BadRequestException('Only active sprints can be completed');
  }

  // Get task stats
  const completedTasks = await this.taskRepo.count({
    where: { sprint_id: sprintId, status: 'done' },
  });
  const incompleteTasks = await this.taskRepo.find({
    where: { sprint_id: sprintId, status: Not('done') },
  });

  // Move incomplete tasks
  if (incompleteTasks.length > 0) {
    if (dto.moveIncompleteTo === 'backlog') {
      await this.taskRepo.update(
        { sprint_id: sprintId, status: Not('done') },
        { sprint_id: null },
      );
    } else if (dto.moveIncompleteTo === 'sprint' && dto.targetSprintId) {
      await this.taskRepo.update(
        { sprint_id: sprintId, status: Not('done') },
        { sprint_id: dto.targetSprintId },
      );
    }
  }

  sprint.status = SprintStatus.COMPLETED;
  await this.sprintRepo.save(sprint);

  return {
    completedTasks,
    incompleteTasks: incompleteTasks.length,
    movedTo: dto.moveIncompleteTo === 'backlog' 
      ? 'Backlog' 
      : `Sprint: ${dto.targetSprintId}`,
  };
}
```

### Complete Sprint DTO:
```typescript
export class CompleteSprintDto {
  @IsEnum(['backlog', 'sprint'])
  moveIncompleteTo: 'backlog' | 'sprint';

  @IsOptional()
  @IsUUID()
  targetSprintId?: string;
}
```

---

## API Endpoints

| Method | Endpoint | Description | Auth | Permission |
|--------|----------|-------------|------|------------|
| POST | `/sprints/:id/start` | Start sprint | JWT | PM, Admin |
| POST | `/sprints/:id/complete` | Complete sprint | JWT | PM, Admin |

### Request Body (POST /sprints/:id/complete):
```json
{
  "moveIncompleteTo": "backlog"
}
```
or:
```json
{
  "moveIncompleteTo": "sprint",
  "targetSprintId": "uuid-of-next-sprint"
}
```

### Response (POST /sprints/:id/complete):
```json
{
  "completedTasks": 8,
  "incompleteTasks": 3,
  "movedTo": "Backlog"
}
```

---

## Database Changes

There are no schema changes. Operations:
- UPDATE `sprints.status` (planning -> active, active -> completed)
- UPDATE `tasks.sprint_id` (move incomplete tasks)

---

## Files to Create/Modify

### Create new:
- `backend/src/sprints/dto/complete-sprint.dto.ts` - CompleteSprintDto
- `backend/src/sprints/dto/sprint-completion-summary.dto.ts` - Summary response DTO

### Edit:
- `backend/src/sprints/sprints.service.ts` - Add startSprint, completeSprint methods
- `backend/src/sprints/sprints.controller.ts` - Add start/complete endpoints

---

## Testing Requirements

### Unit Tests:
- [ ] Test start sprint successfully
- [ ] Test start sprint failed: already active sprint -> 400
- [ ] Test start sprint failed: sprint not in planning -> 400
- [ ] Test start sprint failed: sprint has no tasks -> 400
- [ ] Test completed sprint successfully
- [ ] Test complete sprint failed: sprint not active -> 400
- [ ] Test moveIncompleteTo = 'backlog': tasks.sprint_id set null
- [ ] Test moveIncompleteTo = 'sprint': tasks moved to target sprint
- [ ] Test completion summary returns correct counts
- [ ] Test permission: PM/Admin only

### E2E Tests:
- [ ] Test full lifecycle: create -> add tasks -> start -> complete -> verify task movements
