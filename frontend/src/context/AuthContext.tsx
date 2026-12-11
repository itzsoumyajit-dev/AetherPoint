import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiRequest, getStoredToken, setStoredToken } from '../api/client';
import type { AuthActor } from '../types';

interface AuthContextValue {
  actor: AuthActor | null;
  loading: boolean;
  loginAdmin: (email: string, password: string) => Promise<void>;
  verifyUser: (userId: string, pin: string) => Promise<void>;
  logout: () => void;
  refreshSession: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [actor, setActor] = useState<AuthActor | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshSession = useCallback(async () => {
    const token = getStoredToken();
    if (!token) {
      setActor(null);
      setLoading(false);
      return;
    }
    try {
      const data = await apiRequest<{ actor: AuthActor }>('/api/auth/me');
      setActor(data.actor);
    } catch {
      setStoredToken(null);
      setActor(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshSession();
  }, [refreshSession]);

  const loginAdmin = useCallback(async (email: string, password: string) => {
    const data = await apiRequest<{ token: string; actor: AuthActor }>('/api/auth/admin/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    setStoredToken(data.token);
    setActor(data.actor);
  }, []);

  const verifyUser = useCallback(async (userId: string, pin: string) => {
    const data = await apiRequest<{ token: string; actor: AuthActor }>('/api/auth/user/verify', {
      method: 'POST',
      body: JSON.stringify({ userId, pin }),
    });
    setStoredToken(data.token);
    setActor(data.actor);
  }, []);

  const logout = useCallback(() => {
    setStoredToken(null);
    setActor(null);
  }, []);

  return (
    <AuthContext.Provider value={{ actor, loading, loginAdmin, verifyUser, logout, refreshSession }}>
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
