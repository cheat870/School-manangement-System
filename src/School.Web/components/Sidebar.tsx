'use client';

import React from 'react';
import Image from 'next/image';
import { useLanguage } from '@/context/LanguageContext';
import { useAuth } from '@/context/AuthContext';
import {
  LayoutDashboard,
  Users,
  GraduationCap,
  BookOpen,
  CalendarCheck,
  CalendarDays,
  Award,
  Megaphone,
  FileSpreadsheet,
  LogOut,
  SlidersHorizontal
} from 'lucide-react';

interface SidebarProps {
  currentTab: string;
  onSelectTab: (tab: string) => void;
  isMobileOpen: boolean;
  onCloseMobile: () => void;
}

export default function Sidebar({ currentTab, onSelectTab, isMobileOpen, onCloseMobile }: SidebarProps) {
  const { t, locale } = useLanguage();
  const { user, logout } = useAuth();

  const isTeacher = user?.role === 'Teacher';

  const navItems = isTeacher
    ? [
        { id: 'dashboard', label: locale === 'km' ? 'ទំព័រដើមគ្រូ' : 'Teacher Dashboard', icon: LayoutDashboard },
        { id: 'schedule', label: locale === 'km' ? 'កាលវិភាគបង្រៀន' : 'Teaching Schedule', icon: CalendarDays },
        { id: 'attendance', label: t.attendance, icon: CalendarCheck },
        { id: 'grades', label: t.grades, icon: Award },
        { id: 'students', label: locale === 'km' ? 'បញ្ជីសិស្ស' : 'Students', icon: Users },
        { id: 'announcements', label: t.announcements, icon: Megaphone },
      ]
    : [
        { id: 'dashboard', label: t.dashboard, icon: LayoutDashboard },
        { id: 'students', label: t.students, icon: Users },
        { id: 'teachers', label: t.teachers, icon: GraduationCap },
        { id: 'academics', label: t.academics, icon: BookOpen },
        { id: 'schedule', label: t.scheduleBuildings, icon: CalendarDays },
        { id: 'subject-config', label: t.subjectScoreConfig, icon: SlidersHorizontal },
        { id: 'attendance', label: t.attendance, icon: CalendarCheck },
        { id: 'grades', label: t.grades, icon: Award },
        { id: 'announcements', label: t.announcements, icon: Megaphone },
        { id: 'reports', label: t.reports, icon: FileSpreadsheet },
      ];

  return (
    <>
      {/* Mobile backdrop */}
      {isMobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm lg:hidden"
          onClick={onCloseMobile}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-72 flex-col bg-slate-900 text-slate-200 transition-transform duration-300 ease-in-out lg:static lg:translate-x-0 ${
          isMobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand Header */}
        <div className="flex h-20 items-center gap-3 border-b border-slate-800 px-6">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl shadow-lg shadow-blue-500/25 overflow-hidden">
            <Image
              src="/logo.svg"
              alt="SSMS Logo"
              width={44}
              height={44}
              className="h-11 w-11 object-cover"
              priority
            />
          </div>
          <div className="min-w-0">
            <div className="font-black text-white text-lg tracking-widest uppercase leading-tight">
              SSMS
            </div>
            <div className="text-xs text-blue-400 font-medium truncate">
              {locale === 'km' ? 'អនុវិទ្យាល័យ & វិទ្យាល័យ' : 'Secondary (Grades 7-12)'}
            </div>
          </div>
        </div>

        {/* User Card */}
        {user && (
          <div className="m-4 rounded-xl bg-slate-800/80 p-3.5 border border-slate-700/60 shadow-inner">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-600/30 text-blue-400 font-bold border border-blue-500/30 text-sm">
                {user.fullNameEnglish ? user.fullNameEnglish.charAt(0) : 'U'}
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-sm font-semibold text-white truncate">
                  {locale === 'km' ? user.fullNameKhmer : user.fullNameEnglish}
                </div>
                <div className="inline-flex items-center rounded-full bg-blue-500/10 px-2 py-0.5 text-xs font-medium text-blue-400 border border-blue-500/20">
                  {user.role === 'Teacher' ? (locale === 'km' ? 'លោកគ្រូ-អ្នកគ្រូ' : 'Teacher') : user.role}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Navigation Links */}
        <nav className="flex-1 space-y-1.5 px-3 py-2 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = currentTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  onSelectTab(item.id);
                  onCloseMobile();
                }}
                className={`group flex w-full items-center gap-3.5 rounded-xl px-4 py-3 text-sm font-medium transition-all ${
                  isActive
                    ? 'bg-blue-600 text-white shadow-md shadow-blue-600/30'
                    : 'text-slate-400 hover:bg-slate-800 hover:text-slate-100'
                }`}
              >
                <Icon
                  className={`h-5 w-5 transition-transform duration-200 group-hover:scale-110 ${
                    isActive ? 'text-white' : 'text-slate-400 group-hover:text-slate-200'
                  }`}
                />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Footer Logout */}
        <div className="border-t border-slate-800 p-4">
          <button
            onClick={logout}
            className="flex w-full items-center gap-3 rounded-xl px-4 py-2.5 text-sm font-medium text-red-400 hover:bg-red-500/10 hover:text-red-300 transition-colors"
          >
            <LogOut className="h-5 w-5" />
            <span>{t.logout}</span>
          </button>
        </div>
      </aside>
    </>
  );
}
