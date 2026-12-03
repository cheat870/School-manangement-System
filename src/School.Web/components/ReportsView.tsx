'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLanguage } from '@/context/LanguageContext';
import { api } from '@/lib/api';
import { usePersistedTab } from '@/lib/usePersistedTab';
import { getCambodiaDateString } from '@/lib/dateUtils';
import { GRADE_PERIODS, calculateHighSchoolGrade, isSubjectApplicable } from '@/lib/grading';
import HonorRollPoster, { RankedHonorEntry } from './HonorRollPoster';
import StudentFollowUpBook from './StudentFollowUpBook';
import {
  AttendanceRecord,
  ClassScoreSheet,
  FeeCategory,
  SchoolClass,
  Student,
  StudentAttendanceCount,
  StudentReportCard,
  Subject,
  Teacher
} from '@/lib/types';
import {
  AlertCircle,
  Award,
  BookOpen,
  Calendar,
  CalendarCheck,
  CheckCircle2,
  DollarSign,
  FileSpreadsheet,
  GraduationCap,
  Printer,
  Search,
  Star,
  Trophy,
  Users,
  X
} from 'lucide-react';

type ReportSubTab = 'overview' | 'honor' | 'transcript' | 'followup';
type ReportType = 'students' | 'teachers' | 'finance' | 'attendance' | 'grades';

const REPORTS_TABS: readonly ReportSubTab[] = ['overview', 'honor', 'transcript', 'followup'];

