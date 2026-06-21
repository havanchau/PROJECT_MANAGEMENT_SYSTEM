# TICKET-047: Backend - Board Data API Optimization

## General information

| Field | Value |
|-------|-------|
| **Ticket ID** | TICKET-047 |
| **Title** | Backend - Board Data API Optimization |
| **Phase** | Phase 3 - Kanban Board |
| **Module** | Backend / Board |
| **Priority** | High |
| **Estimated Effort** | 3 SP |
| **Dependencies** | TICKET-032 |

---

## Describe

Create an optimized API endpoint for the board view, returning tasks grouped by status with only the fields needed for card display. This endpoint reduces data transfer compared to a regular task list endpoint by:
1. Returns only the fields needed for the card display
2. Group tasks according to available status
3. Support server-side filters

---

## Acceptance Criteria

- [ ] Endpoint `GET /projects/:projectId/board` returns tasks grouped by status
- [ ] Response only contains fields needed for the card: `id`, `key`, `title`, `status`, `priority`, `assignee` (id, name, avatar), `labels` (id, name, color), `due_date`
- [ ] Support filter query params: `assignee`, `priority`, `label`, `sprint_id`, `search`
- [ ] Response time < 200ms for projects with < 500 tasks
- [ ] Permission check: only project members can access
- [ ] Returns the total number of tasks and the number of tasks per status

---

## API Endpoint

### `GET /projects/:projectId/board`

**Query Parameters:**
| Param | Type | Description |
|-------|------|-------------|
| `assignee` | UUID (multiple) | Filter by assignee IDs |
| `priority` | string (multiple) | Filter by priority levels |
| `label` | UUID (multiple) | Filter by label IDs |
| `sprint_id` | UUID | Filter by sprint |
| `search` | string | Search by task title |

**Response:**
```json
{
  "statusCode": 200,
  "data": {
    "projectId": "uuid",
    "totalTasks": 42,
    "columns": {
      "backlog": {
        "count": 10,
        "tasks": [
          {
            "id": "uuid",
            "key": "PROJ-1",
            "title": "Implement login page",
            "status": "backlog",
            "priority": "high",
            "dueDate": "2024-03-15",
            "isOverdue": false,
            "assignee": {
              "id": "uuid",
              "name": "John Doe",
              "avatar": "https://s3.../avatar.jpg"
            },
            "labels": [
              { "id": "uuid", "name": "Frontend", "color": "#4CAF50" }
            ]
          }
        ]
      },
      "todo": { "count": 8, "tasks": [...] },
      "in_progress": { "count": 12, "tasks": [...] },
      "review": { "count": 5, "tasks": [...] },
      "done": { "count": 7, "tasks": [...] }
    }
  }
}
```

---

## Technical Notes

### Query Optimization
```typescript
// board.service.ts
async getBoardData(projectId: string, filters: BoardFilterDto): Promise<BoardData> {
  const queryBuilder = this.taskRepository
    .createQueryBuilder('task')
    .select([
      'task.id',
      'task.key',
      'task.title',
      'task.status',
      'task.priority',
      'task.due_date',
    ])
    .leftJoin('task.assignee', 'assignee')
    .addSelect(['assignee.id', 'assignee.name', 'assignee.avatar'])
    .leftJoin('task.labels', 'labels')
    .addSelect(['labels.id', 'labels.name', 'labels.color'])
    .where('task.project_id = :projectId', { projectId });

  // Apply filters
  if (filters.assignee?.length) {
    queryBuilder.andWhere('task.assignee_id IN (:...assignees)', {
      assignees: filters.assignee,
    });
  }

  if (filters.priority?.length) {
    queryBuilder.andWhere('task.priority IN (:...priorities)', {
      priorities: filters.priority,
    });
  }

  if (filters.search) {
    queryBuilder.andWhere('task.title ILIKE :search', {
      search: `%${filters.search}%`,
    });
  }

  queryBuilder.orderBy('task.created_at', 'DESC');

  const tasks = await queryBuilder.getMany();

  // Group by status
  return this.groupByStatus(tasks);
}
```

### Database Indexes
Ensure indexes exist (from TICKET-031):
- `idx_tasks_project_status` on `(project_id, status)`
- `idx_tasks_project_assignee` on `(project_id, assignee_id)`
- `idx_tasks_project_priority` on `(project_id, priority)`

### DTO
```typescript
// dto/board-filter.dto.ts
export class BoardFilterDto {
  @IsOptional()
  @IsArray()
  @IsUUID('4', { each: true })
  assignee?: string[];

  @IsOptional()
  @IsArray()
  @IsEnum(TaskPriority, { each: true })
  priority?: TaskPriority[];

  @IsOptional()
  @IsArray()
  @IsUUID('4', { each: true })
  label?: string[];

  @IsOptional()
  @IsUUID()
  sprint_id?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;
}
```

---

## Files to Create/Modify

### New Files
- `backend/src/modules/board/board.module.ts`
- `backend/src/modules/board/board.controller.ts`
- `backend/src/modules/board/board.service.ts`
- `backend/src/modules/board/dto/board-filter.dto.ts`
- `backend/src/modules/board/board.service.spec.ts`

### Modified Files
- `backend/src/app.module.ts` - Import BoardModule

---

## Testing Requirements

- [ ] Unit test: `getBoardData` returns tasks grouped by status correctly
- [ ] Unit test: Filters are applied correctly (each filter individually)
- [ ] Unit test: Combined filters work together
- [ ] Unit test: Only selected fields are returned (no password, description, etc.)
- [ ] Integration test: Endpoint returns 403 for non-project members
- [ ] Performance test: Response time < 200ms with 500 tasks
