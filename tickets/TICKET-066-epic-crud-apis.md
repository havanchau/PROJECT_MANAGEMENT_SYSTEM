# TICKET-066: Implement Epic CRUD APIs

| Field              | Value                                      |
|--------------------|--------------------------------------------|
| **Ticket ID**      | TICKET-066                                 |
| **Phase**          | Phase 5 - Jira-like Features               |
| **Module**         | Backend / Epics                            |
| **Priority**       | Medium                                     |
| **Estimated Effort** | 3 Story Points                           |
| **Dependencies**   | TICKET-065 (Epics Table Migration)         |

---

## Description

Implement CRUD APIs for Epic management. Epics allows you to group multiple related tasks into one large feature and track overall progress.

### Main mission:
1. `POST /projects/:id/epics` - Create a new epic
2. `GET /projects/:id/epics` - List epics with task counts and progress
3. `PATCH /epics/:id` - Update epic (title, description, status)
4. `DELETE /epics/:id` - Delete epic (unlink tasks, do not delete tasks)
5. Include progress calculation: `{ totalTasks, completedTasks, percentage }`
6. Create EpicModule, EpicService, EpicController

---

## Acceptance Criteria

- [ ] `POST /projects/:id/epics` creates a new epic with default status 'open'
- [ ] Epic name (title) cannot be empty
- [ ] `GET /projects/:id/epics` returns a list of epics with progress info
- [ ] Each epic includes: `totalTasks`, `completedTasks`, `percentage`
- [ ] `PATCH /epics/:id` updates title, description, status
- [ ] `DELETE /epics/:id` deletes epics but does NOT delete tasks (set tasks.epic_id = null)
- [ ] Progress percentage = (completedTasks / totalTasks) * 100, rounded to 1 decimal
- [ ] 404 when epic/project does not exist
- [ ] Permission check: user must be a member of the project
- [ ] Full Swagger documentation

---

## Technical Notes

### Controller:
```typescript
@Controller()
@UseGuards(JwtAuthGuard)
@ApiTags('Epics')
export class EpicController {
  @Post('projects/:id/epics')
  async createEpic(
    @Param('id') projectId: string,
    @Body() dto: CreateEpicDto,
    @CurrentUser() user: User,
  ): Promise<EpicResponseDto> {}

  @Get('projects/:id/epics')
  async listEpics(
    @Param('id') projectId: string,
  ): Promise<EpicResponseDto[]> {}

  @Patch('epics/:id')
  async updateEpic(
    @Param('id') id: string,
    @Body() dto: UpdateEpicDto,
  ): Promise<EpicResponseDto> {}

  @Delete('epics/:id')
  async deleteEpic(@Param('id') id: string): Promise<void> {}
}
```

### Progress Calculation:
```typescript
async getEpicWithProgress(epicId: string): Promise<EpicResponseDto> {
  const epic = await this.epicRepo.findOne({
    where: { id: epicId },
    relations: ['tasks'],
  });

  const totalTasks = epic.tasks.length;
  const completedTasks = epic.tasks.filter(t => t.status === 'done').length;
  const percentage = totalTasks > 0 
    ? Math.round((completedTasks / totalTasks) * 1000) / 10 
    : 0;

  return {
    ...epic,
    progress: { totalTasks, completedTasks, percentage },
  };
}
```

### Delete Epic - Unlink Tasks:
```typescript
async deleteEpic(epicId: string): Promise<void> {
  // Unlink tasks first
  await this.taskRepo.update(
    { epic_id: epicId },
    { epic_id: null },
  );
  
  // Then delete epic
  await this.epicRepo.delete(epicId);
}
```

### Response DTO:
```typescript
export class EpicResponseDto {
  id: string;
  title: string;
  description: string;
  status: EpicStatus;
  progress: {
    totalTasks: number;
    completedTasks: number;
    percentage: number;
  };
  createdAt: Date;
  updatedAt: Date;
}
```

---

## API Endpoints

| Method | Endpoint | Description | Auth |
|--------|----------|-------------|------|
| POST | `/projects/:id/epics` | Create epic | JWT Required |
| GET | `/projects/:id/epics` | List epics with progress | JWT Required |
| PATCH | `/epics/:id` | Update epic | JWT Required |
| DELETE | `/epics/:id` | Delete epic (unlink tasks) | JWT Required |

### Request Body (POST /projects/:id/epics):
```json
{
  "title": "User Authentication",
  "description": "Complete authentication module including OAuth"
}
```

### Response (GET /projects/:id/epics):
```json
[
  {
    "id": "uuid",
    "title": "User Authentication",
    "description": "...",
    "status": "in_progress",
    "progress": {
      "totalTasks": 10,
      "completedTasks": 7,
      "percentage": 70.0
    },
    "createdAt": "2026-07-01T00:00:00Z",
    "updatedAt": "2026-07-05T00:00:00Z"
  }
]
```

---

## Database Changes

No new schema changes (using table from TICKET-065).

---

## Files to Create/Modify

### Create new:
- `backend/src/epics/epics.module.ts` - EpicModule
- `backend/src/epics/epics.service.ts` - EpicService
- `backend/src/epics/epics.controller.ts` - EpicController
- `backend/src/epics/dto/create-epic.dto.ts` - CreateEpicDto
- `backend/src/epics/dto/update-epic.dto.ts` - UpdateEpicDto
- `backend/src/epics/dto/epic-response.dto.ts` - EpicResponseDto
- `backend/src/epics/epics.service.spec.ts` - Unit tests
- `backend/src/epics/epics.controller.spec.ts` - Controller tests

### Edit:
- `backend/src/app.module.ts` - Import EpicModule

---

## Testing Requirements

### Unit Tests:
- [ ] Test create epic successfully
- [ ] Test create epic validation: title required
- [ ] Test list epics with progress calculation
- [ ] Test progress = 0% when no tasks
- [ ] Test progress = 100% when all tasks done
- [ ] Test progress calculation accuracy
- [ ] Epic update test successful
- [ ] Test delete epic: tasks are not deleted, epic_id set null
- [ ] Test 404 for invalid epic/project id

### E2E Tests:
- [ ] Test full flow: create epic -> link tasks -> check progress -> delete epic -> tasks still exist
