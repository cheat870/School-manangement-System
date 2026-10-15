'use client';

import React, { useState } from 'react';
import { useLanguage } from '@/context/LanguageContext';
import { CalendarCheck, Check, Clock, X, HelpCircle, Save, CheckCircle2 } from 'lucide-react';

interface AttendanceRow {
  studentId: number;
  admissionNo: string;
  nameKhmer: string;
  nameEnglish: string;
  status: 'Present' | 'Absent' | 'Late' | 'Excused';
  remarks: string;
}

const initialRows: AttendanceRow[] = [
  { studentId: 1, admissionNo: 'STU-2025-0001', nameKhmer: 'សេង តារា', nameEnglish: 'Seng Dara', status: 'Present', remarks: '' },
  { studentId: 2, admissionNo: 'STU-2025-0002', nameKhmer: 'រ័ត្ន ធីតា', nameEnglish: 'Roth Thida', status: 'Present', remarks: '' },
  { studentId: 3, admissionNo: 'STU-2025-0003', nameKhmer: 'ម៉ៅ វីរៈ', nameEnglish: 'Mao Virak', status: 'Late', remarks: 'Traffic delay' },
  { studentId: 4, admissionNo: 'STU-2025-0004', nameKhmer: 'ហេង ចិន្តា', nameEnglish: 'Heng Chenda', status: 'Present', remarks: '' },
  { studentId: 5, admissionNo: 'STU-2025-0005', nameKhmer: 'ស៊ុន សុភា', nameEnglish: 'Sun Sophear', status: 'Present', remarks: '' },
  { studentId: 6, admissionNo: 'STU-2025-0006', nameKhmer: 'ជា សុភ័ក្ត្រ', nameEnglish: 'Chea Sopheak', status: 'Excused', remarks: 'Medical leave' },
];