export default function ReportsView() {
  const { t, locale } = useLanguage();
  const [activeTab, setActiveTab] = usePersistedTab<ReportSubTab>('sms_subtab_reports', REPORTS_TABS, 'overview');

  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [allSubjects, setAllSubjects] = useState<Subject[]>([]);
  const [selectedClassId, setSelectedClassId] = useState<number>(0);
  const [gradePeriod, setGradePeriod] = useState<string>('sem1');
  const [attendanceClassId, setAttendanceClassId] = useState<number>(0);
  const lastAutoAttDateRef = useRef<string>(getCambodiaDateString());
  const [attendanceDate, setAttendanceDate] = useState<string>(() => getCambodiaDateString());

  useEffect(() => {
    const syncToday = () => {
      const latest = getCambodiaDateString();
      if (latest !== lastAutoAttDateRef.current) {
        const prevAuto = lastAutoAttDateRef.current;
        lastAutoAttDateRef.current = latest;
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
  const [statusMsg, setStatusMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Live Score Sheet + Ranked Data (for Class Report Print, Honor Roll, & Follow-up Ranks)
  const [classSheet, setClassSheet] = useState<ClassScoreSheet | null>(null);
  const [classAttendanceRecords, setClassAttendanceRecords] = useState<AttendanceRecord[]>([]);
  const [studentAttendanceCounts, setStudentAttendanceCounts] = useState<Record<number, StudentAttendanceCount>>({});

  // Transcript / Follow-up Student Selection
  const [studentSearch, setStudentSearch] = useState('');
  const [selectedStudentId, setSelectedStudentId] = useState<number>(0);
  const [reportCard, setReportCard] = useState<StudentReportCard | null>(null);
  const [showPrintCardModal, setShowPrintCardModal] = useState(false);

  // Print preview modal state (Overview tab)
  const [previewType, setPreviewType] = useState<ReportType | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewStudents, setPreviewStudents] = useState<Student[]>([]);
  const [previewTeachers, setPreviewTeachers] = useState<Teacher[]>([]);
  const [previewFinance, setPreviewFinance] = useState<FeeCategory[]>([]);
  const [previewAttendance, setPreviewAttendance] = useState<AttendanceRecord[]>([]);
  const [previewGrades, setPreviewGrades] = useState<ClassScoreSheet | null>(null);
  const [reportSortBy, setReportSortBy] = useState<'name' | 'rank'>('name');

  useEffect(() => {
    let active = true;
    const cCls = api.cached.getClasses();
    const cSt = api.cached.getStudents();
    const cSubj = api.cached.getSubjects();
    Promise.resolve().then(() => {
      if (!active) return;
      if (cCls?.success && cCls.data && cCls.data.length > 0) {
        setClasses(cCls.data);
      }
      if (cSt?.success && cSt.data && cSt.data.items.length > 0) {
        setStudents(cSt.data.items);
        setSelectedStudentId(prev => prev > 0 ? prev : cSt.data!.items[0].id);
      }
      if (cSubj?.success && cSubj.data) {
        setAllSubjects(cSubj.data);
      }
    });

    async function loadInitial() {
      const [clsRes, stRes, subjRes] = await Promise.all([
        api.getClasses(),
        api.getStudents(),
        api.getSubjects()
      ]);
      if (!active) return;
      if (clsRes.success && clsRes.data) {
        setClasses(clsRes.data);
        if (clsRes.data.length > 0) {
          setSelectedClassId(prev => prev > 0 ? prev : clsRes.data![0].id);
          setAttendanceClassId(prev => prev > 0 ? prev : clsRes.data![0].id);
        }
      }
      if (stRes.success && stRes.data && stRes.data.items.length > 0) {
        setStudents(stRes.data.items);
        setSelectedStudentId(prev => prev > 0 ? prev : stRes.data!.items[0].id);
      }
      if (subjRes.success && subjRes.data) {
        setAllSubjects(subjRes.data);
      }
    }
    loadInitial();
    return () => {
      active = false;
    };
  }, []);

  // Load class score sheet & attendance records when class or period changes
  const loadClassReportData = useCallback(async (classId: number, period: string) => {
    const targetCls = classId > 0 ? classId : undefined;
    const [sheetRes, attRes, cntRes] = await Promise.all([
      api.getClassScoreSheet(targetCls, period),
      targetCls ? api.getAttendance(targetCls) : api.getAttendance(),
      targetCls ? api.getStudentAttendanceCounts(targetCls).catch(() => null) : Promise.resolve(null)
    ]);
    if (sheetRes.success && sheetRes.data) {
      setClassSheet(sheetRes.data);
    }
    if (attRes.success && attRes.data) {
      setClassAttendanceRecords(attRes.data);
    }
    if (cntRes?.success && cntRes.data) {
      const mapped: Record<number, StudentAttendanceCount> = {};
      for (const item of cntRes.data) {
        mapped[item.studentId] = item;
      }
      setStudentAttendanceCounts(mapped);
    }
  }, []);

  useEffect(() => {
    Promise.resolve().then(() => {
      loadClassReportData(selectedClassId, gradePeriod);
    });
  }, [selectedClassId, gradePeriod, loadClassReportData]);

  // Load individual student's report card & attendance for Transcript / Follow-up
  useEffect(() => {
    if (!selectedStudentId) return;
    let active = true;
    Promise.resolve().then(async () => {
      const res = await api.getStudentReportCard(selectedStudentId, gradePeriod);
      if (!active) return;
      if (res.success && res.data) {
        setReportCard(res.data);
      }
      const st = students.find(s => s.id === selectedStudentId);
      if (st?.currentClassId) {
        const [attRes, cntRes] = await Promise.all([
          api.getAttendance(st.currentClassId).catch(() => null),
          api.getStudentAttendanceCounts(st.currentClassId).catch(() => null)
        ]);
        if (!active) return;
        if (attRes?.success && attRes.data) {
          setClassAttendanceRecords(attRes.data);
        }
        if (cntRes?.success && cntRes.data) {
          const mapped: Record<number, StudentAttendanceCount> = {};
          for (const item of cntRes.data) {
            mapped[item.studentId] = item;
          }
          setStudentAttendanceCounts(mapped);
        }
      }
    });
    return () => {
      active = false;
    };
  }, [selectedStudentId, gradePeriod, students]);

  const classScopedStudents = useMemo(() => {
    if (selectedClassId <= 0) return students;
    const filtered = students.filter(s => s.currentClassId === selectedClassId);
    return filtered.length > 0 ? filtered : students;
  }, [students, selectedClassId]);

  const filteredStudents = useMemo(() => {
    const q = studentSearch.trim().toLowerCase();
    if (!q) return classScopedStudents;
    return classScopedStudents.filter(s =>
      (s.khmerName || '').toLowerCase().includes(q) ||
      (s.englishName || '').toLowerCase().includes(q) ||
      (s.admissionNumber || '').toLowerCase().includes(q)
    );
  }, [classScopedStudents, studentSearch]);

  const currentStudent = students.find(s => s.id === selectedStudentId) || filteredStudents[0];
  const currentClass = classes.find(c => c.id === selectedClassId);
  const currentPeriodObj = GRADE_PERIODS.find(p => p.id === gradePeriod) || GRADE_PERIODS[0];
  const currentPeriodLabelKm = currentPeriodObj.labelKm;

  // Compute Honor Roll & Class Score Stats from active ClassScoreSheet
  const activeSheet = previewType === 'grades' && previewGrades ? previewGrades : classSheet;
  const studentMetaById = useMemo(() => new Map(students.map(s => [s.id, s])), [students]);

  const activeSubjects = useMemo(() => {
    if (!activeSheet) return [];
    const subjs = activeSheet.subjects.filter(s =>
      currentClass ? isSubjectApplicable(currentClass.name, currentClass.gradeLevel, s.code) : true
    );
    return subjs;
  }, [activeSheet, currentClass]);

  const computedStatsByStudent = useMemo(() => {
    const map = new Map<number, { total: number; totalMax: number; count: number; avg: number; rank: number }>();
    if (!activeSheet) return map;

    const ranked = activeSheet.students.map(row => {
      let total = 0;
      let totalMax = 0;
      let count = 0;
      Object.entries(row.scores).forEach(([subIdStr, val]) => {
        if (val !== null && val !== undefined) {
          const subId = Number(subIdStr);
          const subj = activeSubjects.find(s => s.subjectId === subId);
          if (!subj || !isSubjectApplicable(row.className, row.gradeLevel, subj.code)) return;
          const maxVal = row.maxScores?.[subId] ?? subj.maxScore ?? 100;
          total += val;
          totalMax += maxVal;
          count++;
        }
      });
      const avg = totalMax > 0 ? (total / totalMax) * 100 : 0;
      return { studentId: row.studentId, total, totalMax, count, avg };
    }).sort((a, b) => {
      if ((a.count > 0) !== (b.count > 0)) return a.count > 0 ? -1 : 1;
      return b.avg - a.avg;
    });

    let currentRank = 1;
    ranked.forEach((item, idx) => {
      if (item.count === 0) {
        map.set(item.studentId, { ...item, rank: 999 });
        return;
      }
      if (idx > 0 && ranked[idx - 1].count > 0 && Math.abs(ranked[idx - 1].avg - item.avg) >= 0.001) {
        currentRank = idx + 1;
      }
      map.set(item.studentId, { ...item, rank: currentRank });
    });
    return map;
  }, [activeSheet, activeSubjects]);

  const honorEntries: RankedHonorEntry[] = useMemo(() => {
    if (!classSheet) return [];
    return classSheet.students
      .map(row => ({
        row,
        stats: computedStatsByStudent.get(row.studentId) || { total: 0, totalMax: 0, count: 0, avg: 0, rank: 999 }
      }))
      .filter(item => item.stats.count > 0 && item.stats.rank <= 5)
      .sort((a, b) => a.stats.rank - b.stats.rank || b.stats.avg - a.stats.avg)
      .slice(0, 6)
      .map(({ row, stats }) => ({
        row,
        studentMeta: studentMetaById.get(row.studentId),
        rank: stats.rank,
        total: stats.total,
        totalMax: stats.totalMax,
        avg: stats.avg,
        mention: calculateHighSchoolGrade(stats.avg).mention
      }));
  }, [classSheet, computedStatsByStudent, studentMetaById]);

  const handleDownload = async (type: ReportType) => {
    let res;
    if (type === 'grades') {
      res = await api.downloadReportCsv(type, selectedClassId > 0 ? selectedClassId : undefined, undefined, gradePeriod);
    } else if (type === 'attendance') {
      res = await api.downloadReportCsv(
        type,
        attendanceClassId > 0 ? attendanceClassId : undefined,
        attendanceDate || undefined
      );
    } else {
      res = await api.downloadReportCsv(type);
    }

    if (res.success) {
      const offlineNote = res.offlineFallback ? ' (Offline Cache)' : '';
      const msgKm: Record<ReportType, string> = {
        students: `ទាញយកបញ្ជីរាយនាមសិស្សជា Excel ជោគជ័យ!${offlineNote}`,
        teachers: `ទាញយកបញ្ជីគ្រូបង្រៀនជា Excel ជោគជ័យ!${offlineNote}`,
        finance: `ទាញយករបាយការណ៍ថវិកាសាលាជា Excel ជោគជ័យ!${offlineNote}`,
        attendance: `ទាញយករបាយការណ៍វត្តមានសិស្សជា Excel ជោគជ័យ!${offlineNote}`,
        grades: `ទាញយកតារាងពិន្ទុតាមថ្នាក់ជា Excel ជោគជ័យ!${offlineNote}`
      };
      setStatusMsg({
        type: 'success',
        text: locale === 'km' ? msgKm[type] : `Excel report exported successfully!${offlineNote}`
      });
      setTimeout(() => setStatusMsg(null), 3500);
    } else {
      setStatusMsg({
        type: 'error',
        text: res.error || 'Failed to download report'
      });
    }
  };

  const openPrintPreview = async (type: ReportType) => {
    setPreviewType(type);
    setPreviewLoading(true);
    try {
      if (type === 'students') {
        const res = await api.getStudents();
        setPreviewStudents(res.data?.items || []);
      } else if (type === 'teachers') {
        const res = await api.getTeachers();
        setPreviewTeachers(res.data || []);
      } else if (type === 'finance') {
        const res = await api.getFeeCategories();
        setPreviewFinance(res.data || []);
      } else if (type === 'attendance') {
        const [attRes, cntRes] = await Promise.all([
          api.getAttendance(
            attendanceClassId > 0 ? attendanceClassId : undefined,
            attendanceDate || undefined
          ),
          attendanceClassId > 0 ? api.getStudentAttendanceCounts(attendanceClassId).catch(() => null) : Promise.resolve(null)
        ]);
        setPreviewAttendance(attRes.data || []);
        if (cntRes?.success && cntRes.data) {
          const mapped: Record<number, StudentAttendanceCount> = {};
          for (const item of cntRes.data) mapped[item.studentId] = item;
          setStudentAttendanceCounts(mapped);
        }
      } else if (type === 'grades') {
        const res = await api.getClassScoreSheet(
          selectedClassId > 0 ? selectedClassId : undefined,
          gradePeriod
        );
        setPreviewGrades(res.data || null);
      }
    } finally {
      setPreviewLoading(false);
    }
  };

  const getReportTitleKm = (type: ReportType) => {
    switch (type) {
      case 'students': return 'របាយការណ៍បញ្ជីរាយនាមសិស្សសរុប (ថ្នាក់ទី៧-១២)';
      case 'teachers': return 'របាយការណ៍បញ្ជីគ្រូបង្រៀន និងបន្ទុកម៉ោងបង្រៀន';
      case 'finance': return 'របាយការណ៍ថវិកាកម្មវិធីដំណើរការសាលា (MoEYS PB)';
      case 'attendance': return `របាយការណ៍ស្រង់វត្តមានសិស្សប្រចាំថ្ងៃ (${attendanceDate || 'ទាំងអស់'})`;
      case 'grades': return `តារាងស្រង់ពិន្ទុ និងចំណាត់ថ្នាក់សិស្ស (${currentPeriodLabelKm})`;
    }
  };

  const averageScore = reportCard?.averageScore || 0;
  const overallGrade = calculateHighSchoolGrade(averageScore);
  const scoresList = reportCard?.subjectGrades || [];

  return (
    <div className="space-y-5">
      {/* Unified Header + Sub-tabs for ALL School Reports */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm no-print">
        <div>
          <h2 className="text-lg font-black text-slate-900">{t.reports}</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {locale === 'km'
              ? 'មជ្ឈមណ្ឌលរបាយការណ៍សាលារៀន៖ របាយការណ៍សរុប Excel តារាងកិត្តិយស ព្រឹត្តិបត្រពិន្ទុ និងសៀវភៅតាមដាន'
              : 'Centralized School Reports: Excel exports, Honor Roll, Report Cards, and A4 Follow-up Booklets'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('overview')}
            className={`flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition-all ${
              activeTab === 'overview' ? 'bg-blue-600 text-white shadow-md' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            <FileSpreadsheet className="h-4 w-4" />
            <span>{locale === 'km' ? 'របាយការណ៍សរុប & Excel' : 'All Reports & Excel'}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('honor')}
            className={`flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition-all ${
              activeTab === 'honor'
                ? 'bg-amber-500 text-white shadow-md'
                : 'bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100'
            }`}
          >
            <Trophy className="h-4 w-4" />
            <span>{locale === 'km' ? 'តារាងកិត្តិយស (លេខ ១-៥)' : 'Honor Roll (1-5)'}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('transcript')}
            className={`flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition-all ${
              activeTab === 'transcript' ? 'bg-indigo-600 text-white shadow-md' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            <GraduationCap className="h-4 w-4" />
            <span>{locale === 'km' ? 'ព្រឹត្តិបត្រពិន្ទុសិស្ស' : 'Report Card'}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('followup')}
            className={`flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition-all ${
              activeTab === 'followup' ? 'bg-emerald-600 text-white shadow-md' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            <BookOpen className="h-4 w-4" />
            <span>{locale === 'km' ? 'សៀវភៅតាមដានសិស្ស (A4)' : 'Follow-up Book (A4)'}</span>
          </button>
        </div>
      </div>

      {statusMsg && (
        <div className={`no-print flex items-center gap-2 rounded-xl border p-4 text-sm font-semibold ${
          statusMsg.type === 'success' ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-red-50 border-red-200 text-red-800'
        }`}>
          {statusMsg.type === 'success' ? <CheckCircle2 className="h-5 w-5" /> : <AlertCircle className="h-5 w-5" />}
          <span>{statusMsg.text}</span>
        </div>
      )}

      {/* TAB 1: OVERVIEW (5 Institutional Report Cards) */}
      {activeTab === 'overview' && (
        <div className="no-print grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {/* 1. Student Enrollment Report */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between">
            <div>
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-600 mb-4">
                <Users className="h-6 w-6" />
              </div>
              <h3 className="text-base font-bold text-slate-900">
                {locale === 'km' ? 'របាយការណ៍បញ្ជីរាយនាមសិស្ស' : 'Student Enrollment Roster'}
              </h3>
              <p className="mt-2 text-xs text-slate-500 leading-relaxed">
                {locale === 'km'
                  ? 'ទិន្នន័យសិស្សទាំងអស់ក្នុង Database តាមថ្នាក់ទី៧-១២ អត្តលេខ ភេទ អាសយដ្ឋាន និងអាណាព្យាបាល។'
                  : 'Live database roster of active students categorized by grade level (Grades 7-12).'}
              </p>
            </div>
            <div className="mt-6 flex items-center gap-2.5">
              <button
                onClick={() => handleDownload('students')}
                className="flex-1 flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-blue-700 active:scale-95"
              >
                <FileSpreadsheet className="h-4 w-4" />
                <span>{locale === 'km' ? 'ទាញយកជា Excel' : 'Export Excel'}</span>
              </button>
              <button
                onClick={() => openPrintPreview('students')}
                className="flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                <Printer className="h-4 w-4" />
                <span>{locale === 'km' ? 'បោះពុម្ព' : 'Print'}</span>
              </button>
            </div>
          </div>

          {/* 2. Teachers Roster & Workload Report */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between">
            <div>
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-cyan-50 text-cyan-600 mb-4">
                <GraduationCap className="h-6 w-6" />
              </div>
              <h3 className="text-base font-bold text-slate-900">
                {locale === 'km' ? 'របាយការណ៍បញ្ជីគ្រូបង្រៀន & បន្ទុកម៉ោង' : 'Teachers Roster & Workload Report'}
              </h3>
              <p className="mt-2 text-xs text-slate-500 leading-relaxed">
                {locale === 'km'
                  ? 'បញ្ជីឈ្មោះគ្រូបង្រៀន ក្រុមបច្ចេកទេស មុខវិជ្ជាឯកទេស ថ្នាក់ទទួលបន្ទុក និងម៉ោងបង្រៀនប្រចាំសប្ដាហ៍។'
                  : 'Complete roster of teachers, departments, specializations, homeroom classes, and weekly hours.'}
              </p>
            </div>
            <div className="mt-6 flex items-center gap-2.5">
              <button
                onClick={() => handleDownload('teachers')}
                className="flex-1 flex items-center justify-center gap-2 rounded-xl bg-cyan-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-cyan-700 active:scale-95"
              >
                <FileSpreadsheet className="h-4 w-4" />
                <span>{locale === 'km' ? 'ទាញយកជា Excel' : 'Export Excel'}</span>
              </button>
              <button
                onClick={() => openPrintPreview('teachers')}
                className="flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                <Printer className="h-4 w-4" />
                <span>{locale === 'km' ? 'បោះពុម្ព' : 'Print'}</span>
              </button>
            </div>
          </div>

          {/* 3. Public School Budget Report */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between">
            <div>
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 mb-4">
                <DollarSign className="h-6 w-6" />
              </div>
              <h3 className="text-base font-bold text-slate-900">
                {locale === 'km' ? 'របាយការណ៍ថវិកាកម្មវិធីសាលា (MoEYS PB)' : 'School Budget & Grants Report'}
              </h3>
              <p className="mt-2 text-xs text-slate-500 leading-relaxed">
                {locale === 'km'
                  ? 'ទិន្នន័យកញ្ចប់ថវិកាដំណើរការសាលារដ្ឋ និងអាហារូបករណ៍ផ្ទាល់ពី Database។'
                  : 'Live operational grant and free public education budget report from database.'}
              </p>
            </div>
            <div className="mt-6 flex items-center gap-2.5">
              <button
                onClick={() => handleDownload('finance')}
                className="flex-1 flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-emerald-700 active:scale-95"
              >
                <FileSpreadsheet className="h-4 w-4" />
                <span>{locale === 'km' ? 'ទាញយកជា Excel' : 'Export Excel'}</span>
              </button>
              <button
                onClick={() => openPrintPreview('finance')}
                className="flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                <Printer className="h-4 w-4" />
                <span>{locale === 'km' ? 'បោះពុម្ព' : 'Print'}</span>
              </button>
            </div>
          </div>

          {/* 4. Attendance Analytics & Official Daily Report */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between">
            <div>
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 mb-4">
                <CalendarCheck className="h-6 w-6" />
              </div>
              <h3 className="text-base font-bold text-slate-900">
                {locale === 'km' ? 'របាយការណ៍ស្ថិតិវត្តមានសិស្ស' : 'Attendance Analytics Report'}
              </h3>
              <p className="mt-2 text-xs text-slate-500 leading-relaxed">
                {locale === 'km'
                  ? 'ទិន្នន័យកំណត់ត្រាវត្តមានសិស្សប្រចាំថ្ងៃ និងចំនួនបូកសរុបតាមថ្នាក់ និងកាលបរិច្ឆេទ។'
                  : 'Live database attendance records & cumulative counts filtered by class and date.'}
              </p>

              <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">
                    {locale === 'km' ? 'ជ្រើសរើសថ្នាក់' : 'Class'}
                  </label>
                  <select
                    value={attendanceClassId}
                    onChange={(e) => setAttendanceClassId(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-800 focus:border-indigo-500 focus:outline-none"
                  >
                    <option value={0}>{locale === 'km' ? 'គ្រប់ថ្នាក់' : 'All Classes'}</option>
                    {classes.map(c => (
                      <option key={c.id} value={c.id}>{c.name} — {c.gradeLevel}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">
                    {locale === 'km' ? 'កាលបរិច្ឆេទ' : 'Date'}
                  </label>
                  <input
                    type="date"
                    value={attendanceDate}
                    onChange={(e) => setAttendanceDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              </div>
            </div>

            <div className="mt-4 flex items-center gap-2.5">
              <button
                onClick={() => handleDownload('attendance')}
                className="flex-1 flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-indigo-700 active:scale-95"
              >
                <FileSpreadsheet className="h-4 w-4" />
                <span>{locale === 'km' ? 'ទាញយកជា Excel' : 'Export Excel'}</span>
              </button>
              <button
                onClick={() => openPrintPreview('attendance')}
                className="flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                <Printer className="h-4 w-4" />
                <span>{locale === 'km' ? 'បោះពុម្ព' : 'Print'}</span>
              </button>
            </div>
          </div>

          {/* 5. Class Academic Score Sheet & Quick Links to Other Grade Reports */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between md:col-span-2 lg:col-span-2">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-50 text-amber-600">
                    <Award className="h-6 w-6" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-slate-900">
                      {locale === 'km' ? 'របាយការណ៍ពិន្ទុសិស្សតាមថ្នាក់ (ប្រចាំខែ / ឆមាស / ឆ្នាំ)' : 'Class Grade Score Sheet (Excel & Print)'}
                    </h3>
                    <p className="text-xs text-slate-500">
                      {locale === 'km'
                        ? 'ទាញយកតារាងពិន្ទុជា Excel ឬបើកតារាងផ្លូវការ MoEYS តារាងកិត្តិយស ព្រឹត្តិបត្រពិន្ទុ និងសៀវភៅតាមដាន'
                        : 'Export class score sheets or launch Honor Roll, Report Cards, and Follow-up Booklets'}
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">
                    {locale === 'km' ? 'ជ្រើសរើសថ្នាក់រៀន' : 'Select Class'}
                  </label>
                  <select
                    value={selectedClassId}
                    onChange={(e) => setSelectedClassId(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-800 focus:border-blue-500 focus:outline-none"
                  >
                    <option value={0}>{locale === 'km' ? 'ទាំងអស់ (គ្រប់ថ្នាក់)' : 'All Classes'}</option>
                    {classes.map(c => (
                      <option key={c.id} value={c.id}>{c.name} — {c.gradeLevel}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">
                    {locale === 'km' ? 'ប្រភេទតារាង (ខែ/ឆមាស/ឆ្នាំ)' : 'Period'}
                  </label>
                  <select
                    value={gradePeriod}
                    onChange={(e) => setGradePeriod(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-800 focus:border-blue-500 focus:outline-none"
                  >
                    {GRADE_PERIODS.map(p => (
                      <option key={p.id} value={p.id}>{locale === 'km' ? p.labelKm : p.labelEn}</option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <button
                onClick={() => handleDownload('grades')}
                className="flex-1 min-w-[160px] flex items-center justify-center gap-2 rounded-xl bg-amber-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-amber-700 active:scale-95"
              >
                <FileSpreadsheet className="h-4 w-4" />
                <span>{locale === 'km' ? 'ទាញយកជា Excel' : 'Export Excel'}</span>
              </button>
              <button
                onClick={() => openPrintPreview('grades')}
                className="flex items-center gap-1.5 rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                <Printer className="h-4 w-4" />
                <span>{locale === 'km' ? 'បើកមើល & បោះពុម្ព' : 'Preview & Print'}</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('honor')}
                className="flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-bold text-amber-800 hover:bg-amber-100"
              >
                <Trophy className="h-4 w-4" />
                <span>{locale === 'km' ? 'តារាងកិត្តិយស' : 'Honor Roll'}</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('followup')}
                className="flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-bold text-emerald-800 hover:bg-emerald-100"
              >
                <BookOpen className="h-4 w-4" />
                <span>{locale === 'km' ? 'សៀវភៅតាមដាន A4' : 'Follow-up A4'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: HONOR ROLL POSTER (លេខ ១-៥) */}
      {activeTab === 'honor' && (
        <div className="space-y-4">
          <div className="no-print flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">
                {locale === 'km' ? 'ជ្រើសរើសថ្នាក់រៀន' : 'Select Class'}
              </label>
              <select
                value={selectedClassId}
                onChange={(e) => setSelectedClassId(Number(e.target.value))}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-800 focus:border-blue-500 focus:outline-none"
              >
                <option value={0}>{locale === 'km' ? 'ទាំងអស់ (គ្រប់ថ្នាក់)' : 'All Classes'}</option>
                {classes.map(c => (
                  <option key={c.id} value={c.id}>{c.name} — {c.gradeLevel}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">
                {locale === 'km' ? 'ប្រភេទតារាង' : 'Period'}
              </label>
              <select
                value={gradePeriod}
                onChange={(e) => setGradePeriod(e.target.value)}
                className="rounded-xl border border-blue-200 bg-blue-50/70 px-3 py-2 text-xs font-bold text-blue-900 focus:outline-none"
              >
                {GRADE_PERIODS.map(p => (
                  <option key={p.id} value={p.id}>{locale === 'km' ? p.labelKm : p.labelEn}</option>
                ))}
              </select>
            </div>
          </div>

          <HonorRollPoster
            entries={honorEntries}
            classes={classes}
            selectedClassId={selectedClassId}
            onSelectClassId={setSelectedClassId}
            currentClass={currentClass}
            periodLabelKm={currentPeriodLabelKm}
            periodId={gradePeriod}
            locale={locale}
          />
        </div>
      )}

      {/* TAB 3 & 4 SHARED FILTER BAR (TRANSCRIPT & FOLLOW-UP BOOK) */}
      {(activeTab === 'transcript' || activeTab === 'followup') && (
        <div className="no-print flex flex-wrap items-end justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
          <div className="flex flex-wrap items-end gap-3">
            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">
                {locale === 'km' ? 'ថ្នាក់រៀន' : 'Class'}
              </label>
              <select
                value={selectedClassId}
                onChange={(e) => {
                  const cid = Number(e.target.value);
                  setSelectedClassId(cid);
                  const firstInClass = cid > 0 ? students.find(s => s.currentClassId === cid) : students[0];
                  if (firstInClass) setSelectedStudentId(firstInClass.id);
                }}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-800 focus:border-blue-500 focus:outline-none"
              >
                <option value={0}>{locale === 'km' ? 'គ្រប់ថ្នាក់ទាំងអស់' : 'All Classes'}</option>
                {classes.map(c => (
                  <option key={c.id} value={c.id}>{c.name} — {c.gradeLevel}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">
                {locale === 'km' ? 'ប្រភេទតារាង (ខែ/ឆមាស/ឆ្នាំ)' : 'Period'}
              </label>
              <div className="flex items-center gap-1.5">
                <Calendar className="h-4 w-4 text-blue-600 shrink-0" />
                <select
                  value={gradePeriod}
                  onChange={(e) => setGradePeriod(e.target.value)}
                  className="rounded-xl border border-blue-200 bg-blue-50/70 px-3 py-2 text-xs font-bold text-blue-900 focus:outline-none"
                >
                  {GRADE_PERIODS.map(p => (
                    <option key={p.id} value={p.id}>{locale === 'km' ? p.labelKm : p.labelEn}</option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">
                {locale === 'km' ? 'ស្វែងរកសិស្ស' : 'Search Student'}
              </label>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={studentSearch}
                  onChange={(e) => setStudentSearch(e.target.value)}
                  placeholder={locale === 'km' ? 'ឈ្មោះ ឬ អត្តលេខ (ID)...' : 'Search name or ID...'}
                  className="w-52 rounded-xl border border-slate-200 bg-slate-50/60 pl-8 pr-3 py-2 text-xs font-medium text-slate-800 focus:border-blue-500 focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">
                {locale === 'km' ? 'ជ្រើសរើសសិស្ស' : 'Select Student'}
              </label>
              <select
                value={currentStudent?.id || ''}
                onChange={(e) => setSelectedStudentId(Number(e.target.value))}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-800 focus:border-blue-500 focus:outline-none"
              >
                {filteredStudents.length === 0 ? (
                  <option value="" disabled>{locale === 'km' ? 'រកមិនឃើញសិស្សទេ' : 'No matching students'}</option>
                ) : (
                  filteredStudents.map(s => (
                    <option key={s.id} value={s.id}>
                      {s.admissionNumber} - {s.khmerName} ({s.currentClassName || 'Class'})
                    </option>
                  ))
                )}
              </select>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: INDIVIDUAL REPORT CARD (TRANSCRIPT) */}
      {activeTab === 'transcript' && (
        !currentStudent ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-400">
            {locale === 'km' ? 'មិនទាន់មានសិស្សក្នុង Database នៅឡើយទេ។' : 'No students in database yet.'}
          </div>
        ) : (
          <div className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm lg:col-span-2">
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
                  <div className="flex items-center gap-4">
                    <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-tr from-blue-700 to-indigo-600 text-white font-black text-2xl shadow-lg">
                      {currentStudent.khmerName.charAt(0)}
                    </div>
                    <div>
                      <div className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-bold text-blue-700 mb-1">
                        <span>{reportCard?.gradeLevel || currentStudent.currentGradeLevel || currentStudent.currentClassName}</span>
                      </div>
                      <h2 className="text-xl font-black text-slate-900">{currentStudent.khmerName}</h2>
                      <p className="text-xs text-slate-500 font-semibold">{currentStudent.englishName} • អត្តលេខ: {currentStudent.admissionNumber}</p>
                    </div>
                  </div>

                  <button
                    onClick={() => setShowPrintCardModal(true)}
                    className="flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-bold text-white shadow-md hover:bg-slate-800"
                  >
                    <Printer className="h-4 w-4" />
                    <span>{locale === 'km' ? 'បោះពុម្ពព្រឹត្តិបត្រពិន្ទុ' : 'Print Official Report Card'}</span>
                  </button>
                </div>

                <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <div className="rounded-xl bg-slate-50 p-3 border border-slate-100">
                    <span className="text-slate-400 font-medium">ថ្នាក់រៀន (Class):</span>
                    <div className="font-bold text-blue-600 mt-0.5">{reportCard?.className || currentStudent.currentClassName || '—'}</div>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-3 border border-slate-100">
                    <span className="text-slate-400 font-medium">ពិន្ទុសរុប (MoEYS Scale):</span>
                    <div className="font-bold text-slate-900 mt-0.5">
                      {reportCard ? `${reportCard.totalScore} / ${reportCard.totalMaxScore}` : '—'}
                    </div>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-3 border border-slate-100">
                    <span className="text-slate-400 font-medium">វត្តមានសរុប (Attendance):</span>
                    <div className="font-bold text-slate-800 mt-0.5">
                      មក {reportCard?.attendancePresentDays ?? 0} ថ្ងៃ • អវត្តមាន {reportCard?.attendanceAbsentDays ?? 0} ថ្ងៃ
                    </div>
                  </div>
                </div>
                {reportCard?.gradingRuleLabel && (
                  <div className="mt-3 rounded-xl bg-blue-50/70 border border-blue-100 px-3 py-2 text-[11px] font-semibold text-blue-800">
                    📘 {reportCard.gradingRuleLabel}
                  </div>
                )}
              </div>

              <div className="rounded-2xl border border-slate-200/80 bg-gradient-to-br from-white to-blue-50/50 p-6 shadow-sm flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">ចំណាត់ថ្នាក់ ({currentPeriodLabelKm})</span>
                    <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700 border border-emerald-200">
                      Database Live
                    </span>
                  </div>
                  <div className="mt-3 flex items-baseline gap-2">
                    <span className="text-4xl font-black text-blue-900">លេខ {reportCard?.classRank ?? 1}</span>
                    <span className="text-sm font-bold text-slate-400">/ {reportCard?.totalStudentsInClass ?? 1} នាក់</span>
                  </div>
                  <div className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-white px-3 py-1.5 border border-slate-200 text-xs font-bold">
                    <Star className="h-4 w-4 text-amber-500 fill-amber-500" />
                    <span className="text-slate-800">និទ្ទេស {overallGrade.mention}</span> • <span className="text-blue-700">{overallGrade.mentionKhmer.split('(')[0]}</span>
                  </div>
                </div>

                <div className="mt-6 pt-4 border-t border-slate-200/60">
                  <div className="flex items-center justify-between text-xs font-bold mb-1.5">
                    <span className="text-slate-700">ភាគរយមធ្យមភាគ (MoEYS)</span>
                    <span className="text-blue-600 text-sm font-black">{averageScore.toFixed(2)}%</span>
                  </div>
                  <div className="h-3 w-full rounded-full bg-slate-200 overflow-hidden">
                    <div style={{ width: `${Math.min(100, averageScore)}%` }} className="h-full rounded-full bg-gradient-to-r from-blue-600 to-indigo-600 transition-all duration-500" />
                  </div>
                </div>
              </div>
            </div>

            <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
              <div className="p-5 border-b border-slate-100 flex items-center justify-between">
                <h3 className="text-base font-bold text-slate-900">លទ្ធផលពិន្ទុតាមមុខវិជ្ជា (Saved in Database)</h3>
                <span className="text-xs font-bold text-blue-600 bg-blue-50 px-3 py-1 rounded-xl">{scoresList.length} មុខវិជ្ជា</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm text-slate-600">
                  <thead className="border-b border-slate-100 bg-slate-50 text-xs font-semibold text-slate-500 uppercase">
                    <tr>
                      <th className="px-6 py-4">កូដ</th>
                      <th className="px-6 py-4">មុខវិជ្ជា</th>
                      <th className="px-6 py-4 text-center">ពិន្ទុ / អតិបរមា</th>
                      <th className="px-6 py-4 text-center">និទ្ទេស</th>
                      <th className="px-6 py-4 text-right">ការវាយតម្លៃ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {scoresList.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="p-8 text-center text-slate-400">
                          មិនទាន់មានពិន្ទុសម្រាប់សិស្សនេះទេ — សូមបញ្ចូលពិន្ទុក្នុងទំព័រ &quot;ពិន្ទុ &amp; ចំណាត់ថ្នាក់សិស្ស&quot; ជាមុនសិន!
                        </td>
                      </tr>
                    ) : (
                      scoresList.map((c) => {
                        const pct = c.maxScore > 0 ? (c.score / c.maxScore) * 100 : 0;
                        const g = calculateHighSchoolGrade(pct);
                        return (
                          <tr key={c.subjectId} className="hover:bg-slate-50">
                            <td className="px-6 py-4 font-mono font-bold text-blue-600 text-xs">{c.subjectCode}</td>
                            <td className="px-6 py-4">
                              <div className="font-bold text-slate-900">{c.subjectNameKhmer}</div>
                              <div className="text-xs text-slate-400">{c.subjectNameEnglish}</div>
                            </td>
                            <td className="px-6 py-4 text-center font-bold text-slate-900">
                              {c.score} <span className="text-xs font-semibold text-slate-400">/ {c.maxScore}</span>
                            </td>
                            <td className="px-6 py-4 text-center">
                              <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-bold ${g.color}`}>{g.mention}</span>
                            </td>
                            <td className="px-6 py-4 text-right text-xs font-bold text-emerald-700">{g.mentionKhmer.split('(')[0]}</td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )
      )}

      {/* TAB 4: FOLLOW-UP BOOK A4 */}
      {activeTab === 'followup' && (
        !currentStudent ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-400">
            {locale === 'km' ? 'មិនទាន់មានសិស្សក្នុង Database នៅឡើយទេ។' : 'No students in database yet.'}
          </div>
        ) : (
          <StudentFollowUpBook
            student={currentStudent}
            periodId={gradePeriod}
            reportCard={reportCard}
            allSubjects={allSubjects}
            classStudents={
              currentStudent.currentClassId
                ? students.filter(s => s.currentClassId === currentStudent.currentClassId)
                : students
            }
            schoolClass={classes.find(c => c.id === (currentStudent.currentClassId || selectedClassId))}
            sheetSubjects={classSheet?.subjects || []}
            sheetRows={classSheet?.students || []}
            classAttendanceRecords={classAttendanceRecords}
            studentAttendanceCount={studentAttendanceCounts[currentStudent.id]}
            locale={locale}
            onSavedNotice={(msg) => {
              setStatusMsg({ type: 'success', text: msg });
              setTimeout(() => setStatusMsg(null), 3500);
            }}
          />
        )
      )}

      {/* INDIVIDUAL TRANSCRIPT PRINT MODAL */}
      {showPrintCardModal && currentStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm overflow-y-auto">
          <div className="relative w-full max-w-3xl rounded-2xl bg-white p-8 shadow-2xl border-4 border-double border-blue-900/30 my-8">
            <button onClick={() => setShowPrintCardModal(false)} className="absolute right-4 top-4 rounded-lg p-1 text-slate-400 hover:bg-slate-100 no-print">
              <X className="h-5 w-5" />
            </button>

            <div className="text-center pb-5 border-b-2 border-slate-900">
              <div className="font-bold text-slate-900 text-sm">ព្រះរាជាណាចក្រកម្ពុជា • ជាតិ សាសនា ព្រះមហាក្សត្រ</div>
              <div className="font-bold text-blue-900 text-xs uppercase tracking-wider mt-1">
                ក្រសួងអប់រំ យុវជន និងកីឡា • អនុវិទ្យាល័យ និងវិទ្យាល័យ
              </div>
              <div className="mt-3 inline-block rounded-md bg-blue-950 px-6 py-1.5 text-xs font-black text-white uppercase">
                ព្រឹត្តិបត្រពិន្ទុ និងចំណាត់ថ្នាក់សិស្សផ្លូវការ ({currentPeriodLabelKm})
              </div>
            </div>

            <div className="mt-5 rounded-xl bg-slate-50 p-4 border border-slate-200 grid grid-cols-2 gap-x-6 gap-y-2 text-xs">
              <div>គោត្តនាម និងនាម: <strong className="text-slate-900">{currentStudent.khmerName} ({currentStudent.englishName})</strong></div>
              <div>អត្តលេខសិស្ស: <strong className="font-mono text-blue-700">{currentStudent.admissionNumber}</strong></div>
              <div>ថ្នាក់ និងកម្រិត: <strong className="text-slate-800">{reportCard?.className || currentStudent.currentClassName}</strong></div>
              <div>ឆ្នាំសិក្សា: <strong className="text-slate-800">២០២៥ - ២០២៦ ({currentPeriodLabelKm})</strong></div>
            </div>

            <div className="mt-5 border border-slate-300 rounded-xl overflow-hidden">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-100 font-bold text-slate-800 border-b border-slate-300">
                  <tr>
                    <th className="p-3">ល.រ</th>
                    <th className="p-3">មុខវិជ្ជា (Subject)</th>
                    <th className="p-3 text-center">ពិន្ទុ / អតិបរមា</th>
                    <th className="p-3 text-center">និទ្ទេស</th>
                    <th className="p-3">ការវាយតម្លៃ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {scoresList.map((course, idx) => {
                    const pct = course.maxScore > 0 ? (course.score / course.maxScore) * 100 : 0;
                    const g = calculateHighSchoolGrade(pct);
                    return (
                      <tr key={course.subjectId}>
                        <td className="p-3 text-slate-400 font-mono">{idx + 1}</td>
                        <td className="p-3 font-semibold text-slate-900">{course.subjectNameKhmer}</td>
                        <td className="p-3 text-center font-bold text-slate-900">{course.score} / {course.maxScore}</td>
                        <td className="p-3 text-center font-bold text-blue-900">{g.mention}</td>
                        <td className="p-3 text-slate-700 font-medium">{g.mentionKhmer}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="mt-5 grid grid-cols-3 gap-3 text-center text-xs">
              <div className="rounded-xl bg-blue-50 p-3.5 border border-blue-200">
                <span className="text-blue-700 font-bold">ពិន្ទុសរុប & មធ្យម</span>
                <div className="text-xl font-black text-blue-950 mt-1">
                  {reportCard?.totalScore ?? 0}/{reportCard?.totalMaxScore ?? 0} ({averageScore.toFixed(1)}%)
                </div>
              </div>
              <div className="rounded-xl bg-emerald-50 p-3.5 border border-emerald-200">
                <span className="text-emerald-700 font-bold">ចំណាត់ថ្នាក់</span>
                <div className="text-2xl font-black text-emerald-950 mt-1">លេខ {reportCard?.classRank ?? 1} / {reportCard?.totalStudentsInClass ?? 1}</div>
              </div>
              <div className="rounded-xl bg-amber-50 p-3.5 border border-amber-200">
                <span className="text-amber-800 font-bold">និទ្ទេសរួម</span>
                <div className="text-xl font-black text-amber-950 mt-1">និទ្ទេស {overallGrade.mention}</div>
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-3 pt-4 border-t border-slate-100 no-print">
              <button onClick={() => window.print()} className="flex items-center gap-2 rounded-xl bg-blue-600 px-6 py-2.5 text-xs font-bold text-white shadow-md hover:bg-blue-700">
                <Printer className="h-4 w-4" />
                <span>បោះពុម្ពព្រឹត្តិបត្រពិន្ទុ</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* OVERVIEW PRINTABLE REPORT PREVIEW MODAL */}
      {previewType && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm overflow-y-auto">
          <div className="relative w-full max-w-6xl rounded-2xl bg-white p-6 shadow-2xl border-4 border-double border-blue-900/30 my-8 max-h-[92vh] overflow-y-auto">
            {/* Action Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 pb-4 mb-4 border-b border-slate-200 no-print">
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-100 text-blue-700">
                  <Printer className="h-4 w-4" />
                </span>
                <span className="text-sm font-bold text-slate-800">{getReportTitleKm(previewType)}</span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {previewType === 'grades' && (
                  <button
                    type="button"
                    onClick={() => setReportSortBy(prev => prev === 'name' ? 'rank' : 'name')}
                    className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100"
                  >
                    {reportSortBy === 'name'
                      ? '🔀 តម្រៀប៖ តាមឈ្មោះ'
                      : '🏆 តម្រៀប៖ តាមចំណាត់ថ្នាក់'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleDownload(previewType)}
                  className="flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-2 text-xs font-bold text-emerald-800 hover:bg-emerald-100"
                >
                  <FileSpreadsheet className="h-4 w-4 text-emerald-700" />
                  <span>{locale === 'km' ? 'ទាញយកជា Excel' : 'Export Excel'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="flex items-center gap-1.5 rounded-xl bg-blue-600 px-5 py-2 text-xs font-bold text-white shadow-md hover:bg-blue-700"
                >
                  <Printer className="h-4 w-4" />
                  <span>{locale === 'km' ? 'បោះពុម្ព / Save PDF' : 'Print / Save PDF'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewType(null)}
                  className="rounded-xl p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            {/* Printable Body */}
            <div id="reports-printable-preview" className="p-2 bg-white text-slate-900 space-y-4">
              <div className="text-center pb-3 border-b-2 border-slate-900">
                <div className="font-bold text-slate-900 text-sm">ព្រះរាជាណាចក្រកម្ពុជា • ជាតិ សាសនា ព្រះមហាក្សត្រ</div>
                <div className="font-bold text-blue-900 text-xs uppercase tracking-wider mt-1">
                  ក្រសួងអប់រំ យុវជន និងកីឡា • អនុវិទ្យាល័យ និងវិទ្យាល័យ
                </div>
                <div className="mt-2 inline-block rounded-md bg-blue-950 px-5 py-1 text-xs font-black text-white">
                  {getReportTitleKm(previewType)}
                </div>
              </div>

              {previewLoading ? (
                <div className="py-12 text-center text-sm text-slate-400">កំពុងទាញទិន្នន័យរបាយការណ៍...</div>
              ) : previewType === 'students' ? (
                <div className="overflow-x-auto border border-slate-300 rounded-xl">
                  <table className="w-full text-xs text-left border-collapse">
                    <thead className="bg-slate-900 text-white font-bold">
                      <tr>
                        <th className="p-2.5 text-center border-r border-slate-700">ល.រ</th>
                        <th className="p-2.5 border-r border-slate-700">អត្តលេខ</th>
                        <th className="p-2.5 border-r border-slate-700">គោត្តនាម និងនាម</th>
                        <th className="p-2.5 text-center border-r border-slate-700">ភេទ</th>
                        <th className="p-2.5 border-r border-slate-700">ថ្នាក់</th>
                        <th className="p-2.5 border-r border-slate-700">ទូរស័ព្ទ</th>
                        <th className="p-2.5">អាណាព្យាបាល & អាសយដ្ឋាន</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {previewStudents.map((st, i) => (
                        <tr key={st.id} className={i % 2 === 0 ? 'bg-white' : 'bg-slate-50/50'}>
                          <td className="p-2 text-center font-mono border-r border-slate-200">{i + 1}</td>
                          <td className="p-2 font-mono font-bold text-blue-700 border-r border-slate-200">{st.admissionNumber}</td>
                          <td className="p-2 font-bold border-r border-slate-200">{st.khmerName}</td>
                          <td className="p-2 text-center border-r border-slate-200">{st.gender === 'Female' ? 'ស្រី' : 'ប្រុស'}</td>
                          <td className="p-2 border-r border-slate-200">{st.currentClassName || '—'}</td>
                          <td className="p-2 font-mono border-r border-slate-200">{st.phone || '—'}</td>
                          <td className="p-2 text-slate-600">{st.guardianName || '—'} • {st.address || '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : previewType === 'teachers' ? (
                <div className="overflow-x-auto border border-slate-300 rounded-xl">
                  <table className="w-full text-xs text-left border-collapse">
                    <thead className="bg-slate-900 text-white font-bold">
                      <tr>
                        <th className="p-2.5 text-center border-r border-slate-700">ល.រ</th>
                        <th className="p-2.5 border-r border-slate-700">អត្តលេខ</th>
                        <th className="p-2.5 border-r border-slate-700">គោត្តនាម និងនាម</th>
                        <th className="p-2.5 border-r border-slate-700">ក្រុមបច្ចេកទេស / ឯកទេស</th>
                        <th className="p-2.5 border-r border-slate-700">ថ្នាក់បន្ទុក</th>
                        <th className="p-2.5 text-center border-r border-slate-700">ម៉ោង/សប្ដាហ៍</th>
                        <th className="p-2.5">ទូរស័ព្ទ & អ៊ីមែល</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {previewTeachers.map((tc, i) => (
                        <tr key={tc.id} className={i % 2 === 0 ? 'bg-white' : 'bg-slate-50/50'}>
                          <td className="p-2 text-center font-mono border-r border-slate-200">{i + 1}</td>
                          <td className="p-2 font-mono font-bold text-blue-700 border-r border-slate-200">{tc.employeeNumber}</td>
                          <td className="p-2 font-bold border-r border-slate-200">{tc.khmerName}</td>
                          <td className="p-2 border-r border-slate-200">{tc.department || '—'} • {tc.specialization || '—'}</td>
                          <td className="p-2 border-r border-slate-200">{(tc.assignedClasses || []).join(', ') || '—'}</td>
                          <td className="p-2 text-center font-bold border-r border-slate-200">{tc.activeWorkloadHours}h</td>
                          <td className="p-2 text-slate-600">{tc.phone || '—'} • {tc.email || '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : previewType === 'finance' ? (
                <div className="overflow-x-auto border border-slate-300 rounded-xl">
                  <table className="w-full text-xs text-left border-collapse">
                    <thead className="bg-slate-900 text-white font-bold">
                      <tr>
                        <th className="p-2.5 text-center border-r border-slate-700">ល.រ</th>
                        <th className="p-2.5 border-r border-slate-700">ប្រភេទថវិកា / ជំនួយ</th>
                        <th className="p-2.5 border-r border-slate-700">បរិយាយ</th>
                        <th className="p-2.5 text-right border-r border-slate-700">ទឹកប្រាក់ (USD)</th>
                        <th className="p-2.5 text-center">ស្ថានភាព</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {previewFinance.map((fc, i) => (
                        <tr key={fc.id} className={i % 2 === 0 ? 'bg-white' : 'bg-slate-50/50'}>
                          <td className="p-2 text-center font-mono border-r border-slate-200">{i + 1}</td>
                          <td className="p-2 font-bold border-r border-slate-200">{fc.name}</td>
                          <td className="p-2 text-slate-600 border-r border-slate-200">{fc.description || '—'}</td>
                          <td className="p-2 text-right font-mono font-bold text-emerald-700 border-r border-slate-200">${fc.defaultAmount.toFixed(2)}</td>
                          <td className="p-2 text-center font-semibold text-emerald-700">{fc.isActive ? 'សកម្ម' : 'ផ្អាក'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : previewType === 'attendance' ? (
                (() => {
                  const pCnt = previewAttendance.filter(r => r.status === 'Present').length;
                  const lCnt = previewAttendance.filter(r => r.status === 'Late').length;
                  const eCnt = previewAttendance.filter(r => r.status === 'Excused').length;
                  const aCnt = previewAttendance.filter(r => r.status === 'Absent').length;
                  const attCls = classes.find(c => c.id === attendanceClassId);
                  return (
                    <div className="space-y-4">
                      <div className="rounded-xl bg-slate-50 p-3.5 border border-slate-200 grid grid-cols-2 md:grid-cols-4 gap-3 text-xs font-medium text-slate-700">
                        <div>ថ្នាក់រៀន: <strong className="text-slate-900">{attCls?.name || 'គ្រប់ថ្នាក់'}</strong></div>
                        <div>កាលបរិច្ឆេទ: <strong className="text-slate-900">{attendanceDate || 'ទាំងអស់'}</strong></div>
                        <div>គ្រូបន្ទុកថ្នាក់: <strong className="text-slate-900">{attCls?.homeroomTeacherName || '—'}</strong></div>
                        <div>ចំនួនកំណត់ត្រា: <strong className="text-slate-900">{previewAttendance.length} នាក់</strong></div>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-center text-xs">
                        <div className="rounded-xl bg-blue-50 p-2.5 border border-blue-200">
                          <span className="text-blue-700 font-bold">សិស្សសរុប</span>
                          <div className="text-base font-black text-blue-950 mt-0.5">{previewAttendance.length} នាក់</div>
                        </div>
                        <div className="rounded-xl bg-emerald-50 p-2.5 border border-emerald-200">
                          <span className="text-emerald-700 font-bold">វត្តមាន</span>
                          <div className="text-base font-black text-emerald-950 mt-0.5">{pCnt} នាក់</div>
                        </div>
                        <div className="rounded-xl bg-amber-50 p-2.5 border border-amber-200">
                          <span className="text-amber-800 font-bold">មកយឺត</span>
                          <div className="text-base font-black text-amber-950 mt-0.5">{lCnt} នាក់</div>
                        </div>
                        <div className="rounded-xl bg-sky-50 p-2.5 border border-sky-200">
                          <span className="text-sky-700 font-bold">មានច្បាប់</span>
                          <div className="text-base font-black text-sky-950 mt-0.5">{eCnt} នាក់</div>
                        </div>
                        <div className="rounded-xl bg-red-50 p-2.5 border border-red-200">
                          <span className="text-red-700 font-bold">អវត្តមាន</span>
                          <div className="text-base font-black text-red-950 mt-0.5">{aCnt} នាក់</div>
                        </div>
                      </div>

                      <div className="overflow-x-auto border border-slate-300 rounded-xl">
                        <table className="w-full text-xs text-left border-collapse">
                          <thead className="bg-slate-900 text-white font-bold">
                            <tr>
                              <th className="p-2.5 text-center border-r border-slate-700">ល.រ</th>
                              <th className="p-2.5 border-r border-slate-700">កាលបរិច្ឆេទ</th>
                              <th className="p-2.5 border-r border-slate-700">ថ្នាក់</th>
                              <th className="p-2.5 border-r border-slate-700">អត្តលេខ</th>
                              <th className="p-2.5 border-r border-slate-700">គោត្តនាម និងនាម</th>
                              <th className="p-2.5 text-center border-r border-slate-700">ស្ថានភាព</th>
                              <th className="p-2.5">បូកសរុបវត្តមាន</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-200">
                            {previewAttendance.length === 0 ? (
                              <tr><td colSpan={7} className="p-8 text-center text-slate-400">មិនទាន់មានទិន្នន័យវត្តមានសម្រាប់កាលបរិច្ឆេទនេះទេ</td></tr>
                            ) : (
                              previewAttendance.map((r, i) => {
                                const c = studentAttendanceCounts[r.studentId];
                                return (
                                  <tr key={r.id || i} className={i % 2 === 0 ? 'bg-white' : 'bg-slate-50/50'}>
                                    <td className="p-2 text-center font-mono border-r border-slate-200">{i + 1}</td>
                                    <td className="p-2 font-mono border-r border-slate-200">{(r.attendanceDate || '').slice(0, 10)}</td>
                                    <td className="p-2 border-r border-slate-200">{r.className}</td>
                                    <td className="p-2 font-mono font-bold text-blue-700 border-r border-slate-200">{r.admissionNumber}</td>
                                    <td className="p-2 font-bold border-r border-slate-200">{r.studentNameKhmer}</td>
                                    <td className="p-2 text-center font-bold border-r border-slate-200">{r.statusName || r.status}</td>
                                    <td className="p-2 text-slate-700 font-semibold whitespace-nowrap">
                                      {c ? `មក ${c.presentCount} • អវត្តមាន ${c.absentCount} • ច្បាប់ ${c.excusedCount}` : (r.remarks || '—')}
                                    </td>
                                  </tr>
                                );
                              })
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  );
                })()
              ) : previewType === 'grades' && previewGrades ? (
                (() => {
                  const subjs = activeSubjects;
                  const sorted = [...previewGrades.students].sort((a, b) => {
                    if (reportSortBy === 'name') return a.khmerName.localeCompare(b.khmerName, 'km');
                    const sa = computedStatsByStudent.get(a.studentId)?.avg ?? 0;
                    const sb = computedStatsByStudent.get(b.studentId)?.avg ?? 0;
                    return sb - sa;
                  });
                  const gradeStats = { A: 0, B: 0, C: 0, D: 0, E: 0, F: 0 };
                  let passCount = 0;
                  let failCount = 0;
                  sorted.forEach(row => {
                    const s = computedStatsByStudent.get(row.studentId);
                    if (s && s.count > 0) {
                      if (s.avg >= 50) passCount++;
                      else failCount++;
                      const g = calculateHighSchoolGrade(s.avg).mention as keyof typeof gradeStats;
                      if (g in gradeStats) gradeStats[g]++;
                    }
                  });
                  const top5 = sorted
                    .map(row => ({ row, stats: computedStatsByStudent.get(row.studentId) }))
                    .filter((x): x is { row: typeof sorted[number]; stats: NonNullable<typeof x.stats> } => Boolean(x.stats && x.stats.count > 0 && x.stats.rank <= 5))
                    .sort((a, b) => a.stats.rank - b.stats.rank || b.stats.avg - a.stats.avg)
                    .slice(0, 5);

                  return (
                    <div className="space-y-4">
                      <div className="overflow-x-auto border border-sky-700/80">
                        <table className="w-full text-[11px] border-collapse">
                          <thead className="bg-sky-50 text-blue-950 font-bold">
                            <tr>
                              <th className="border border-sky-700/70 p-2 text-center">ល.រ</th>
                              <th className="border border-sky-700/70 p-2">គោត្តនាម និងនាម</th>
                              <th className="border border-sky-700/70 p-2 text-center">ភេទ</th>
                              {subjs.map(s => (
                                <th key={s.subjectId} className="border border-sky-700/70 px-1 py-1.5 text-center align-bottom min-w-[34px]">
                                  <div className="mx-auto [writing-mode:vertical-rl] rotate-180 whitespace-nowrap text-[10px] leading-tight py-1">
                                    {s.khmerName.replace(/\s*\([^)]*\)\s*/g, '').trim()}
                                  </div>
                                  <div className="text-[9px] text-blue-700 border-t border-sky-200 pt-0.5">/{s.maxScore}</div>
                                </th>
                              ))}
                              <th className="border border-sky-700/70 p-2 text-center">សរុប</th>
                              <th className="border border-sky-700/70 p-2 text-center">មធ្យម (%)</th>
                              <th className="border border-sky-700/70 p-2 text-center">ចំណាត់ថ្នាក់</th>
                              <th className="border border-sky-700/70 p-2 text-center">និទ្ទេស</th>
                              <th className="border border-sky-700/70 p-2 text-center">លទ្ធផល</th>
                            </tr>
                          </thead>
                          <tbody>
                            {sorted.map((row, idx) => {
                              const stats = computedStatsByStudent.get(row.studentId) || { total: 0, totalMax: 0, count: 0, avg: 0, rank: idx + 1 };
                              const g = calculateHighSchoolGrade(stats.avg);
                              const genderKm = studentMetaById.get(row.studentId)?.gender === 'Female' ? 'ស្រី' : 'ប្រុស';
                              return (
                                <tr key={row.studentId} className={idx % 2 === 0 ? 'bg-white' : 'bg-sky-50/30'}>
                                  <td className="border border-sky-700/60 p-1.5 text-center font-mono">{idx + 1}</td>
                                  <td className="border border-sky-700/60 p-1.5 font-bold whitespace-nowrap">{row.khmerName}</td>
                                  <td className="border border-sky-700/60 p-1.5 text-center">{genderKm}</td>
                                  {subjs.map(s => {
                                    const isApp = isSubjectApplicable(row.className, row.gradeLevel, s.code);
                                    const v = row.scores[s.subjectId];
                                    return (
                                      <td key={s.subjectId} className="border border-sky-700/60 p-1.5 text-center">
                                        {!isApp ? '—' : (v !== null && v !== undefined ? v : '0')}
                                      </td>
                                    );
                                  })}
                                  <td className="border border-sky-700/60 p-1.5 text-center font-bold">
                                    {stats.count > 0 ? stats.total.toFixed(1).replace(/\.0$/, '') : '0'}
                                  </td>
                                  <td className="border border-sky-700/60 p-1.5 text-center font-black text-blue-800">
                                    {stats.count > 0 ? `${stats.avg.toFixed(2)}%` : 'គ្មាន'}
                                  </td>
                                  <td className="border border-sky-700/60 p-1.5 text-center font-black text-red-600">
                                    {stats.count > 0 ? stats.rank : '—'}
                                  </td>
                                  <td className="border border-sky-700/60 p-1.5 text-center font-bold">
                                    {stats.count > 0 ? g.mention : '—'}
                                  </td>
                                  <td className={`border border-sky-700/60 p-1.5 text-center font-bold ${stats.count > 0 && stats.avg >= 50 ? 'text-emerald-700' : 'text-red-600'}`}>
                                    {stats.count > 0 ? (stats.avg >= 50 ? 'ជាប់' : 'ធ្លាក់') : 'គ្មាន'}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {top5.length > 0 && (
                          <div className="rounded-xl border border-amber-300 bg-amber-50/50 p-3">
                            <div className="text-xs font-black text-amber-950 mb-2">
                              🏆 តារាងកិត្តិយស • ចំណាត់ថ្នាក់លេខ ១ ដល់ លេខ ៥ ({currentPeriodLabelKm})
                            </div>
                            <div className="grid grid-cols-5 gap-1.5 text-[10px]">
                              {top5.map(({ row, stats }) => (
                                <div key={row.studentId} className="rounded-lg bg-white border border-amber-200 p-1.5">
                                  <div className="font-black text-blue-900">លេខ {stats.rank}</div>
                                  <div className="font-bold text-slate-900 truncate">{row.khmerName}</div>
                                  <div className="text-slate-600">{stats.avg.toFixed(1)}% ({calculateHighSchoolGrade(stats.avg).mention})</div>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                        <div className="rounded-xl border border-sky-200 bg-sky-50/40 p-3 text-xs font-bold text-slate-800">
                          <div>សង្ខេបលទ្ធផល៖ <span className="text-emerald-700">ជាប់ {passCount} នាក់</span> • <span className="text-red-600">ធ្លាក់ {failCount} នាក់</span></div>
                          <div className="mt-2 grid grid-cols-6 gap-1.5 text-center text-[10px]">
                            {(['A', 'B', 'C', 'D', 'E', 'F'] as const).map(letter => (
                              <div key={letter} className="rounded-lg bg-white border border-slate-200 p-1">
                                <div>{letter}</div>
                                <div className="font-black text-slate-900">{gradeStats[letter]}</div>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })()
              ) : null}

              {/* Signatures */}
              <div className="mt-6 grid grid-cols-3 gap-6 text-center text-xs text-slate-800 pt-2">
                <div>
                  <div className="font-bold">អ្នករៀបចំរបាយការណ៍</div>
                  <div className="mt-10 border-t border-dotted border-slate-400 pt-1 mx-6">.......................................</div>
                </div>
                <div>
                  <div className="font-bold">ការិយាល័យសិក្សាធិការ</div>
                  <div className="mt-10 border-t border-dotted border-slate-400 pt-1 mx-6">.......................................</div>
                </div>
                <div>
                  <div className="font-bold">បានឃើញ និងឯកភាព • នាយកសាលា</div>
                  <div className="mt-10 border-t border-dotted border-slate-400 pt-1 mx-6">.......................................</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
