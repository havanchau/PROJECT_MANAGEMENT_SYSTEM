import { AuthUser } from '@pms/contracts';

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  user: AuthUser;
}
