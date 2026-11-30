'use client';

import React from 'react';
import { useLanguage } from '@/context/LanguageContext';
import { useAuth } from '@/context/AuthContext';
import { Menu, Globe, Shield, Bell } from 'lucide-react';

interface HeaderProps {
  onOpenMobile: () => void;
  title: string;
}

export default function Header({ onOpenMobile, title }: HeaderProps) {
  const { locale, toggleLocale } = useLanguage();
  const { user } = useAuth();

  return (
    <header className="sticky top-0 z-30 flex h-20 items-center justify-between border-b border-slate-200 bg-white/95 px-6 backdrop-blur-md">
      {/* Left Title & Mobile Toggle */}
      <div className="flex items-center gap-4">
        <button
          onClick={onOpenMobile}
          className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
        >
          <Menu className="h-6 w-6" />
        </button>
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">{title}</h1>
          <p className="text-xs text-slate-500">
            {locale === 'km' ? 'ឆ្នាំសិក្សា ២០២៥-២០២៦ • ឆមាសទី១' : 'Academic Year 2025-2026 • Semester 1'}
          </p>
        </div>
      </div>

      {/* Right Controls */}
      <div className="flex items-center gap-3">
        {/* Role Badge */}
        <div className="hidden sm:flex items-center gap-2 rounded-xl bg-blue-50/90 px-3 py-1.5 border border-blue-200/70 text-xs shadow-sm">
          <Shield className="h-4 w-4 text-blue-600" />
          <span className="text-slate-500 font-medium">Role:</span>
          <span className="font-bold text-blue-700">
            {user?.role === 'Teacher' 
              ? (locale === 'km' ? 'លោកគ្រូ / អ្នកគ្រូ' : 'Teacher')
              : (locale === 'km' ? 'អ្នកគ្រប់គ្រងប្រព័ន្ធ' : 'SuperAdmin')}
          </span>
        </div>

        {/* Notifications Icon */}
        <button className="relative rounded-xl border border-slate-200 p-2.5 text-slate-600 hover:bg-slate-50 transition-colors">
          <Bell className="h-5 w-5" />
          <span className="absolute top-2 right-2 h-2 w-2 rounded-full bg-blue-600 animate-pulse" />
        </button>

        {/* Language Switcher */}
        <button
          onClick={toggleLocale}
          className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 shadow-sm hover:bg-slate-50 hover:border-slate-300 transition-all active:scale-95"
        >
          <Globe className="h-4 w-4 text-blue-600" />
          <span>{locale === 'km' ? 'ភាសាខ្មែរ (KH)' : 'English (EN)'}</span>
        </button>
      </div>
    </header>
  );
}
