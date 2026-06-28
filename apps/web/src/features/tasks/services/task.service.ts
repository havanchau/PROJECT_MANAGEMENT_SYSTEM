import type {
  ApiResponse,
  BoardData,
  DashboardData,
  PaginatedResponse,
  TaskPriority,
  TaskStatus,
  TaskSummary,
} from '@pms/contracts';

import { httpClient } from '@shared/api/http-client';

export type CreateTaskPayload = {
  title: string;
  description?: string | null;
  status?: TaskStatus;
  priority?: TaskPriority;
  assigneeId?: string | null;
  sprintId?: string | null;
  epicId?: string | null;
  startDate?: string | null;
  dueDate?: string | null;
  labelIds?: string[];
};

export const taskService = {
  async getProjectTasks(projectId: string): Promise<TaskSummary[]> {
    const response = await httpClient.get<PaginatedResponse<TaskSummary>>(
      `/projects/${projectId}/tasks`,
      {
        params: { limit: 100 },
      },
    );
    return response.data.data;
  },

  async createTask(projectId: string, payload: CreateTaskPayload): Promise<TaskSummary> {
    const response = await httpClient.post<ApiResponse<TaskSummary>>(
      `/projects/${projectId}/tasks`,
      payload,
    );
    return response.data.data;
  },

  async updateTask(taskId: string, payload: Partial<CreateTaskPayload>): Promise<TaskSummary> {
    const response = await httpClient.patch<ApiResponse<TaskSummary>>(`/tasks/${taskId}`, payload);
    return response.data.data;
  },

  async getBoard(projectId: string, params?: { search?: string }): Promise<BoardData> {
    const response = await httpClient.get<ApiResponse<BoardData>>(`/projects/${projectId}/board`, {
      params,
    });
    return response.data.data;
  },

  async getDashboard(projectId: string): Promise<DashboardData> {
    const response = await httpClient.get<ApiResponse<DashboardData>>(
      `/projects/${projectId}/dashboard`,
    );
    return response.data.data;
  },
};
