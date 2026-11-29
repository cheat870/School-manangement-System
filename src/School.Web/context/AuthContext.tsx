'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';
import { User, UserRole } from '@/lib/types';
import { api } from '@/lib/api';

interface AuthContextType {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  isInitializing: boolean;
  login: (username: string, password: string) => Promise<{ success: boolean; message?: string }>;
  logout: () => void;
  switchRole: (role: UserRole) => void;
  hasRole: (...roles: UserRole[]) => boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isInitializing, setIsInitializing] = useState<boolean>(true);

  useEffect(() => {
    let mounted = true;

    async function initAuth() {
      try {
        const savedToken = localStorage.getItem('sms_token');
        const loggedOut = localStorage.getItem('sms_logged_out') === '1';

        if (savedToken && savedToken !== 'mock-initial-token' && savedToken !== 'mock-jwt-token') {
          const meRes = await api.getMe();
          if (mounted && meRes.success && meRes.data) {
            setUser(meRes.data);
            setToken(localStorage.getItem('sms_token'));
            localStorage.setItem('sms_user', JSON.stringify(meRes.data));
            setIsInitializing(false);
            return;
          }
          // Token expired / invalid and could not refresh
          localStorage.removeItem('sms_token');
          localStorage.removeItem('sms_refresh_token');
          localStorage.removeItem('sms_user');
        }

        // First-visit / auto-connect with real backend DB JWT if user did not log out
        if (!loggedOut) {
          const loginRes = await api.login('admin', 'Admin@123');
          if (mounted && loginRes.success && loginRes.data) {
            setUser(loginRes.data.user);
            setToken(loginRes.data.accessToken);
            localStorage.setItem('sms_token', loginRes.data.accessToken);
            if (loginRes.data.refreshToken) {
              localStorage.setItem('sms_refresh_token', loginRes.data.refreshToken);
            }
            localStorage.setItem('sms_user', JSON.stringify(loginRes.data.user));
          }
        }
      } finally {
        if (mounted) setIsInitializing(false);
      }
    }

    initAuth();
    return () => {
      mounted = false;
    };
  }, []);

  const login = async (username: string, password: string) => {
    setIsLoading(true);
    try {
      const res = await api.login(username, password);
      if (res.success && res.data) {
        localStorage.removeItem('sms_logged_out');
        localStorage.setItem('sms_token', res.data.accessToken);
        if (res.data.refreshToken) {
          localStorage.setItem('sms_refresh_token', res.data.refreshToken);
        }
        localStorage.setItem('sms_user', JSON.stringify(res.data.user));
        setUser(res.data.user);
        setToken(res.data.accessToken);
        setIsLoading(false);
        return { success: true };
      } else {
        setIsLoading(false);
        return { success: false, message: res.error?.message || 'Invalid username or password' };
      }
    } catch {
      setIsLoading(false);
      return { success: false, message: 'Cannot connect to backend database API (http://localhost:5000).' };
    }
  };

  const logout = () => {
    const refreshToken = localStorage.getItem('sms_refresh_token') || undefined;
    api.logout(refreshToken).catch(() => {});
    setUser(null);
    setToken(null);
    localStorage.setItem('sms_logged_out', '1');
    localStorage.removeItem('sms_user');
    localStorage.removeItem('sms_token');
    localStorage.removeItem('sms_refresh_token');
  };

  const switchRole = (role: UserRole) => {
    if (!user) return;
    const updated: User = {
      ...user,
      role,
      roleName: role
    };
    setUser(updated);
    localStorage.setItem('sms_user', JSON.stringify(updated));
  };

  const hasRole = (...roles: UserRole[]) => {
    if (!user) return false;
    if (user.role === 'SuperAdmin') return true;
    return roles.includes(user.role);
  };

  return (
    <AuthContext.Provider value={{ user, token, isLoading, isInitializing, login, logout, switchRole, hasRole }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
