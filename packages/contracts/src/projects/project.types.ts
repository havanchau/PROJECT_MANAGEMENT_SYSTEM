import { AuthUser } from '../auth/auth.types';

export const ProjectRole = {
  PM: 'pm',
  MEMBER: 'member',
  VIEWER: 'viewer',
} as const;

export type ProjectRole = (typeof ProjectRole)[keyof typeof ProjectRole];

export type ProjectOwner = Pick<AuthUser, 'id' | 'name' | 'email' | 'avatar'>;

export interface ProjectSummary {
  id: string;
  name: string;
  key: string;
  description: string | null;
  owner: ProjectOwner;
  memberCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectDetail extends ProjectSummary {
  deletedAt: string | null;
}

export interface ProjectMember {
  id: string;
  role: ProjectRole;
  createdAt: string;
  user: ProjectOwner;
}

export interface CreateProjectRequest {
  name: string;
  key?: string;
  description?: string;
}

export interface UpdateProjectRequest {
  name?: string;
  description?: string | null;
}

export interface QueryProjectsRequest {
  page?: number;
  limit?: number;
  search?: string;
}

export interface InviteProjectMemberRequest {
  userId?: string;
  email?: string;
  role?: ProjectRole;
}

export interface UpdateProjectMemberRoleRequest {
  role: ProjectRole;
}
