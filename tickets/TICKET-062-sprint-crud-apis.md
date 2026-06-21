# TICKET-062: Implement Sprint CRUD APIs

| Field              | Value                                      |
|--------------------|--------------------------------------------|
| **Ticket ID**      | TICKET-062                                 |
| **Phase**          | Phase 5 - Jira-like Features               |
| **Module**         | Backend / Sprints                          |
| **Priority**       | High                                       |
| **Estimated Effort** | 3 Story Points                           |
| **Dependencies**   | TICKET-061 (Sprints Table Migration)       |

---

## Description

Implement CRUD APIs for Sprint management. PMs and Admins can create, view lists, and update sprint details (name, goal, dates) in a project.

### Main mission:
1. `POST /projects/:id/sprints` - Create a new sprint (PM/Admin only)
   - Default status: 'planning'
   - Validate `end_date > start_date`
- Validate project exists and user has permissions
2. `GET /projects/:id/sprints` - List of sprints (sorted by status then start_date)
3. `PATCH /sprints/:id` - Update sprint details (name, goal, dates)
4. Create SprintModule, SprintService, SprintController
5. Implement validation and permission checks

---

## Acceptance Criteria

- [ ] `POST /projects/:id/sprints` creates a new sprint with status 'planning'
- [ ] Only PM and Admin have the right to create sprints
- [ ] Validation: `end_date` must be greater than `start_date` -> 400 if violated
- [ ] Validation: sprint name cannot be empty
- [ ] `GET /projects/:id/sprints` returns sorted list: active -> planning -> completed, then by start_date
- [ ] Sprint list includes task count for each sprint
- [ ] `PATCH /sprints/:id` updates name, goal, start_date, end_date
- [ ] Do not allow updating dates for sprints that are active or completed
- [ ] 404 when sprint/project does not exist
- [ ] 403 when user does not have permission
- [ ] Full Swagger documentation

---

## Technical Notes

### Controller:
```typescript
@Controller()
@UseGuards(JwtAuthGuard)
@ApiTags('Sprints')
export class SprintController {
  constructor(private readonly sprintService: SprintService) {}

  @Post('projects/:id/sprints')
  @Roles(ProjectRole.PM, SystemRole.ADMIN)
  @ApiOperation({ summary: 'Create a new sprint' })
  async createSprint(
    @Param('id') projectId: string,
    @Body() dto: CreateSprintDto,
    @CurrentUser() user: User,
  ): Promise<SprintResponseDto> {
    return this.sprintService.create(projectId, dto, user);
  }

  @Get('projects/:id/sprints')
  @ApiOperation({ summary: 'List project sprints' })
  async listSprints(
    @Param('id') projectId: string,
    @CurrentUser() user: User,
  ): Promise<SprintResponseDto[]> {
    return this.sprintService.findByProject(projectId);
  }

  @Patch('sprints/:id')
  @Roles(ProjectRole.PM, SystemRole.ADMIN)
  @ApiOperation({ summary: 'Update sprint details' })
  async updateSprint(
    @Param('id') id: string,
    @Body() dto: UpdateSprintDto,
    @CurrentUser() user: User,
  ): Promise<SprintResponseDto> {
    return this.sprintService.update(id, dto, user);
  }
}
```

### DTOs:
```typescript
export class CreateSprintDto {
  @IsString()
  @IsNotEmpty()
  name: string;

  @IsOptional()
  @IsString()
  goal?: string;

  @IsDateString()
  start_date: string;

  @IsDateString()
  end_date: string;
}

export class SprintResponseDto {
  id: string;
  name: string;
  goal: string;
  status: SprintStatus;
  startDate: Date;
  endDate: Date;
  taskCount: number;
  completedTaskCount: number;
  createdAt: Date;
}
```

### Sorting Logic:
```typescript
// Custom sort: active first, then planning, then completed
const statusOrder = { active: 0, planning: 1, completed: 2 };

sprints.sort((a, b) => {
  const statusDiff = statusOrder[a.status] - statusOrder[b.status];
  if (statusDiff !== 0) return statusDiff;
  return new Date(a.start_date).getTime() - new Date(b.start_date).getTime();
});
```

---

## API Endpoints

| Method | Endpoint | Description | Auth | Permission |
|--------|----------|-------------|------|------------|
| POST | `/projects/:id/sprints` | Create sprint | JWT | PM, Admin |
| GET | `/projects/:id/sprints` | List sprints | JWT | Any member |
| PATCH | `/sprints/:id` | Update sprint | JWT | PM, Admin |

### Request Body (POST /projects/:id/sprints):
```json
{
  "name": "Sprint 1",
  "goal": "Complete user authentication",
  "start_date": "2026-07-01",
  "end_date": "2026-07-14"
}
```

---

## Database Changes

No new schema changes (using table from TICKET-061).

---

## Files to Create/Modify

### Create new:
- `backend/src/sprints/sprints.module.ts` - SprintModule
- `backend/src/sprints/sprints.service.ts` - SprintService
- `backend/src/sprints/sprints.controller.ts` - SprintController
- `backend/src/sprints/dto/create-sprint.dto.ts` - CreateSprintDto
- `backend/src/sprints/dto/update-sprint.dto.ts` - UpdateSprintDto
- `backend/src/sprints/dto/sprint-response.dto.ts` - SprintResponseDto
- `backend/src/sprints/sprints.service.spec.ts` - Unit tests
- `backend/src/sprints/sprints.controller.spec.ts` - Controller tests

### Edit:
- `backend/src/app.module.ts` - Import SprintModule

---

## Testing Requirements

### Unit Tests:
- [ ] Test create sprint succeeded
- [ ] Test create sprint validation: end_date > start_date
- [ ] Test create sprint validation: name required
- [ ] Test create sprint permission: PM/Admin only
- [ ] Test list sprints sorted by status then start_date
- [ ] Test list sprints including task count
- [ ] Test update sprint successful
- [ ] Test update sprint: do not allow updating dates when active/completed
- [ ] Test 404 for invalid project/sprint id

### E2E Tests:
- [ ] Test full CRUD flow: create -> list -> update -> verify
