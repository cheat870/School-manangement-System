'use client';

import React, { useEffect, useState } from 'react';
import { useLanguage } from '@/context/LanguageContext';
import { api } from '@/lib/api';
import { DashboardStats } from '@/lib/types';
import {
  Users,
  GraduationCap,
  BookOpen,
  CalendarCheck,
  TrendingUp,
  AlertCircle,
  ArrowUpRight,
  Sparkles,
  DollarSign
} from 'lucide-react';

export default function DashboardView() {
  const { t, locale } = useLanguage();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      const res = await api.getDashboardStats();
      if (res.success && res.data) {
        setStats(res.data);
      }
      setLoading(false);
    }
    load();
  }, []);

  if (loading) {
    return (
      <div className="flex h-96 items-center justify-center">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-blue-600 border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-blue-700 via-indigo-600 to-sky-600 p-6 sm:p-8 text-white shadow-xl shadow-blue-900/10">
        <div className="relative z-10 max-w-2xl">
          <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold backdrop-blur-md mb-3 border border-white/20">
            <Sparkles className="h-3.5 w-3.5" />
            <span>{locale === 'km' ? 'ប្រព័ន្ធគ្រប់គ្រងសាលាជំនាន់ថ្មី' : 'Next-Gen School Portal'}</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            {locale === 'km' ? 'សូមស្វាគមន៍មកកាន់វិទ្យាល័យ ព្រះស៊ីសុវត្ថិ' : 'Welcome to Preah Sisowath High School'}
          </h2>
          <p className="mt-2 text-sm sm:text-base text-blue-100/90 leading-relaxed">
            {locale === 'km'
              ? 'ទិដ្ឋភាពទូទៅនៃស្ថិតិសិស្ស វត្តមាន លទ្ធផលសិក្សា និងចំណូលថវិការបស់សាលារៀនសម្រាប់ថ្ងៃនេះ។'
              : 'Complete institutional dashboard covering admissions, daily attendance, grade evaluations, and fee collections.'}
          </p>
        </div>
        <div className="absolute -right-8 -bottom-10 h-64 w-64 rounded-full bg-white/10 blur-2xl pointer-events-none" />
      </div>

      {/* Top Metric Cards Grid */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {/* Total Students */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm hover:shadow-md transition-shadow">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-slate-500">{t.totalStudents}</span>
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
              <Users className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-4 flex items-baseline gap-2">
            <span className="text-3xl font-bold text-slate-900">{stats?.totalStudents || 0}</span>
            <span className="inline-flex items-center text-xs font-semibold text-emerald-600">
              <ArrowUpRight className="h-3.5 w-3.5" /> +100% active
            </span>
          </div>
        </div>

        {/* Total Teachers */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm hover:shadow-md transition-shadow">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-slate-500">{t.totalTeachers}</span>
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <GraduationCap className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-4 flex items-baseline gap-2">
            <span className="text-3xl font-bold text-slate-900">{stats?.totalTeachers || 0}</span>
            <span className="text-xs text-slate-400 font-medium">4 departments</span>
          </div>
        </div>

        {/* Active Classes */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm hover:shadow-md transition-shadow">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-slate-500">{t.totalClasses}</span>
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
              <BookOpen className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-4 flex items-baseline gap-2">
            <span className="text-3xl font-bold text-slate-900">{stats?.totalClasses || 0}</span>
            <span className="text-xs text-emerald-600 font-semibold">100% capacity</span>
          </div>
        </div>

        {/* Today's Attendance */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm hover:shadow-md transition-shadow">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-slate-500">{t.attendanceRate}</span>
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <CalendarCheck className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-4 flex items-baseline gap-2">
            <span className="text-3xl font-bold text-emerald-600">{stats?.todayAttendanceRate}%</span>
            <span className="text-xs text-slate-400 font-medium">Daily average</span>
          </div>
        </div>
      </div>

      {/* Financial Overview Row */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {/* Revenue Card */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between pb-4 border-b border-slate-100">
            <div>
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">{t.totalRevenue}</span>
              <div className="mt-1 text-2xl font-bold text-slate-900">${(stats?.totalRevenue || 0).toLocaleString()}</div>
            </div>
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <DollarSign className="h-6 w-6" />
            </div>
          </div>
          <div className="mt-4">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">{t.outstandingBalance}</span>
            <div className="mt-1 text-xl font-bold text-amber-600">${(stats?.outstandingTuition || 0).toLocaleString()}</div>
          </div>
        </div>

        {/* Revenue Bar Chart */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-bold text-slate-900">{t.revenueOverview}</h3>
            <span className="text-xs font-medium text-slate-400">USD ($)</span>
          </div>
          <div className="flex items-end justify-between gap-3 h-44 pt-6">
            {stats?.revenueChart.map((item, idx) => (
              <div key={idx} className="flex-1 flex flex-col items-center gap-2 h-full justify-end">
                <div className="w-full flex items-end justify-center gap-1.5 h-32">
                  <div
                    style={{ height: `${(item.collected / 35000) * 100}%` }}
                    className="w-full max-w-[20px] rounded-t-md bg-blue-600 hover:bg-blue-700 transition-all"
                    title={`Collected: $${item.collected}`}
                  />
                  <div
                    style={{ height: `${(item.invoiced / 35000) * 100}%` }}
                    className="w-full max-w-[20px] rounded-t-md bg-slate-200 hover:bg-slate-300 transition-all"
                    title={`Invoiced: $${item.invoiced}`}
                  />
                </div>
                <span className="text-xs font-semibold text-slate-500">{item.month}</span>
              </div>
            ))}
          </div>
          <div className="mt-4 flex items-center justify-center gap-6 text-xs font-semibold text-slate-600">
            <div className="flex items-center gap-2">
              <div className="h-3 w-3 rounded bg-blue-600" />
              <span>{locale === 'km' ? 'បានប្រមូល (Collected)' : 'Collected'}</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="h-3 w-3 rounded bg-slate-200" />
              <span>{locale === 'km' ? 'វិក្កយបត្រ (Invoiced)' : 'Invoiced'}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Weekly Attendance & Recent Activity */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Weekly Attendance Bars */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-bold text-slate-900">{t.weeklyAttendance}</h3>
            <span className="text-xs font-semibold text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-full">
              ~98% Present
            </span>
          </div>
          <div className="space-y-3 pt-2">
            {stats?.attendanceWeeklyChart.map((d, i) => (
              <div key={i} className="flex items-center gap-4 text-xs">
                <span className="w-10 font-bold text-slate-600">{d.day}</span>
                <div className="flex-1 h-6 rounded-lg bg-slate-100 overflow-hidden flex">
                  <div style={{ width: `${(d.present / 145) * 100}%` }} className="bg-emerald-500" title={`Present: ${d.present}`} />
                  <div style={{ width: `${(d.late / 145) * 100}%` }} className="bg-amber-400" title={`Late: ${d.late}`} />
                  <div style={{ width: `${(d.absent / 145) * 100}%` }} className="bg-red-400" title={`Absent: ${d.absent}`} />
                </div>
                <span className="w-12 text-right font-medium text-slate-500">{d.present} / 145</span>
              </div>
            ))}
          </div>
        </div>

        {/* Recent Activities */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm">
          <h3 className="text-base font-bold text-slate-900 mb-4">{t.recentActivities}</h3>
          <div className="space-y-4">
            {stats?.recentActivities.map((act, i) => (
              <div key={i} className="flex items-start gap-3.5 pb-3 border-b border-slate-100 last:border-0 last:pb-0">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-blue-600 mt-0.5">
                  <TrendingUp className="h-4 w-4" />
                </div>
                <div className="flex-1">
                  <div className="text-sm font-semibold text-slate-900">{act.title}</div>
                  <div className="text-xs text-slate-500">{act.description}</div>
                </div>
                <span className="text-xs text-slate-400 font-medium whitespace-nowrap">{act.timeAgo}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
