# TICKET-071: Implement Dashboard API

| Field              | Value                                      |
|--------------------|--------------------------------------------|
| **Ticket ID**      | TICKET-071                                 |
| **Phase**          | Phase 5 - Jira-like Features               |
| **Module**         | Backend / Dashboard                        |
| **Priority**       | Medium                                     |
| **Estimated Effort** | 5 Story Points                           |
| **Dependencies**   | TICKET-032 (Task CRUD APIs), TICKET-062 (Sprint CRUD APIs) |

---

## Description

Implement Dashboard API returns project statistics and analytics. The API provides data for widgets on the project dashboard: tasks by status, tasks by priority, sprint progress, team workload, and recent activity.

### Main mission:
1. Create DashboardModule and DashboardService
2. Implement `GET /projects/:id/dashboard` API
3. Calculate and return:
- tasksByStatus: count for each status
- tasksByPriority: count for each priority
   - totalTasks, completedTasks, overdueTasks
- activeSprintProgress: current sprint and progress
   - teamWorkload: tasks per member
   - recentActivity: last 10 task_histories entries

---

## Acceptance Criteria

- [ ] `GET /projects/:id/dashboard` returns complete dashboard data
- [ ] `tasksByStatus`: object with count for each status (backlog, todo, in_progress, review, done)
- [ ] `tasksByPriority`: object with count for each priority (lowest, low, medium, high, highest)
- [ ] `totalTasks`: total number of tasks in the project
- [ ] `completedTasks`: number of tasks with status 'done'
- [ ] `overdueTasks`: number of tasks with due_date < today AND status != 'done'
- [ ] `activeSprintProgress`: name, totalTasks, completedTasks, daysRemaining (null if there is no active sprint)
- [ ] `teamWorkload`: array members with assignedTasks count and completedTasks count
- [ ] `recentActivity`: last 10 task_histories with task info and user info
- [ ] Response time < 500ms (use optimized queries)
- [ ] Permission: project members only
- [ ] Swagger documentation

---

## Technical Notes

### Dashboard Response DTO:
```typescript
export class DashboardResponseDto {
  tasksByStatus: {
    backlog: number;
    todo: number;
    in_progress: number;
    review: number;
    done: number;
  };

  tasksByPriority: {
    lowest: number;
    low: number;
    medium: number;
    high: number;
    highest: number;
  };

  totalTasks: number;
  completedTasks: number;
  overdueTasks: number;

  activeSprintProgress: {
    id: string;
    name: string;
    totalTasks: number;
    completedTasks: number;
    daysRemaining: number;
    startDate: Date;
    endDate: Date;
  } | null;

  teamWorkload: Array<{
    userId: string;
    userName: string;
    avatar: string;
    assignedTasks: number;
    completedTasks: number;
  }>;

  recentActivity: Array<{
    id: string;
    taskId: string;
    taskKey: string;
    fieldName: string;
    oldValue: string;
    newValue: string;
    updatedBy: { id: string; name: string; avatar: string };
    createdAt: Date;
  }>;
}
```

### Optimized Queries:
```typescript
// Tasks by status - single query with GROUP BY
async getTasksByStatus(projectId: string) {
  return this.taskRepo
    .createQueryBuilder('task')
    .select('task.status', 'status')
    .addSelect('COUNT(*)', 'count')
    .where('task.project_id = :projectId', { projectId })
    .groupBy('task.status')
    .getRawMany();
}

// Tasks by priority - single query with GROUP BY
async getTasksByPriority(projectId: string) {
  return this.taskRepo
    .createQueryBuilder('task')
    .select('task.priority', 'priority')
    .addSelect('COUNT(*)', 'count')
    .where('task.project_id = :projectId', { projectId })
    .groupBy('task.priority')
    .getRawMany();
}

// Overdue tasks
async getOverdueTasks(projectId: string) {
  return this.taskRepo.count({
    where: {
      project_id: projectId,
      due_date: LessThan(new Date()),
      status: Not('done'),
    },
  });
}

// Team workload
async getTeamWorkload(projectId: string) {
  return this.taskRepo
    .createQueryBuilder('task')
    .innerJoin('task.assignee', 'user')
    .select('user.id', 'userId')
    .addSelect('user.name', 'userName')
    .addSelect('user.avatar', 'avatar')
    .addSelect('COUNT(*)', 'assignedTasks')
    .addSelect('SUM(CASE WHEN task.status = \'done\' THEN 1 ELSE 0 END)', 'completedTasks')
    .where('task.project_id = :projectId', { projectId })
    .groupBy('user.id')
    .addGroupBy('user.name')
    .addGroupBy('user.avatar')
    .getRawMany();
}

// Active sprint progress
async getActiveSprintProgress(projectId: string) {
  const sprint = await this.sprintRepo.findOne({
    where: { project_id: projectId, status: SprintStatus.ACTIVE },
  });
  if (!sprint) return null;

  const totalTasks = await this.taskRepo.count({ where: { sprint_id: sprint.id } });
  const completedTasks = await this.taskRepo.count({
    where: { sprint_id: sprint.id, status: 'done' },
  });
  const daysRemaining = Math.max(0, differenceInDays(sprint.end_date, new Date()));

  return { ...sprint, totalTasks, completedTasks, daysRemaining };
}

// Recent activity
async getRecentActivity(projectId: string) {
  return this.taskHistoryRepo
    .createQueryBuilder('history')
    .innerJoin('history.task', 'task')
    .innerJoin('history.updatedBy', 'user')
    .where('task.project_id = :projectId', { projectId })
    .orderBy('history.created_at', 'DESC')
    .limit(10)
    .getMany();
}
```

