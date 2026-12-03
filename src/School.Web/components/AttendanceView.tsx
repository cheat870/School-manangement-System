'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useLanguage } from '@/context/LanguageContext';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/lib/api';
import { formatGregorianDateLabel, getCambodiaDateString } from '@/lib/dateUtils';
import { formatStudentCode } from '@/lib/studentUtils';
import {
  AttendanceRecord,
  AttendanceSubmissionNotification,
  AttendanceSubmissionStatus,
  StudentAttendanceCount,
  SchoolClass,
  Student,
  Teacher
} from '@/lib/types';
import { getHomeroomClassesForUser } from '@/lib/imageUtils';
import { Save, Send, CheckCircle2, AlertCircle, ClipboardCheck } from 'lucide-react';

interface AttendanceRow {
  studentId: number;
  admissionNo: string;
  nameKhmer: string;
  nameEnglish: string;
  gender?: string;
  status: AttendanceRecord['status'];
  remarks: string;
}

function buildAttendanceRows(students: Student[], existing: AttendanceRecord[]): AttendanceRow[] {
  const existingMap = new Map(existing.map(rec => [rec.studentId, rec]));
  return students.map(st => {
    const saved = existingMap.get(st.id);
    return {
      studentId: st.id,
      admissionNo: formatStudentCode(st.admissionNumber),
      nameKhmer: st.khmerName,
      nameEnglish: st.englishName || '',
      gender: st.gender === 'Female' ? 'ស្រី' : (st.gender === 'Male' ? 'ប្រុស' : '—'),
      status: saved ? saved.status : 'Present',
      remarks: saved?.remarks || ''
    };
  });
}

interface AttendanceViewProps {
  initialTarget?: { classId: number; date: string; key: number } | null;
}

