# TICKET-080: Implement Project Workflow Status Configuration

| Field | Value |
|---|---|
| **Ticket ID** | TICKET-080 |
| **Phase** | Phase 2 - Core Task Features |
| **Module** | Task Workflow / Project Settings |
| **Priority** | High |
| **Estimated Effort** | 8 Story Points |
| **Dependencies** | TICKET-023 (Projects/Members Tables), TICKET-024 (Project CRUD APIs), TICKET-031 (Tasks Table Migration) |
| **Blocks** | TICKET-034, TICKET-044, TICKET-045, TICKET-046, TICKET-047 |

---

## Description

The Spec requires **Status Configuration per project**, but current tickets mostly assume fixed status (`backlog`, `todo`, `in_progress`, `review`, `done`). This ticket adds the ability to configure workflow/status per project before finalizing the validation workflow, board layout, drag-and-drop, and board data API.

MVP can start with a default status set for each project, then let the PM/Admin customize the name, color, display order, and transition rules.

---

## Acceptance Criteria

- [ ] Create table `project_statuses` to store status according to project
- [ ] Each new project automatically creates 5 default statuses: Backlog, To Do, In Progress, Review, Done
- [ ] Status has `id`, `project_id`, `key`, `name`, `category`, `color`, `position`, `is_default`, `is_done`
- [ ] `key` unique in project
- [ ] Create table `project_workflow_transitions` to store valid transitions between statuses
- [ ] Default Seed transition: Backlog -> To Do -> In Progress -> Review -> Done, Done -> In Progress
- [ ] Task table references status config with `status_id` or has a clear migration strategy from enum to configurable status
- [ ] API list statuses for project
- [ ] API create/update/reorder/delete status for PM/Admin
- [ ] Do not allow deleting the status of having a task if an alternative status is not specified
- [ ] API update workflow transitions for PM/Admin
- [ ] Workflow validation uses transition config instead of hardcode enum
- [ ] Board API returns columns according to `project_statuses.position`
- [ ] Backward compatibility with the current task status enum is handled explicitly in migration

---

## Technical Notes

### Suggested Schema

```sql
CREATE TABLE project_statuses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  key VARCHAR(50) NOT NULL,
  name VARCHAR(100) NOT NULL,
  category VARCHAR(30) NOT NULL,
  color VARCHAR(7) NOT NULL,
  position INT NOT NULL,
  is_default BOOLEAN NOT NULL DEFAULT false,
  is_done BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW(),
  UNIQUE(project_id, key),
  UNIQUE(project_id, position)
);
```

```sql
CREATE TABLE project_workflow_transitions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  from_status_id UUID NOT NULL REFERENCES project_statuses(id) ON DELETE CASCADE,
  to_status_id UUID NOT NULL REFERENCES project_statuses(id) ON DELETE CASCADE,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  UNIQUE(project_id, from_status_id, to_status_id)
);
```

### API Endpoints

| Method | Endpoint | Description | Auth |
|---|---|---|---|
| GET | `/projects/:id/statuses` | List project statuses | Project member |
| POST | `/projects/:id/statuses` | Create status | PM/Admin |
| PATCH | `/project-statuses/:statusId` | Update status | PM/Admin |
| PATCH | `/projects/:id/statuses/reorder` | Reorder statuses | PM/Admin |
| DELETE | `/project-statuses/:statusId` | Delete status | PM/Admin |
| GET | `/projects/:id/workflow-transitions` | List transitions | Project member |
| PUT | `/projects/:id/workflow-transitions` | Replace transitions | PM/Admin |

### Default Statuses

```typescript
export const DEFAULT_PROJECT_STATUSES = [
  { key: 'backlog', name: 'Backlog', category: 'todo', color: '#6B7280', position: 1 },
  { key: 'todo', name: 'To Do', category: 'todo', color: '#3B82F6', position: 2 },
  { key: 'in_progress', name: 'In Progress', category: 'in_progress', color: '#F59E0B', position: 3 },
  { key: 'review', name: 'Review', category: 'in_progress', color: '#8B5CF6', position: 4 },
  { key: 'done', name: 'Done', category: 'done', color: '#10B981', position: 5, isDone: true },
];
```

---

## Files to Create/Modify

### Create:
- `backend/src/database/migrations/*-CreateProjectWorkflowTables.ts`
- `backend/src/modules/workflow/workflow.module.ts`
- `backend/src/modules/workflow/workflow.controller.ts`
- `backend/src/modules/workflow/workflow.service.ts`
- `backend/src/modules/workflow/entities/project-status.entity.ts`
- `backend/src/modules/workflow/entities/project-workflow-transition.entity.ts`
- `backend/src/modules/workflow/dto/create-project-status.dto.ts`
- `backend/src/modules/workflow/dto/update-project-status.dto.ts`
- `backend/src/modules/workflow/dto/reorder-project-statuses.dto.ts`
- `backend/src/modules/workflow/dto/update-workflow-transitions.dto.ts`

### Modify:
- `backend/src/modules/projects/projects.service.ts` - create default statuses when project is created
- `backend/src/modules/tasks/entities/task.entity.ts`
- `backend/src/modules/tasks/tasks.service.ts`
- `backend/src/modules/tasks/services/workflow.service.ts`
- `backend/src/modules/board/board.service.ts`
- `frontend/src/types/task.types.ts`
- `frontend/src/pages/board/BoardPage.tsx`

---

## Testing Requirements

- [ ] Unit test: project creation seeds default statuses
- [ ] Unit test: list statuses sorted by position
- [ ] Unit test: create status validates unique key and position
- [ ] Unit test: reorder statuses updates positions atomically
- [ ] Unit test: cannot delete status with tasks unless replacement status is provided
- [ ] Unit test: workflow validation allows configured transition
- [ ] Unit test: workflow validation rejects non-configured transition for Member
- [ ] Unit test: PM/Admin can bypass configured transition if product rule allows
- [ ] E2E test: create project -> statuses exist -> create task -> move through valid transitions
- [ ] E2E test: board columns follow custom status order
