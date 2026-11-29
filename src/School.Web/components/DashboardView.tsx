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
  PieChart,
  CheckCircle2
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

  // Grade & Mentions Distribution Data for High School (MoEYS BACII Standard)
  const gpaDistribution = [
    { grade: 'និទ្ទេស A (ល្អប្រសើរ / ≥90)', count: 28, percent: 35, color: 'bg-emerald-500' },
    { grade: 'និទ្ទេស B (ល្អណាស់ / 80-89)', count: 24, percent: 30, color: 'bg-teal-500' },
    { grade: 'និទ្ទេស C (ល្អ / 70-79)', count: 16, percent: 20, color: 'bg-blue-500' },
    { grade: 'និទ្ទេស D (ល្អបង្គួរ / 60-69)', count: 8, percent: 10, color: 'bg-indigo-500' },
    { grade: 'និទ្ទេស E (មធ្យម / 50-59)', count: 4, percent: 5, color: 'bg-amber-500' },
  ];

  // Secondary School Grade Level Breakdown Data (Live from Database)
  const paletteColors = ['bg-emerald-600', 'bg-amber-500', 'bg-purple-600', 'bg-violet-600', 'bg-indigo-500', 'bg-blue-500', 'bg-cyan-600', 'bg-teal-600'];
  const facultyDistribution = (stats?.gradeDistribution && stats.gradeDistribution.length > 0)
    ? stats.gradeDistribution.map((g, i) => ({
        name: g.className,
        khmer: g.gradeLevel,
        percent: g.percent,
        color: paletteColors[i % paletteColors.length],
        students: g.studentCount
      }))
    : [
        { name: '7A', khmer: 'ថ្នាក់ទី៧ (អនុវិទ្យាល័យ)', percent: 20, color: 'bg-cyan-600', students: 0 },
        { name: '8A', khmer: 'ថ្នាក់ទី៨ (អនុវិទ្យាល័យ)', percent: 18, color: 'bg-blue-500', students: 0 },
        { name: '9A', khmer: 'ថ្នាក់ទី៩ (ត្រៀមឌីប្លូម)', percent: 17, color: 'bg-indigo-500', students: 0 },
        { name: '10A', khmer: 'ថ្នាក់ទី១០ (មូលដ្ឋានទូទៅ)', percent: 16, color: 'bg-violet-600', students: 0 },
        { name: '12Sc-A', khmer: 'ថ្នាក់ទី១២ វិទ្យាសាស្ត្រ (បាក់ឌុប)', percent: 15, color: 'bg-emerald-600', students: 0 },
        { name: '12Soc-A', khmer: 'ថ្នាក់ទី១២ សង្គម (បាក់ឌុប)', percent: 14, color: 'bg-amber-500', students: 0 }
      ];

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-blue-900 via-indigo-900 to-blue-800 p-6 sm:p-8 text-white shadow-xl shadow-blue-950/20">
        <div className="relative z-10 max-w-3xl">
          <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold backdrop-blur-md mb-3 border border-white/20">
            <Sparkles className="h-3.5 w-3.5 text-amber-300" />
            <span>{locale === 'km' ? 'ប្រព័ន្ធគ្រប់គ្រងអនុវិទ្យាល័យ និងវិទ្យាល័យ' : 'Secondary School Portal (Grades 7-12)'}</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-black tracking-tight">
            {locale === 'km'
              ? 'សូមស្វាគមន៍មកកាន់ប្រព័ន្ធគ្រប់គ្រងសាលារៀន (ថ្នាក់ទី៧ ដល់ ទី១២)'
              : 'Welcome to Secondary School Management System (Grades 7-12)'}
          </h2>
          <p className="mt-2 text-xs sm:text-sm text-blue-100/90 leading-relaxed">
            {locale === 'km'
              ? 'ប្រព័ន្ធគ្រប់គ្រងរួមបញ្ចូលគ្នា៖ កម្រិតអនុវិទ្យាល័យ (ថ្នាក់ទី៧-៩ ត្រៀមឌីប្លូម) និងកម្រិតវិទ្យាល័យ (ថ្នាក់ទី១០-១២ ផ្នែកវិទ្យាសាស្ត្រ និងសង្គម ត្រៀមប្រឡងបាក់ឌុប BACII)។'
              : 'Integrated system covering Lower Secondary (Grades 7-9 / Diploma) and Upper Secondary (Grades 10-12 / Science & Social Science Tracks for National BACII).'}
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
              <ArrowUpRight className="h-3.5 w-3.5" /> 100% {locale === 'km' ? 'កំពុងសិក្សា' : 'Active Students'}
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
            <span className="text-xs text-indigo-600 font-semibold">{locale === 'km' ? 'គ្រូបង្រៀនកម្រិតឧត្តម' : 'High School Teachers'}</span>
          </div>
        </div>

        {/* Active Classes */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm hover:shadow-md transition-shadow">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">{t.totalClasses}</span>
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
              <BookOpen className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-4 flex items-baseline gap-2">
            <span className="text-3xl font-black text-slate-900">{stats?.totalClasses || 8}</span>
            <span className="text-xs text-sky-600 font-semibold">{locale === 'km' ? 'ថ្នាក់ទី៧ ដល់ ទី១២' : 'Grades 7 to 12'}</span>
          </div>
        </div>

        {/* High School Attendance Turnout */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm hover:shadow-md transition-shadow">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">{t.attendanceRate}</span>
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <CalendarCheck className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-4 flex items-baseline gap-2">
            <span className="text-3xl font-black text-emerald-600">98.4%</span>
            <span className="text-xs text-slate-400 font-medium">{locale === 'km' ? 'វត្តមានក្នុងថ្នាក់រៀន' : 'Daily Classroom Turnout'}</span>
          </div>
        </div>
      </div>

      {/* Visual Charts: Grade Mentions & Level Distribution */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Visual Mentions Distribution Bar Chart */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                {locale === 'km' ? 'ការបែងចែកនិទ្ទេសសិស្ស (Mentions Distribution)' : 'High School Mentions Distribution'}
              </h3>
              <p className="text-xs text-slate-400">{locale === 'km' ? 'ផ្អែកតាមស្តង់ដារប្រឡងបាក់ឌុប ក្រសួងអប់រំ' : 'MoEYS High School & BACII Standard'}</p>
            </div>
            <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-xl">
              {locale === 'km' ? 'មធ្យមភាគសាលា: ៨២.៥' : 'School Avg: 82.5%'}
            </span>
          </div>

          <div className="space-y-3.5 pt-2">
            {gpaDistribution.map((item, idx) => (
              <div key={idx} className="space-y-1">
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span className="text-slate-700">{item.grade}</span>
                  <span className="text-slate-500">{item.count} {locale === 'km' ? 'នាក់' : 'students'} ({item.percent}%)</span>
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
            <span>{locale === 'km' ? '៦៥% ទទួលបាននិទ្ទេសល្អប្រសើរ និងល្អណាស់' : '65% Rated Mention A & B'}</span>
            <span className="font-semibold text-emerald-600">{locale === 'km' ? 'អត្រាជាប់បាក់ឌុប ៩៨%' : '98% BACII Pass Rate'}</span>
          </div>
        </div>

        {/* Grade Level Breakdown */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  {locale === 'km' ? 'សមាមាត្រសិស្សតាមកម្រិតថ្នាក់ (Grade Level Share)' : 'Grade Level Distribution'}
                </h3>
                <p className="text-xs text-slate-400">
                  {locale === 'km' ? `សិស្សសកម្មក្នុង Database សរុប ${stats?.totalStudents ?? 0} នាក់` : `Total ${stats?.totalStudents ?? 0} Active Students in DB`}
                </p>
              </div>
              <span className="text-xs font-bold text-blue-600 bg-blue-50 px-2.5 py-1 rounded-xl">
                {locale === 'km' ? 'ថ្នាក់ទី៧ - ១២' : 'Grades 7-12'}
              </span>
            </div>

            {/* Segmented Progress Bar */}
            <div className="h-4 w-full rounded-full overflow-hidden flex shadow-inner mt-2 bg-slate-100">
              {facultyDistribution.map((f, i) => (
                <div
                  key={i}
                  style={{ width: `${Math.max(4, f.percent)}%` }}
                  className={`${f.color} hover:opacity-90 transition-opacity`}
                  title={`${f.name}: ${f.students} students (${f.percent}%)`}
                />
              ))}
            </div>

            {/* Legend Grid */}
            <div className="mt-5 grid grid-cols-2 gap-3 text-xs">
              {facultyDistribution.map((f, i) => (
                <div key={i} className="rounded-xl bg-slate-50 p-3 border border-slate-100 flex items-center justify-between">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className={`h-3 w-3 shrink-0 rounded-md ${f.color}`} />
                    <div className="min-w-0">
                      <div className="font-bold text-slate-800">{f.name}</div>
                      <div className="text-[10px] text-slate-400 truncate">{f.khmer}</div>
                    </div>
                  </div>
                  <span className="font-black text-slate-900 shrink-0 ml-2">{f.students} ({f.percent}%)</span>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-5 pt-3 border-t border-slate-100 text-xs text-slate-400 flex justify-between">
            <span>{locale === 'km' ? 'កម្រិតថ្នាក់: ថ្នាក់ទី៧ ដល់ ទី១២' : 'Grade Levels: Grades 7 to 12'}</span>
            <span className="font-semibold text-blue-600">{locale === 'km' ? 'អនុវិទ្យាល័យ & វិទ្យាល័យ' : 'Junior & Senior High'}</span>
          </div>
        </div>
      </div>

      {/* Public High School Operating Budget & Free Education Overview */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {/* Tuition Status Card */}
        <div className="rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-50/50 to-white p-6 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-4 border-b border-emerald-100">
              <div>
                <span className="text-xs font-bold text-emerald-800 uppercase tracking-wider">{t.outstandingBalance}</span>
                <div className="mt-1 text-2xl font-black text-emerald-700">
                  ឥតគិតថ្លៃ ១០០%
                </div>
              </div>
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
                <CheckCircle2 className="h-6 w-6" />
              </div>
            </div>

            <div className="mt-4">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">{t.totalRevenue}</span>
              <div className="mt-1 text-xl font-black text-blue-900">
                ${(stats?.schoolBudgetTotal && stats.schoolBudgetTotal > 0 ? stats.schoolBudgetTotal : 30500).toLocaleString()} / ឆ្នាំ (PB)
              </div>
              <p className="mt-1 text-xs text-slate-500 leading-relaxed">
                {locale === 'km'
                  ? 'សាលារដ្ឋមិនបង់ថ្លៃសិក្សាទេ! រដ្ឋាភិបាលធានាការអប់រំ និងផ្តល់សៀវភៅពុម្ពឥតគិតថ្លៃ។'
                  : 'Public school is 100% tuition-free. Funded by MoEYS Program Budgeting.'}
              </p>
            </div>
          </div>

          {/* Allocation Badge */}
          <div className="mt-6 pt-4 border-t border-emerald-100 flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-600">សៀវភៅពុម្ពចែកជូន</span>
            <span className="font-black text-emerald-700">ឥតគិតថ្លៃ (គ្រប់សិស្ស)</span>
          </div>
        </div>

        {/* Operational Budget Breakdown Chart */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-bold text-slate-900">{t.revenueOverview}</h3>
              <p className="text-xs text-slate-400">
                {locale === 'km' ? 'កញ្ចប់ថវិការដ្ឋសម្រាប់ដំណើរការសាលារដ្ឋ (ទិន្នន័យ Database)' : 'Public School MoEYS Operational Grants (USD)'}
              </p>
            </div>
            <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-xl">
              រដ្ឋាភិបាលកម្ពុជា • ក្រសួងអប់រំ
            </span>
          </div>

          <div className="flex items-end justify-between gap-3 h-44 pt-6">
            {(stats?.revenueChart && stats.revenueChart.length > 0
              ? stats.revenueChart.map(r => ({ month: r.month, disbursed: r.collected, allocated: r.invoiced }))
              : [
                  { month: 'តុលា', allocated: 5000, disbursed: 5000 },
                  { month: 'វិច្ឆិកា', allocated: 4500, disbursed: 4500 },
                  { month: 'ធ្នូ', allocated: 4800, disbursed: 4800 },
                  { month: 'មករា', allocated: 4200, disbursed: 4200 },
                  { month: 'កុម្ភៈ', allocated: 4600, disbursed: 4600 },
                  { month: 'មីនា', allocated: 5200, disbursed: 4000 }
                ]
            ).map((item, idx, arr) => {
              const maxVal = Math.max(1000, ...arr.map(x => Math.max(x.allocated, x.disbursed)));
              return (
                <div key={idx} className="flex-1 flex flex-col items-center gap-2 h-full justify-end">
                  <div className="w-full flex items-end justify-center gap-1.5 h-32">
                    <div
                      style={{ height: `${Math.max(8, (item.disbursed / maxVal) * 100)}%` }}
                      className="w-full max-w-[20px] rounded-t-md bg-emerald-600 hover:bg-emerald-700 transition-all"
                      title={`Disbursed: $${item.disbursed}`}
                    />
                    <div
                      style={{ height: `${Math.max(8, (item.allocated / maxVal) * 100)}%` }}
                      className="w-full max-w-[20px] rounded-t-md bg-slate-200 hover:bg-slate-300 transition-all"
                      title={`Allocated: $${item.allocated}`}
                    />
                  </div>
                  <span className="text-xs font-semibold text-slate-500">{item.month}</span>
                </div>
              );
            })}
          </div>

          <div className="mt-4 flex items-center justify-center gap-6 text-xs font-semibold text-slate-600">
            <div className="flex items-center gap-2">
              <div className="h-3 w-3 rounded bg-emerald-600" />
              <span>{locale === 'km' ? 'បានបើកផ្តល់ (Disbursed)' : 'Disbursed'}</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="h-3 w-3 rounded bg-slate-200" />
              <span>{locale === 'km' ? 'ថវិកាអនុម័ត (Allocated)' : 'Allocated'}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Weekly Attendance & School Activities */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Weekly Attendance */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-bold text-slate-900">{t.weeklyAttendance}</h3>
              <p className="text-xs text-slate-400">Live Attendance from Database</p>
            </div>
            <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full">
              {stats?.todayAttendanceRate ?? 98.4}% Present
            </span>
          </div>

          <div className="space-y-3 pt-2">
            {stats?.attendanceWeeklyChart.map((d, i) => {
              const dayTotal = d.present + d.late + d.absent;
              const denom = Math.max(1, dayTotal);
              return (
                <div key={i} className="flex items-center gap-4 text-xs">
                  <span className="w-10 font-bold text-slate-700">{d.day}</span>
                  <div className="flex-1 h-6 rounded-lg bg-slate-100 overflow-hidden flex">
                    {dayTotal > 0 ? (
                      <>
                        <div style={{ width: `${(d.present / denom) * 100}%` }} className="bg-emerald-500" title={`Present: ${d.present}`} />
                        <div style={{ width: `${(d.late / denom) * 100}%` }} className="bg-amber-400" title={`Late / Excused: ${d.late}`} />
                        <div style={{ width: `${(d.absent / denom) * 100}%` }} className="bg-red-400" title={`Absent: ${d.absent}`} />
                      </>
                    ) : (
                      <div className="w-full flex items-center justify-center text-[10px] text-slate-400">No entries</div>
                    )}
                  </div>
                  <span className="w-14 text-right font-bold text-slate-600">{d.present} / {dayTotal}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Recent School Activities */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm">
          <h3 className="text-base font-bold text-slate-900 mb-4">{t.recentActivities}</h3>
          <div className="space-y-4">
            {(stats?.recentActivities && stats.recentActivities.length > 0
              ? stats.recentActivities
              : [
                  { title: locale === 'km' ? 'ប្រព័ន្ធមូលដ្ឋានទិន្នន័យដំណើរការល្អ' : 'Database Active', description: locale === 'km' ? 'ទិន្នន័យសិស្ស និងការសិក្សាត្រូវបានផ្ទុកក្នុង SQLite Database ដោយសុវត្ថិភាព' : 'All school records are persisted securely in SQLite', timeAgo: 'Just now' }
                ]
            ).map((act, i) => (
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
