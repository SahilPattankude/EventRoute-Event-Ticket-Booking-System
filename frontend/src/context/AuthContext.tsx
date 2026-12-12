import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useMemo,
  useState,
} from 'react';
import { createApiClient } from '../services/apiClient';
import { AuthResponse, PublicUser } from '../types/api';

const TOKEN_STORAGE_KEY = 'auth_token';
const USER_STORAGE_KEY = 'auth_user';

export interface AuthContextValue {
  user: PublicUser | null;
  token: string | null;
  isAuthenticated: boolean;
  isAdmin: boolean;
  login: (email: string, password: string) => Promise<AuthResponse>;
  register: (name: string, email: string, password: string) => Promise<AuthResponse>;
  logout: () => void;
  api: ReturnType<typeof createApiClient>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function readStoredAuth(): { token: string | null; user: PublicUser | null } {
  try {
    const token = localStorage.getItem(TOKEN_STORAGE_KEY);
    const rawUser = localStorage.getItem(USER_STORAGE_KEY);
    if (!token || !rawUser) {
      return { token: null, user: null };
    }
    const parsedUser = JSON.parse(rawUser) as PublicUser;
    if (!parsedUser || typeof parsedUser.id !== 'string') {
      return { token: null, user: null };
    }
    return { token, user: parsedUser };
  } catch {
    return { token: null, user: null };
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const initial = readStoredAuth();
  const [token, setToken] = useState<string | null>(initial.token);
  const [user, setUser] = useState<PublicUser | null>(initial.user);

  const persistAuth = useCallback((auth: AuthResponse) => {
    setToken(auth.token);
    setUser(auth.user);
    localStorage.setItem(TOKEN_STORAGE_KEY, auth.token);
    localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(auth.user));
  }, []);

  const logout = useCallback(() => {
    setToken(null);
    setUser(null);
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    localStorage.removeItem(USER_STORAGE_KEY);
  }, []);

  const api = useMemo(
    () =>
      createApiClient({
        getToken: () => token,
        onUnauthorized: logout,
        baseUrl: import.meta.env.VITE_API_BASE_URL,
      }),
    [token, logout]
  );

  const login = useCallback(
    async (email: string, password: string) => {
      const response = await api.login(email, password);
      persistAuth(response);
      return response;
    },
    [api, persistAuth]
  );

  const register = useCallback(
    async (name: string, email: string, password: string) => {
      const response = await api.register(name, email, password);
      persistAuth(response);
      return response;
    },
    [api, persistAuth]
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      token,
      isAuthenticated: Boolean(token && user),
      isAdmin: user?.role === 'admin',
      login,
      register,
      logout,
      api,
    }),
    [user, token, login, register, logout, api]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
