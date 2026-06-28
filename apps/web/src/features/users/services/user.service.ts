import axios from 'axios';
import type { ApiResponse, AuthUser, PaginatedResponse } from '@pms/contracts';

import { httpClient } from '@shared/api/http-client';

export type UpdateProfilePayload = {
  name: string;
};

export type ChangePasswordPayload = {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
};

export type AvatarUploadPayload = {
  fileName: string;
  contentType: string;
  fileSize: number;
};

export type AvatarUploadResponse = {
  uploadUrl: string;
  fileKey: string;
  expiresInSeconds: number;
};

export const userService = {
  async searchUsers(search: string): Promise<AuthUser[]> {
    const response = await httpClient.get<PaginatedResponse<AuthUser>>('/users', {
      params: {
        page: 1,
        limit: 10,
        search,
      },
    });
    return response.data.data;
  },

  async getProfile(): Promise<AuthUser> {
    const response = await httpClient.get<ApiResponse<AuthUser>>('/users/me');
    return response.data.data;
  },

  async updateProfile(userId: string, payload: UpdateProfilePayload): Promise<AuthUser> {
    const response = await httpClient.patch<ApiResponse<AuthUser>>(`/users/${userId}`, payload);
    return response.data.data;
  },

  async changePassword(payload: ChangePasswordPayload): Promise<{ changedAt: string }> {
    const response = await httpClient.patch<ApiResponse<{ changedAt: string }>>(
      '/auth/change-password',
      payload,
    );
    return response.data.data;
  },

  async getAvatarUploadUrl(
    userId: string,
    payload: AvatarUploadPayload,
  ): Promise<AvatarUploadResponse> {
    const response = await httpClient.post<ApiResponse<AvatarUploadResponse>>(
      `/users/${userId}/avatar`,
      payload,
    );
    return response.data.data;
  },

  async uploadAvatar(uploadUrl: string, file: File): Promise<void> {
    await axios.put(uploadUrl, file, {
      headers: {
        'Content-Type': file.type,
      },
    });
  },
};
