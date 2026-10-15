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
  DollarSign,
  Award,
  Layers,
  PieChart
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

  // GPA Distribution Data for University Students
  const gpaDistribution = [
    { grade: 'A (4.0)', count: 28, percent: 35, color: 'bg-emerald-500' },
    { grade: 'B+ (3.5)', count: 24, percent: 30, color: 'bg-teal-500' },
    { grade: 'B (3.0)', count: 16, percent: 20, color: 'bg-blue-500' },
    { grade: 'C+ (2.5)', count: 8, percent: 10, color: 'bg-indigo-500' },
    { grade: 'C (2.0)', count: 4, percent: 5, color: 'bg-amber-500' },
  ];

  // Faculty Enrollment Breakdown Data
  const facultyDistribution = [
    { name: 'Science', khmer: 'វិទ្យាសាស្ត្រ', percent: 35, color: 'bg-blue-600', students: 68 },
    { name: 'Engineering', khmer: 'វិស្វកម្ម', percent: 25, color: 'bg-indigo-600', students: 48 },
    { name: 'Business', khmer: 'ពាណិជ្ជកម្ម', percent: 22, color: 'bg-sky-500', students: 42 },
    { name: 'IFL', khmer: 'ភាសាបរទេស', percent: 18, color: 'bg-teal-500', students: 35 },
  ];

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-blue-900 via-indigo-900 to-blue-800 p-6 sm:p-8 text-white shadow-xl shadow-blue-950/20">
        <div className="relative z-10 max-w-3xl">
          <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold backdrop-blur-md mb-3 border border-white/20">
            <Sparkles className="h-3.5 w-3.5 text-amber-300" />
            <span>{locale === 'km' ? 'ប្រព័ន្ធគ្រប់គ្រងសាកលវិទ្យាល័យឌីជីថល' : 'RUPP Higher Education Portal'}</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-black tracking-tight">
            {locale === 'km'
              ? 'សូមស្វាគមន៍មកកាន់សាកលវិទ្យាល័យភូមិន្ទភ្នំពេញ (RUPP)'
              : 'Welcome to Royal University of Phnom Penh'}
          </h2>
          <p className="mt-2 text-xs sm:text-sm text-blue-100/90 leading-relaxed">
            {locale === 'km'
              ? 'ផ្ទាំងគ្រប់គ្រងទិន្នន័យរួមស្តីពីនិស្សិត សាស្ត្រាចារ្យ ក្រេឌីតមុខវិជ្ជា ការបង់ថ្លៃសិក្សា KHQR និងប្រតិចារិកសិក្សា 4.0 GPA។'
              : 'Institutional intelligence hub covering undergraduate admissions, faculty workloads, credit-based courses, KHQR bursar collections, and 4.0 GPA transcripts.'}
          </p>
        </div>
        <div className="absolute -right-8 -bottom-10 h-64 w-64 rounded-full bg-blue-500/10 blur-3xl pointer-events-none" />
      </div>

      {/* Top Metric Cards Grid */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {/* Total Students */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm hover:shadow-md transition-shadow">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">{t.totalStudents}</span>
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
              <Users className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-4 flex items-baseline gap-2">
            <span className="text-3xl font-black text-slate-900">{stats?.totalStudents || 6}</span>
            <span className="inline-flex items-center text-xs font-semibold text-emerald-600">
              <ArrowUpRight className="h-3.5 w-3.5" /> 100% Active Undergrad
            </span>
          </div>
        </div>

        {/* Total Faculty Professors */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm hover:shadow-md transition-shadow">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">{t.totalTeachers}</span>
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <GraduationCap className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-4 flex items-baseline gap-2">
            <span className="text-3xl font-black text-slate-900">{stats?.totalTeachers || 4}</span>
            <span className="text-xs text-indigo-600 font-semibold">Ph.D. & Assoc. Prof</span>
          </div>
        </div>

        {/* Active Cohorts */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm hover:shadow-md transition-shadow">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">{t.totalClasses}</span>
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
              <BookOpen className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-4 flex items-baseline gap-2">
            <span className="text-3xl font-black text-slate-900">{stats?.totalClasses || 4}</span>
            <span className="text-xs text-sky-600 font-semibold">4 RUPP Faculties</span>
          </div>
        </div>

        {/* University Attendance / Lecture Turnout */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm hover:shadow-md transition-shadow">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">{t.attendanceRate}</span>
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <CalendarCheck className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-4 flex items-baseline gap-2">
            <span className="text-3xl font-black text-emerald-600">98.4%</span>
            <span className="text-xs text-slate-400 font-medium">Lecture Hall Turnout</span>
          </div>
        </div>
      </div>

      {/* University Visual Charts: GPA Distribution & Faculty Enrollment */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Visual GPA Distribution Bar Chart */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                {locale === 'km' ? 'ការបែងចែកនិទ្ទេស & GPA (GPA Distribution)' : 'Grade & 4.0 GPA Distribution'}
              </h3>
              <p className="text-xs text-slate-400">RUPP Credit Courses Cohort Analysis</p>
            </div>
            <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-xl">
              Average CGPA: 3.42
            </span>
          </div>

          <div className="space-y-3.5 pt-2">
            {gpaDistribution.map((item, idx) => (
              <div key={idx} className="space-y-1">
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span className="text-slate-700">{item.grade}</span>
                  <span className="text-slate-500">{item.count} students ({item.percent}%)</span>
                </div>
                <div className="h-3 w-full rounded-full bg-slate-100 overflow-hidden">
                  <div
                    style={{ width: `${item.percent}%` }}
                    className={`h-full rounded-full ${item.color} transition-all duration-500`}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
            <span>65% Honors Standing (GPA ≥ 3.50)</span>
            <span className="font-semibold text-emerald-600">0% Academic Probation</span>
          </div>
        </div>

        {/* Faculty Enrollment Breakdown */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  {locale === 'km' ? 'សមាមាត្រនិស្សិតតាមមហាវិទ្យាល័យ (Faculty Enrollment)' : 'Faculty Enrollment Share'}
                </h3>
                <p className="text-xs text-slate-400">Total 193 Enrolled Undergraduates</p>
              </div>
              <span className="text-xs font-bold text-blue-600 bg-blue-50 px-2.5 py-1 rounded-xl">
                4 Faculties
              </span>
            </div>

            {/* Segmented Progress Bar */}
            <div className="h-4 w-full rounded-full overflow-hidden flex shadow-inner mt-2">
              {facultyDistribution.map((f, i) => (
                <div
                  key={i}
                  style={{ width: `${f.percent}%` }}
                  className={`${f.color} hover:opacity-90 transition-opacity`}
                  title={`${f.name}: ${f.percent}%`}
                />
              ))}
            </div>

            {/* Legend Grid */}
            <div className="mt-5 grid grid-cols-2 gap-3 text-xs">
              {facultyDistribution.map((f, i) => (
                <div key={i} className="rounded-xl bg-slate-50 p-3 border border-slate-100 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className={`h-3 w-3 rounded-md ${f.color}`} />
                    <div>
                      <div className="font-bold text-slate-800">{f.name}</div>
                      <div className="text-[10px] text-slate-400">{f.khmer}</div>
                    </div>
                  </div>
                  <span className="font-black text-slate-900">{f.percent}%</span>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-5 pt-3 border-t border-slate-100 text-xs text-slate-400 flex justify-between">
            <span>Largest cohort: Computer Science (B.Sc.)</span>
            <span className="font-semibold text-blue-600">RUPP Main Campus</span>
          </div>
        </div>
      </div>

      {/* Financial Overview & Monthly Revenue Chart */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {/* Tuition Revenue KPI Card */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <div>
                <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">{t.totalRevenue}</span>
                <div className="mt-1 text-3xl font-black text-slate-900">
                  ${(stats?.totalRevenue || 700).toLocaleString()}
                </div>
              </div>
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
                <DollarSign className="h-6 w-6" />
              </div>
            </div>

            <div className="mt-4">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">{t.outstandingBalance}</span>
              <div className="mt-1 text-xl font-black text-amber-600">
                ${(stats?.outstandingTuition || 650).toLocaleString()}
              </div>
            </div>
          </div>

          {/* Collection Rate Progress */}
          <div className="mt-6 pt-4 border-t border-slate-100">
            <div className="flex justify-between text-xs font-bold mb-1">
              <span className="text-slate-600">Credit Fee Collection Rate</span>
              <span className="text-emerald-600">52%</span>
            </div>
            <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
              <div style={{ width: '52%' }} className="h-full rounded-full bg-emerald-500" />
            </div>
          </div>
        </div>

        {/* Revenue Bar Chart */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-bold text-slate-900">{t.revenueOverview}</h3>
              <p className="text-xs text-slate-400">RUPP Monthly Credit Tuition Collections (USD)</p>
            </div>
            <span className="text-xs font-semibold text-slate-500 bg-slate-100 px-3 py-1 rounded-xl">
              USD ($)
            </span>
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

      {/* Weekly Lecture Attendance & University Activities */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Weekly Lecture Attendance */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-bold text-slate-900">{t.weeklyAttendance}</h3>
              <p className="text-xs text-slate-400">Weekly Lecture Hall Turnout</p>
            </div>
            <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full">
              ~98.4% Present
            </span>
          </div>

          <div className="space-y-3 pt-2">
            {stats?.attendanceWeeklyChart.map((d, i) => (
              <div key={i} className="flex items-center gap-4 text-xs">
                <span className="w-10 font-bold text-slate-700">{d.day}</span>
                <div className="flex-1 h-6 rounded-lg bg-slate-100 overflow-hidden flex">
                  <div style={{ width: `${(d.present / 145) * 100}%` }} className="bg-emerald-500" title={`Present: ${d.present}`} />
                  <div style={{ width: `${(d.late / 145) * 100}%` }} className="bg-amber-400" title={`Late: ${d.late}`} />
                  <div style={{ width: `${(d.absent / 145) * 100}%` }} className="bg-red-400" title={`Absent: ${d.absent}`} />
                </div>
                <span className="w-14 text-right font-bold text-slate-600">{d.present} / 145</span>
              </div>
            ))}
          </div>
        </div>

        {/* Recent University Activities */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm">
          <h3 className="text-base font-bold text-slate-900 mb-4">{t.recentActivities}</h3>
          <div className="space-y-4">
            {[
              { title: 'Credit Tuition Settled via ABA KHQR', description: 'Student Seng Dara settled Semester 1 tuition ($450) via Bakong KHQR', timeAgo: '12m ago' },
              { title: 'Academic Transcript Generated', description: 'Official transcript exported with 3.82 CGPA for Roth Thida', timeAgo: '45m ago' },
              { title: 'Midterm Grades Published', description: 'Dr. Sovann Lay submitted DBMS (CS301) evaluations', timeAgo: '2h ago' },
              { title: 'Course Registration Period', description: 'Add/Drop period opened for Faculty of Science Year 3', timeAgo: '4h ago' }
            ].map((act, i) => (
              <div key={i} className="flex items-start gap-3.5 pb-3 border-b border-slate-100 last:border-0 last:pb-0">
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-50 text-blue-600 mt-0.5">
                  <TrendingUp className="h-4 w-4" />
                </div>
                <div className="flex-1">
                  <div className="text-xs font-bold text-slate-900">{act.title}</div>
                  <div className="text-[11px] text-slate-500">{act.description}</div>
                </div>
                <span className="text-[10px] text-slate-400 font-medium whitespace-nowrap">{act.timeAgo}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
