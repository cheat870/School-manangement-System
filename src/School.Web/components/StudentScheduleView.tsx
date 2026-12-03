'use client';

import React, { useEffect, useState } from 'react';
import { useLanguage } from '@/context/LanguageContext';
import { api } from '@/lib/api';
import { Student, SchoolClass, Subject, TimetableSlot } from '@/lib/types';
import {
  CalendarDays,
  Clock,
  MapPin,
  Printer,
  User,
  GraduationCap,
  X,
  ShieldCheck,
  Calendar
} from 'lucide-react';

export interface LectureSession {
  id: string;
  dayOfWeek: 'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri' | 'Sat';
  startTime: string;
  endTime: string;
  courseCode: string;
  courseKhmer: string;
  courseEnglish: string;
  lecturerKhmer: string;
  lecturerEnglish: string;
  roomCode: string;
  color: string;
  isLab?: boolean;
}

const DAY_NUM_MAP: Record<number, 'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri' | 'Sat'> = {
  1: 'Mon',
  2: 'Tue',
  3: 'Wed',
  4: 'Thu',
  5: 'Fri',
  6: 'Sat'
};

const SLOT_COLORS = [
  'from-blue-600 to-indigo-600',
  'from-emerald-600 to-teal-600',
  'from-purple-600 to-pink-600',
  'from-amber-600 to-orange-600',
  'from-cyan-600 to-blue-600',
  'from-rose-600 to-red-600'
];

