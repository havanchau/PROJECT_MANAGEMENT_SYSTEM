export const TaskStatus = {
  BACKLOG: 'backlog',
  TODO: 'todo',
  IN_PROGRESS: 'in_progress',
  REVIEW: 'review',
  DONE: 'done',
} as const;

export type TaskStatus = (typeof TaskStatus)[keyof typeof TaskStatus];

export const TaskPriority = {
  LOWEST: 'lowest',
  LOW: 'low',
  MEDIUM: 'medium',
  HIGH: 'high',
  HIGHEST: 'highest',
} as const;

export type TaskPriority = (typeof TaskPriority)[keyof typeof TaskPriority];

export interface TaskUser {
  id: string;
  name: string;
  email?: string;
  avatar: string | null;
}

export interface TaskLabel {
  id: string;
  name: string;
  color: string;
}

export interface TaskSummary {
  id: string;
  projectId: string;
  sprintId: string | null;
  epicId: string | null;
  key: string;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  assignee: TaskUser | null;
  reporter: TaskUser;
  labels: TaskLabel[];
  startDate: string | null;
  dueDate: string | null;
  allowedTransitions?: TaskStatus[];
  commentsCount?: number;
  attachmentsCount?: number;
  createdAt: string;
  updatedAt: string;
}

export interface BoardTask {
  id: string;
  key: string;
  title: string;
  status: TaskStatus;
  priority: TaskPriority;
  dueDate: string | null;
  isOverdue: boolean;
  assignee: Pick<TaskUser, 'id' | 'name' | 'avatar'> | null;
  labels: TaskLabel[];
}

export interface BoardColumn {
  count: number;
  tasks: BoardTask[];
}

export interface BoardData {
  projectId: string;
  totalTasks: number;
  columns: Record<TaskStatus, BoardColumn>;
}

export interface DashboardData {
  tasksByStatus: Record<TaskStatus, number>;
  tasksByPriority: Record<TaskPriority, number>;
  totalTasks: number;
  completedTasks: number;
  overdueTasks: number;
  activeSprintProgress: {
    id: string;
    name: string;
    totalTasks: number;
    completedTasks: number;
    daysRemaining: number;
    startDate: string;
    endDate: string;
  } | null;
  teamWorkload: Array<{
    userId: string;
    userName: string;
    avatar: string | null;
    assignedTasks: number;
    completedTasks: number;
  }>;
  recentActivity: Array<{
    id: string;
    taskId: string;
    taskKey: string;
    fieldName: string;
    oldValue: string | null;
    newValue: string | null;
    updatedBy: {
      id: string;
      name: string;
      avatar: string | null;
    };
    createdAt: string;
  }>;
}
