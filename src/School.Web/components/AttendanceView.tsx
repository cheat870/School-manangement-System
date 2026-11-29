'use client';

import React, { useEffect, useState } from 'react';
import { useLanguage } from '@/context/LanguageContext';
import { api } from '@/lib/api';
import { AttendanceRecord, SchoolClass } from '@/lib/types';
import { Save, CheckCircle2, AlertCircle } from 'lucide-react';

interface AttendanceRow {
  studentId: number;
  admissionNo: string;
  nameKhmer: string;
  nameEnglish: string;
  status: AttendanceRecord['status'];
  remarks: string;
}

export default function AttendanceView() {
  const { t, locale } = useLanguage();
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [selectedClassId, setSelectedClassId] = useState<number>(0);
  const [attendanceDate, setAttendanceDate] = useState(new Date().toISOString().split('T')[0]);
  const [rows, setRows] = useState<AttendanceRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    async function loadClasses() {
      const res = await api.getClasses();
      if (res.success && res.data && res.data.length > 0) {
        setClasses(res.data);
        setSelectedClassId(res.data[0].id);
      } else {
        setLoading(false);
      }
    }
    loadClasses();
  }, []);

  const loadAttendanceSheet = async (classId: number, date: string) => {
    if (!classId) return;
    setLoading(true);
    const [studentsRes, attendanceRes] = await Promise.all([
      api.getStudents('', classId),
      api.getAttendance(classId, date)
    ]);

    const students = studentsRes.success && studentsRes.data ? studentsRes.data.items : [];
    const existing = attendanceRes.success && attendanceRes.data ? attendanceRes.data : [];
    const existingMap = new Map(existing.map(rec => [rec.studentId, rec]));

    setRows(
      students.map(st => {
        const saved = existingMap.get(st.id);
        return {
          studentId: st.id,
          admissionNo: st.admissionNumber,
          nameKhmer: st.khmerName,
          nameEnglish: st.englishName || '',
          status: saved ? saved.status : 'Present',
          remarks: saved?.remarks || ''
        };
      })
    );
    setLoading(false);
  };

  useEffect(() => {
    if (selectedClassId) {
      loadAttendanceSheet(selectedClassId, attendanceDate);
    }
  }, [selectedClassId, attendanceDate]);

  const setStatus = (studentId: number, status: AttendanceRow['status']) => {
    setRows(prev => prev.map(r => (r.studentId === studentId ? { ...r, status } : r)));
    setFeedback(null);
  };

  const markAllPresent = () => {
    setRows(prev => prev.map(r => ({ ...r, status: 'Present' })));
    setFeedback(null);
  };

  const handleSave = async () => {
    if (!selectedClassId || rows.length === 0) return;
    setSaving(true);
    const res = await api.saveBulkAttendance({
      classId: selectedClassId,
      attendanceDate,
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
        text: locale === 'km'
          ? `វត្តមានសិស្ស ${rows.length} នាក់ ត្រូវបានរក្សាទុកក្នុង Database ដោយជោគជ័យ!`
          : `Saved attendance for ${rows.length} student(s) to database!`
      });
      await loadAttendanceSheet(selectedClassId, attendanceDate);
      setTimeout(() => setFeedback(null), 4000);
    } else {
      setFeedback({
        type: 'error',
        text: res.error?.message || 'Failed to save attendance to database'
      });
    }
  };

  const presentCount = rows.filter(r => r.status === 'Present').length;
  const absentCount = rows.filter(r => r.status === 'Absent').length;
  const lateCount = rows.filter(r => r.status === 'Late').length;
  const excusedCount = rows.filter(r => r.status === 'Excused').length;
  const rate = rows.length > 0 ? Math.round((presentCount / rows.length) * 100) : 0;

  return (
    <div className="space-y-6">
      {/* Top Filter and Actions */}
      <div className="flex flex-col gap-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-500 mb-1">{t.selectClass}</label>
            <select
              value={selectedClassId}
              onChange={(e) => setSelectedClassId(Number(e.target.value))}
              className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-bold text-slate-800 shadow-sm focus:border-blue-500 focus:outline-none"
            >
              {classes.map(cls => (
                <option key={cls.id} value={cls.id}>
                  {cls.name} — {cls.gradeLevel} ({cls.roomNumber || 'Room'})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-500 mb-1">{t.selectDate}</label>
            <input
              type="date"
              value={attendanceDate}
              onChange={(e) => setAttendanceDate(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-800 shadow-sm focus:border-blue-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={markAllPresent}
            disabled={rows.length === 0}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50 disabled:opacity-50"
          >
            ✓ Mark All Present
          </button>
          <button
            onClick={handleSave}
            disabled={saving || rows.length === 0}
            className="flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-bold text-white shadow-md shadow-blue-600/20 hover:bg-blue-700 transition-all active:scale-95 disabled:opacity-50"
          >
            <Save className="h-4 w-4" />
            <span>{saving ? '...' : t.saveAttendance}</span>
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

      {feedback && (
        <div className={`flex items-center gap-2 rounded-xl border p-4 text-sm font-semibold animate-fade-in ${
          feedback.type === 'success' ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-red-50 border-red-200 text-red-800'
        }`}>
          {feedback.type === 'success' ? <CheckCircle2 className="h-5 w-5 text-emerald-600" /> : <AlertCircle className="h-5 w-5 text-red-600" />}
          <span>{feedback.text}</span>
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
              {loading ? (
                <tr>
                  <td colSpan={4} className="py-12 text-center text-slate-400">Loading class roster & saved attendance...</td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-12 text-center text-slate-400">
                    {locale === 'km' ? 'មិនទាន់មានសិស្សចុះឈ្មោះក្នុងថ្នាក់នេះទេ។' : 'No enrolled students in this class yet.'}
                  </td>
                </tr>
              ) : (
                rows.map((row) => (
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
                          setRows(prev => prev.map(r => (r.studentId === row.studentId ? { ...r, remarks: val } : r)));
                        }}
                        className="w-full rounded-lg border border-slate-200 px-3 py-1 text-xs focus:border-blue-500 focus:outline-none"
                      />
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