### Performance:
- Use `Promise.all()` to run queries in parallel:
```typescript
const [tasksByStatus, tasksByPriority, overdueTasks, ...] = await Promise.all([
  this.getTasksByStatus(projectId),
  this.getTasksByPriority(projectId),
  this.getOverdueTasks(projectId),
  // ...
]);
```

---

## API Endpoints

| Method | Endpoint | Description | Auth |
|--------|----------|-------------|------|
| GET | `/projects/:id/dashboard` | Get project dashboard statistics | JWT, Project member |

### Response Example:
```json
{
  "tasksByStatus": { "backlog": 5, "todo": 8, "in_progress": 12, "review": 3, "done": 22 },
  "tasksByPriority": { "lowest": 2, "low": 8, "medium": 20, "high": 15, "highest": 5 },
  "totalTasks": 50,
  "completedTasks": 22,
  "overdueTasks": 3,
  "activeSprintProgress": {
    "id": "uuid",
    "name": "Sprint 3",
    "totalTasks": 15,
    "completedTasks": 8,
    "daysRemaining": 5,
    "startDate": "2026-07-01",
    "endDate": "2026-07-14"
  },
  "teamWorkload": [
    { "userId": "uuid", "userName": "John Doe", "avatar": "url", "assignedTasks": 10, "completedTasks": 7 }
  ],
  "recentActivity": [
    {
      "id": "uuid", "taskId": "uuid", "taskKey": "PROJ-5",
      "fieldName": "status", "oldValue": "todo", "newValue": "in_progress",
      "updatedBy": { "id": "uuid", "name": "John", "avatar": "url" },
      "createdAt": "2026-07-10T10:00:00Z"
    }
  ]
}
```

---

## Database Changes

There are no database changes. Read-only queries on existing tables.

---

## Files to Create/Modify

### Create new:
- `backend/src/dashboard/dashboard.module.ts` - DashboardModule
- `backend/src/dashboard/dashboard.service.ts` - DashboardService
- `backend/src/dashboard/dashboard.controller.ts` - DashboardController
- `backend/src/dashboard/dto/dashboard-response.dto.ts` - Response DTO
- `backend/src/dashboard/dashboard.service.spec.ts` - Unit tests

### Edit:
- `backend/src/app.module.ts` - Import DashboardModule

---

## Testing Requirements

### Unit Tests:
- [ ] Test tasksByStatus returns correct counts for each status
- [ ] Test tasksByPriority returns correct counts for each priority
- [ ] Test totalTasks count accurately
- [ ] Test completedTasks count is correct
- [ ] Test overdueTasks: only count tasks past due_date AND NOT done
- [ ] Test activeSprintProgress: returns null if there is no active sprint
- [ ] Test activeSprintProgress: daysRemaining calculation is correct
- [ ] Test teamWorkload: correct counts per member
- [ ] Test recentActivity: returns the 10 latest entries, sorted DESC
- [ ] Test permission: project members only
- [ ] Test performance: response time < 500ms

### E2E Tests:
- [ ] Test full flow: create tasks -> call dashboard -> verify all stats match
