import { TaskPriority, TaskStatus } from '../entities/task.entity';

export interface TaskUserResponse {
  id: string;
  name: string;
  email?: string;
  avatar: string | null;
}

export interface TaskLabelResponse {
  id: string;
  name: string;
  color: string;
}

export interface TaskResponseDto {
  id: string;
  projectId: string;
  sprintId: string | null;
  epicId: string | null;
  key: string;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  assignee: TaskUserResponse | null;
  reporter: TaskUserResponse;
  labels: TaskLabelResponse[];
  startDate: string | null;
  dueDate: string | null;
  allowedTransitions?: TaskStatus[];
  commentsCount?: number;
  attachmentsCount?: number;
  createdAt: string;
  updatedAt: string;
}
