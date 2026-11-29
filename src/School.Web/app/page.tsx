'use client';

import React, { useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/context/LanguageContext';
import Sidebar from '@/components/Sidebar';
import Header from '@/components/Header';
import DashboardView from '@/components/DashboardView';
import StudentsView from '@/components/StudentsView';
import TeachersView from '@/components/TeachersView';
import AcademicsView from '@/components/AcademicsView';
import StudentScheduleView from '@/components/StudentScheduleView';
import CourseRegistrationView from '@/components/CourseRegistrationView';
import AttendanceView from '@/components/AttendanceView';
import GradesView from '@/components/GradesView';
import FinanceView from '@/components/FinanceView';
import AnnouncementsView from '@/components/AnnouncementsView';
import ReportsView from '@/components/ReportsView';
import { Sparkles, Globe, Lock, User as UserIcon, ArrowRight, ShieldCheck } from 'lucide-react';

export default function Home() {
  const { user, login, isLoading, isInitializing } = useAuth();
  const { t, locale, toggleLocale } = useLanguage();
  const [currentTab, setCurrentTab] = useState('dashboard');
  const [isMobileOpen, setIsMobileOpen] = useState(false);

  // Login form state
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('Admin@123');
  const [loginError, setLoginError] = useState('');

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    const res = await login(username, password);
    if (!res.success) {
      setLoginError(res.message || 'Invalid username or password');
    }
  };

  const selectDemoAccount = (u: string, p: string) => {
    setUsername(u);
    setPassword(p);
  };

  if (isInitializing) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 text-white">
        <div className="flex flex-col items-center gap-3">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-blue-500 border-t-transparent" />
          <p className="text-sm font-semibold text-blue-300">
            {locale === 'km' ? 'កំពុងភ្ជាប់ទៅមូលដ្ឋានទិន្នន័យ...' : 'Connecting to database...'}
          </p>
        </div>
      </div>
    );
  }

  // If NOT logged in, show Login Screen
  if (!user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 p-4 relative overflow-hidden">
        {/* Glow ambient background effects */}
        <div className="absolute -top-40 -left-40 h-96 w-96 rounded-full bg-blue-600/20 blur-3xl" />
        <div className="absolute -bottom-40 -right-40 h-96 w-96 rounded-full bg-indigo-600/20 blur-3xl" />

        {/* Language switch button on top right */}
        <div className="absolute top-6 right-6 z-20">
          <button
            onClick={toggleLocale}
            className="flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-900/80 px-4 py-2 text-xs font-semibold text-slate-300 shadow-md backdrop-blur-md hover:bg-slate-800"
          >
            <Globe className="h-4 w-4 text-blue-400" />
            <span>{locale === 'km' ? 'ភាសាខ្មែរ (KH)' : 'English (EN)'}</span>
          </button>
        </div>

        <div className="relative z-10 w-full max-w-md">
          {/* Card */}
          <div className="rounded-3xl border border-slate-800/80 bg-slate-900/90 p-8 shadow-2xl backdrop-blur-xl">
            <div className="text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-500 shadow-lg shadow-blue-500/30">
                <Sparkles className="h-7 w-7 text-white" />
              </div>
              <h1 className="mt-4 text-2xl font-black text-white tracking-tight">
                {t.appTitle}
              </h1>
              <p className="mt-1 text-xs text-blue-400 font-medium">
                {t.schoolName}
              </p>
              <div className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 px-3 py-1 text-[11px] text-emerald-400 font-semibold">
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>{locale === 'km' ? 'វិទ្យាល័យរដ្ឋ • សិក្សាដោយឥតគិតថ្លៃ ១០០%' : 'Public High School • 100% Free Tuition'}</span>
              </div>
            </div>

            {loginError && (
              <div className="mt-5 rounded-xl bg-red-500/10 border border-red-500/20 p-3 text-xs text-red-400 text-center font-medium">
                {loginError}
              </div>
            )}

            <form onSubmit={handleLoginSubmit} className="mt-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1.5">
                  {locale === 'km' ? 'ឈ្មោះគណនី (Username)' : 'Username'}
                </label>
                <div className="relative">
                  <UserIcon className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                  <input
                    type="text"
                    required
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className="w-full rounded-xl border border-slate-800 bg-slate-950/80 py-2.5 pl-10 pr-4 text-sm text-white placeholder-slate-600 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                    placeholder="admin"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1.5">
                  {locale === 'km' ? 'ពាក្យសម្ងាត់ (Password)' : 'Password'}
                </label>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full rounded-xl border border-slate-800 bg-slate-950/80 py-2.5 pl-10 pr-4 text-sm text-white placeholder-slate-600 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                    placeholder="••••••••"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 py-3 text-sm font-bold text-white shadow-lg shadow-blue-600/30 hover:bg-blue-500 active:scale-[0.98] transition-all disabled:opacity-50"
              >
                <span>{isLoading ? 'Authenticating...' : locale === 'km' ? 'ចូលប្រើប្រាស់' : 'Log In'}</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>

            {/* Quick Demo Credentials */}
            <div className="mt-6 border-t border-slate-800 pt-5">
              <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block text-center mb-2.5">
                Quick Demo Accounts (Click to Fill):
              </span>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => selectDemoAccount('admin', 'Admin@123')}
                  className="rounded-lg bg-slate-800/60 p-2 text-left hover:bg-slate-800 border border-slate-700/50 text-slate-300"
                >
                  <div className="font-bold text-blue-400">SuperAdmin</div>
                  <div className="text-[10px] text-slate-500">admin / Admin@123</div>
                </button>
                <button
                  type="button"
                  onClick={() => selectDemoAccount('accountant', 'Accountant@123')}
                  className="rounded-lg bg-slate-800/60 p-2 text-left hover:bg-slate-800 border border-slate-700/50 text-slate-300"
                >
                  <div className="font-bold text-emerald-400">Accountant</div>
                  <div className="text-[10px] text-slate-500">accountant / Acc...</div>
                </button>
                <button
                  type="button"
                  onClick={() => selectDemoAccount('teacher.sok', 'Teacher@123')}
                  className="rounded-lg bg-slate-800/60 p-2 text-left hover:bg-slate-800 border border-slate-700/50 text-slate-300"
                >
                  <div className="font-bold text-indigo-400">Teacher</div>
                  <div className="text-[10px] text-slate-500">teacher.sok / Tea...</div>
                </button>
                <button
                  type="button"
                  onClick={() => selectDemoAccount('student.dara', 'Student@123')}
                  className="rounded-lg bg-slate-800/60 p-2 text-left hover:bg-slate-800 border border-slate-700/50 text-slate-300"
                >
                  <div className="font-bold text-amber-400">Student</div>
                  <div className="text-[10px] text-slate-500">student.dara / Stu...</div>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // MAIN LOGGED-IN PORTAL
  const getTabTitle = () => {
    switch (currentTab) {
      case 'dashboard': return t.dashboard;
      case 'students': return t.students;
      case 'teachers': return t.teachers;
      case 'academics': return t.academics;
      case 'schedule': return t.scheduleBuildings;
      case 'registration': return t.courseRegistration;
      case 'attendance': return t.attendance;
      case 'grades': return t.grades;
      case 'finance': return t.finance;
      case 'announcements': return t.announcements;
      case 'reports': return t.reports;
      default: return t.dashboard;
    }
  };

  return (
    <div className="flex min-h-screen bg-slate-50">
      {/* Sidebar */}
      <Sidebar
        currentTab={currentTab}
        onSelectTab={setCurrentTab}
        isMobileOpen={isMobileOpen}
        onCloseMobile={() => setIsMobileOpen(false)}
      />

      {/* Main Content Area */}
      <div className="flex flex-1 flex-col min-w-0">
        <Header
          onOpenMobile={() => setIsMobileOpen(true)}
          title={getTabTitle()}
        />

        <main className="flex-1 p-6 sm:p-8 max-w-7xl w-full mx-auto">
          {currentTab === 'dashboard' && <DashboardView />}
          {currentTab === 'students' && <StudentsView />}
          {currentTab === 'teachers' && <TeachersView />}
          {currentTab === 'academics' && <AcademicsView />}
          {currentTab === 'schedule' && <StudentScheduleView />}
          {currentTab === 'registration' && <CourseRegistrationView />}
          {currentTab === 'attendance' && <AttendanceView />}
          {currentTab === 'grades' && <GradesView />}
          {currentTab === 'finance' && <FinanceView />}
          {currentTab === 'announcements' && <AnnouncementsView />}
          {currentTab === 'reports' && <ReportsView />}
        </main>
      </div>
    </div>
  );
}
