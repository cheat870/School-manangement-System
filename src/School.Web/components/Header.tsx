'use client';

import React from 'react';
import { useLanguage } from '@/context/LanguageContext';
import { useAuth } from '@/context/AuthContext';
import { useOffline } from '@/context/OfflineContext';
import { Menu, Globe, Shield, Bell, Wifi, WifiOff, RefreshCw, CheckCircle2 } from 'lucide-react';

interface HeaderProps {
  onOpenMobile: () => void;
  title: string;
}

export default function Header({ onOpenMobile, title }: HeaderProps) {
  const { locale, toggleLocale } = useLanguage();
  const { user } = useAuth();
  const { isOnline, pendingCount, isSyncing, syncNotice, syncNow } = useOffline();

  return (
    <>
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
      <div className="flex items-center gap-2.5">
        {/* Online / Offline & Sync Status */}
        <div
          className={`flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold shadow-xs transition-colors ${
            isOnline
              ? 'border-emerald-200 bg-emerald-50/90 text-emerald-700'
              : 'border-amber-300 bg-amber-50 text-amber-800'
          }`}
          title={isOnline ? 'Connected to server' : 'Working offline using cached data'}
        >
          {isOnline ? (
            <Wifi className="h-3.5 w-3.5 text-emerald-600" />
          ) : (
            <WifiOff className="h-3.5 w-3.5 text-amber-600" />
          )}
          <span className="hidden md:inline">
            {isOnline
              ? (locale === 'km' ? 'Online' : 'Online')
              : (locale === 'km' ? 'គ្មានអ៊ីនធឺណិត (Offline)' : 'Offline Mode')}
          </span>
        </div>

        {pendingCount > 0 && (
          <button
            type="button"
            onClick={syncNow}
            disabled={!isOnline || isSyncing}
            className="flex items-center gap-1.5 rounded-xl border border-indigo-300 bg-indigo-50 px-3 py-1.5 text-xs font-bold text-indigo-700 shadow-xs hover:bg-indigo-100 disabled:opacity-60"
            title={locale === 'km' ? 'ចុចដើម្បីបញ្ជូនទិន្នន័យ Offline ទៅ Database' : 'Sync pending offline changes'}
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
            <span>
              {isSyncing
                ? (locale === 'km' ? 'កំពុង Sync...' : 'Syncing...')
                : (locale === 'km' ? `រង់ចាំ Sync (${pendingCount})` : `Sync (${pendingCount})`)}
            </span>
          </button>
        )}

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

    {!isOnline && (
      <div className="no-print border-b border-amber-200 bg-amber-50 px-6 py-2 text-xs font-semibold text-amber-900 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <WifiOff className="h-4 w-4 text-amber-600 shrink-0" />
          <span>
            {locale === 'km'
              ? 'អ្នកកំពុងប្រើប្រាស់ក្នុងមុខងារគ្មានអ៊ីនធឺណិត (Offline Mode) — ទិន្នន័យដែលអ្នករក្សាទុកនឹងត្រូវបញ្ជូនទៅ Database ដោយស្វ័យប្រវត្តិនៅពេលមាន Internet វិញ។'
              : 'You are working in Offline Mode — changes you save are stored locally and will sync automatically once internet returns.'}
          </span>
        </div>
        {pendingCount > 0 && (
          <span className="rounded-full bg-amber-200/80 px-2.5 py-0.5 font-bold text-amber-950">
            {locale === 'km' ? `ទិន្នន័យរង់ចាំ Sync: ${pendingCount}` : `Pending Sync: ${pendingCount}`}
          </span>
        )}
      </div>
    )}

    {syncNotice && (
      <div className="no-print border-b border-emerald-200 bg-emerald-50 px-6 py-2 text-xs font-bold text-emerald-800 flex items-center gap-2">
        <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
        <span>{syncNotice}</span>
      </div>
    )}
    </>
  );
}
