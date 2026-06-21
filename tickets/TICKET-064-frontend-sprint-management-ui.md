# TICKET-064: Frontend - Sprint Management UI

| Field              | Value                                      |
|--------------------|--------------------------------------------|
| **Ticket ID**      | TICKET-064                                 |
| **Phase**          | Phase 5 - Jira-like Features               |
| **Module**         | Frontend / Sprints                         |
| **Priority**       | High                                       |
| **Estimated Effort** | 8 Story Points                           |
| **Dependencies**   | TICKET-062 (Sprint CRUD APIs), TICKET-063 (Sprint Start & Complete) |

---

## Description

Build the Sprint Management UI on the frontend, including sprint lists, create/edit forms, sprint headers with progress tracking, start/complete actions, and the ability to drag tasks into/out of sprints.

### Main mission:
1. Sprint list in project sidebar or backlog view
2. Create sprint form: name, goal, start date, end date
3. Sprint header displays: name, date range, progress bar
4. Start sprint button (with confirmation dialog)
5. Complete sprint dialog - allows you to choose where to move incomplete tasks
6. Drag tasks into/out of sprints (backlog ↔ sprint)
7. Sprint backlog view - displays tasks in each sprint

---

## Acceptance Criteria

- [ ] Sprint list displayed in project sidebar with status indicators (planning/active/completed)
- [ ] Active sprint is highlighted and displayed at the top
- [ ] Create sprint form with validation: name required, end_date > start_date
- [ ] Edit sprint form (inline or modal) for name, goal, dates
- [ ] Sprint header displays: sprint name, date range (DD/MM - DD/MM), progress bar (% tasks done)
- [ ] Progress bar updates real-time when tasks change status
- [ ] "Start Sprint" button (displayed for sprint planning, PM/Admin only)
- [ ] Start sprint confirmation dialog: "Are you sure you want to start Sprint X?"
- [ ] "Complete Sprint" button (displayed only for active sprint, PM/Admin only)
- [ ] Complete sprint dialog displays: summary (completed/incomplete count), radio buttons for move options
- [ ] Drag & drop tasks from backlog into sprint and vice versa
- [ ] Sprint backlog view: task list grouped by sprint, with expandable sections
- [ ] Empty state for sprint without tasks
- [ ] Responsive design

---

## Technical Notes

### React Query Hooks:
```typescript
// Fetch sprints
const useSprints = (projectId: string) => {
  return useQuery(['sprints', projectId], () => 
    sprintApi.getSprints(projectId)
  );
};

// Create sprint
const useCreateSprint = (projectId: string) => {
  const queryClient = useQueryClient();
  return useMutation(
    (dto: CreateSprintDto) => sprintApi.createSprint(projectId, dto),
    { onSuccess: () => queryClient.invalidateQueries(['sprints', projectId]) }
  );
};

// Start sprint
const useStartSprint = () => {
  const queryClient = useQueryClient();
  return useMutation(
    (sprintId: string) => sprintApi.startSprint(sprintId),
    { onSuccess: () => queryClient.invalidateQueries(['sprints']) }
  );
};

// Complete sprint
const useCompleteSprint = () => {
  const queryClient = useQueryClient();
  return useMutation(
    ({ sprintId, dto }: { sprintId: string; dto: CompleteSprintDto }) => 
      sprintApi.completeSprint(sprintId, dto),
    { onSuccess: () => {
      queryClient.invalidateQueries(['sprints']);
      queryClient.invalidateQueries(['tasks']);
    }}
  );
};
```

### Sprint Backlog Layout:
```
┌─────────────────────────────────┐
│ 🏃 Sprint 1 (Active)           │
│ Jul 1 - Jul 14 | ████░░ 67%    │
│ [Complete Sprint]               │
├─────────────────────────────────┤
│ ☐ PROJ-1 | Setup database      │
│ ☐ PROJ-2 | Create API          │
│ [yes] PROJ-3 | Auth module         │
└─────────────────────────────────┘

┌─────────────────────────────────┐
│ 📋 Sprint 2 (Planning)         │
│ Jul 15 - Jul 28                 │
│ [Start Sprint]                  │
├─────────────────────────────────┤
│ ☐ PROJ-4 | Frontend setup      │
└─────────────────────────────────┘

┌─────────────────────────────────┐
│ 📥 Backlog (No Sprint)         │
├─────────────────────────────────┤
│ ☐ PROJ-5 | Design mockups      │
│ ☐ PROJ-6 | Documentation       │
└─────────────────────────────────┘
```

### Ant Design Components:
- `Form` + `DatePicker.RangePicker` for create/edit form
- `Progress` component for progress bar
- `Modal` for confirmation dialogs
- `Collapse` for expandable sprint sections
- `Card` for sprint containers
- `Radio.Group` for complete sprint options

### Drag & Drop:
- Extend existing `dnd-kit` setup from Kanban board
- Droppable areas: each sprint section + backlog section
- On drop: API call `PATCH /tasks/:id` with `{ sprint_id: newSprintId }`

---

## API Endpoints

Use APIs from TICKET-062 and TICKET-063:
- `POST /projects/:id/sprints`
- `GET /projects/:id/sprints`
- `PATCH /sprints/:id`
- `POST /sprints/:id/start`
- `POST /sprints/:id/complete`

---

## Database Changes

There are no database changes.

---

## Files to Create/Modify

### Create new:
- `frontend/src/pages/Backlog/BacklogPage.tsx` - Sprint backlog page
- `frontend/src/components/sprint/SprintList.tsx` - Sprint list component
- `frontend/src/components/sprint/SprintCard.tsx` - Single sprint card container
- `frontend/src/components/sprint/SprintHeader.tsx` - Sprint header with progress
- `frontend/src/components/sprint/CreateSprintForm.tsx` - Create sprint modal/form
- `frontend/src/components/sprint/EditSprintForm.tsx` - Edit sprint form
- `frontend/src/components/sprint/StartSprintDialog.tsx` - Start confirmation dialog
- `frontend/src/components/sprint/CompleteSprintDialog.tsx` - Complete sprint dialog
- `frontend/src/components/sprint/SprintTaskList.tsx` - Tasks within a sprint
- `frontend/src/hooks/useSprints.ts` - React Query hooks
- `frontend/src/services/sprint.api.ts` - API service
- `frontend/src/types/sprint.ts` - TypeScript types

### Edit:
- `frontend/src/components/layout/ProjectSidebar.tsx` - Add sprint navigation
- `frontend/src/router/index.tsx` - Add backlog route

---

## Testing Requirements

### Unit Tests:
- [ ] Test SprintList renders sprints sorted correctly
- [ ] Test CreateSprintForm validation
- [ ] Test SprintHeader progress bar calculation
- [ ] Test StartSprintDialog confirmation flow
- [ ] Test CompleteSprintDialog option selection
- [ ] Test drag & drop task between sprints

### Integration Tests:
- [ ] Test create sprint -> appears in list
- [ ] Test start sprint -> UI updates (status, buttons)
- [ ] Test complete sprint -> incomplete tasks moved
- [ ] Test drag task from backlog to sprint
