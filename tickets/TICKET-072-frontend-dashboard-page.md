# TICKET-072: Frontend - Project Dashboard Page

| Field              | Value                                      |
|--------------------|--------------------------------------------|
| **Ticket ID**      | TICKET-072                                 |
| **Phase**          | Phase 5 - Jira-like Features               |
| **Module**         | Frontend / Dashboard                       |
| **Priority**       | Medium                                     |
| **Estimated Effort** | 8 Story Points                           |
| **Dependencies**   | TICKET-071 (Dashboard API)                 |

---

## Description

Build a Project Dashboard page on the frontend with intuitive widgets: overview cards, charts, sprint progress, team workload, and recent activity feed. Use Recharts or Ant Design Charts for data visualization.

### Main mission:
1. Overview cards: Total Tasks, Completed, In Progress, Overdue (with icons and colors)
2. Tasks by Status chart (pie/donut chart)
3. Tasks by Priority chart (bar chart)
4. Active Sprint progress widget (progress bar + stats)
5. Team Workload widget (bar chart or table: member avatar + task count)
6. Recent Activity feed (timeline)
7. Responsive grid layout

---

## Acceptance Criteria

- [ ] Dashboard page displays when navigating to `/projects/:id/dashboard`
- [ ] **Overview Cards** (4 cards):
  - Total Tasks (icon: 📋, color: blue)
- Completed (icon: [yes], color: green, display % of total)
  - In Progress (icon: 🔄, color: orange)
  - Overdue (icon: [warning], color: red)
- [ ] **Tasks by Status** pie/donut chart displays proportions for each status
- [ ] Chart has legend, hover tooltip with count and percentage
- [ ] **Tasks by Priority** bar chart (horizontal or vertical)
- [ ] **Active Sprint Progress** widget:
- Sprint name and date range
- Progress bar with percentage
  - Stats: completed/total tasks, days remaining
- Display "No active sprint" if there is none
- [ ] **Team Workload** widget:
  - Member avatar + name + assigned task count + completed count
- Visual bar chart or table format
- [ ] **Recent Activity** timeline:
  - User avatar, action description, timestamp (relative)
  - Max 10 entries
- Link to task when clicked
- [ ] Responsive grid: 2 columns on desktop, 1 column on mobile
- [ ] Loading skeleton when fetch data
- [ ] Auto-refresh data every 60 seconds (optional)

---

## Technical Notes

### Charting Library:
```bash
# Option 1: Recharts (recommended - lightweight)
npm install recharts

# Option 2: @ant-design/charts (heavier but consistent with Ant Design)
npm install @ant-design/charts
```

### Dashboard Layout (CSS Grid):
```typescript
const DashboardPage = () => {
  const { data, isLoading } = useDashboard(projectId);

  return (
    <div style={{ padding: 24 }}>
      {/* Overview Cards - 4 columns */}
      <Row gutter={[16, 16]}>
        <Col xs={12} sm={12} md={6}>
          <StatCard title="Total Tasks" value={data.totalTasks} icon={<FileOutlined />} color="#1890ff" />
        </Col>
        <Col xs={12} sm={12} md={6}>
          <StatCard title="Completed" value={data.completedTasks} icon={<CheckCircleOutlined />} color="#52c41a" />
        </Col>
        {/* ... */}
      </Row>

      {/* Charts Row */}
      <Row gutter={[16, 16]} style={{ marginTop: 16 }}>
        <Col xs={24} md={12}>
          <Card title="Tasks by Status">
            <TasksByStatusChart data={data.tasksByStatus} />
          </Card>
        </Col>
        <Col xs={24} md={12}>
          <Card title="Tasks by Priority">
            <TasksByPriorityChart data={data.tasksByPriority} />
          </Card>
        </Col>
      </Row>

      {/* Sprint + Workload Row */}
      <Row gutter={[16, 16]} style={{ marginTop: 16 }}>
        <Col xs={24} md={12}>
          <SprintProgressWidget sprint={data.activeSprintProgress} />
        </Col>
        <Col xs={24} md={12}>
          <TeamWorkloadWidget workload={data.teamWorkload} />
        </Col>
      </Row>

      {/* Activity Timeline */}
      <Card title="Recent Activity" style={{ marginTop: 16 }}>
        <ActivityTimeline activities={data.recentActivity} />
      </Card>
    </div>
  );
};
```

