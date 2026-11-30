'use client';

import React, { useState } from 'react';
import { useLanguage } from '@/context/LanguageContext';
import { useAuth } from '@/context/AuthContext';
import { Menu, Globe, Shield, Bell, Cloud, Check, AlertCircle } from 'lucide-react';
import { UserRole } from '@/lib/types';
import { api } from '@/lib/api';

interface HeaderProps {
  onOpenMobile: () => void;
  title: string;
}

const roles: { role: UserRole; labelEn: string; labelKm: string }[] = [
  { role: 'SuperAdmin', labelEn: 'SuperAdmin', labelKm: 'អ្នកគ្រប់គ្រងប្រព័ន្ធ' },
  { role: 'SchoolAdmin', labelEn: 'High School Admin', labelKm: 'គណៈគ្រប់គ្រងវិទ្យាល័យ' },
  { role: 'Principal', labelEn: 'School Principal', labelKm: 'នាយកវិទ្យាល័យ' },
  { role: 'Teacher', labelEn: 'High School Teacher', labelKm: 'លោកគ្រូ / អ្នកគ្រូ' },
  { role: 'Accountant', labelEn: 'School Budget Officer', labelKm: 'គណនេយ្យ / ថវិកាសាលា' },
  { role: 'Registrar', labelEn: 'Academic Office', labelKm: 'ការិយាល័យសិក្សា' },
  { role: 'Student', labelEn: 'High School Student', labelKm: 'សិស្សវិទ្យាល័យ' },
  { role: 'Parent', labelEn: 'Parent / Guardian', labelKm: 'អាណាព្យាបាលសិស្ស' },
];

export default function Header({ onOpenMobile, title }: HeaderProps) {
  const { locale, toggleLocale } = useLanguage();
  const { user, switchRole } = useAuth();
  const [syncing, setSyncing] = useState(false);
  const [syncStatus, setSyncStatus] = useState<'idle' | 'success' | 'error'>('idle');

  const handleCloudSync = async () => {
    setSyncing(true);
    setSyncStatus('idle');
    try {
      const res = await api.syncToCloudStorage();
      if (res.success) {
        setSyncStatus('success');
        setTimeout(() => setSyncStatus('idle'), 4000);
      } else {
        setSyncStatus('error');
        setTimeout(() => setSyncStatus('idle'), 4000);
      }
    } catch {
      setSyncStatus('error');
      setTimeout(() => setSyncStatus('idle'), 4000);
    } finally {
      setSyncing(false);
    }
  };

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
        {/* Role Switcher (For Demo & Verification) */}
        <div className="hidden sm:flex items-center gap-2 rounded-xl bg-slate-100 p-1.5 border border-slate-200 text-xs">
          <Shield className="h-4 w-4 text-blue-600 ml-1.5" />
          <span className="text-slate-500 font-medium">Role:</span>
          <select
            value={user?.role || 'SuperAdmin'}
            onChange={(e) => switchRole(e.target.value as UserRole)}
            className="rounded-lg bg-white px-2.5 py-1 font-semibold text-slate-700 shadow-sm border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            {roles.map((r) => (
              <option key={r.role} value={r.role}>
                {locale === 'km' ? r.labelKm : r.labelEn}
              </option>
            ))}
          </select>
        </div>

        {/* Notifications Icon */}
        <button className="relative rounded-xl border border-slate-200 p-2.5 text-slate-600 hover:bg-slate-50 transition-colors">
          <Bell className="h-5 w-5" />
          <span className="absolute top-2 right-2 h-2 w-2 rounded-full bg-blue-600 animate-pulse" />
        </button>

        {/* Cloudflare R2 Sync Button */}
        <button
          onClick={handleCloudSync}
          disabled={syncing}
          title={locale === 'km' ? 'រក្សាទុកទិន្នន័យទៅ Cloudflare R2 (Cloud Storage)' : 'Sync Database to Cloudflare R2'}
          className={`flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold shadow-sm transition-all active:scale-95 ${
            syncStatus === 'success'
              ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
              : syncStatus === 'error'
              ? 'border-amber-300 bg-amber-50 text-amber-700'
              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
          }`}
        >
          {syncing ? (
            <Cloud className="h-4 w-4 animate-bounce text-blue-600" />
          ) : syncStatus === 'success' ? (
            <Check className="h-4 w-4 text-emerald-600" />
          ) : syncStatus === 'error' ? (
            <AlertCircle className="h-4 w-4 text-amber-600" />
          ) : (
            <Cloud className="h-4 w-4 text-blue-500" />
          )}
          <span className="hidden md:inline">
            {syncing
              ? (locale === 'km' ? 'កំពុង Sync...' : 'Syncing...')
              : syncStatus === 'success'
              ? (locale === 'km' ? 'បាន Sync ទៅ Cloud!' : 'Synced to Cloud!')
              : syncStatus === 'error'
              ? (locale === 'km' ? 'Sync មិនបានជោគជ័យ' : 'Sync Pending')
              : (locale === 'km' ? 'Cloud Sync' : 'Cloud Sync')}
          </span>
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