export default function StudentScheduleView() {
  const { locale } = useLanguage();

  const [dbStudents, setDbStudents] = useState<Student[]>([]);
  const [dbClasses, setDbClasses] = useState<SchoolClass[]>([]);
  const [dbSubjects, setDbSubjects] = useState<Subject[]>([]);
  const [dbSlots, setDbSlots] = useState<TimetableSlot[]>([]);
  const [loadingDb, setLoadingDb] = useState<boolean>(true);

  const [selectedStudentId, setSelectedStudentId] = useState<string>('');
  const [viewMode, setViewMode] = useState<'weekly' | 'daily'>('weekly');
  const [selectedDay, setSelectedDay] = useState<'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri' | 'Sat'>('Mon');
  const [isPrintSlipOpen, setIsPrintSlipOpen] = useState<boolean>(false);

  useEffect(() => {
    const cStu = api.cached.getStudents();
    const cCls = api.cached.getClasses();
    const cSub = api.cached.getSubjects();
    if (cStu?.success && cStu.data) {
      setDbStudents(cStu.data.items);
      if (cStu.data.items.length > 0) setSelectedStudentId(String(cStu.data.items[0].id));
    }
    if (cCls?.success && cCls.data) setDbClasses(cCls.data);
    if (cSub?.success && cSub.data) setDbSubjects(cSub.data);
    if (cStu?.data && cCls?.data && cSub?.data) {
      setLoadingDb(false);
    } else {
      setLoadingDb(true);
    }

    async function loadInitial() {
      const [stuRes, clsRes, subRes] = await Promise.all([
        api.getStudents(),
        api.getClasses(),
        api.getSubjects()
      ]);
      if (stuRes.success && stuRes.data) {
        setDbStudents(stuRes.data.items);
        if (stuRes.data.items.length > 0) {
          setSelectedStudentId(prev => prev || String(stuRes.data!.items[0].id));
        }
      }
      if (clsRes.success && clsRes.data) setDbClasses(clsRes.data);
      if (subRes.success && subRes.data) setDbSubjects(subRes.data);
      setLoadingDb(false);
    }
    loadInitial();
  }, []);

  const activeDbStudent =
    dbStudents.find(s => String(s.id) === selectedStudentId) || dbStudents[0];

  const activeDbClass =
    dbClasses.find(c => c.id === activeDbStudent?.currentClassId) ||
    dbClasses.find(c => c.name === activeDbStudent?.currentClassName) ||
    dbClasses[0];

  useEffect(() => {
    async function loadSlots() {
      if (!activeDbClass?.id) {
        setDbSlots([]);
        return;
      }
      const cachedSlots = api.cached.getTimetable(activeDbClass.id);
      if (cachedSlots?.success && cachedSlots.data) {
        setDbSlots(cachedSlots.data);
      }
      const res = await api.getTimetable(activeDbClass.id);
      if (res.success && res.data) {
        setDbSlots(res.data);
      } else if (!cachedSlots?.data) {
        setDbSlots([]);
      }
    }
    loadSlots();
  }, [activeDbClass?.id]);

  const activeSchedule: LectureSession[] = dbSlots.map((slot, idx) => {
    const matchedSubject = dbSubjects.find(
      sub =>
        sub.khmerName === slot.subjectName ||
        sub.englishName === slot.subjectName ||
        slot.subjectName.includes(sub.khmerName)
    );
    const roomStr = slot.room || activeDbClass?.roomNumber || 'បន្ទប់ 101';
    const dayKey = DAY_NUM_MAP[Number(slot.dayOfWeek)] || 'Mon';

    return {
      id: String(slot.id),
      dayOfWeek: dayKey,
      startTime: slot.startTime,
      endTime: slot.endTime,
      courseCode: matchedSubject?.code || `SUB-${idx + 1}`,
      courseKhmer: matchedSubject?.khmerName || slot.subjectName,
      courseEnglish: matchedSubject?.englishName || slot.subjectName,
      lecturerKhmer: slot.teacherName || 'គ្រូបង្រៀនប្រចាំមុខវិជ្ជា',
      lecturerEnglish: slot.teacherName || 'Subject Teacher',
      roomCode: roomStr,
      color: SLOT_COLORS[idx % SLOT_COLORS.length],
      isLab: roomStr.toLowerCase().includes('lab')
    };
  });

  const isLowerSec =
    (activeDbClass?.gradeLevel || activeDbStudent?.currentGradeLevel || '').includes('អនុវិទ្យាល័យ') ||
    /^[789]/.test(activeDbClass?.name || activeDbStudent?.currentClassName || '');

  const currentStudent = {
    admissionNo: activeDbStudent?.admissionNumber || '—',
    nameKhmer: activeDbStudent?.khmerName || (loadingDb ? 'កំពុងទាញយក...' : 'មិនទាន់មានសិស្ស'),
    nameEnglish: activeDbStudent?.englishName || 'Secondary Student',
    avatarUrl: activeDbStudent?.photoUrl || '',
    cohort: activeDbClass?.name || activeDbStudent?.currentClassName || '—',
    majorKhmer: activeDbClass?.gradeLevel || activeDbStudent?.currentGradeLevel || 'មធ្យមសិក្សា (ថ្នាក់ទី ៧-១២)',
    majorEnglish: isLowerSec ? 'Lower Secondary (Grades 7-9)' : 'Upper Secondary (Grades 10-12)',
    levelKhmer: isLowerSec ? 'អនុវិទ្យាល័យ (ថ្នាក់ទី ៧-៩)' : 'វិទ្យាល័យ (ថ្នាក់ទី ១០-១២)',
    academicYear: activeDbClass?.academicYearName || '2025-2026',
    advisorKhmer: activeDbClass?.homeroomTeacherName || 'គ្រូបន្ទុកថ្នាក់',
    totalPeriods: activeSchedule.length
  };

  const dailyLectures = activeSchedule
    .filter(s => s.dayOfWeek === selectedDay)
    .sort((a, b) => a.startTime.localeCompare(b.startTime));

  const distinctSlotPairs = Array.from(
    new Map(
      activeSchedule.map(s => [
        `${s.startTime}|${s.endTime}`,
        { start: s.startTime, end: s.endTime }
      ])
    ).values()
  ).sort((a, b) => a.start.localeCompare(b.start));

  const timeSlots: { start: string; end: string; label: string; session: string; isBreak?: boolean }[] = [];
  if (distinctSlotPairs.length === 0) {
    timeSlots.push(
      { start: '07:00', end: '07:50', label: '07:00 - 07:50', session: 'ម៉ោងទី១ (AM)' },
      { start: '08:00', end: '08:50', label: '08:00 - 08:50', session: 'ម៉ោងទី២ (AM)' },
      { start: '09:05', end: '09:55', label: '09:05 - 09:55', session: 'ម៉ោងទី៣ (AM)' },
      { start: '10:05', end: '10:55', label: '10:05 - 10:55', session: 'ម៉ោងទី៤ (AM)' },
      { start: '11:00', end: '14:00', label: '11:00 - 14:00', session: 'សម្រាកថ្ងៃត្រង់', isBreak: true },
      { start: '14:00', end: '14:50', label: '14:00 - 14:50', session: 'ម៉ោងទី៥ (PM)' },
      { start: '15:00', end: '15:50', label: '15:00 - 15:50', session: 'ម៉ោងទី៦ (PM)' }
    );
  } else {
    let insertedBreak = false;
    distinctSlotPairs.forEach((pair, index) => {
      if (!insertedBreak && pair.start >= '12:00' && index > 0) {
        timeSlots.push({
          start: '11:00',
          end: '14:00',
          label: '11:00 - 14:00',
          session: 'សម្រាកថ្ងៃត្រង់',
          isBreak: true
        });
        insertedBreak = true;
      }
      timeSlots.push({
        start: pair.start,
        end: pair.end,
        label: `${pair.start} - ${pair.end}`,
        session: pair.start < '12:00' ? 'ព្រឹក (AM)' : 'រសៀល (PM)'
      });
    });
  }

  const baseDays: { key: 'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri' | 'Sat'; km: string; en: string }[] = [
    { key: 'Mon', km: 'ថ្ងៃច័ន្ទ', en: 'Monday' },
    { key: 'Tue', km: 'ថ្ងៃអង្គារ', en: 'Tuesday' },
    { key: 'Wed', km: 'ថ្ងៃពុធ', en: 'Wednesday' },
    { key: 'Thu', km: 'ថ្ងៃព្រហស្បតិ៍', en: 'Thursday' },
    { key: 'Fri', km: 'ថ្ងៃសុក្រ', en: 'Friday' }
  ];
  const hasSaturday = activeSchedule.some(s => s.dayOfWeek === 'Sat');
  const daysList = hasSaturday
    ? [...baseDays, { key: 'Sat' as const, km: 'ថ្ងៃសៅរ៍', en: 'Saturday' }]
    : baseDays;

  const avatarInitials =
    currentStudent.nameEnglish
      .split(' ')
      .filter(Boolean)
      .map(n => n[0])
      .join('')
      .slice(0, 2) || currentStudent.nameKhmer.charAt(0);

  return (
    <div className="space-y-6">
      {/* HEADER & STUDENT PROFILE HERO */}
      <div className="relative overflow-hidden rounded-3xl border border-slate-200/80 bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 p-6 sm:p-8 text-white shadow-xl">
        <div className="absolute -right-20 -top-20 h-64 w-64 rounded-full bg-blue-500/10 blur-3xl" />
        <div className="absolute -left-20 -bottom-20 h-64 w-64 rounded-full bg-purple-500/10 blur-3xl" />

        <div className="relative z-10 flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5">
            <div className="relative flex h-18 w-18 sm:h-20 sm:w-20 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-500 p-1 shadow-lg shadow-blue-500/30">
              {currentStudent.avatarUrl ? (
                <img
                  src={currentStudent.avatarUrl}
                  alt={currentStudent.nameEnglish}
                  className="h-full w-full rounded-xl object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center rounded-xl bg-slate-900/40 text-xl sm:text-2xl font-black text-white backdrop-blur-sm">
                  {avatarInitials}
                </div>
              )}
              <div className="absolute -bottom-1 -right-1 flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500 ring-2 ring-slate-900">
                <ShieldCheck className="h-3.5 w-3.5 text-white" />
              </div>
            </div>

            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-md bg-blue-500/20 px-2.5 py-0.5 text-[11px] font-bold text-blue-300 border border-blue-500/30">
                  {currentStudent.admissionNo}
                </span>
                <span className="rounded-md bg-indigo-500/20 px-2.5 py-0.5 text-[11px] font-bold text-indigo-300 border border-indigo-500/30">
                  {currentStudent.cohort}
                </span>
                <span className="rounded-md bg-emerald-500/20 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300 border border-emerald-500/30">
                  {locale === 'km' ? 'គោលការណ៍ក្រសួង (MoEYS)' : 'MoEYS Standard Schedule'}
                </span>
              </div>
              <h1 className="mt-1.5 text-2xl sm:text-3xl font-black tracking-tight text-white">
                {locale === 'km' ? currentStudent.nameKhmer : currentStudent.nameEnglish}
                <span className="ml-2 text-sm sm:text-base font-normal text-slate-400">
                  ({locale === 'km' ? currentStudent.nameEnglish : currentStudent.nameKhmer})
                </span>
              </h1>
              <p className="mt-1 text-xs sm:text-sm text-slate-300 flex items-center gap-2 flex-wrap">
                <GraduationCap className="h-4 w-4 text-blue-400" />
                <span>{locale === 'km' ? currentStudent.majorKhmer : currentStudent.majorEnglish}</span>
                <span className="text-slate-600">•</span>
                <span>{locale === 'km' ? '១ម៉ោង = ៥០នាទី' : '50 min/period'}</span>
                <span className="text-slate-600">•</span>
                <span className="text-amber-400 font-semibold">
                  {currentStudent.totalPeriods} {locale === 'km' ? 'ម៉ោង/សប្តាហ៍' : 'Periods/Week'}
                </span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex flex-col">
              <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                {locale === 'km' ? 'ប្តូរសិស្ស / ថ្នាក់រៀន (ពីមូលដ្ឋានទិន្នន័យ)' : 'Select Student (Database)'}
              </label>
              <select
                value={selectedStudentId}
                onChange={(e) => setSelectedStudentId(e.target.value)}
                className="rounded-xl border border-slate-700 bg-slate-800/90 px-3.5 py-2 text-xs font-semibold text-white shadow-inner focus:border-blue-500 focus:outline-none"
              >
                {dbStudents.length === 0 ? (
                  <option value="">{loadingDb ? 'Loading...' : 'No students in DB'}</option>
                ) : (
                  dbStudents.map((stu) => (
                    <option key={stu.id} value={String(stu.id)}>
                      {stu.admissionNumber} - {stu.khmerName} ({stu.currentClassName || '—'})
                    </option>
                  ))
                )}
              </select>
            </div>

            <button
              onClick={() => setIsPrintSlipOpen(true)}
              className="mt-4 sm:mt-0 flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-4 py-2 text-xs font-bold text-white shadow-lg shadow-blue-600/30 transition-all hover:brightness-110 active:scale-95"
            >
              <Printer className="h-4 w-4" />
              <span>{locale === 'km' ? 'បោះពុម្ពកាលវិភាគ' : 'Print Timetable Slip'}</span>
            </button>
          </div>
        </div>

        {/* View Mode Tabs Pill */}
        <div className="mt-6 flex flex-wrap gap-2 border-t border-slate-800/80 pt-5">
          <button
            onClick={() => setViewMode('weekly')}
            className={`flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-all ${
              viewMode === 'weekly'
                ? 'bg-blue-600 text-white shadow-md shadow-blue-500/30'
                : 'bg-slate-800/70 text-slate-300 hover:bg-slate-800 hover:text-white'
            }`}
          >
            <CalendarDays className="h-4 w-4" />
            <span>{locale === 'km' ? 'កាលវិភាគប្រចាំសប្តាហ៍' : 'Weekly Timetable'}</span>
          </button>

          <button
            onClick={() => setViewMode('daily')}
            className={`flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-all ${
              viewMode === 'daily'
                ? 'bg-blue-600 text-white shadow-md shadow-blue-500/30'
                : 'bg-slate-800/70 text-slate-300 hover:bg-slate-800 hover:text-white'
            }`}
          >
            <Clock className="h-4 w-4" />
            <span>{locale === 'km' ? 'កាលវិភាគប្រចាំថ្ងៃ (Agenda)' : "Today's Agenda"}</span>
          </button>
        </div>
      </div>

      {/* VIEW MODE 1: WEEKLY TIMETABLE GRID */}
      {viewMode === 'weekly' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm">
            <div>
              <h2 className="text-base font-black text-slate-800">
                {locale === 'km' ? 'កាលវិភាគសិក្សាប្រចាំសប្តាហ៍ (ច័ន្ទ – សៅរ៍)' : 'Weekly Study Timetable (Mon – Sat)'}
              </h2>
              <p className="text-xs text-slate-500">
                {locale === 'km'
                  ? 'រៀបចំតាមគោលការណ៍ក្រសួងអប់រំ យុវជន និងកីឡា (១ម៉ោង = ៥០នាទី) • ទិន្នន័យផ្ទាល់ពី Database'
                  : 'Structured by MoEYS curriculum guidelines (50 min/period) • Live from SQLite Database'}
              </p>
            </div>
            <div className="flex items-center gap-3 text-xs text-slate-500">
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-blue-500" />
                <span>{locale === 'km' ? 'មុខវិជ្ជាទ្រឹស្តី' : 'Core Subjects'}</span>
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
                <span>{locale === 'km' ? 'អនុវត្ត / កុំព្យូទ័រ' : 'Lab / Practical'}</span>
              </span>
            </div>
          </div>

          <div className="overflow-x-auto rounded-3xl border border-slate-200/80 bg-white shadow-sm">
            <div className="min-w-[900px]">
              <div className={`grid ${daysList.length === 6 ? 'grid-cols-7' : 'grid-cols-6'} border-b border-slate-200 bg-slate-50/80 text-center text-xs font-bold text-slate-700`}>
                <div className="py-3.5 px-3 border-r border-slate-200 text-slate-400 uppercase tracking-wider text-[11px]">
                  {locale === 'km' ? 'ម៉ោងសិក្សា' : 'Time Slot'}
                </div>
                {daysList.map(d => (
                  <div key={d.key} className="py-3.5 px-3 border-r last:border-r-0 border-slate-200">
                    <div className="text-slate-800 font-black">{locale === 'km' ? d.km : d.en}</div>
                    <div className="text-[10px] text-slate-400 font-medium">{locale === 'km' ? d.en : d.km}</div>
                  </div>
                ))}
              </div>

              <div className="divide-y divide-slate-100">
                {timeSlots.map(slot => {
                  if (slot.isBreak) {
                    return (
                      <div key={slot.start} className={`grid ${daysList.length === 6 ? 'grid-cols-7' : 'grid-cols-6'} bg-amber-50/40 border-y border-amber-100`}>
                        <div className="py-3 px-3 text-center border-r border-amber-100 flex flex-col justify-center">
                          <span className="text-[11px] font-bold text-amber-700">{slot.label}</span>
                          <span className="text-[9px] text-amber-600/80">{slot.session}</span>
                        </div>
                        <div className={`${daysList.length === 6 ? 'col-span-6' : 'col-span-5'} py-2.5 px-6 flex items-center justify-center gap-2 text-xs font-semibold text-amber-700`}>
                          <Clock className="h-4 w-4 text-amber-600" />
                          <span>{locale === 'km' ? 'សម្រាកថ្ងៃត្រង់ & បរិភោគអាហារ (Lunch Break)' : 'Lunch Break'}</span>
                        </div>
                      </div>
                    );
                  }

                  return (
                    <div key={slot.start} className={`grid ${daysList.length === 6 ? 'grid-cols-7' : 'grid-cols-6'} hover:bg-slate-50/40 transition-colors`}>
                      <div className="py-4 px-3 text-center border-r border-slate-200 bg-slate-50/30 flex flex-col justify-center">
                        <span className="text-xs font-black text-slate-800">{slot.start}</span>
                        <span className="text-[10px] text-slate-400 font-medium">to {slot.end}</span>
                        <span className="mt-1 text-[9px] font-bold uppercase tracking-wider text-blue-600 bg-blue-50 py-0.5 px-1.5 rounded-md inline-block mx-auto">
                          {slot.session}
                        </span>
                      </div>

                      {daysList.map(d => {
                        const session = activeSchedule.find(
                          s => s.dayOfWeek === d.key && s.startTime === slot.start
                        );

                        return (
                          <div
                            key={d.key}
                            className="p-2 border-r last:border-r-0 border-slate-200 min-h-[115px] flex flex-col justify-between"
                          >
                            {session ? (
                              <div
                                className={`flex flex-col justify-between h-full rounded-2xl p-3 text-white shadow-md bg-gradient-to-br ${session.color}`}
                              >
                                <div>
                                  <div className="flex items-center justify-between gap-1 mb-1">
                                    <span className="rounded-md bg-black/25 px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-white">
                                      {session.courseCode}
                                    </span>
                                    <span className="text-[10px] font-bold text-white/90 bg-white/20 px-1.5 py-0.2 rounded">
                                      {locale === 'km' ? '៥០នាទី' : '50m'}
                                    </span>
                                  </div>

                                  <h4 className="text-xs font-black leading-tight text-white line-clamp-2">
                                    {locale === 'km' ? session.courseKhmer : session.courseEnglish}
                                  </h4>

                                  <p className="mt-1 text-[10px] text-white/85 font-medium flex items-center gap-1">
                                    <User className="h-3 w-3 shrink-0" />
                                    <span className="truncate">
                                      {locale === 'km' ? session.lecturerKhmer : session.lecturerEnglish}
                                    </span>
                                  </p>
                                </div>

                                <div className="mt-2 flex items-center gap-1.5 rounded-xl bg-black/25 px-2 py-1 text-[10px] font-bold text-amber-200">
                                  <MapPin className="h-3 w-3 text-amber-300 shrink-0" />
                                  <span className="truncate">{session.roomCode}</span>
                                </div>
                              </div>
                            ) : (
                              <div className="h-full rounded-xl border border-dashed border-slate-100 p-2 flex items-center justify-center text-[10px] text-slate-300">
                                —
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* VIEW MODE 2: DAILY AGENDA */}
      {viewMode === 'daily' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
            <div className="flex items-center gap-2">
              <Calendar className="h-5 w-5 text-blue-600" />
              <span className="text-sm font-bold text-slate-800">
                {locale === 'km' ? 'ជ្រើសរើសថ្ងៃដើម្បីមើលកាលវិភាគ៖' : 'Select Day to View Agenda:'}
              </span>
            </div>

            <div className="flex flex-wrap gap-2">
              {daysList.map(d => (
                <button
                  key={d.key}
                  onClick={() => setSelectedDay(d.key)}
                  className={`rounded-xl px-4 py-2 text-xs font-bold transition-all ${
                    selectedDay === d.key
                      ? 'bg-blue-600 text-white shadow-md shadow-blue-500/30'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {locale === 'km' ? d.km : d.en}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <div>
                <h3 className="text-lg font-black text-slate-900">
                  {daysList.find(d => d.key === selectedDay)?.[locale === 'km' ? 'km' : 'en']} — {locale === 'km' ? 'កាលវិភាគសិក្សា' : 'Daily Schedule'}
                </h3>
                <p className="text-xs text-slate-500">
                  {dailyLectures.length} {locale === 'km' ? 'ម៉ោងសិក្សាក្នុងថ្ងៃនេះ' : 'periods scheduled for this day'}
                </p>
              </div>
              <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-blue-600 border border-blue-200">
                {currentStudent.cohort}
              </span>
            </div>

            {dailyLectures.length === 0 ? (
              <div className="py-16 text-center">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
                  <Calendar className="h-7 w-7" />
                </div>
                <h4 className="mt-3 text-sm font-bold text-slate-700">
                  {locale === 'km' ? 'ពុំមានម៉ោងសិក្សានៅថ្ងៃនេះទេ' : 'No Classes Scheduled'}
                </h4>
              </div>
            ) : (
              <div className="mt-6 space-y-4">
                {dailyLectures.map((item, index) => (
                  <div
                    key={item.id}
                    className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 rounded-2xl border border-slate-200/80 bg-slate-50/60 p-5 hover:bg-slate-50 transition-all"
                  >
                    <div className="flex items-start gap-4">
                      <div className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-xl bg-blue-600 text-white shadow-md shadow-blue-500/20">
                        <span className="text-[10px] font-bold uppercase">{item.dayOfWeek}</span>
                        <span className="text-sm font-black">#{index + 1}</span>
                      </div>

                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-md bg-blue-100 text-blue-700 px-2.5 py-0.5 text-xs font-black">
                            {item.courseCode}
                          </span>
                          <span className="text-xs font-bold text-slate-500 flex items-center gap-1">
                            <Clock className="h-3.5 w-3.5 text-slate-400" />
                            {item.startTime} - {item.endTime}
                          </span>
                          <span className="rounded-md bg-slate-200 text-slate-700 px-2 py-0.5 text-[10px] font-bold">
                            {locale === 'km' ? '៥០ នាទី (១ ម៉ោងសិក្សា)' : '50 min (1 Period)'}
                          </span>
                        </div>

                        <h4 className="mt-1.5 text-base font-black text-slate-900">
                          {locale === 'km' ? item.courseKhmer : item.courseEnglish}
                        </h4>

                        <div className="mt-2 flex items-center gap-2 text-xs text-slate-600">
                          <User className="h-3.5 w-3.5 text-blue-500" />
                          <span className="font-medium">
                            {locale === 'km' ? item.lecturerKhmer : item.lecturerEnglish}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="text-right border-t md:border-t-0 pt-3 md:pt-0 w-full md:w-auto border-slate-200">
                      <div className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">
                        {locale === 'km' ? 'បន្ទប់សិក្សា' : 'Classroom'}
                      </div>
                      <div className="text-lg font-black text-blue-600">{item.roomCode}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* PRINT TIMETABLE SLIP MODAL */}
      {isPrintSlipOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm overflow-y-auto">
          <div className="relative w-full max-w-4xl rounded-3xl bg-white p-6 sm:p-10 shadow-2xl my-8">
            <div className="flex items-center justify-between pb-4 border-b border-slate-200 print:hidden">
              <h3 className="text-lg font-black text-slate-900">
                {locale === 'km' ? 'ប័ណ្ណកាលវិភាគសិក្សាប្រចាំសប្តាហ៍ (ព្រីន)' : 'Printable Weekly Timetable Slip'}
              </h3>
              <div className="flex gap-2">
                <button
                  onClick={() => window.print()}
                  className="flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white shadow-md hover:bg-blue-700"
                >
                  <Printer className="h-4 w-4" />
                  <span>{locale === 'km' ? 'បោះពុម្ព (Print / Save PDF)' : 'Print / Save PDF'}</span>
                </button>
                <button
                  onClick={() => setIsPrintSlipOpen(false)}
                  className="rounded-xl p-2 bg-slate-100 text-slate-500 hover:bg-slate-200"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="mt-6 text-center border-b-2 border-slate-900 pb-5">
              <div className="text-xs font-bold uppercase tracking-widest text-blue-700">
                ព្រះរាជាណាចក្រកម្ពុជា • ក្រសួងអប់រំ យុវជន និងកីឡា
              </div>
              <h2 className="mt-1 text-2xl font-black text-slate-900">
                តារាងកាលវិភាគសិក្សាប្រចាំសប្តាហ៍
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                {currentStudent.levelKhmer} • ឆ្នាំសិក្សា {currentStudent.academicYear} • ១ម៉ោង = ៥០នាទី
              </p>
            </div>

            <div className="my-5 grid grid-cols-2 sm:grid-cols-4 gap-4 rounded-xl bg-slate-50 p-4 border border-slate-200 text-xs">
              <div>
                <span className="text-[10px] text-slate-500 uppercase font-bold block">អត្តលេខសិស្ស (ID):</span>
                <span className="font-black text-slate-900">{currentStudent.admissionNo}</span>
              </div>
              <div>
                <span className="text-[10px] text-slate-500 uppercase font-bold block">ឈ្មោះសិស្ស (Name):</span>
                <span className="font-black text-slate-900">{currentStudent.nameKhmer} ({currentStudent.nameEnglish})</span>
              </div>
              <div>
                <span className="text-[10px] text-slate-500 uppercase font-bold block">ថ្នាក់រៀន (Class):</span>
                <span className="font-black text-blue-700">{currentStudent.cohort}</span>
              </div>
              <div>
                <span className="text-[10px] text-slate-500 uppercase font-bold block">ម៉ោងសិក្សាសរុប (Weekly Hours):</span>
                <span className="font-black text-emerald-700">{currentStudent.totalPeriods} ម៉ោង/សប្តាហ៍</span>
              </div>
            </div>

            <div className="overflow-hidden rounded-xl border border-slate-300">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-100 border-b border-slate-300 text-[11px] font-black text-slate-800">
                    <th className="p-2.5 border-r border-slate-300">ថ្ងៃសិក្សា (Day)</th>
                    <th className="p-2.5 border-r border-slate-300">ម៉ោង (Time)</th>
                    <th className="p-2.5 border-r border-slate-300">កូដ & មុខវិជ្ជា (Subject)</th>
                    <th className="p-2.5 border-r border-slate-300">រយៈពេល</th>
                    <th className="p-2.5 border-r border-slate-300">គ្រូបង្រៀន (Teacher)</th>
                    <th className="p-2.5">បន្ទប់សិក្សា (Room)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {activeSchedule.map((session, idx) => (
                    <tr key={idx} className="hover:bg-slate-50">
                      <td className="p-2.5 font-bold border-r border-slate-200 text-blue-700">
                        {daysList.find(d => d.key === session.dayOfWeek)?.km} ({session.dayOfWeek})
                      </td>
                      <td className="p-2.5 font-semibold border-r border-slate-200 whitespace-nowrap">
                        {session.startTime} - {session.endTime}
                      </td>
                      <td className="p-2.5 border-r border-slate-200">
                        <span className="font-bold text-slate-900">{session.courseCode}:</span> {session.courseKhmer}
                      </td>
                      <td className="p-2.5 text-center font-bold border-r border-slate-200">
                        ៥០ នាទី
                      </td>
                      <td className="p-2.5 border-r border-slate-200">
                        {session.lecturerKhmer}
                      </td>
                      <td className="p-2.5 font-black text-blue-700">
                        {session.roomCode}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-6 flex justify-between items-end pt-4 border-t border-slate-200 text-xs text-slate-500">
              <div>
                <p>គ្រូបន្ទុកថ្នាក់ (Homeroom Teacher):</p>
                <p className="font-bold text-slate-900">{currentStudent.advisorKhmer}</p>
              </div>
              <div className="text-right">
                <p>រៀបចំតាមកម្មវិធីសិក្សាក្រសួងអប់រំ យុវជន និងកីឡា</p>
                <p className="font-bold text-slate-800 mt-1">ឆ្នាំសិក្សា {currentStudent.academicYear}</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