### Recharts Examples:

**Pie/Donut Chart (Tasks by Status):**
```typescript
const STATUS_COLORS = {
  backlog: '#8c8c8c',
  todo: '#1890ff',
  in_progress: '#faad14',
  review: '#722ed1',
  done: '#52c41a',
};

<PieChart width={300} height={300}>
  <Pie
    data={chartData}
    cx={150} cy={150}
    innerRadius={60} outerRadius={120}
    dataKey="value"
    label
  >
    {chartData.map((entry) => (
      <Cell key={entry.name} fill={STATUS_COLORS[entry.name]} />
    ))}
  </Pie>
  <Tooltip />
  <Legend />
</PieChart>
```

**Bar Chart (Tasks by Priority):**
```typescript
<BarChart width={400} height={300} data={priorityData}>
  <XAxis dataKey="name" />
  <YAxis />
  <Tooltip />
  <Bar dataKey="count" fill="#1890ff">
    {priorityData.map((entry) => (
      <Cell key={entry.name} fill={PRIORITY_COLORS[entry.name]} />
    ))}
  </Bar>
</BarChart>
```

### Ant Design Components:
- `Statistic` - Overview cards
- `Card` - Widget containers
- `Progress` - Sprint progress bar
- `Timeline` - Activity feed
- `Avatar` - Team member avatars
- `Row`, `Col` - Grid layout
- `Skeleton` - Loading state

### Activity Timeline:
```typescript
const getActivityDescription = (activity: RecentActivity): string => {
  const { fieldName, oldValue, newValue, taskKey } = activity;
  switch (fieldName) {
    case 'status':
return `moved ${taskKey} from ${oldValue} to ${newValue}`;
    case 'assignee':
return `assigned ${taskKey} to ${newValue}`;
    case 'priority':
return `changed priority ${taskKey} to ${newValue}`;
    default:
return `updated ${fieldName} of ${taskKey}`;
  }
};
```

---

## API Endpoints

Using API from TICKET-071:
- `GET /projects/:id/dashboard`

---

## Database Changes

There are no database changes.

---

## Files to Create/Modify

### Create new:
- `frontend/src/pages/Dashboard/DashboardPage.tsx` - Dashboard main page
- `frontend/src/components/dashboard/StatCard.tsx` - Overview statistic card
- `frontend/src/components/dashboard/TasksByStatusChart.tsx` - Pie/donut chart
- `frontend/src/components/dashboard/TasksByPriorityChart.tsx` - Bar chart
- `frontend/src/components/dashboard/SprintProgressWidget.tsx` - Sprint progress
- `frontend/src/components/dashboard/TeamWorkloadWidget.tsx` - Team workload
- `frontend/src/components/dashboard/ActivityTimeline.tsx` - Recent activity
- `frontend/src/hooks/useDashboard.ts` - React Query hook
- `frontend/src/services/dashboard.api.ts` - API service
- `frontend/src/types/dashboard.ts` - TypeScript types

### Edit:
- `frontend/src/router/index.tsx` - Add dashboard route
- `frontend/src/components/layout/ProjectSidebar.tsx` - Add dashboard navigation link
- `frontend/package.json` - Add dependency recharts

---

## Testing Requirements

### Unit Tests:
- [ ] Test StatCard renders value and title correctly
- [ ] Test TasksByStatusChart renders correct proportions
- [ ] Test TasksByPriorityChart renders correct bars
- [ ] Test SprintProgressWidget with active sprint data
- [ ] Test SprintProgressWidget with null sprint (no active sprint)
- [ ] Test TeamWorkloadWidget renders member list
- [ ] Test ActivityTimeline renders activities with correct descriptions
- [ ] Test getActivityDescription utility for field types
- [ ] Test loading skeleton state

### Integration Tests:
- [ ] Test dashboard page loads with real API data
- [ ] Test responsive layout (desktop vs mobile)
- [ ] Test chart interactions (hover tooltips)
