'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useLanguage } from '@/context/LanguageContext';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/lib/api';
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
import { Save, Send, CheckCircle2, AlertCircle, FileSpreadsheet, Printer, ClipboardCheck, CheckCheck, Clock, X } from 'lucide-react';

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
      admissionNo: st.admissionNumber,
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
  const [attendanceDate, setAttendanceDate] = useState(
    initialTarget?.date || new Date().toISOString().split('T')[0]
  );
  const [rows, setRows] = useState<AttendanceRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [showAttendanceReportModal, setShowAttendanceReportModal] = useState(false);
  const [submissions, setSubmissions] = useState<AttendanceSubmissionNotification[]>([]);
  const [dismissingId, setDismissingId] = useState<number | null>(null);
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
    const res = await api.getAttendanceSubmissions();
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

  const handleDismissSubmission = async (notificationId: number) => {
    setDismissingId(notificationId);
    const res = await api.dismissAttendanceSubmission(notificationId);
    setDismissingId(null);
    if (res.success) {
      setSubmissions(prev => prev.filter(s => s.notificationId !== notificationId));
      await loadAttendanceSheet(activeClassId, attendanceDate);
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('sms-notifications-updated'));
      }
    }
  };

  const presentCount = rows.filter(r => r.status === 'Present').length;
  const absentCount = rows.filter(r => r.status === 'Absent').length;
  const lateCount = rows.filter(r => r.status === 'Late').length;
  const excusedCount = rows.filter(r => r.status === 'Excused').length;
  const rate = rows.length > 0 ? Math.round((presentCount / rows.length) * 100) : 0;

  const handleExportExcel = () => {
    if (rows.length === 0) return;
    const currentClass = classes.find(c => c.id === activeClassId);
    const className = currentClass ? currentClass.name : 'Class';

    let csv = '\uFEFF';
    csv += 'ព្រះរាជាណាចក្រកម្ពុជា,ជាតិ សាសនា ព្រះមហាក្សត្រ\n';
    csv += 'ក្រសួងអប់រំ យុវជន និងកីឡា,អនុវិទ្យាល័យ និងវិទ្យាល័យ\n';
    csv += `របាយការណ៍ស្រង់វត្តមានសិស្សប្រចាំថ្ងៃ,ថ្នាក់: ${className},កាលបរិច្ឆេទ: ${attendanceDate}\n`;
    csv += `គ្រូបន្ទុកថ្នាក់: ${currentClass?.homeroomTeacherName || '—'},សិស្សសរុប: ${rows.length} នាក់,វត្តមាន: ${presentCount},យឺត: ${lateCount},ច្បាប់: ${excusedCount},អវត្តមាន: ${absentCount},អត្រាវត្តមាន: ${rate}%\n\n`;

    const headers = [
      'ល.រ',
      'អត្តលេខសិស្ស',
      'គោត្តនាម និងនាម',
      'ឈ្មោះជាអក្សរឡាតាំង',
      'ភេទ',
      'ថ្នាក់រៀន',
      'កាលបរិច្ឆេទ',
      'ស្ថានភាពវត្តមាន',
      'វត្តមានសរុប',
      'អវត្តមានសរុប',
      'មានច្បាប់សរុប',
      'យឺតសរុប'
    ];
    csv += headers.map(h => `"${h}"`).join(',') + '\n';

    const getStatusTextKhmer = (status: AttendanceRecord['status']) => {
      switch (status) {
        case 'Present': return 'វត្តមាន (មក)';
        case 'Late': return 'មកយឺត';
        case 'Excused': return 'មានច្បាប់';
        case 'Absent': return 'អវត្តមាន (ឥតច្បាប់)';
        default: return status;
      }
    };

    rows.forEach((r, idx) => {
      const c = studentCounts[r.studentId];
      const rowCols = [
        (idx + 1).toString(),
        `"${r.admissionNo}"`,
        `"${r.nameKhmer.replace(/"/g, '""')}"`,
        `"${r.nameEnglish.replace(/"/g, '""')}"`,
        `"${r.gender || '—'}"`,
        `"${className}"`,
        `"${attendanceDate}"`,
        `"${getStatusTextKhmer(r.status)}"`,
        (c?.presentCount ?? 0).toString(),
        (c?.absentCount ?? 0).toString(),
        (c?.excusedCount ?? 0).toString(),
        (c?.lateCount ?? 0).toString()
      ];
      csv += rowCols.join(',') + '\n';
    });

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `វត្តមានសិស្ស_${className.replace(/\s+/g, '_')}_${attendanceDate}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    setFeedback({
      type: 'success',
      text: locale === 'km'
        ? `បានទាញយកតារាងវត្តមានថ្នាក់ ${className} ជា Excel (.csv) ដោយជោគជ័យ!`
        : `Class attendance sheet for ${className} exported to Excel successfully!`
    });
  };

  return (
    <div className="space-y-3.5">
      {isAdminReviewer && submissions.length > 0 && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/80 p-3.5 shadow-sm space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-black text-emerald-950">
              <ClipboardCheck className="h-4 w-4 text-emerald-600 shrink-0" />
              <span>
                {locale === 'km'
                  ? `របាយការណ៍វត្តមានដែលគ្រូបានបញ្ជូនមក (${submissions.length})`
                  : `Submitted Attendance Sheets from Teachers (${submissions.length})`}
              </span>
            </div>
          </div>
          <div className="grid gap-2 md:grid-cols-2">
            {submissions.map((sub) => {
              const isSelected = sub.classId === activeClassId && sub.attendanceDate === attendanceDate;
              return (
                <div
                  key={sub.notificationId}
                  className={`flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl border px-3 py-2.5 bg-white transition-all ${
                    isSelected ? 'border-emerald-500 ring-2 ring-emerald-200' : 'border-emerald-200/80 hover:border-emerald-300'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedClassId(sub.classId);
                      setAttendanceDate(sub.attendanceDate);
                    }}
                    className="text-left min-w-0 flex-1"
                  >
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-xs font-black text-slate-900">{sub.className}</span>
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600">
                        {sub.attendanceDate}
                      </span>
                      {sub.submittedByName && (
                        <span className="text-[11px] font-semibold text-blue-700 truncate">
                          • {sub.submittedByName}
                        </span>
                      )}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-[10px] font-bold">
                      <span className="text-emerald-700">{t.present}: {sub.presentCount}</span>
                      <span className="text-amber-700">{t.late}: {sub.lateCount}</span>
                      <span className="text-red-700">{t.absent}: {sub.absentCount}</span>
                      <span className="text-sky-700">{t.excused}: {sub.excusedCount}</span>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDismissSubmission(sub.notificationId)}
                    disabled={dismissingId === sub.notificationId}
                    className="shrink-0 inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                  >
                    <CheckCheck className="h-3.5 w-3.5" />
                    <span>{locale === 'km' ? 'បានពិនិត្យ' : 'Acknowledge'}</span>
                  </button>
                </div>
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
              <input
                type="date"
                value={attendanceDate}
                onChange={(e) => setAttendanceDate(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 shadow-xs focus:border-blue-500 focus:outline-none"
              />
            </div>

            {submissionStatus?.isSubmitted ? (
              <div
                className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-[11px] font-bold ${
                  submissionStatus.isAcknowledged
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                    : 'border-amber-200 bg-amber-50 text-amber-800'
                }`}
              >
                {submissionStatus.isAcknowledged ? (
                  <>
                    <CheckCheck className="h-3.5 w-3.5 text-emerald-600" />
                    <span>
                      {locale === 'km'
                        ? 'អ្នកគ្រប់គ្រងបានពិនិត្យរួចរាល់'
                        : 'Reviewed by Admin'}
                    </span>
                  </>
                ) : (
                  <>
                    <Clock className="h-3.5 w-3.5 text-amber-600" />
                    <span>
                      {locale === 'km'
                        ? 'បានបញ្ជូនទៅអ្នកគ្រប់គ្រង (រង់ចាំពិនិត្យ)'
                        : 'Submitted to Admin (Pending Review)'}
                    </span>
                  </>
                )}
              </div>
            ) : isTeacher ? (
              <div className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] font-semibold text-slate-600">
                <span>
                  {locale === 'km' ? 'មិនទាន់បានបញ្ជូនទៅអ្នកគ្រប់គ្រង' : 'Not yet submitted'}
                </span>
              </div>
            ) : null}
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
              type="button"
              onClick={handleExportExcel}
              disabled={rows.length === 0}
              className="whitespace-nowrap flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-800 shadow-xs hover:bg-emerald-100 transition-all active:scale-95 disabled:opacity-50"
              title="ទាញយកតារាងវត្តមានជា Excel"
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-700" />
              <span>Excel</span>
            </button>
            <button
              type="button"
              onClick={() => setShowAttendanceReportModal(true)}
              disabled={rows.length === 0}
              className="whitespace-nowrap flex items-center gap-1.5 rounded-xl border border-indigo-300 bg-indigo-50 px-3 py-1.5 text-xs font-bold text-indigo-800 shadow-xs hover:bg-indigo-100 transition-all active:scale-95 disabled:opacity-50"
              title="ទាញយករបាយការណ៍វត្តមានផ្លូវការ / បោះពុម្ព"
            >
              <Printer className="h-3.5 w-3.5 text-indigo-700" />
              <span>Report</span>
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

      {/* PRINTABLE OFFICIAL ATTENDANCE REPORT MODAL */}
      {showAttendanceReportModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm overflow-y-auto">
          <div className="relative w-full max-w-5xl rounded-2xl bg-white p-6 shadow-2xl border-4 border-double border-blue-900/30 my-8 max-h-[92vh] overflow-y-auto">
            {/* Action Bar (hidden on print) */}
            <div className="flex items-center justify-between pb-4 mb-4 border-b border-slate-200 no-print">
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-100 text-indigo-700">
                  <Printer className="h-4 w-4" />
                </span>
                <span className="text-sm font-bold text-slate-800">
                  {locale === 'km' ? 'របាយការណ៍ស្រង់វត្តមានសិស្សផ្លូវការប្រចាំថ្ងៃ' : 'Official Daily Attendance Report'}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleExportExcel}
                  className="flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-2 text-xs font-bold text-emerald-800 hover:bg-emerald-100 transition-all"
                >
                  <FileSpreadsheet className="h-4 w-4 text-emerald-700" />
                  <span>{locale === 'km' ? 'ទាញយកជា Excel' : 'Export Excel'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="flex items-center gap-1.5 rounded-xl bg-blue-600 px-5 py-2 text-xs font-bold text-white shadow-md hover:bg-blue-700 transition-all"
                >
                  <Printer className="h-4 w-4" />
                  <span>{locale === 'km' ? 'បោះពុម្ព / Save PDF' : 'Print / Save PDF'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowAttendanceReportModal(false)}
                  className="rounded-xl p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            {/* Printable Content Area */}
            <div id="attendance-report-printable" className="p-2 sm:p-4 bg-white text-slate-900">
              {/* MoEYS Official Letterhead */}
              <div className="text-center pb-4 border-b-2 border-slate-900">
                <div className="font-bold text-slate-900 text-base">ព្រះរាជាណាចក្រកម្ពុជា</div>
                <div className="font-bold text-slate-900 text-xs tracking-wider">ជាតិ សាសនា ព្រះមហាក្សត្រ</div>
                <div className="font-bold text-blue-900 text-xs uppercase tracking-wider mt-2">
                  ក្រសួងអប់រំ យុវជន និងកីឡា • អនុវិទ្យាល័យ និងវិទ្យាល័យ
                </div>
                <div className="mt-3 inline-block rounded-md bg-blue-950 px-6 py-1.5 text-xs sm:text-sm font-black text-white uppercase tracking-wide">
                  បញ្ជីស្រង់វត្តមានសិស្សប្រចាំថ្ងៃ • OFFICIAL DAILY ATTENDANCE REPORT
                </div>
              </div>

              {/* Class & Date Metadata */}
              {(() => {
                const currentClass = classes.find(c => c.id === activeClassId);
                return (
                  <div className="mt-4 rounded-xl bg-slate-50 p-3.5 border border-slate-200 grid grid-cols-2 md:grid-cols-4 gap-3 text-xs font-medium text-slate-700">
                    <div>ថ្នាក់រៀន: <strong className="text-slate-900 text-sm">{currentClass?.name || 'ថ្នាក់រៀន'}</strong> ({currentClass?.gradeLevel || 'វិទ្យាល័យ'})</div>
                    <div>កាលបរិច្ឆេទ: <strong className="text-slate-900">{attendanceDate}</strong></div>
                    <div>គ្រូបន្ទុកថ្នាក់: <strong className="text-slate-900">{currentClass?.homeroomTeacherName || '—'}</strong></div>
                    <div>បន្ទប់សិក្សា: <strong className="text-slate-900">{currentClass?.roomNumber || 'បន្ទប់ទូទៅ'}</strong></div>
                  </div>
                );
              })()}

              {/* Attendance Statistics Summary */}
              <div className="mt-4 grid grid-cols-2 sm:grid-cols-5 gap-2 text-center text-xs">
                <div className="rounded-xl bg-blue-50 p-2.5 border border-blue-200">
                  <span className="text-blue-700 font-bold">សិស្សសរុប</span>
                  <div className="text-base font-black text-blue-950 mt-0.5">{rows.length} នាក់</div>
                </div>
                <div className="rounded-xl bg-emerald-50 p-2.5 border border-emerald-200">
                  <span className="text-emerald-700 font-bold">វត្តមាន (មក)</span>
                  <div className="text-base font-black text-emerald-950 mt-0.5">{presentCount} នាក់</div>
                </div>
                <div className="rounded-xl bg-amber-50 p-2.5 border border-amber-200">
                  <span className="text-amber-800 font-bold">មកយឺត</span>
                  <div className="text-base font-black text-amber-950 mt-0.5">{lateCount} នាក់</div>
                </div>
                <div className="rounded-xl bg-sky-50 p-2.5 border border-sky-200">
                  <span className="text-sky-700 font-bold">មានច្បាប់</span>
                  <div className="text-base font-black text-sky-950 mt-0.5">{excusedCount} នាក់</div>
                </div>
                <div className="rounded-xl bg-red-50 p-2.5 border border-red-200">
                  <span className="text-red-700 font-bold">អវត្តមាន (ឥតច្បាប់)</span>
                  <div className="text-base font-black text-red-950 mt-0.5">{absentCount} នាក់</div>
                </div>
              </div>

              {/* Attendance Sheet Table */}
              <div className="mt-4 border border-slate-300 rounded-xl overflow-x-auto">
                <table className="w-full text-xs text-left border-collapse">
                  <thead className="bg-slate-900 text-white font-bold text-[11px]">
                    <tr>
                      <th className="p-2.5 text-center border-r border-slate-700 w-12">ល.រ</th>
                      <th className="p-2.5 border-r border-slate-700 min-w-[90px]">អត្តលេខ</th>
                      <th className="p-2.5 border-r border-slate-700 min-w-[150px]">គោត្តនាម និងនាម</th>
                      <th className="p-2.5 border-r border-slate-700 min-w-[120px]">ឈ្មោះឡាតាំង</th>
                      <th className="p-2.5 text-center border-r border-slate-700 w-16">ភេទ</th>
                      <th className="p-2.5 text-center border-r border-slate-700 min-w-[110px]">ស្ថានភាពវត្តមាន</th>
                      <th className="p-2.5 min-w-[170px]">សរុប (វត្តមាន / អវត្តមាន / មានច្បាប់)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {rows.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="p-8 text-center text-slate-400">មិនមានសិស្សក្នុងថ្នាក់នេះទេ</td>
                      </tr>
                    ) : (
                      rows.map((row, idx) => {
                        const statusConfig = {
                          Present: { label: '✓ វត្តមាន', bg: 'bg-emerald-100 text-emerald-800 border-emerald-300' },
                          Late: { label: '⏱ មកយឺត', bg: 'bg-amber-100 text-amber-800 border-amber-300' },
                          Excused: { label: 'ℹ មានច្បាប់', bg: 'bg-sky-100 text-sky-800 border-sky-300' },
                          Absent: { label: '✕ អវត្តមាន', bg: 'bg-red-100 text-red-800 border-red-300' }
                        }[row.status] || { label: row.status, bg: 'bg-slate-100 text-slate-700 border-slate-300' };

                        return (
                          <tr key={row.studentId} className={idx % 2 === 0 ? 'bg-white' : 'bg-slate-50/60'}>
                            <td className="p-2 text-center font-mono font-bold text-slate-500 border-r border-slate-200">{idx + 1}</td>
                            <td className="p-2 font-mono font-semibold text-blue-700 border-r border-slate-200">{row.admissionNo}</td>
                            <td className="p-2 font-bold text-slate-900 border-r border-slate-200">{row.nameKhmer}</td>
                            <td className="p-2 text-slate-600 border-r border-slate-200">{row.nameEnglish || '—'}</td>
                            <td className="p-2 text-center font-medium text-slate-700 border-r border-slate-200">{row.gender || '—'}</td>
                            <td className="p-2 text-center border-r border-slate-200">
                              <span className={`inline-block rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${statusConfig.bg}`}>
                                {statusConfig.label}
                              </span>
                            </td>
                            <td className="p-2 text-slate-700 font-semibold whitespace-nowrap">
                              {(() => {
                                const c = studentCounts[row.studentId];
                                const p = c?.presentCount ?? 0;
                                const a = c?.absentCount ?? 0;
                                const ex = c?.excusedCount ?? 0;
                                const lt = c?.lateCount ?? 0;
                                return `មក ${p} • អវត្តមាន ${a} • ច្បាប់ ${ex}${lt > 0 ? ` • យឺត ${lt}` : ''}`;
                              })()}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {/* Signatures & Approvals */}
              <div className="mt-8 grid grid-cols-3 gap-6 text-center text-xs text-slate-800 pt-4">
                <div>
                  <div className="font-bold">គ្រូបន្ទុកថ្នាក់</div>
                  <div className="text-[10px] text-slate-500 mt-0.5">ហត្ថលេខា និងឈ្មោះ</div>
                  <div className="mt-14 font-bold text-slate-900 border-t border-dotted border-slate-400 pt-1 mx-6">
                    {classes.find(c => c.id === activeClassId)?.homeroomTeacherName || '...................................................'}
                  </div>
                </div>

                <div>
                  <div className="font-bold">ការិយាល័យសិក្សាធិការ</div>
                  <div className="text-[10px] text-slate-500 mt-0.5">បានត្រួតពិនិត្យ និងផ្ទៀងផ្ទាត់</div>
                  <div className="mt-14 font-bold text-slate-900 border-t border-dotted border-slate-400 pt-1 mx-6">
                    ...................................................
                  </div>
                </div>

                <div>
                  <div className="text-[11px] text-slate-600">ថ្ងៃ.................. ខែ......... ឆ្នាំ២០២...</div>
                  <div className="font-bold text-slate-900 mt-0.5">បានឃើញ និងឯកភាព • នាយកសាលា</div>
                  <div className="text-[10px] text-slate-500">ហត្ថលេខា និងត្រា</div>
                  <div className="mt-12 font-bold text-slate-900 border-t border-dotted border-slate-400 pt-1 mx-6">
                    ...................................................
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
