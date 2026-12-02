'use client';

import React, { useState, useEffect } from 'react';
import { useLanguage } from '@/context/LanguageContext';
import { api } from '@/lib/api';
import { SchoolClass } from '@/lib/types';
import { Download, Printer, Users, DollarSign, CalendarCheck, CheckCircle2, AlertCircle, Award, FileSpreadsheet } from 'lucide-react';
import { GRADE_PERIODS } from './GradesView';

export default function ReportsView() {
  const { t, locale } = useLanguage();
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [selectedClassId, setSelectedClassId] = useState<number>(0);
  const [gradePeriod, setGradePeriod] = useState<string>('sem1');
  const [attendanceClassId, setAttendanceClassId] = useState<number>(0);
  const [attendanceDate, setAttendanceDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [statusMsg, setStatusMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    async function loadClasses() {
      const res = await api.getClasses();
      if (res.success && res.data) {
        setClasses(res.data);
      }
    }
    loadClasses();
  }, []);

  const handleDownload = async (type: 'students' | 'finance' | 'attendance' | 'grades') => {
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
      setStatusMsg({
        type: 'success',
        text: locale === 'km' 
          ? (type === 'grades' 
              ? 'ទាញយកតារាងពិន្ទុតាមថ្នាក់ជា Excel ជោគជ័យ!' 
              : (type === 'attendance'
                  ? 'ទាញយករបាយការណ៍វត្តមានសិស្សជា Excel ជោគជ័យ!'
                  : 'ទាញយកទិន្នន័យផ្ទាល់ពី Database ជោគជ័យ!')) 
          : 'Live CSV/Excel report downloaded from database!'
      });
      setTimeout(() => setStatusMsg(null), 3000);
    } else {
      setStatusMsg({
        type: 'error',
        text: res.error || 'Failed to download report'
      });
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-bold text-slate-900">{t.reports}</h2>
        <p className="text-xs text-slate-500">
          {locale === 'km' ? 'ទាញយក និងបោះពុម្ពរបាយការណ៍សាលារៀនផ្ទាល់ពីមូលដ្ឋានទិន្នន័យ' : 'Download and print live institutional reports from database'}
        </p>
      </div>

      {statusMsg && (
        <div className={`flex items-center gap-2 rounded-xl border p-4 text-sm font-semibold ${
          statusMsg.type === 'success' ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-red-50 border-red-200 text-red-800'
        }`}>
          {statusMsg.type === 'success' ? <CheckCircle2 className="h-5 w-5" /> : <AlertCircle className="h-5 w-5" />}
          <span>{statusMsg.text}</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
        {/* Student Enrollment Report */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm hover:shadow-md transition-shadow">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-600 mb-4">
            <Users className="h-6 w-6" />
          </div>
          <h3 className="text-base font-bold text-slate-900">
            {locale === 'km' ? 'របាយការណ៍បញ្ជីរាយនាមសិស្ស' : 'Student Enrollment Roster'}
          </h3>
          <p className="mt-2 text-xs text-slate-500 leading-relaxed">
            {locale === 'km'
              ? 'ទិន្នន័យសិស្សទាំងអស់ក្នុង Database តាមថ្នាក់ទី៧-១២ អត្តលេខ ភេទ និងអាសយដ្ឋាន។'
              : 'Live database roster of active students categorized by grade level (Grades 7-12).'}
          </p>
          <div className="mt-6 flex items-center gap-3">
            <button
              onClick={() => handleDownload('students')}
              className="flex-1 flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-blue-700 active:scale-95"
            >
              <Download className="h-4 w-4" />
              <span>{t.exportCsv}</span>
            </button>
            <button
              onClick={() => window.print()}
              className="rounded-xl border border-slate-200 p-2 text-slate-700 hover:bg-slate-50"
              title="Print"
            >
              <Printer className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Public School Budget Report */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm hover:shadow-md transition-shadow">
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
          <div className="mt-6 flex items-center gap-3">
            <button
              onClick={() => handleDownload('finance')}
              className="flex-1 flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-emerald-700 active:scale-95"
            >
              <Download className="h-4 w-4" />
              <span>{t.exportCsv}</span>
            </button>
            <button
              onClick={() => window.print()}
              className="rounded-xl border border-slate-200 p-2 text-slate-700 hover:bg-slate-50"
              title="Print"
            >
              <Printer className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Attendance Summary Report */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm hover:shadow-md transition-shadow">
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

          <div className="mt-4 flex items-center gap-3">
            <button
              onClick={() => handleDownload('attendance')}
              className="flex-1 flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-indigo-700 active:scale-95"
            >
              <FileSpreadsheet className="h-4 w-4" />
              <span>{locale === 'km' ? 'ទាញយកជា Excel' : 'Export Excel'}</span>
            </button>
            <button
              onClick={() => window.print()}
              className="rounded-xl border border-slate-200 p-2 text-slate-700 hover:bg-slate-50"
              title="Print"
            >
              <Printer className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Class Academic Score Sheet & Excel Export */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm hover:shadow-md transition-shadow">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-50 text-amber-600 mb-4">
            <Award className="h-6 w-6" />
          </div>
          <h3 className="text-base font-bold text-slate-900">
            {locale === 'km' ? 'របាយការណ៍ពិន្ទុសិស្សតាមថ្នាក់' : 'Class Grade Score Sheet (Excel)'}
          </h3>
          <p className="mt-2 text-xs text-slate-500 leading-relaxed">
            {locale === 'km'
              ? 'ទាញយកតារាងពិន្ទុសិស្សតាមថ្នាក់ទី៧-១២ ជា Excel និងព្រឹត្តិបត្រផ្លូវការក្រសួង MoEYS។'
              : 'Export class score sheets to Excel and print official MoEYS student ranking reports.'}
          </p>

          <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">
                {locale === 'km' ? 'ជ្រើសរើសថ្នាក់រៀន' : 'Select Class'}
              </label>
              <select
                value={selectedClassId}
                onChange={(e) => setSelectedClassId(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-800 focus:border-blue-500 focus:outline-none"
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
                className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-800 focus:border-blue-500 focus:outline-none"
              >
                {GRADE_PERIODS.map(p => (
                  <option key={p.id} value={p.id}>{locale === 'km' ? p.labelKm : p.labelEn}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="mt-4 flex items-center gap-3">
            <button
              onClick={() => handleDownload('grades')}
              className="flex-1 flex items-center justify-center gap-2 rounded-xl bg-amber-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-amber-700 active:scale-95"
            >
              <FileSpreadsheet className="h-4 w-4" />
              <span>{locale === 'km' ? 'ទាញយកជា Excel' : 'Export Excel'}</span>
            </button>
            <button
              onClick={() => window.print()}
              className="rounded-xl border border-slate-200 p-2 text-slate-700 hover:bg-slate-50"
              title="Print"
            >
              <Printer className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
