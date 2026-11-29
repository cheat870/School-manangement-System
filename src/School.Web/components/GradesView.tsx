'use client';

import React, { useEffect, useState } from 'react';
import { useLanguage } from '@/context/LanguageContext';
import { api } from '@/lib/api';
import { Student, Subject, StudentReportCard } from '@/lib/types';
import { Award, GraduationCap, Printer, Save, Star, CheckCircle2, X, Plus, AlertCircle } from 'lucide-react';

export function calculateHighSchoolGrade(score: number): {
  mention: string;
  mentionKhmer: string;
  mentionEnglish: string;
  color: string;
} {
  if (score >= 90) return { mention: 'A', mentionKhmer: 'ល្អប្រសើរ (Excellent)', mentionEnglish: 'Grade A - Excellent', color: 'bg-emerald-50 text-emerald-700 border-emerald-200' };
  if (score >= 80) return { mention: 'B', mentionKhmer: 'ល្អណាស់ (Very Good)', mentionEnglish: 'Grade B - Very Good', color: 'bg-teal-50 text-teal-700 border-teal-200' };
  if (score >= 70) return { mention: 'C', mentionKhmer: 'ល្អ (Good)', mentionEnglish: 'Grade C - Good', color: 'bg-blue-50 text-blue-700 border-blue-200' };
  if (score >= 60) return { mention: 'D', mentionKhmer: 'ល្អបង្គួរ (Fairly Good)', mentionEnglish: 'Grade D - Fairly Good', color: 'bg-indigo-50 text-indigo-700 border-indigo-200' };
  if (score >= 50) return { mention: 'E', mentionKhmer: 'មធ្យម (Average / Pass)', mentionEnglish: 'Grade E - Average (Pass)', color: 'bg-amber-50 text-amber-700 border-amber-200' };
  return { mention: 'F', mentionKhmer: 'ធ្លាក់ (Fail)', mentionEnglish: 'Grade F - Fail', color: 'bg-red-50 text-red-700 border-red-200' };
}

interface EditableScoreRow {
  subjectId: number;
  subjectCode: string;
  subjectKhmer: string;
  subjectEnglish: string;
  score: number;
  remarks: string;
}

