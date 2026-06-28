# TICKET-019: Frontend - Auth Service & Token Management

| Field | Value |
|---|---|
| **Ticket ID** | TICKET-019 |
| **Phase** | Phase 1 - Foundation |
| **Module** | Frontend / Authentication |
| **Priority** | Critical |
| **Estimated Effort** | 5 story points |
| **Dependencies** | TICKET-003, TICKET-013, TICKET-014 |

---

## Description

Implement the entire authentication flow in the frontend including:

1. **Auth Service**: API calls for login, register, refresh, logout
2. **Token Management**: Store and manage access token + refresh token
3. **Axios Interceptors**: Automatically attach token to request, auto-refresh when 401
4. **Auth Hook**: `useAuth()` hook provides auth state and methods
5. **ProtectedRoute**: Component protects routes that need authentication

This is the most important ticket for frontend auth, connecting all auth components together.

---

## Acceptance Criteria

- [x] `authService` provides methods: `login()`, `register()`, `refresh()`, `logout()`
- [x] Axios request interceptor automatically attaches the `Authorization: Bearer <accessToken>` header
- [x] Axios response interceptor catch 401 -> automatically call refresh token -> retry original request
- [x] If refresh token also fails -> redirect to `/login`
- [x] Access token stored in memory (JavaScript variable, NOT localStorage)
- [x] Refresh token stored in localStorage (or httpOnly cookie if the backend supports it)
- [x] `useAuth()` hook returns: `{ user, isAuthenticated, isLoading, login, logout }`
- [x] `ProtectedRoute` component redirects to `/login` if not authenticated
- [x] When app loads, automatically check stored refresh token -> attempt refresh -> restore session
- [x] Race condition handling: multiple 401 requests only trigger 1 refresh
- [x] After logout: clear all tokens, redirect to `/login`

---

## Technical Notes

### Auth Service
```typescript
// src/services/auth.service.ts
class AuthService {
  private accessToken: string | null = null;

  setAccessToken(token: string | null) {
    this.accessToken = token;
  }

  getAccessToken(): string | null {
    return this.accessToken;
  }

  async login(data: LoginRequest): Promise<AuthResponse> {
    const response = await apiClient.post('/auth/login', data);
    this.handleAuthResponse(response.data.data);
    return response.data.data;
  }

  async register(data: RegisterRequest): Promise<void> {
    await apiClient.post('/auth/register', data);
  }

  async refresh(): Promise<AuthResponse> {
    const refreshToken = localStorage.getItem('refreshToken');
    if (!refreshToken) throw new Error('No refresh token');
    const response = await apiClient.post('/auth/refresh', { refreshToken });
    this.handleAuthResponse(response.data.data);
    return response.data.data;
  }

  async logout(): Promise<void> {
    try { await apiClient.post('/auth/logout'); } catch {}
    this.clearTokens();
  }

  private handleAuthResponse(data: AuthResponse) {
    this.accessToken = data.accessToken;
    localStorage.setItem('refreshToken', data.refreshToken);
  }

  clearTokens() {
    this.accessToken = null;
    localStorage.removeItem('refreshToken');
  }
}
```

### Axios Interceptor (401 Auto-Refresh)
```typescript
// Prevent multiple refresh calls
let isRefreshing = false;
let failedQueue: Array<{ resolve: Function; reject: Function }> = [];

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    
    if (error.response?.status === 401 && !originalRequest._retry) {
      if (isRefreshing) {
        // Queue this request
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        }).then(() => apiClient(originalRequest));
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        await authService.refresh();
        // Retry all queued requests
        failedQueue.forEach(({ resolve }) => resolve());
        failedQueue = [];
        return apiClient(originalRequest);
      } catch {
        failedQueue.forEach(({ reject }) => reject(error));
        failedQueue = [];
        authService.clearTokens();
        window.location.href = '/login';
        return Promise.reject(error);
      } finally {
        isRefreshing = false;
      }
    }
    return Promise.reject(error);
  }
);
```

### useAuth Hook
```typescript
// src/hooks/useAuth.ts
export const useAuth = () => {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    // On mount: try to restore session from refresh token
    const restoreSession = async () => {
      try {
        const data = await authService.refresh();
        setUser(data.user);
      } catch {
        // No valid session
      } finally {
        setIsLoading(false);
      }
    };
    restoreSession();
  }, []);

  const login = async (data: LoginRequest) => {
    const response = await authService.login(data);
    setUser(response.user);
  };

  const logout = async () => {
    await authService.logout();
    setUser(null);
  };

  return { user, isAuthenticated: !!user, isLoading, login, logout };
};
```

### ProtectedRoute
```typescript
const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isAuthenticated, isLoading } = useAuth();
  
  if (isLoading) return <Spin fullscreen />;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  
  return <>{children}</>;
};
```

---

## Files to Create/Modify

| Action | File Path |
|--------|-----------|
| Create | `frontend/src/services/auth.service.ts` |
| Create | `frontend/src/hooks/useAuth.ts` |
| Create | `frontend/src/components/auth/ProtectedRoute.tsx` |
| Create | `frontend/src/types/auth.types.ts` |
| Create | `frontend/src/store/auth.store.ts` (if using Zustand instead of Context) |
| Create | `frontend/src/contexts/AuthContext.tsx` (if using Context) |
| Modify | `frontend/src/services/api-client.ts` (add interceptors) |
| Modify | `frontend/src/routes/index.tsx` (wrap routes with ProtectedRoute) |
| Modify | `frontend/src/App.tsx` (wrap with AuthProvider) |

---

## Testing Requirements

- [ ] Unit test `authService.login`: calls API, stores tokens
- [ ] Unit test `authService.refresh`: calls refresh API, updates tokens
- [ ] Unit test `authService.logout`: clears all tokens
- [ ] Unit test axios interceptor: 401 -> auto refresh -> retry
- [ ] Unit test axios interceptor: refresh fails -> redirect to login
- [ ] Unit test axios interceptor: multiple 401s -> only 1 refresh call
- [ ] Unit test `useAuth`: initial load -> try restore session
- [ ] Unit test `ProtectedRoute`: not authenticated -> redirect to `/login`
- [ ] Unit test `ProtectedRoute`: authenticated -> render children
- [ ] Unit test `ProtectedRoute`: loading -> show spinner
