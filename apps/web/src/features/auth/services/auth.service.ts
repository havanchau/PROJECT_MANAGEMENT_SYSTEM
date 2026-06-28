import type { ApiResponse, AuthResponse, AuthUser, LoginRequest, RegisterRequest } from '@pms/contracts';

import { httpClient, setupAuthInterceptors } from '@shared/api/http-client';

import { tokenStorage } from './token-storage';

class AuthService {
  constructor() {
    setupAuthInterceptors({
      getAccessToken: () => tokenStorage.getAccessToken(),
      refresh: () => this.refresh(),
      clearTokens: () => this.clearTokens(),
    });
  }

  async register(payload: RegisterRequest): Promise<AuthUser> {
    const response = await httpClient.post<ApiResponse<AuthUser>>('/auth/register', payload);
    return response.data.data;
  }

  async login(payload: LoginRequest): Promise<AuthResponse> {
    const response = await httpClient.post<ApiResponse<AuthResponse>>('/auth/login', payload);
    this.handleAuthResponse(response.data.data);
    return response.data.data;
  }

  async refresh(): Promise<AuthResponse> {
    const refreshToken = tokenStorage.getRefreshToken();

    if (!refreshToken) {
      throw new Error('No refresh token available');
    }

    const response = await httpClient.post<ApiResponse<AuthResponse>>(
      '/auth/refresh',
      { refreshToken },
      {
        skipAuthRefresh: true,
      },
    );

    this.handleAuthResponse(response.data.data);
    return response.data.data;
  }

  async logout(): Promise<void> {
    try {
      await httpClient.post('/auth/logout', null, {
        skipAuthRefresh: true,
      });
    } finally {
      this.clearTokens();
    }
  }

  clearTokens(): void {
    tokenStorage.clear();
  }

  private handleAuthResponse(response: ApiResponse<AuthResponse> | AuthResponse): void {
    const data = 'data' in response ? response.data : response;
    tokenStorage.setAccessToken(data.accessToken);
    tokenStorage.setRefreshToken(data.refreshToken);
  }
}

export const authService = new AuthService();