export default function GradesView() {
  const { t, locale } = useLanguage();
  const [activeTab, setActiveTab] = useState<'transcript' | 'grading'>('transcript');
  const [students, setStudents] = useState<Student[]>([]);
  const [allSubjects, setAllSubjects] = useState<Subject[]>([]);
  const [selectedStudentId, setSelectedStudentId] = useState<number>(0);
  const [reportCard, setReportCard] = useState<StudentReportCard | null>(null);
  const [editableScores, setEditableScores] = useState<EditableScoreRow[]>([]);
  const [newSubjectId, setNewSubjectId] = useState<number>(0);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [showPrintModal, setShowPrintModal] = useState(false);

  useEffect(() => {
    async function init() {
      setLoading(true);
      const [stRes, subjRes] = await Promise.all([api.getStudents(), api.getSubjects()]);
      if (subjRes.success && subjRes.data) {
        setAllSubjects(subjRes.data);
        if (subjRes.data.length > 0) setNewSubjectId(subjRes.data[0].id);
      }
      if (stRes.success && stRes.data && stRes.data.items.length > 0) {
        setStudents(stRes.data.items);
        setSelectedStudentId(stRes.data.items[0].id);
      }
      setLoading(false);
    }
    init();
  }, []);

  const loadReportCard = async (studentId: number) => {
    if (!studentId) return;
    const res = await api.getStudentReportCard(studentId);
    if (res.success && res.data) {
      setReportCard(res.data);
      setEditableScores(
        res.data.subjectGrades.map(g => ({
          subjectId: g.subjectId,
          subjectCode: g.subjectCode,
          subjectKhmer: g.subjectNameKhmer,
          subjectEnglish: g.subjectNameEnglish || '',
          score: Number(g.score),
          remarks: g.remarks || ''
        }))
      );
    }
  };

  useEffect(() => {
    if (selectedStudentId) {
      loadReportCard(selectedStudentId);
    }
  }, [selectedStudentId]);

  const currentStudent = students.find(s => s.id === selectedStudentId);

  const handleScoreChange = (subjectId: number, newScore: number) => {
    const valid = Math.min(100, Math.max(0, isNaN(newScore) ? 0 : newScore));
    setEditableScores(prev => prev.map(row => (row.subjectId === subjectId ? { ...row, score: valid } : row)));
  };

  const handleAddSubjectToGradeSheet = () => {
    const subj = allSubjects.find(s => s.id === newSubjectId);
    if (!subj || editableScores.some(r => r.subjectId === subj.id)) return;
    setEditableScores(prev => [
      ...prev,
      {
        subjectId: subj.id,
        subjectCode: subj.code,
        subjectKhmer: subj.khmerName,
        subjectEnglish: subj.englishName || '',
        score: 75,
        remarks: 'ល្អ'
      }
    ]);
  };

  const handleSaveGrades = async () => {
    if (!selectedStudentId || editableScores.length === 0) return;
    setSaving(true);
    const res = await api.upsertStudentScores(
      selectedStudentId,
      editableScores.map(r => ({
        subjectId: r.subjectId,
        score: r.score,
        remarks: r.remarks
      }))
    );
    setSaving(false);

    if (res.success && res.data) {
      setReportCard(res.data);
      setFeedback({
        type: 'success',
        text: locale === 'km' ? 'ពិន្ទុ និងចំណាត់ថ្នាក់ត្រូវបានរក្សាទុកក្នុង Database ដោយជោគជ័យ!' : 'Scores saved to SQLite database & rank recalculated!'
      });
      setTimeout(() => setFeedback(null), 4000);
    } else {
      setFeedback({
        type: 'error',
        text: res.error?.message || 'Failed to save grades to database'
      });
    }
  };

  if (loading || !currentStudent) {
    return <div className="py-16 text-center text-sm text-slate-400">Loading student grades from database...</div>;
  }

  const averageScore = reportCard?.averageScore || 0;
  const overallGrade = calculateHighSchoolGrade(averageScore);
  const scoresList = reportCard?.subjectGrades || [];

  return (
    <div className="space-y-6">
      {/* View Switcher Bar */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
        <div className="flex items-center gap-3">
          <button
            onClick={() => setActiveTab('transcript')}
            className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition-all ${
              activeTab === 'transcript' ? 'bg-blue-600 text-white shadow-md' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            <GraduationCap className="h-4 w-4" />
            <span>{locale === 'km' ? 'ព្រឹត្តិបត្រពិន្ទុ & ចំណាត់ថ្នាក់ (Database)' : 'Report Card & Ranks'}</span>
          </button>
          <button
            onClick={() => setActiveTab('grading')}
            className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition-all ${
              activeTab === 'grading' ? 'bg-blue-600 text-white shadow-md' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            <Award className="h-4 w-4" />
            <span>{locale === 'km' ? 'បញ្ចូលពិន្ទុឆមាស (Save to DB)' : 'Teacher Grade Entry'}</span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          <label className="text-xs font-semibold text-slate-500 whitespace-nowrap">
            {locale === 'km' ? 'ជ្រើសរើសសិស្ស៖' : 'Select Student:'}
          </label>
          <select
            value={selectedStudentId}
            onChange={(e) => setSelectedStudentId(Number(e.target.value))}
            className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-800 shadow-sm focus:border-blue-500 focus:outline-none"
          >
            {students.map(s => (
              <option key={s.id} value={s.id}>
                {s.admissionNumber} - {s.khmerName} ({s.currentClassName || 'Class'})
              </option>
            ))}
          </select>
        </div>
      </div>

      {feedback && (
        <div className={`flex items-center gap-2 rounded-xl border p-4 text-sm font-semibold ${
          feedback.type === 'success' ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-red-50 border-red-200 text-red-800'
        }`}>
          {feedback.type === 'success' ? <CheckCircle2 className="h-5 w-5" /> : <AlertCircle className="h-5 w-5" />}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Quick Student Switcher */}
      <div className="flex flex-wrap items-center gap-2 bg-white p-3.5 rounded-2xl border border-slate-200/80 shadow-sm">
        <span className="text-xs font-bold text-slate-500 mr-1">
          {locale === 'km' ? 'សិស្សទាំងអស់ក្នុង Database៖' : 'Database Students:'}
        </span>
        {students.map((st) => (
          <button
            key={st.id}
            onClick={() => setSelectedStudentId(st.id)}
            className={`rounded-xl px-3 py-1.5 text-xs font-bold transition-all ${
              selectedStudentId === st.id ? 'bg-blue-600 text-white shadow-md' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            {st.khmerName} ({st.currentClassName || 'Class'})
          </button>
        ))}
      </div>

      {activeTab === 'transcript' ? (
        <div className="space-y-6">
          {/* Student Profile & Rank Summary */}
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
                  onClick={() => setShowPrintModal(true)}
                  className="flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-bold text-white shadow-md hover:bg-slate-800"
                >
                  <Printer className="h-4 w-4" />
                  <span>{locale === 'km' ? 'បោះពុម្ពព្រឹត្តិបត្រពិន្ទុ' : 'Print Official Report Card'}</span>
                </button>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-xl bg-slate-50 p-3 border border-slate-100">
                  <span className="text-slate-400 font-medium">ថ្នាក់រៀន (Class):</span>
                  <div className="font-bold text-blue-600 mt-0.5">{reportCard?.className || currentStudent.currentClassName || '—'}</div>
                </div>
                <div className="rounded-xl bg-slate-50 p-3 border border-slate-100">
                  <span className="text-slate-400 font-medium">វត្តមានសរុប (Attendance):</span>
                  <div className="font-bold text-slate-800 mt-0.5">
                    មក {reportCard?.attendancePresentDays ?? 0} ថ្ងៃ • អវត្តមាន {reportCard?.attendanceAbsentDays ?? 0} ថ្ងៃ
                  </div>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200/80 bg-gradient-to-br from-white to-blue-50/50 p-6 shadow-sm flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">ចំណាត់ថ្នាក់ប្រចាំឆមាស</span>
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
                  <span className="text-slate-700">មធ្យមភាគពិន្ទុទូទៅ</span>
                  <span className="text-blue-600 text-sm font-black">{averageScore.toFixed(2)} / 100</span>
                </div>
                <div className="h-3 w-full rounded-full bg-slate-200 overflow-hidden">
                  <div style={{ width: `${Math.min(100, averageScore)}%` }} className="h-full rounded-full bg-gradient-to-r from-blue-600 to-indigo-600 transition-all duration-500" />
                </div>
              </div>
            </div>
          </div>

          {/* Scores Table */}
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
                    <th className="px-6 py-4 text-center">ពិន្ទុ (/100)</th>
                    <th className="px-6 py-4 text-center">និទ្ទេស</th>
                    <th className="px-6 py-4 text-right">ការវាយតម្លៃ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {scoresList.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="p-8 text-center text-slate-400">
                        មិនទាន់មានពិន្ទុសម្រាប់សិស្សនេះទេ — សូមចូល Tab "បញ្ចូលពិន្ទុឆមាស" ដើម្បីកត់ត្រា!
                      </td>
                    </tr>
                  ) : (
                    scoresList.map((c) => {
                      const g = calculateHighSchoolGrade(c.score);
                      return (
                        <tr key={c.subjectId} className="hover:bg-slate-50">
                          <td className="px-6 py-4 font-mono font-bold text-blue-600 text-xs">{c.subjectCode}</td>
                          <td className="px-6 py-4">
                            <div className="font-bold text-slate-900">{c.subjectNameKhmer}</div>
                            <div className="text-xs text-slate-400">{c.subjectNameEnglish}</div>
                          </td>
                          <td className="px-6 py-4 text-center font-bold text-slate-900">{c.score}</td>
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
      ) : (
        /* TEACHER GRADE ENTRY VIEW (SAVES TO SQLITE) */
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
            <div>
              <h3 className="text-base font-bold text-slate-900">ការបញ្ចូល និងកែសម្រួលពិន្ទុឆមាស (Database Persistent)</h3>
              <p className="text-xs text-slate-500">
                {currentStudent.khmerName} ({currentStudent.admissionNumber}) • {currentStudent.currentClassName}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={newSubjectId}
                onChange={e => setNewSubjectId(Number(e.target.value))}
                className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold"
              >
                {allSubjects.map(s => (
                  <option key={s.id} value={s.id}>{s.code} - {s.khmerName}</option>
                ))}
              </select>
              <button
                type="button"
                onClick={handleAddSubjectToGradeSheet}
                className="flex items-center gap-1 rounded-xl border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-bold text-blue-700 hover:bg-blue-100"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>បន្ថែមមុខវិជ្ជា</span>
              </button>
              <button
                onClick={handleSaveGrades}
                disabled={saving || editableScores.length === 0}
                className="flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-bold text-white shadow-md hover:bg-blue-700 disabled:opacity-50"
              >
                <Save className="h-4 w-4" />
                <span>{saving ? '...' : t.save}</span>
              </button>
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
            <table className="w-full text-left text-sm text-slate-600">
              <thead className="border-b border-slate-100 bg-slate-50 text-xs font-semibold text-slate-500 uppercase">
                <tr>
                  <th className="px-6 py-4">កូដ</th>
                  <th className="px-6 py-4">មុខវិជ្ជា</th>
                  <th className="px-6 py-4 w-36 text-center">ពិន្ទុ (/100)</th>
                  <th className="px-6 py-4 text-center">និទ្ទេស</th>
                  <th className="px-6 py-4">កំណត់សម្គាល់ (Remarks)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {editableScores.map((c) => {
                  const gradeInfo = calculateHighSchoolGrade(c.score);
                  return (
                    <tr key={c.subjectId} className="hover:bg-slate-50">
                      <td className="px-6 py-4 font-mono font-bold text-blue-600 text-xs">{c.subjectCode}</td>
                      <td className="px-6 py-4">
                        <div className="font-bold text-slate-900">{c.subjectKhmer}</div>
                        <div className="text-xs text-slate-400">{c.subjectEnglish}</div>
                      </td>
                      <td className="px-6 py-4 text-center">
                        <input
                          type="number"
                          min="0"
                          max="100"
                          value={c.score}
                          onChange={(e) => handleScoreChange(c.subjectId, parseFloat(e.target.value))}
                          className="w-24 rounded-lg border border-slate-200 px-3 py-1.5 font-bold text-slate-900 text-sm text-center focus:border-blue-500 focus:outline-none"
                        />
                      </td>
                      <td className="px-6 py-4 text-center">
                        <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-bold ${gradeInfo.color}`}>
                          {gradeInfo.mention}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <input
                          type="text"
                          value={c.remarks}
                          onChange={e => {
                            const val = e.target.value;
                            setEditableScores(prev => prev.map(r => r.subjectId === c.subjectId ? { ...r, remarks: val } : r));
                          }}
                          className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs"
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* PRINTABLE REPORT CARD MODAL */}
      {showPrintModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm overflow-y-auto">
          <div className="relative w-full max-w-3xl rounded-2xl bg-white p-8 shadow-2xl border-4 border-double border-blue-900/30 my-8">
            <button onClick={() => setShowPrintModal(false)} className="absolute right-4 top-4 rounded-lg p-1 text-slate-400 hover:bg-slate-100">
              <X className="h-5 w-5" />
            </button>

            <div className="text-center pb-5 border-b-2 border-slate-900">
              <div className="font-bold text-slate-900 text-sm">ព្រះរាជាណាចក្រកម្ពុជា • ជាតិ សាសនា ព្រះមហាក្សត្រ</div>
              <div className="font-bold text-blue-900 text-xs uppercase tracking-wider mt-1">
                ក្រសួងអប់រំ យុវជន និងកីឡា • អនុវិទ្យាល័យ និងវិទ្យាល័យ
              </div>
              <div className="mt-3 inline-block rounded-md bg-blue-950 px-6 py-1.5 text-xs font-black text-white uppercase">
                ព្រឹត្តិបត្រពិន្ទុ និងចំណាត់ថ្នាក់សិស្សផ្លូវការ • OFFICIAL REPORT CARD
              </div>
            </div>

            <div className="mt-5 rounded-xl bg-slate-50 p-4 border border-slate-200 grid grid-cols-2 gap-x-6 gap-y-2 text-xs">
              <div>គោត្តនាម និងនាម: <strong className="text-slate-900">{currentStudent.khmerName} ({currentStudent.englishName})</strong></div>
              <div>អត្តលេខសិស្ស: <strong className="font-mono text-blue-700">{currentStudent.admissionNumber}</strong></div>
              <div>ថ្នាក់ និងកម្រិត: <strong className="text-slate-800">{reportCard?.className || currentStudent.currentClassName}</strong></div>
              <div>ឆ្នាំសិក្សា: <strong className="text-slate-800">២០២៥ - ២០២៦ (ឆមាសទី១)</strong></div>
            </div>

            <div className="mt-5 border border-slate-300 rounded-xl overflow-hidden">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-100 font-bold text-slate-800 border-b border-slate-300">
                  <tr>
                    <th className="p-3">ល.រ</th>
                    <th className="p-3">មុខវិជ្ជា (Subject)</th>
                    <th className="p-3 text-center">ពិន្ទុ (/100)</th>
                    <th className="p-3 text-center">និទ្ទេស</th>
                    <th className="p-3">ការវាយតម្លៃ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {scoresList.map((course, idx) => {
                    const g = calculateHighSchoolGrade(course.score);
                    return (
                      <tr key={course.subjectId}>
                        <td className="p-3 text-slate-400 font-mono">{idx + 1}</td>
                        <td className="p-3 font-semibold text-slate-900">{course.subjectNameKhmer}</td>
                        <td className="p-3 text-center font-bold text-slate-900">{course.score}</td>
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
                <span className="text-blue-700 font-bold">មធ្យមភាគ</span>
                <div className="text-2xl font-black text-blue-950 mt-1">{averageScore.toFixed(2)} / 100</div>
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

            <div className="mt-6 flex justify-end gap-3 pt-4 border-t border-slate-100">
              <button onClick={() => window.print()} className="flex items-center gap-2 rounded-xl bg-blue-600 px-6 py-2.5 text-xs font-bold text-white shadow-md hover:bg-blue-700">
                <Printer className="h-4 w-4" />
                <span>បោះពុម្ពព្រឹត្តិបត្រពិន្ទុ</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
