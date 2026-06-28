import { PropsWithChildren, useEffect, useMemo, useState } from 'react';
import type { AuthUser } from '@pms/contracts';

import { authService } from '../services/auth.service';
import { tokenStorage } from '../services/token-storage';
import { AuthContext, AuthContextValue } from './AuthContext';

export const AuthProvider = ({ children }: PropsWithChildren) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const restoreSession = async () => {
      const refreshToken = tokenStorage.getRefreshToken();

      if (!refreshToken) {
        setIsLoading(false);
        return;
      }

      try {
        const response = await authService.refresh();
        setUser(response.user);
      } catch {
        authService.clearTokens();
        setUser(null);
      } finally {
        setIsLoading(false);
      }
    };

    void restoreSession();
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isAuthenticated: !!user,
      isLoading,
      login: async (payload) => {
        const response = await authService.login(payload);
        setUser(response.user);
      },
      register: async (payload) => {
        await authService.register(payload);
      },
      logout: async () => {
        await authService.logout();
        setUser(null);
      },
    }),
    [isLoading, user],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
