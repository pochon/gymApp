import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { AuthContextValue, User } from '../types/domain';
import { apiCall, getToken, setToken } from '../api/client';
import type { LoginResult } from '../api/types';

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setLocalToken] = useState<string | null>(getToken());
  const [loading, setLoading] = useState(Boolean(getToken()));

  useEffect(() => {
    if (!getToken()) {
      setLoading(false);
      return;
    }
    let active = true;
    apiCall<{ user: User }>('auth.me')
      .then((response) => {
        if (active) {
          setUser(response.user);
          setLocalToken(getToken());
        }
      })
      .catch(() => {
        if (active) {
          setToken(null);
          setLocalToken(null);
          setUser(null);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const handler = () => {
      setUser(null);
      setLocalToken(null);
    };
    window.addEventListener('gymapp:unauthorized', handler);
    return () => window.removeEventListener('gymapp:unauthorized', handler);
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const response = await apiCall<LoginResult>('auth.login', { email, password });
    setToken(response.token);
    setLocalToken(response.token);
    setUser(response.user);
  }, []);

  const logout = useCallback(async () => {
    try {
      await apiCall('auth.logout');
    } catch {
      // El cierre local de sesión no debe fallar por red.
    }
    setToken(null);
    setLocalToken(null);
    setUser(null);
  }, []);

  const refreshUser = useCallback(async () => {
    const response = await apiCall<{ user: User }>('auth.me');
    setUser(response.user);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({ user, token, loading, login, logout, refreshUser }),
    [user, token, loading, login, logout, refreshUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth debe usarse dentro de AuthProvider');
  return ctx;
}
