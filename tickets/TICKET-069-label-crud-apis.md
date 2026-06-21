# TICKET-069: Implement Label CRUD APIs

| Field              | Value                                      |
|--------------------|--------------------------------------------|
| **Ticket ID**      | TICKET-069                                 |
| **Phase**          | Phase 5 - Jira-like Features               |
| **Module**         | Backend / Labels                           |
| **Priority**       | Medium                                     |
| **Estimated Effort** | 3 Story Points                           |
| **Dependencies**   | TICKET-068 (Labels Table Migration)        |

---

## Description

Implement CRUD APIs for Label management. Labels allow categorizing tasks with colored tags - each project has its own set of labels.

### Main mission:
1. `POST /projects/:id/labels` - Create a new label (name + hex color)
2. `GET /projects/:id/labels` - List labels for project
3. `PATCH /labels/:id` - Update label (name, color)
4. `DELETE /labels/:id` - Delete label (auto-remove from tasks via CASCADE)
5. Assign/remove labels on tasks via `PATCH /tasks/:id` with labels array
6. Create LabelModule, LabelService, LabelController

---

## Acceptance Criteria

- [ ] `POST /projects/:id/labels` creates a new label with name and hex color
- [ ] Color validation: must be valid hex color format (#RRGGBB or #RGB)
- [ ] Name validation: cannot be empty, max 100 chars
- [ ] Unique constraint: does not allow creating labels with the same name in the same project
- [ ] `GET /projects/:id/labels` returns all labels sorted by name
- [ ] `PATCH /labels/:id` updates name and/or color
- [ ] `DELETE /labels/:id` deletes labels and auto-removes from all tasks
- [ ] Task API (`PATCH /tasks/:id`) supports updating labels: `{ labels: [labelId1, labelId2] }`
- [ ] Task response includes labels array
- [ ] Permission: project members can view, PM/Admin can create/edit/delete
- [ ] Include task count for each label in the response list

---

## Technical Notes

### Controller:
```typescript
@Controller()
@UseGuards(JwtAuthGuard)
@ApiTags('Labels')
export class LabelController {
  @Post('projects/:id/labels')
  async createLabel(
    @Param('id') projectId: string,
    @Body() dto: CreateLabelDto,
  ): Promise<LabelResponseDto> {}

  @Get('projects/:id/labels')
  async listLabels(
    @Param('id') projectId: string,
  ): Promise<LabelResponseDto[]> {}

  @Patch('labels/:id')
  async updateLabel(
    @Param('id') id: string,
    @Body() dto: UpdateLabelDto,
  ): Promise<LabelResponseDto> {}

  @Delete('labels/:id')
  async deleteLabel(@Param('id') id: string): Promise<void> {}
}
```

### DTOs:
```typescript
export class CreateLabelDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name: string;

  @IsString()
  @Matches(/^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/, {
    message: 'color must be a valid hex color (e.g., #FF5733)',
  })
  color: string;
}

export class LabelResponseDto {
  id: string;
  name: string;
  color: string;
  taskCount: number;
}
```

### Task Labels Update:
```typescript
// In TaskService.updateTask
async updateTask(taskId: string, dto: UpdateTaskDto): Promise<Task> {
  const task = await this.taskRepo.findOne({
    where: { id: taskId },
    relations: ['labels'],
  });

  if (dto.labels !== undefined) {
    const labels = await this.labelRepo.findByIds(dto.labels);
    task.labels = labels;
  }

  // ... other updates ...
  return this.taskRepo.save(task);
}
```

### Label Count Query:
```typescript
async findByProject(projectId: string): Promise<LabelResponseDto[]> {
  const labels = await this.labelRepo
    .createQueryBuilder('label')
    .leftJoin('label.tasks', 'task')
    .addSelect('COUNT(task.id)', 'taskCount')
    .where('label.project_id = :projectId', { projectId })
    .groupBy('label.id')
    .orderBy('label.name', 'ASC')
    .getRawAndEntities();

  return labels.entities.map((label, i) => ({
    ...label,
    taskCount: parseInt(labels.raw[i].taskCount) || 0,
  }));
}
```

---

## API Endpoints

| Method | Endpoint | Description | Auth |
|--------|----------|-------------|------|
| POST | `/projects/:id/labels` | Create label | JWT, PM/Admin |
| GET | `/projects/:id/labels` | List project labels | JWT, Any member |
| PATCH | `/labels/:id` | Update label | JWT, PM/Admin |
| DELETE | `/labels/:id` | Delete label | JWT, PM/Admin |

### Request Body (POST /projects/:id/labels):
```json
{
  "name": "Bug",
  "color": "#FF0000"
}
```

### Response (GET /projects/:id/labels):
```json
[
  { "id": "uuid", "name": "Bug", "color": "#FF0000", "taskCount": 5 },
  { "id": "uuid", "name": "Feature", "color": "#00FF00", "taskCount": 12 },
  { "id": "uuid", "name": "Enhancement", "color": "#0000FF", "taskCount": 3 }
]
```

---

## Database Changes

No new schema changes (using tables from TICKET-068).

---

## Files to Create/Modify

### Create new:
- `backend/src/labels/labels.module.ts` - LabelModule
- `backend/src/labels/labels.service.ts` - LabelService
- `backend/src/labels/labels.controller.ts` - LabelController
- `backend/src/labels/dto/create-label.dto.ts` - CreateLabelDto
- `backend/src/labels/dto/update-label.dto.ts` - UpdateLabelDto
- `backend/src/labels/dto/label-response.dto.ts` - LabelResponseDto
- `backend/src/labels/labels.service.spec.ts` - Unit tests
- `backend/src/labels/labels.controller.spec.ts` - Controller tests

### Edit:
- `backend/src/app.module.ts` - Import LabelModule
- `backend/src/tasks/tasks.service.ts` - Update task update logic to handle labels
- `backend/src/tasks/dto/update-task.dto.ts` - Add `labels?: string[]` field
- `backend/src/tasks/dto/task-response.dto.ts` - Include labels in response

---

## Testing Requirements

### Unit Tests:
- [ ] Test create label successfully
- [ ] Test create label: hex color validation
- [ ] Test create label: unique name per project
- [ ] Test list labels sorted by name
- [ ] Test list labels including taskCount
- [ ] Test update label
- [ ] Test delete label: auto-remove from tasks
- [ ] Test assign labels to task via PATCH /tasks/:id
- [ ] Test remove labels from task
- [ ] Test task response includes labels

### E2E Tests:
- [ ] Test full flow: create labels -> assign to tasks -> filter tasks by label
