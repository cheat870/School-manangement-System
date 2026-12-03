'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';
import { User, UserRole } from '@/lib/types';
import { api, prefetchOfflineData } from '@/lib/api';
import { clearPersistedTabState } from '@/lib/usePersistedTab';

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
        const savedUserRaw = localStorage.getItem('sms_user');
        const loggedOut = localStorage.getItem('sms_logged_out') === '1';

        if (savedToken && savedToken !== 'mock-initial-token' && savedToken !== 'mock-jwt-token' && savedUserRaw && !loggedOut) {
          // Instant 0ms startup using cached user session, then verify silently in background
          try {
            const cachedUser = JSON.parse(savedUserRaw) as User;
            if (mounted && cachedUser) {
              setUser(cachedUser);
              setToken(savedToken);
              setIsInitializing(false);

              if (typeof navigator === 'undefined' || navigator.onLine) {
                api.getMe().then(async (meRes) => {
                  if (!mounted) return;
                  if (meRes.success && meRes.data) {
                    setUser(meRes.data);
                    setToken(localStorage.getItem('sms_token'));
                    localStorage.setItem('sms_user', JSON.stringify(meRes.data));
                    prefetchOfflineData().catch(() => {});
                  } else if (meRes.error?.code !== 'NETWORK_ERROR') {
                    // Token invalid / expired and refresh failed
                    localStorage.removeItem('sms_token');
                    localStorage.removeItem('sms_refresh_token');
                    localStorage.removeItem('sms_user');
                    if (cachedUser.username === 'admin') {
                      const reLogin = await api.login('admin', 'Admin@123');
                      if (mounted && reLogin.success && reLogin.data) {
                        setUser(reLogin.data.user);
                        setToken(reLogin.data.accessToken);
                        localStorage.setItem('sms_token', reLogin.data.accessToken);
                        if (reLogin.data.refreshToken) {
                          localStorage.setItem('sms_refresh_token', reLogin.data.refreshToken);
                        }
                        localStorage.setItem('sms_user', JSON.stringify(reLogin.data.user));
                        prefetchOfflineData().catch(() => {});
                        return;
                      }
                    }
                    if (mounted) {
                      setUser(null);
                      setToken(null);
                    }
                  }
                }).catch(() => {});
              }
              return;
            }
          } catch {}
        }

        if (savedToken && savedToken !== 'mock-initial-token' && savedToken !== 'mock-jwt-token') {
          const meRes = await api.getMe();
          if (mounted && meRes.success && meRes.data) {
            setUser(meRes.data);
            setToken(localStorage.getItem('sms_token'));
            localStorage.setItem('sms_user', JSON.stringify(meRes.data));
            setIsInitializing(false);
            prefetchOfflineData().catch(() => {});
            return;
          }

          // Preserve offline session when server cannot be reached due to network outage
          if (meRes.error?.code === 'NETWORK_ERROR' && savedUserRaw) {
            try {
              const cachedUser = JSON.parse(savedUserRaw) as User;
              if (mounted) {
                setUser(cachedUser);
                setToken(savedToken);
                setIsInitializing(false);
                return;
              }
            } catch {}
          }

          // Token expired / invalid and could not refresh (401/403)
          if (meRes.error?.code !== 'NETWORK_ERROR') {
            localStorage.removeItem('sms_token');
            localStorage.removeItem('sms_refresh_token');
            localStorage.removeItem('sms_user');
          }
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
            prefetchOfflineData().catch(() => {});
          } else if (savedUserRaw && savedToken) {
            try {
              const cachedUser = JSON.parse(savedUserRaw) as User;
              if (mounted) {
                setUser(cachedUser);
                setToken(savedToken);
              }
            } catch {}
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
        prefetchOfflineData().catch(() => {});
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
    clearPersistedTabState();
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
