import type {
  ApiResponse,
  CreateProjectRequest,
  InviteProjectMemberRequest,
  PaginatedResponse,
  ProjectDetail,
  ProjectMember,
  ProjectSummary,
  QueryProjectsRequest,
  UpdateProjectMemberRoleRequest,
  UpdateProjectRequest,
} from '@pms/contracts';

import { httpClient } from '@shared/api/http-client';

export const projectService = {
  async getProjects(query: QueryProjectsRequest): Promise<PaginatedResponse<ProjectSummary>> {
    const response = await httpClient.get<PaginatedResponse<ProjectSummary>>('/projects', {
      params: query,
    });
    return response.data;
  },

  async createProject(payload: CreateProjectRequest): Promise<ProjectDetail> {
    const response = await httpClient.post<ApiResponse<ProjectDetail>>('/projects', payload);
    return response.data.data;
  },

  async getProject(projectId: string): Promise<ProjectDetail> {
    const response = await httpClient.get<ApiResponse<ProjectDetail>>(`/projects/${projectId}`);
    return response.data.data;
  },

  async updateProject(projectId: string, payload: UpdateProjectRequest): Promise<ProjectDetail> {
    const response = await httpClient.patch<ApiResponse<ProjectDetail>>(
      `/projects/${projectId}`,
      payload,
    );
    return response.data.data;
  },

  async getMembers(projectId: string): Promise<ProjectMember[]> {
    const response = await httpClient.get<ApiResponse<ProjectMember[]>>(
      `/projects/${projectId}/members`,
    );
    return response.data.data;
  },

  async inviteMember(projectId: string, payload: InviteProjectMemberRequest): Promise<ProjectMember> {
    const response = await httpClient.post<ApiResponse<ProjectMember>>(
      `/projects/${projectId}/members`,
      payload,
    );
    return response.data.data;
  },

  async updateMemberRole(
    projectId: string,
    userId: string,
    payload: UpdateProjectMemberRoleRequest,
  ): Promise<ProjectMember> {
    const response = await httpClient.patch<ApiResponse<ProjectMember>>(
      `/projects/${projectId}/members/${userId}`,
      payload,
    );
    return response.data.data;
  },

  async removeMember(projectId: string, userId: string): Promise<{ removedUserId: string }> {
    const response = await httpClient.delete<ApiResponse<{ removedUserId: string }>>(
      `/projects/${projectId}/members/${userId}`,
    );
    return response.data.data;
  },

  async deleteProject(projectId: string): Promise<{ deletedAt: string }> {
    const response = await httpClient.delete<ApiResponse<{ deletedAt: string }>>(
      `/projects/${projectId}`,
    );
    return response.data.data;
  },
};