export default function AttendanceView() {
  const { t, locale } = useLanguage();
  const [selectedClass, setSelectedClass] = useState('10A');
  const [attendanceDate, setAttendanceDate] = useState(new Date().toISOString().split('T')[0]);
  const [rows, setRows] = useState<AttendanceRow[]>(initialRows);
  const [isSaved, setIsSaved] = useState(false);

  const setStatus = (studentId: number, status: AttendanceRow['status']) => {
    setRows(rows.map(r => r.studentId === studentId ? { ...r, status } : r));
    setIsSaved(false);
  };

  const markAllPresent = () => {
    setRows(rows.map(r => ({ ...r, status: 'Present' })));
    setIsSaved(false);
  };

  const handleSave = () => {
    setIsSaved(true);
    setTimeout(() => setIsSaved(false), 3000);
  };

  const presentCount = rows.filter(r => r.status === 'Present').length;
  const absentCount = rows.filter(r => r.status === 'Absent').length;
  const lateCount = rows.filter(r => r.status === 'Late').length;
  const excusedCount = rows.filter(r => r.status === 'Excused').length;
  const rate = Math.round((presentCount / rows.length) * 100);

  return (
    <div className="space-y-6">
      {/* Top Filter and Actions */}
      <div className="flex flex-col gap-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-500 mb-1">{t.selectClass}</label>
            <select
              value={selectedClass}
              onChange={(e) => setSelectedClass(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-bold text-slate-800 shadow-sm focus:border-blue-500 focus:outline-none"
            >
              <option value="10A">ថ្នាក់ទី ១០A (Room A-201)</option>
              <option value="10B">ថ្នាក់ទី ១០B (Room A-202)</option>
              <option value="11A">ថ្នាក់ទី ១១A (Room B-101)</option>
              <option value="12A">ថ្នាក់ទី ១២A (Room C-301)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-500 mb-1">{t.selectDate}</label>
            <input
              type="date"
              value={attendanceDate}
              onChange={(e) => setAttendanceDate(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-800 shadow-sm focus:border-blue-500 focus:outline-none"
            >
            </input>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={markAllPresent}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50"
          >
            ✓ Mark All Present
          </button>
          <button
            onClick={handleSave}
            className="flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-bold text-white shadow-md shadow-blue-600/20 hover:bg-blue-700 transition-all active:scale-95"
          >
            <Save className="h-4 w-4" />
            <span>{t.saveAttendance}</span>
          </button>
        </div>
      </div>

      {/* Summary KPI Badges */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-5">
        <div className="rounded-xl bg-white border border-slate-200/80 p-3.5 shadow-sm text-center">
          <span className="text-xs font-semibold text-slate-500">Attendance Rate</span>
          <div className="text-xl font-bold text-blue-600 mt-1">{rate}%</div>
        </div>
        <div className="rounded-xl bg-emerald-50 border border-emerald-100 p-3.5 text-center">
          <span className="text-xs font-semibold text-emerald-700">{t.present}</span>
          <div className="text-xl font-bold text-emerald-800 mt-1">{presentCount}</div>
        </div>
        <div className="rounded-xl bg-amber-50 border border-amber-100 p-3.5 text-center">
          <span className="text-xs font-semibold text-amber-700">{t.late}</span>
          <div className="text-xl font-bold text-amber-800 mt-1">{lateCount}</div>
        </div>
        <div className="rounded-xl bg-red-50 border border-red-100 p-3.5 text-center">
          <span className="text-xs font-semibold text-red-700">{t.absent}</span>
          <div className="text-xl font-bold text-red-800 mt-1">{absentCount}</div>
        </div>
        <div className="rounded-xl bg-sky-50 border border-sky-100 p-3.5 text-center">
          <span className="text-xs font-semibold text-sky-700">{t.excused}</span>
          <div className="text-xl font-bold text-sky-800 mt-1">{excusedCount}</div>
        </div>
      </div>

      {isSaved && (
        <div className="flex items-center gap-2 rounded-xl bg-emerald-50 border border-emerald-200 p-4 text-sm font-semibold text-emerald-800 animate-fade-in">
          <CheckCircle2 className="h-5 w-5 text-emerald-600" />
          <span>{locale === 'km' ? 'វត្តមានសម្រាប់ថ្ងៃនេះត្រូវបានរក្សាទុកដោយជោគជ័យ!' : 'Daily attendance saved successfully to database!'}</span>
        </div>
      )}

      {/* Attendance Sheet Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-600">
            <thead className="border-b border-slate-100 bg-slate-50 text-xs font-semibold text-slate-500 uppercase tracking-wider">
              <tr>
                <th className="px-6 py-4">{t.admissionNumber}</th>
                <th className="px-6 py-4">{t.khmerName}</th>
                <th className="px-6 py-4 text-center">Status Selection</th>
                <th className="px-6 py-4">Remarks</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((row) => (
                <tr key={row.studentId} className="hover:bg-slate-50">
                  <td className="px-6 py-4 font-mono font-bold text-blue-600 text-xs">
                    {row.admissionNo}
                  </td>
                  <td className="px-6 py-4">
                    <div className="font-bold text-slate-900">{row.nameKhmer}</div>
                    <div className="text-xs text-slate-400">{row.nameEnglish}</div>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex items-center justify-center gap-2">
                      <button
                        onClick={() => setStatus(row.studentId, 'Present')}
                        className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-all ${
                          row.status === 'Present'
                            ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/30 ring-2 ring-emerald-600 ring-offset-1'
                            : 'bg-slate-100 text-slate-600 hover:bg-emerald-100 hover:text-emerald-700'
                        }`}
                      >
                        ✓ {t.present}
                      </button>
                      <button
                        onClick={() => setStatus(row.studentId, 'Late')}
                        className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-all ${
                          row.status === 'Late'
                            ? 'bg-amber-500 text-white shadow-md shadow-amber-500/30 ring-2 ring-amber-500 ring-offset-1'
                            : 'bg-slate-100 text-slate-600 hover:bg-amber-100 hover:text-amber-700'
                        }`}
                      >
                        ⏱ {t.late}
                      </button>
                      <button
                        onClick={() => setStatus(row.studentId, 'Absent')}
                        className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-all ${
                          row.status === 'Absent'
                            ? 'bg-red-600 text-white shadow-md shadow-red-600/30 ring-2 ring-red-600 ring-offset-1'
                            : 'bg-slate-100 text-slate-600 hover:bg-red-100 hover:text-red-700'
                        }`}
                      >
                        ✕ {t.absent}
                      </button>
                      <button
                        onClick={() => setStatus(row.studentId, 'Excused')}
                        className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-all ${
                          row.status === 'Excused'
                            ? 'bg-sky-600 text-white shadow-md shadow-sky-600/30 ring-2 ring-sky-600 ring-offset-1'
                            : 'bg-slate-100 text-slate-600 hover:bg-sky-100 hover:text-sky-700'
                        }`}
                      >
                        ℹ {t.excused}
                      </button>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <input
                      type="text"
                      placeholder="Note..."
                      value={row.remarks}
                      onChange={(e) => {
                        const val = e.target.value;
                        setRows(rows.map(r => r.studentId === row.studentId ? { ...r, remarks: val } : r));
                      }}
                      className="w-full rounded-lg border border-slate-200 px-3 py-1 text-xs focus:border-blue-500 focus:outline-none"
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
