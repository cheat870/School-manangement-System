'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';
import { User, UserRole } from '@/lib/types';
import { api, prefetchOfflineData } from '@/lib/api';
import { clearPersistedTabState } from '@/lib/usePersistedTab';

interface LoginFlowResult {
  success: boolean;
  message?: string;
  requiresTwoFactor?: boolean;
  challengeToken?: string;
  maskedEmail?: string;
  alertToken?: string;
}

interface AuthContextType {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  isInitializing: boolean;
  login: (username: string, password: string, loginPortal?: 'Admin' | 'Teacher') => Promise<LoginFlowResult>;
  verifyAdminOtp: (challengeToken: string, code: string) => Promise<LoginFlowResult>;
  resendAdminOtp: (challengeToken: string) => Promise<LoginFlowResult>;
  logout: () => void;
  switchRole: (role: UserRole) => void;
  hasRole: (...roles: UserRole[]) => boolean;
}

const EXPLICIT_LOGIN_KEY = 'sms_explicit_login';

function clearStoredSession(): void {
  localStorage.removeItem('sms_token');
  localStorage.removeItem('sms_refresh_token');
  localStorage.removeItem('sms_user');
  localStorage.removeItem(EXPLICIT_LOGIN_KEY);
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
        const hasExplicitLogin = localStorage.getItem(EXPLICIT_LOGIN_KEY) === '1';

        // Always show Login Page first unless the user explicitly signed in previously
        if (loggedOut || !hasExplicitLogin) {
          if (savedToken || savedUserRaw) {
            clearStoredSession();
            clearPersistedTabState();
          }
          return;
        }

        if (savedToken && savedToken !== 'mock-initial-token' && savedToken !== 'mock-jwt-token' && savedUserRaw) {
          // Instant 0ms startup using cached user session, then verify silently in background
          try {
            const cachedUser = JSON.parse(savedUserRaw) as User;
            if (mounted && cachedUser) {
              setUser(cachedUser);
              setToken(savedToken);
              setIsInitializing(false);

              if (typeof navigator === 'undefined' || navigator.onLine) {
                api.getMe().then((meRes) => {
                  if (!mounted) return;
                  if (meRes.success && meRes.data) {
                    setUser(meRes.data);
                    setToken(localStorage.getItem('sms_token'));
                    localStorage.setItem('sms_user', JSON.stringify(meRes.data));
                    prefetchOfflineData().catch(() => {});
                  } else if (meRes.error?.code !== 'NETWORK_ERROR') {
                    // Token invalid / expired and refresh failed -> return to Login Page
                    clearStoredSession();
                    clearPersistedTabState();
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
            clearStoredSession();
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

  const completeSignIn = (accessToken: string, refreshToken: string | undefined, loggedInUser: User) => {
    localStorage.removeItem('sms_logged_out');
    localStorage.setItem(EXPLICIT_LOGIN_KEY, '1');
    localStorage.setItem('sms_token', accessToken);
    if (refreshToken) {
      localStorage.setItem('sms_refresh_token', refreshToken);
    }
    localStorage.setItem('sms_user', JSON.stringify(loggedInUser));
    setUser(loggedInUser);
    setToken(accessToken);
    prefetchOfflineData().catch(() => {});
  };

  const login = async (username: string, password: string, loginPortal?: 'Admin' | 'Teacher'): Promise<LoginFlowResult> => {
    setIsLoading(true);
    try {
      const res = await api.login(username, password, loginPortal);
      if (res.success && res.data) {
        if (res.data.requiresTwoFactor && res.data.challengeToken) {
          setIsLoading(false);
          return {
            success: true,
            requiresTwoFactor: true,
            challengeToken: res.data.challengeToken,
            maskedEmail: res.data.maskedEmail,
            message: res.message
          };
        }
        if (res.data.user && res.data.accessToken) {
          completeSignIn(res.data.accessToken, res.data.refreshToken, res.data.user);
          setIsLoading(false);
          return { success: true };
        }
      }
      setIsLoading(false);
      return {
        success: false,
        message: res.error?.message || 'Invalid username or password',
        alertToken: res.error?.alertToken
      };
    } catch {
      setIsLoading(false);
      return { success: false, message: 'Cannot connect to backend database API.' };
    }
  };

  const verifyAdminOtp = async (challengeToken: string, code: string): Promise<LoginFlowResult> => {
    setIsLoading(true);
    try {
      const res = await api.verifyAdminOtp(challengeToken, code);
      if (res.success && res.data?.user && res.data.accessToken) {
        completeSignIn(res.data.accessToken, res.data.refreshToken, res.data.user);
        setIsLoading(false);
        return { success: true };
      }
      setIsLoading(false);
      return {
        success: false,
        message: res.error?.message || 'Invalid 9-digit verification code.',
        alertToken: res.error?.alertToken
      };
    } catch {
      setIsLoading(false);
      return { success: false, message: 'Cannot connect to backend verification service.' };
    }
  };

  const resendAdminOtp = async (challengeToken: string): Promise<LoginFlowResult> => {
    setIsLoading(true);
    try {
      const res = await api.resendAdminOtp(challengeToken);
      setIsLoading(false);
      if (res.success && res.data) {
        return {
          success: true,
          requiresTwoFactor: true,
          challengeToken: res.data.challengeToken || challengeToken,
          maskedEmail: res.data.maskedEmail,
          message: res.message
        };
      }
      return { success: false, message: res.error?.message || 'Failed to resend code.' };
    } catch {
      setIsLoading(false);
      return { success: false, message: 'Cannot connect to backend verification service.' };
    }
  };

  const logout = () => {
    const refreshToken = localStorage.getItem('sms_refresh_token') || undefined;
    api.logout(refreshToken).catch(() => {});
    setUser(null);
    setToken(null);
    localStorage.setItem('sms_logged_out', '1');
    clearStoredSession();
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
    <AuthContext.Provider
      value={{
        user,
        token,
        isLoading,
        isInitializing,
        login,
        verifyAdminOtp,
        resendAdminOtp,
        logout,
        switchRole,
        hasRole
      }}
    >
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
