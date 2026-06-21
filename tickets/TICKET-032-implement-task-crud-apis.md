# TICKET-032: Implement Task CRUD APIs

| Field | Value |
|-------|-------|
| **Ticket ID** | TICKET-032 |
| **Title** | Implement Task CRUD APIs |
| **Phase** | Phase 2 - Core Task Features |
| **Module** | Task Management / Backend |
| **Priority** | Critical |
| **Estimated Effort** | 8 Story Points |
| **Dependencies** | TICKET-031 (Tasks Table Migration), TICKET-033 (Task Key Auto-Generation) |

---

## Description

Full implementation of CRUD APIs for Task Management. This is the core API of the entire system, needing to handle many complex logics including: auto-generate task key, validation assignee as project member, validation sprint/epic as part of the project, decentralization by role, filter/sort/pagination.

Need to create full NestJS module structure: TaskModule, TaskController, TaskService with proper dependency injection and error handling.

---

## Acceptance Criteria

### POST /projects/:projectId/tasks - Create Task
- [ ] Create a new task in the specified project
- [ ] Auto-generate task key by format `PROJECT_KEY-NUMBER` (e.g., PROJ-1, PROJ-2)
- [ ] Automatically set `reporter_id` = current user
- [ ] Validate `assignee_id` (if any) must be a member of the project
- [ ] Validate `sprint_id` (if any) must belong to the project
- [ ] Validate `epic_id` (if any) must belong to the project
- [ ] Validate `label_ids` (if any) must belong to the project
- [ ] Default status = 'backlog', default priority = 'medium'
- [ ] Returns the created task with relations (assignee, reporter, labels)
- [ ] Permission: Admin, PM, Member (Viewer is not created)

### GET /projects/:projectId/tasks - List Tasks
- [ ] Returns a list of tasks in the project with pagination
- [ ] Filter by: `status`, `priority`, `assignee_id`, `sprint_id`, `epic_id`, `label_id`
- [ ] Search by `title` (ILIKE partial match)
- [ ] Pagination: `page` (default 1), `limit` (default 20, max 100)
- [ ] Sorting: `sort_by` (created_at, priority, due_date), `sort_order` (ASC, DESC)
- [ ] Do not return soft-deleted tasks
- [ ] Include relations: assignee (id, name, avatar), reporter (id, name, avatar)
- [ ] Returns the total count for pagination metadata

### GET /tasks/:id - Get Task Detail
- [ ] Returns task details with complete relations
- [ ] Include: assignee, reporter, labels, sprint, epic
- [ ] Include: comments count, attachments count
- [ ] 404 if the task does not exist or has been soft-deleted
- [ ] Permission: must be a member of the project containing the task

### PATCH /tasks/:id - Update Task
- [ ] Update fields: title, description, status, priority, assignee_id, sprint_id, epic_id, start_date, due_date
- [ ] Update labels (replace all)
- [ ] Validate similar to create (assignee, sprint, epic of project)
- [ ] Permission check:
- Admin/PM: edit any task in the project
- Member: only edit the task you created (`reporter_id`) or assigned (`assignee_id`)
- Viewer: cannot be edited
- [ ] Returns the updated task

### DELETE /tasks/:id - Soft Delete Task
- [ ] Soft delete (set `deleted_at` = NOW())
- [ ] Permission: Admin or PM only
- [ ] 404 if task does not exist
- [ ] Returns success message

### General
- [ ] Proper error handling with HTTP status codes (400, 401, 403, 404)
- [ ] Input validation uses class-validator DTOs
- [ ] Swagger/OpenAPI documentation for all endpoints

---

## Technical Notes

- **Module Pattern**: Create `TaskModule` import `TypeOrmModule.forFeature([Task, TaskLabel, ...])`, inject necessary services
- **Controller**: Use NestJS decorators (`@Get`, `@Post`, `@Patch`, `@Delete`) with proper param/query/body decorators
- **Service**: Business logic separated in `TaskService`, using TypeORM Repository pattern
- **DTO Validation**: Use `class-validator` and `class-transformer` for input validation
- **Pagination**: Create shared `PaginationDto` and `PaginatedResponse<T>` if they do not exist
- **Guards**: Use `@UseGuards(JwtAuthGuard, ProjectMemberGuard)` for authorization
- **Query Builder**: Use TypeORM QueryBuilder for complex filter queries
- **Relations**: Use `leftJoinAndSelect` for eager loading relations
- **Soft Delete**: Use TypeORM `@DeleteDateColumn()` and `softDelete()` methods

```typescript
// Example filter query builder
const qb = this.taskRepo.createQueryBuilder('task')
  .leftJoinAndSelect('task.assignee', 'assignee')
  .where('task.project_id = :projectId', { projectId })
  .andWhere('task.deleted_at IS NULL');

if (filters.status) qb.andWhere('task.status = :status', { status: filters.status });
if (filters.search) qb.andWhere('task.title ILIKE :search', { search: `%${filters.search}%` });
```

---

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/projects/:projectId/tasks` | Create new task |
| GET | `/projects/:projectId/tasks` | List of tasks (filter, sort, pagination) |
| GET | `/tasks/:id` | Task details |
| PATCH | `/tasks/:id` | Update tasks |
| DELETE | `/tasks/:id` | Soft delete task |

---

## Files to Create/Modify

### Create:
- `backend/src/modules/tasks/task.module.ts`
- `backend/src/modules/tasks/task.controller.ts`
- `backend/src/modules/tasks/task.service.ts`
- `backend/src/modules/tasks/dto/create-task.dto.ts`
- `backend/src/modules/tasks/dto/update-task.dto.ts`
- `backend/src/modules/tasks/dto/filter-task.dto.ts`
- `backend/src/modules/tasks/dto/task-response.dto.ts`
- `backend/src/modules/tasks/guards/task-permission.guard.ts`

### Modify:
- `backend/src/app.module.ts` - import TaskModule

---

## Testing Requirements

- [ ] Unit tests for `TaskService`:
- Test create task with valid/invalid data
  - Test assignee validation (member check)
  - Test sprint/epic belong to project validation
  - Test filter query building
  - Test permission logic (Admin/PM vs Member vs Viewer)
  - Test soft delete
- [ ] E2E tests for `TaskController`:
- Test complete CRUD flow
  - Test filter combinations
  - Test pagination
  - Test 401/403/404 responses
  - Test create task auto-generates key
- [ ] Test coverage > 80% for task service
