'use client';

import React, { useState, useEffect } from 'react';
import { useLanguage } from '@/context/LanguageContext';
import { api } from '@/lib/api';
import {
  SchoolClass,
  Student,
  Teacher,
  FeeCategory,
  AttendanceRecord,
  ClassScoreSheet
} from '@/lib/types';
import {
  Printer,
  Users,
  DollarSign,
  CalendarCheck,
  CheckCircle2,
  AlertCircle,
  Award,
  FileSpreadsheet,
  GraduationCap,
  X
} from 'lucide-react';
import { GRADE_PERIODS, calculateHighSchoolGrade, isSubjectApplicable } from './GradesView';

type ReportType = 'students' | 'teachers' | 'finance' | 'attendance' | 'grades';

export default function ReportsView() {
  const { t, locale } = useLanguage();
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [selectedClassId, setSelectedClassId] = useState<number>(0);
  const [gradePeriod, setGradePeriod] = useState<string>('sem1');
  const [attendanceClassId, setAttendanceClassId] = useState<number>(0);
  const [attendanceDate, setAttendanceDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [statusMsg, setStatusMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Print preview modal state
  const [previewType, setPreviewType] = useState<ReportType | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewStudents, setPreviewStudents] = useState<Student[]>([]);
  const [previewTeachers, setPreviewTeachers] = useState<Teacher[]>([]);
  const [previewFinance, setPreviewFinance] = useState<FeeCategory[]>([]);
  const [previewAttendance, setPreviewAttendance] = useState<AttendanceRecord[]>([]);
  const [previewGrades, setPreviewGrades] = useState<ClassScoreSheet | null>(null);

  useEffect(() => {
    const cached = api.cached.getClasses();
    if (cached?.success && cached.data) {
      setClasses(cached.data);
    }
    async function loadClasses() {
      const res = await api.getClasses();
      if (res.success && res.data) {
        setClasses(res.data);
      }
    }
    loadClasses();
  }, []);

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
        const res = await api.getAttendance(
          attendanceClassId > 0 ? attendanceClassId : undefined,
          attendanceDate || undefined
        );
        setPreviewAttendance(res.data || []);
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
      case 'attendance': return `របាយការណ៍ស្រង់វត្តមានសិស្ស (${attendanceDate || 'ទាំងអស់'})`;
      case 'grades': {
        const pLabel = GRADE_PERIODS.find(p => p.id === gradePeriod)?.labelKm || 'ឆមាសទី១';
        return `តារាងស្រង់ពិន្ទុ និងចំណាត់ថ្នាក់សិស្ស (${pLabel})`;
      }
    }
  };

  return (
    <div className="space-y-6">
      <div className="no-print">
        <h2 className="text-lg font-bold text-slate-900">{t.reports}</h2>
        <p className="text-xs text-slate-500">
          {locale === 'km'
            ? 'ទាញយកជា Excel និងបើកមើល ឬបោះពុម្ពរបាយការណ៍សាលារៀនផ្លូវការ (ដំណើរការទាំង Online និង Offline)'
            : 'Download Excel and preview/print official institutional reports (Online & Offline)'}
        </p>
      </div>

      {statusMsg && (
        <div className={`no-print flex items-center gap-2 rounded-xl border p-4 text-sm font-semibold ${
          statusMsg.type === 'success' ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-red-50 border-red-200 text-red-800'
        }`}>
          {statusMsg.type === 'success' ? <CheckCircle2 className="h-5 w-5" /> : <AlertCircle className="h-5 w-5" />}
          <span>{statusMsg.text}</span>
        </div>
      )}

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
              title="មើល & បោះពុម្ពរបាយការណ៍"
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
              title="មើល & បោះពុម្ពរបាយការណ៍គ្រូ"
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
              title="មើល & បោះពុម្ពរបាយការណ៍ថវិកា"
            >
              <Printer className="h-4 w-4" />
              <span>{locale === 'km' ? 'បោះពុម្ព' : 'Print'}</span>
            </button>
          </div>
        </div>

        {/* 4. Attendance Summary Report */}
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
                ? 'ទិន្នន័យកំណត់ត្រាវត្តមានសិស្សប្រចាំថ្ងៃទាំងអស់ដែលបានរក្សាទុកក្នុង Database តាមថ្នាក់ និងកាលបរិច្ឆេទ។'
                : 'Live database export of student attendance records filtered by class and date.'}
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
              title="មើល & បោះពុម្ពរបាយការណ៍វត្តមាន"
            >
              <Printer className="h-4 w-4" />
              <span>{locale === 'km' ? 'បោះពុម្ព' : 'Print'}</span>
            </button>
          </div>
        </div>

        {/* 5. Class Academic Score Sheet & Excel Export */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between md:col-span-2 lg:col-span-2">
          <div>
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-50 text-amber-600 mb-4">
              <Award className="h-6 w-6" />
            </div>
            <h3 className="text-base font-bold text-slate-900">
              {locale === 'km' ? 'របាយការណ៍ពិន្ទុសិស្សតាមថ្នាក់ (ប្រចាំខែ / ឆមាស / ឆ្នាំ)' : 'Class Grade Score Sheet (Excel & Print)'}
            </h3>
            <p className="mt-2 text-xs text-slate-500 leading-relaxed">
              {locale === 'km'
                ? 'ទាញយកតារាងពិន្ទុសិស្សតាមថ្នាក់ទី៧-១២ ជា Excel និងបើកមើល ឬបោះពុម្ពតារាងផ្លូវការក្រសួង MoEYS រួមទាំងចំណាត់ថ្នាក់លេខ ១–៥។'
                : 'Export class score sheets to Excel and print official MoEYS student ranking reports with Top 1-5 Honor Roll.'}
            </p>

            <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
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

          <div className="mt-4 flex items-center gap-2.5">
            <button
              onClick={() => handleDownload('grades')}
              className="flex-1 flex items-center justify-center gap-2 rounded-xl bg-amber-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-amber-700 active:scale-95"
            >
              <FileSpreadsheet className="h-4 w-4" />
              <span>{locale === 'km' ? 'ទាញយកជា Excel' : 'Export Excel'}</span>
            </button>
            <button
              onClick={() => openPrintPreview('grades')}
              className="flex items-center gap-1.5 rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
              title="មើល & បោះពុម្ពតារាងពិន្ទុ"
            >
              <Printer className="h-4 w-4" />
              <span>{locale === 'km' ? 'បើកមើល & បោះពុម្ព' : 'Preview & Print'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* PRINTABLE REPORT PREVIEW MODAL */}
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
              <div className="flex items-center gap-2">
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
                        <th className="p-2.5">ចំណាំ</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {previewAttendance.length === 0 ? (
                        <tr><td colSpan={7} className="p-8 text-center text-slate-400">មិនទាន់មានទិន្នន័យវត្តមានសម្រាប់កាលបរិច្ឆេទនេះទេ</td></tr>
                      ) : (
                        previewAttendance.map((r, i) => (
                          <tr key={r.id || i} className={i % 2 === 0 ? 'bg-white' : 'bg-slate-50/50'}>
                            <td className="p-2 text-center font-mono border-r border-slate-200">{i + 1}</td>
                            <td className="p-2 font-mono border-r border-slate-200">{(r.attendanceDate || '').slice(0, 10)}</td>
                            <td className="p-2 border-r border-slate-200">{r.className}</td>
                            <td className="p-2 font-mono font-bold text-blue-700 border-r border-slate-200">{r.admissionNumber}</td>
                            <td className="p-2 font-bold border-r border-slate-200">{r.studentNameKhmer}</td>
                            <td className="p-2 text-center font-bold border-r border-slate-200">{r.statusName || r.status}</td>
                            <td className="p-2 text-slate-600">{r.remarks || '—'}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              ) : previewType === 'grades' && previewGrades ? (
                (() => {
                  const subjs = previewGrades.subjects.filter(s => {
                    const cls = classes.find(c => c.id === selectedClassId);
                    return cls ? isSubjectApplicable(cls.name, cls.gradeLevel, s.code) : true;
                  });
                  const computed = previewGrades.students.map(row => {
                    let tot = 0, mx = 0, cnt = 0;
                    subjs.forEach(s => {
                      if (!isSubjectApplicable(row.className, row.gradeLevel, s.code)) return;
                      const v = row.scores[s.subjectId];
                      if (v !== null && v !== undefined) {
                        tot += v;
                        mx += row.maxScores?.[s.subjectId] ?? s.maxScore;
                        cnt++;
                      }
                    });
                    const avg = mx > 0 ? (tot / mx) * 100 : 0;
                    return { row, tot, mx, avg, cnt };
                  }).sort((a, b) => b.avg - a.avg);

                  return (
                    <div className="overflow-x-auto border border-sky-700/80">
                      <table className="w-full text-[11px] border-collapse">
                        <thead className="bg-sky-50 text-blue-950 font-bold">
                          <tr>
                            <th className="border border-sky-700/70 p-2 text-center">ល.រ</th>
                            <th className="border border-sky-700/70 p-2">អត្តលេខ</th>
                            <th className="border border-sky-700/70 p-2">គោត្តនាម និងនាម</th>
                            <th className="border border-sky-700/70 p-2 text-center">ថ្នាក់</th>
                            {subjs.map(s => (
                              <th key={s.subjectId} className="border border-sky-700/70 p-1.5 text-center">
                                {s.khmerName.replace(/\s*\([^)]*\)\s*/g, '').trim()}
                              </th>
                            ))}
                            <th className="border border-sky-700/70 p-2 text-center">សរុប</th>
                            <th className="border border-sky-700/70 p-2 text-center">មធ្យម (%)</th>
                            <th className="border border-sky-700/70 p-2 text-center">និទ្ទេស</th>
                            <th className="border border-sky-700/70 p-2 text-center">លទ្ធផល</th>
                          </tr>
                        </thead>
                        <tbody>
                          {computed.map((item, idx) => {
                            const g = calculateHighSchoolGrade(item.avg);
                            return (
                              <tr key={item.row.studentId} className={idx % 2 === 0 ? 'bg-white' : 'bg-sky-50/30'}>
                                <td className="border border-sky-700/60 p-1.5 text-center font-mono">{idx + 1}</td>
                                <td className="border border-sky-700/60 p-1.5 font-mono text-blue-700">{item.row.admissionNumber}</td>
                                <td className="border border-sky-700/60 p-1.5 font-bold">{item.row.khmerName}</td>
                                <td className="border border-sky-700/60 p-1.5 text-center">{item.row.className}</td>
                                {subjs.map(s => {
                                  const isApp = isSubjectApplicable(item.row.className, item.row.gradeLevel, s.code);
                                  const v = item.row.scores[s.subjectId];
                                  return (
                                    <td key={s.subjectId} className="border border-sky-700/60 p-1.5 text-center">
                                      {!isApp ? '—' : (v !== null && v !== undefined ? v : '0')}
                                    </td>
                                  );
                                })}
                                <td className="border border-sky-700/60 p-1.5 text-center font-bold">{item.cnt > 0 ? item.tot : '0'}</td>
                                <td className="border border-sky-700/60 p-1.5 text-center font-black text-blue-800">{item.cnt > 0 ? `${item.avg.toFixed(1)}%` : 'គ្មាន'}</td>
                                <td className="border border-sky-700/60 p-1.5 text-center font-bold">{item.cnt > 0 ? g.mention : '—'}</td>
                                <td className={`border border-sky-700/60 p-1.5 text-center font-bold ${item.cnt > 0 && item.avg >= 50 ? 'text-emerald-700' : 'text-red-600'}`}>
                                  {item.cnt > 0 ? (item.avg >= 50 ? 'ជាប់' : 'ធ្លាក់') : 'គ្មាន'}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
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