export default function AttendanceView({ initialTarget }: AttendanceViewProps = {}) {
  const { t, locale } = useLanguage();
  const { user } = useAuth();
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [selectedClassId, setSelectedClassId] = useState<number>(initialTarget?.classId || 0);
  const [todayDate, setTodayDate] = useState<string>(() => getCambodiaDateString());
  const lastAutoDateRef = useRef<string>(getCambodiaDateString());
  const [attendanceDate, setAttendanceDate] = useState<string>(
    () => initialTarget?.date || getCambodiaDateString()
  );

  useEffect(() => {
    const syncToday = () => {
      const latest = getCambodiaDateString();
      setTodayDate(prevToday => (prevToday === latest ? prevToday : latest));
      if (latest !== lastAutoDateRef.current) {
        const prevAuto = lastAutoDateRef.current;
        lastAutoDateRef.current = latest;
        setAttendanceDate(prev => (prev === prevAuto ? latest : prev));
      }
    };
    const intervalId = window.setInterval(syncToday, 60_000);
    window.addEventListener('focus', syncToday);
    document.addEventListener('visibilitychange', syncToday);
    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('focus', syncToday);
      document.removeEventListener('visibilitychange', syncToday);
    };
  }, []);
  const [rows, setRows] = useState<AttendanceRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [submissions, setSubmissions] = useState<AttendanceSubmissionNotification[]>([]);
  const [submissionStatus, setSubmissionStatus] = useState<AttendanceSubmissionStatus | null>(null);
  const [studentCounts, setStudentCounts] = useState<Record<number, StudentAttendanceCount>>({});

  const isTeacher = user?.role === 'Teacher';
  const isAdminReviewer =
    user?.role === 'SuperAdmin' ||
    user?.role === 'SchoolAdmin' ||
    user?.role === 'Principal';

  const homeroomClasses = getHomeroomClassesForUser(classes, user, teachers);
  const isHomeroomScoped = isTeacher && homeroomClasses.length > 0;
  const displayedClasses = isHomeroomScoped ? homeroomClasses : classes;
  const activeClassId = displayedClasses.some((c) => c.id === selectedClassId)
    ? selectedClassId
    : displayedClasses[0]?.id || 0;

  useEffect(() => {
    if (!initialTarget) return;
    Promise.resolve().then(() => {
      if (initialTarget.classId > 0) setSelectedClassId(initialTarget.classId);
      if (initialTarget.date) setAttendanceDate(initialTarget.date);
    });
  }, [initialTarget]);

  const loadAdminSubmissions = useCallback(async () => {
    if (!isAdminReviewer) return;
    const res = await api.getAttendanceSubmissions(true);
    if (res.success && res.data) {
      setSubmissions(res.data);
    }
  }, [isAdminReviewer]);

  useEffect(() => {
    if (!isAdminReviewer) return;
    Promise.resolve().then(() => {
      loadAdminSubmissions();
    });
  }, [isAdminReviewer, loadAdminSubmissions]);

  useEffect(() => {
    let active = true;
    const cachedClasses = api.cached.getClasses();
    const cachedTeachers = user?.role === 'Teacher' ? api.cached.getTeachers() : null;
    Promise.resolve().then(() => {
      if (!active) return;
      if (cachedTeachers?.success && cachedTeachers.data) {
        setTeachers(cachedTeachers.data);
      }
      if (cachedClasses?.success && cachedClasses.data && cachedClasses.data.length > 0) {
        setClasses(cachedClasses.data);
        const scoped = getHomeroomClassesForUser(cachedClasses.data, user, cachedTeachers?.data);
        const initialList = user?.role === 'Teacher' && scoped.length > 0 ? scoped : cachedClasses.data;
        setSelectedClassId(prev =>
          initialList.some((c) => c.id === prev) ? prev : initialList[0].id
        );
      }
    });

    async function loadClasses() {
      const [res, tchRes] = await Promise.all([
        api.getClasses(),
        user?.role === 'Teacher' ? api.getTeachers() : Promise.resolve(null)
      ]);
      if (!active) return;
      const loadedTeachers = tchRes?.success && tchRes.data ? tchRes.data : cachedTeachers?.data || [];
      if (tchRes?.success && tchRes.data) {
        setTeachers(tchRes.data);
      }
      if (res.success && res.data && res.data.length > 0) {
        setClasses(res.data);
        const scoped = getHomeroomClassesForUser(res.data, user, loadedTeachers);
        const initialList = user?.role === 'Teacher' && scoped.length > 0 ? scoped : res.data;
        setSelectedClassId(prev =>
          initialList.some((c) => c.id === prev) ? prev : initialList[0].id
        );
      } else if (!cachedClasses?.data?.length) {
        setLoading(false);
      }
    }
    loadClasses();
    return () => {
      active = false;
    };
  }, [user]);

  const loadAttendanceSheet = useCallback(async (classId: number, date: string) => {
    if (!classId) return;
    const cachedStudents = api.cached.getStudents('', classId);
    const cachedAtt = api.cached.getAttendance(classId, date);
    if (cachedStudents?.success && cachedStudents.data) {
      setRows(buildAttendanceRows(cachedStudents.data.items, cachedAtt?.data || []));
      setLoading(false);
    }

    const [studentsRes, attendanceRes, statusRes, countsRes] = await Promise.all([
      api.getStudents('', classId),
      api.getAttendance(classId, date),
      api.getAttendanceSubmissionStatus(classId, date),
      api.getStudentAttendanceCounts(classId)
    ]);

    const students = studentsRes.success && studentsRes.data ? studentsRes.data.items : [];
    const existing = attendanceRes.success && attendanceRes.data ? attendanceRes.data : [];

    setRows(buildAttendanceRows(students, existing));
    if (statusRes.success && statusRes.data) {
      setSubmissionStatus(statusRes.data);
    } else {
      setSubmissionStatus(null);
    }
    if (countsRes.success && countsRes.data) {
      const mapped: Record<number, StudentAttendanceCount> = {};
      for (const item of countsRes.data) {
        mapped[item.studentId] = item;
      }
      setStudentCounts(mapped);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    if (!activeClassId) return;
    Promise.resolve().then(() => {
      loadAttendanceSheet(activeClassId, attendanceDate);
    });
  }, [activeClassId, attendanceDate, loadAttendanceSheet]);

  const setStatus = (studentId: number, status: AttendanceRow['status']) => {
    setRows(prev => prev.map(r => (r.studentId === studentId ? { ...r, status } : r)));
    setFeedback(null);
  };

  const markAllPresent = () => {
    setRows(prev => prev.map(r => ({ ...r, status: 'Present' })));
    setFeedback(null);
  };

  const handleSave = async () => {
    if (!activeClassId || rows.length === 0) return;
    setSaving(true);
    const res = await api.saveBulkAttendance({
      classId: activeClassId,
      attendanceDate,
      submitToAdmin: isTeacher,
      records: rows.map(r => ({
        studentId: r.studentId,
        status: r.status,
        remarks: r.remarks
      }))
    });
    setSaving(false);

    if (res.success) {
      setFeedback({
        type: 'success',
        text: res.offlineQueued
          ? (locale === 'km'
              ? (isTeacher
                  ? `វត្តមានសិស្ស ${rows.length} នាក់ ត្រូវបានរក្សាទុក Offline (នឹងបញ្ជូនពេលមាន Internet) — តារាងត្រូវបានប្តូរទៅ «វត្តមាន» សម្រាប់ហៅម៉ោងបន្ទាប់!`
                  : `វត្តមានសិស្ស ${rows.length} នាក់ ត្រូវបានរក្សាទុកក្នុងឧបករណ៍ (Offline) — នឹង Sync ចូល Database ដោយស្វ័យប្រវត្តិពេលមាន Internet!`)
              : (isTeacher
                  ? `Saved attendance for ${rows.length} student(s) offline — sheet reset to Present for the next hour!`
                  : `Saved attendance for ${rows.length} student(s) offline — will sync automatically when online!`))
          : (locale === 'km'
              ? (isTeacher
                  ? `បានបញ្ជូនវត្តមានសិស្ស ${rows.length} នាក់ ទៅអ្នកគ្រប់គ្រងរួចរាល់ — តារាងត្រូវបានប្តូរទៅ «វត្តមាន» សម្រាប់ហៅម៉ោងបន្ទាប់!`
                  : `វត្តមានសិស្ស ${rows.length} នាក់ ត្រូវបានរក្សាទុកក្នុង Database ដោយជោគជ័យ!`)
              : (isTeacher
                  ? `Submitted attendance for ${rows.length} student(s) to administrator — sheet reset to Present for the next hour!`
                  : `Saved attendance for ${rows.length} student(s) to database!`))
      });
      if (isTeacher) {
        if (res.offlineQueued) {
          setStudentCounts(prev => {
            const next = { ...prev };
            for (const r of rows) {
              const curr = next[r.studentId] || {
                studentId: r.studentId,
                presentCount: 0,
                lateCount: 0,
                absentCount: 0,
                excusedCount: 0,
                totalCount: 0
              };
              next[r.studentId] = {
                ...curr,
                presentCount: curr.presentCount + (r.status === 'Present' ? 1 : 0),
                lateCount: curr.lateCount + (r.status === 'Late' ? 1 : 0),
                absentCount: curr.absentCount + (r.status === 'Absent' ? 1 : 0),
                excusedCount: curr.excusedCount + (r.status === 'Excused' ? 1 : 0),
                totalCount: curr.totalCount + 1
              };
            }
            return next;
          });
        } else {
          const [statusRes, countsRes] = await Promise.all([
            api.getAttendanceSubmissionStatus(activeClassId, attendanceDate),
            api.getStudentAttendanceCounts(activeClassId)
          ]);
          if (statusRes.success && statusRes.data) {
            setSubmissionStatus(statusRes.data);
          }
          if (countsRes.success && countsRes.data) {
            const mapped: Record<number, StudentAttendanceCount> = {};
            for (const item of countsRes.data) {
              mapped[item.studentId] = item;
            }
            setStudentCounts(mapped);
          }
        }
        setRows(prev => prev.map(r => ({ ...r, status: 'Present', remarks: '' })));
      } else {
        await loadAttendanceSheet(activeClassId, attendanceDate);
        if (isAdminReviewer) {
          await loadAdminSubmissions();
        }
      }
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('sms-notifications-updated'));
      }
      setTimeout(() => setFeedback(null), 5000);
    } else {
      setFeedback({
        type: 'error',
        text: res.error?.message || 'Failed to submit attendance to database'
      });
    }
  };

  const presentCount = rows.filter(r => r.status === 'Present').length;
  const absentCount = rows.filter(r => r.status === 'Absent').length;
  const lateCount = rows.filter(r => r.status === 'Late').length;
  const excusedCount = rows.filter(r => r.status === 'Excused').length;
  const rate = rows.length > 0 ? Math.round((presentCount / rows.length) * 100) : 0;

  return (
    <div className="space-y-3.5">
      {isAdminReviewer && submissions.length > 0 && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/80 p-3.5 shadow-sm space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-black text-emerald-950">
              <ClipboardCheck className="h-4 w-4 text-emerald-600 shrink-0" />
              <span>
                {locale === 'km'
                  ? `បូកសរុបវត្តមានដែលគ្រូបានបញ្ជូនមក (${submissions.length})`
                  : `Submitted Attendance Totals from Teachers (${submissions.length})`}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
              <span className="rounded-lg bg-white border border-emerald-200 px-2 py-0.5 text-emerald-700">
                {t.present}: {submissions.reduce((sum, s) => sum + s.presentCount, 0)}
              </span>
              <span className="rounded-lg bg-white border border-red-200 px-2 py-0.5 text-red-700">
                {t.absent}: {submissions.reduce((sum, s) => sum + s.absentCount, 0)}
              </span>
              <span className="rounded-lg bg-white border border-sky-200 px-2 py-0.5 text-sky-700">
                {t.excused}: {submissions.reduce((sum, s) => sum + s.excusedCount, 0)}
              </span>
            </div>
          </div>
          <div className="grid gap-2 md:grid-cols-2 lg:grid-cols-3">
            {submissions.map((sub) => {
              const isSelected = sub.classId === activeClassId && sub.attendanceDate === attendanceDate;
              return (
                <button
                  key={sub.notificationId}
                  type="button"
                  onClick={() => {
                    setSelectedClassId(sub.classId);
                    setAttendanceDate(sub.attendanceDate);
                  }}
                  className={`text-left rounded-xl border px-3 py-2.5 bg-white transition-all ${
                    isSelected ? 'border-emerald-500 ring-2 ring-emerald-200' : 'border-emerald-200/80 hover:border-emerald-300'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                      <span className="text-xs font-black text-slate-900">{sub.className}</span>
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600">
                        {sub.attendanceDate}
                      </span>
                    </div>
                    {sub.submittedByName && (
                      <span className="text-[11px] font-semibold text-blue-700 truncate">
                        {sub.submittedByName}
                      </span>
                    )}
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[10px] font-bold">
                    <span className="rounded bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 text-emerald-700">
                      {t.present}: {sub.presentCount}
                    </span>
                    <span className="rounded bg-red-50 border border-red-200 px-1.5 py-0.5 text-red-700">
                      {t.absent}: {sub.absentCount}
                    </span>
                    <span className="rounded bg-sky-50 border border-sky-200 px-1.5 py-0.5 text-sky-700">
                      {t.excused}: {sub.excusedCount}
                    </span>
                    {sub.lateCount > 0 && (
                      <span className="rounded bg-amber-50 border border-amber-200 px-1.5 py-0.5 text-amber-700">
                        {t.late}: {sub.lateCount}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Compact Top Filter, Actions & KPI Strip */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-sm space-y-3">
        <div className="flex flex-col gap-2.5 xl:flex-row xl:items-end xl:justify-between">
          <div className="flex flex-wrap items-end gap-2.5">
            <div>
              <label className="block text-[11px] font-bold text-slate-500 mb-1">
                {t.selectClass}
                {isHomeroomScoped && (
                  <span className="ml-1.5 rounded bg-blue-50 px-1.5 py-0.5 text-[10px] font-bold text-blue-700 border border-blue-200">
                    {locale === 'km' ? 'ថ្នាក់បន្ទុក' : 'Homeroom'}
                  </span>
                )}
              </label>
              <select
                value={activeClassId}
                onChange={(e) => setSelectedClassId(Number(e.target.value))}
                className="max-w-[260px] sm:max-w-[320px] rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-800 shadow-xs focus:border-blue-500 focus:outline-none"
              >
                {displayedClasses.map(cls => (
                  <option key={cls.id} value={cls.id}>
                    {cls.name} — {cls.roomNumber || 'Room'}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-500 mb-1">{t.selectDate}</label>
              <div className="flex flex-wrap items-center gap-1.5">
                <input
                  type="date"
                  value={attendanceDate}
                  onChange={(e) => setAttendanceDate(e.target.value || todayDate)}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 shadow-xs focus:border-blue-500 focus:outline-none"
                />
                {attendanceDate && (
                  <span className="rounded-xl border border-slate-200/80 bg-slate-50 px-2.5 py-1.5 text-[11px] font-bold text-slate-700 whitespace-nowrap">
                    {formatGregorianDateLabel(attendanceDate, locale)}
                  </span>
                )}
                {attendanceDate !== todayDate && (
                  <button
                    type="button"
                    onClick={() => setAttendanceDate(todayDate)}
                    className="rounded-xl border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-[11px] font-bold text-blue-700 hover:bg-blue-100 whitespace-nowrap"
                  >
                    {locale === 'km' ? 'ថ្ងៃនេះ' : 'Today'}
                  </button>
                )}
              </div>
            </div>

            {submissionStatus?.isSubmitted && (
              <div className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-[11px] font-bold text-emerald-800">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                <span>
                  {locale === 'km'
                    ? 'បានបញ្ជូនទៅអ្នកគ្រប់គ្រងរួចរាល់'
                    : 'Submitted to Admin'}
                </span>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={markAllPresent}
              disabled={rows.length === 0}
              className="whitespace-nowrap rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 shadow-xs hover:bg-slate-50 disabled:opacity-50"
            >
              ✓ {locale === 'km' ? 'មកទាំងអស់' : 'All Present'}
            </button>
            <button
              onClick={handleSave}
              disabled={saving || rows.length === 0}
              className="whitespace-nowrap flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-1.5 text-xs font-bold text-white shadow-sm shadow-blue-600/20 hover:bg-blue-700 transition-all active:scale-95 disabled:opacity-50"
            >
              {isTeacher ? <Send className="h-3.5 w-3.5" /> : <Save className="h-3.5 w-3.5" />}
              <span>{saving ? '...' : (isTeacher ? t.submitAttendance : t.saveAttendance)}</span>
            </button>
          </div>
        </div>

        {/* Compact Inline KPI Pills */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-2 border-t border-slate-100">
          <div className="flex items-center justify-between rounded-xl bg-slate-50 border border-slate-200/80 px-3 py-1.5 text-xs">
            <span className="font-semibold text-slate-500">{locale === 'km' ? 'អត្រាវត្តមាន' : 'Rate'}</span>
            <span className="font-black text-blue-600 text-sm">{rate}%</span>
          </div>
          <div className="flex items-center justify-between rounded-xl bg-emerald-50 border border-emerald-100 px-3 py-1.5 text-xs">
            <span className="font-semibold text-emerald-700">{t.present}</span>
            <span className="font-black text-emerald-800 text-sm">{presentCount}</span>
          </div>
          <div className="flex items-center justify-between rounded-xl bg-amber-50 border border-amber-100 px-3 py-1.5 text-xs">
            <span className="font-semibold text-amber-700">{t.late}</span>
            <span className="font-black text-amber-800 text-sm">{lateCount}</span>
          </div>
          <div className="flex items-center justify-between rounded-xl bg-red-50 border border-red-100 px-3 py-1.5 text-xs">
            <span className="font-semibold text-red-700">{t.absent}</span>
            <span className="font-black text-red-800 text-sm">{absentCount}</span>
          </div>
          <div className="flex items-center justify-between rounded-xl bg-sky-50 border border-sky-100 px-3 py-1.5 text-xs col-span-2 sm:col-span-1">
            <span className="font-semibold text-sky-700">{t.excused}</span>
            <span className="font-black text-sky-800 text-sm">{excusedCount}</span>
          </div>
        </div>
      </div>

      {feedback && (
        <div className={`flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-bold animate-fade-in ${
          feedback.type === 'success' ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-red-50 border-red-200 text-red-800'
        }`}>
          {feedback.type === 'success' ? <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" /> : <AlertCircle className="h-4 w-4 text-red-600 shrink-0" />}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Compact Attendance Sheet Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-600">
            <thead className="border-b border-slate-200 bg-slate-50/90 text-[11px] font-bold text-slate-500">
              <tr>
                <th className="px-3 py-2.5 whitespace-nowrap">{locale === 'km' ? 'អត្តលេខ' : 'ID'}</th>
                <th className="px-3 py-2.5 whitespace-nowrap">{locale === 'km' ? 'ឈ្មោះសិស្ស' : 'Student Name'}</th>
                <th className="px-3 py-2.5 text-center whitespace-nowrap">{locale === 'km' ? 'ស្ថានភាពវត្តមាន' : 'Status'}</th>
                <th className="px-3 py-2.5 whitespace-nowrap">{locale === 'km' ? 'រាប់ចំនួន (វត្តមាន / អវត្តមាន / មានច្បាប់)' : 'Attendance Counts'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={4} className="py-10 text-center text-slate-400">Loading class roster & saved attendance...</td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-10 text-center text-slate-400">
                    {locale === 'km' ? 'មិនទាន់មានសិស្សចុះឈ្មោះក្នុងថ្នាក់នេះទេ។' : 'No enrolled students in this class yet.'}
                  </td>
                </tr>
              ) : (
                rows.map((row) => (
                  <tr key={row.studentId} className="hover:bg-slate-50/80">
                    <td className="px-3 py-2 font-mono font-bold text-blue-600 text-[11px] whitespace-nowrap">
                      {row.admissionNo}
                    </td>
                    <td className="px-3 py-2">
                      <div className="font-bold text-[13px] text-slate-900 leading-tight whitespace-nowrap">{row.nameKhmer}</div>
                      {row.nameEnglish && (
                        <div className="text-[11px] text-slate-400 truncate max-w-[160px]">{row.nameEnglish}</div>
                      )}
                    </td>
                    <td className="px-2.5 py-2">
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          onClick={() => setStatus(row.studentId, 'Present')}
                          className={`whitespace-nowrap rounded-lg px-2.5 py-1 text-[11px] font-bold transition-all ${
                            row.status === 'Present'
                              ? 'bg-emerald-600 text-white shadow-sm ring-2 ring-emerald-600 ring-offset-1'
                              : 'bg-slate-100 text-slate-600 hover:bg-emerald-100 hover:text-emerald-700'
                          }`}
                        >
                          ✓ {t.present}
                        </button>
                        <button
                          onClick={() => setStatus(row.studentId, 'Late')}
                          className={`whitespace-nowrap rounded-lg px-2.5 py-1 text-[11px] font-bold transition-all ${
                            row.status === 'Late'
                              ? 'bg-amber-500 text-white shadow-sm ring-2 ring-amber-500 ring-offset-1'
                              : 'bg-slate-100 text-slate-600 hover:bg-amber-100 hover:text-amber-700'
                          }`}
                        >
                          ⏱ {t.late}
                        </button>
                        <button
                          onClick={() => setStatus(row.studentId, 'Absent')}
                          className={`whitespace-nowrap rounded-lg px-2.5 py-1 text-[11px] font-bold transition-all ${
                            row.status === 'Absent'
                              ? 'bg-red-600 text-white shadow-sm ring-2 ring-red-600 ring-offset-1'
                              : 'bg-slate-100 text-slate-600 hover:bg-red-100 hover:text-red-700'
                          }`}
                        >
                          ✕ {t.absent}
                        </button>
                        <button
                          onClick={() => setStatus(row.studentId, 'Excused')}
                          className={`whitespace-nowrap rounded-lg px-2.5 py-1 text-[11px] font-bold transition-all ${
                            row.status === 'Excused'
                              ? 'bg-sky-600 text-white shadow-sm ring-2 ring-sky-600 ring-offset-1'
                              : 'bg-slate-100 text-slate-600 hover:bg-sky-100 hover:text-sky-700'
                          }`}
                        >
                          ℹ {t.excused}
                        </button>
                      </div>
                    </td>
                    <td className="px-3 py-2 min-w-[220px]">
                      {(() => {
                        const c = studentCounts[row.studentId] || {
                          studentId: row.studentId,
                          presentCount: 0,
                          lateCount: 0,
                          absentCount: 0,
                          excusedCount: 0,
                          totalCount: 0
                        };
                        return (
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700 whitespace-nowrap">
                              {t.present}: <span className="font-black">{c.presentCount}</span>
                            </span>
                            <span className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2 py-0.5 text-[11px] font-bold text-red-700 whitespace-nowrap">
                              {t.absent}: <span className="font-black">{c.absentCount}</span>
                            </span>
                            <span className="inline-flex items-center gap-1 rounded-lg border border-sky-200 bg-sky-50 px-2 py-0.5 text-[11px] font-bold text-sky-700 whitespace-nowrap">
                              {t.excused}: <span className="font-black">{c.excusedCount}</span>
                            </span>
                            {c.lateCount > 0 && (
                              <span className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-700 whitespace-nowrap">
                                {t.late}: <span className="font-black">{c.lateCount}</span>
                              </span>
                            )}
                          </div>
                        );
                      })()}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
