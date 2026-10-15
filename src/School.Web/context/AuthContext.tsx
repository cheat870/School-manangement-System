'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';
import { User, UserRole } from '@/lib/types';
import { api } from '@/lib/api';

interface AuthContextType {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  login: (username: string, password: string) => Promise<{ success: boolean; message?: string }>;
  logout: () => void;
  switchRole: (role: UserRole) => void;
  hasRole: (...roles: UserRole[]) => boolean;
}

const defaultAdminUser: User = {
  id: 1,
  username: 'admin',
  email: 'admin@school.edu.kh',
  fullNameKhmer: 'អ្នកគ្រប់គ្រង ប្រព័ន្ធ',
  fullNameEnglish: 'System Administrator',
  phone: '012345678',
  role: 'SuperAdmin',
  roleName: 'SuperAdmin',
  isActive: true,
  permissions: ['*']
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(defaultAdminUser);
  const [token, setToken] = useState<string | null>('mock-initial-token');
  const [isLoading, setIsLoading] = useState<boolean>(false);

  useEffect(() => {
    const savedUser = localStorage.getItem('sms_user');
    const savedToken = localStorage.getItem('sms_token');
    if (savedUser && savedToken) {
      try {
        setUser(JSON.parse(savedUser));
        setToken(savedToken);
      } catch {
        setUser(defaultAdminUser);
      }
    }
  }, []);

  const login = async (username: string, password: string) => {
    setIsLoading(true);
    try {
      const res = await api.login(username, password);
      if (res.success && res.data) {
        setUser(res.data.user);
        setToken(res.data.accessToken);
        localStorage.setItem('sms_user', JSON.stringify(res.data.user));
        localStorage.setItem('sms_token', res.data.accessToken);
        setIsLoading(false);
        return { success: true };
      } else {
        setIsLoading(false);
        return { success: false, message: res.error?.message || 'Invalid credentials' };
      }
    } catch {
      setIsLoading(false);
      return { success: false, message: 'Connection to authentication service failed' };
    }
  };

  const logout = () => {
    setUser(null);
    setToken(null);
    localStorage.removeItem('sms_user');
    localStorage.removeItem('sms_token');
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
    <AuthContext.Provider value={{ user, token, isLoading, login, logout, switchRole, hasRole }}>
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
