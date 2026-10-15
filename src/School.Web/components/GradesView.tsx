'use client';

import React, { useState } from 'react';
import { useLanguage } from '@/context/LanguageContext';
import { Award, Save, Printer, CheckCircle2, FileText, X } from 'lucide-react';

interface StudentGradeRow {
  studentId: number;
  admissionNo: string;
  nameKhmer: string;
  nameEnglish: string;
  score: number;
  remarks: string;
}

const initialGradeRows: StudentGradeRow[] = [
  { studentId: 1, admissionNo: 'STU-2025-0001', nameKhmer: 'សេង តារា', nameEnglish: 'Seng Dara', score: 95, remarks: 'Excellent performance' },
  { studentId: 2, admissionNo: 'STU-2025-0002', nameKhmer: 'រ័ត្ន ធីតា', nameEnglish: 'Roth Thida', score: 88, remarks: 'Very good' },
  { studentId: 3, admissionNo: 'STU-2025-0003', nameKhmer: 'ម៉ៅ វីរៈ', nameEnglish: 'Mao Virak', score: 74, remarks: 'Good progress' },
  { studentId: 4, admissionNo: 'STU-2025-0004', nameKhmer: 'ហេង ចិន្តា', nameEnglish: 'Heng Chenda', score: 91, remarks: 'High proficiency' },
  { studentId: 5, admissionNo: 'STU-2025-0005', nameKhmer: 'ស៊ុន សុភា', nameEnglish: 'Sun Sophear', score: 82, remarks: 'Consistent work' },
  { studentId: 6, admissionNo: 'STU-2025-0006', nameKhmer: 'ជា សុភ័ក្ត្រ', nameEnglish: 'Chea Sopheak', score: 78, remarks: 'Active learner' },
];

function getGradeLetter(score: number): { letter: string; color: string } {
  if (score >= 90) return { letter: 'A (ល្អប្រសើរ)', color: 'bg-emerald-50 text-emerald-700 border-emerald-200' };
  if (score >= 80) return { letter: 'B (ល្អណាស់)', color: 'bg-blue-50 text-blue-700 border-blue-200' };
  if (score >= 70) return { letter: 'C (ល្អ)', color: 'bg-cyan-50 text-cyan-700 border-cyan-200' };
  if (score >= 60) return { letter: 'D (មធ្យម)', color: 'bg-amber-50 text-amber-700 border-amber-200' };
  if (score >= 50) return { letter: 'E (ខ្សោយ)', color: 'bg-orange-50 text-orange-700 border-orange-200' };
  return { letter: 'F (ធ្លាក់)', color: 'bg-red-50 text-red-700 border-red-200' };
}

export default function GradesView() {
  const { t, locale } = useLanguage();
  const [selectedExam, setSelectedExam] = useState('1');
  const [rows, setRows] = useState<StudentGradeRow[]>(initialGradeRows);
  const [isSaved, setIsSaved] = useState(false);
  const [reportCardStudent, setReportCardStudent] = useState<StudentGradeRow | null>(null);

  const handleScoreChange = (studentId: number, newScore: number) => {
    const valid = Math.min(100, Math.max(0, isNaN(newScore) ? 0 : newScore));
    setRows(rows.map(r => r.studentId === studentId ? { ...r, score: valid } : r));
    setIsSaved(false);
  };

  const handleSave = () => {
    setIsSaved(true);
    setTimeout(() => setIsSaved(false), 3000);
  };

  return (
    <div className="space-y-6">
      {/* Top Filter and Actions */}
      <div className="flex flex-col gap-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-500 mb-1">{t.examsAndAssessments}</label>
            <select
              value={selectedExam}
              onChange={(e) => setSelectedExam(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-bold text-slate-800 shadow-sm focus:border-blue-500 focus:outline-none"
            >
              <option value="1">ប្រឡងពាក់កណ្តាលឆមាសទី១ - គណិតវិទ្យា (Midterm Math Exam)</option>
              <option value="2">ប្រឡងប្រចាំខែ - អក្សរសាស្ត្រខ្មែរ (Monthly Khmer Exam)</option>
              <option value="3">ប្រឡងឆមាសទី១ - រូបវិទ្យា (Final Physics Exam)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-500 mb-1">Max Score</label>
            <span className="inline-block rounded-xl bg-slate-100 px-3.5 py-2 text-sm font-bold text-slate-700">
              100.00 pts
            </span>
          </div>
        </div>

        <button
          onClick={handleSave}
          className="flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-bold text-white shadow-md shadow-blue-600/20 hover:bg-blue-700 transition-all active:scale-95"
        >
          <Save className="h-4 w-4" />
          <span>{t.save}</span>
        </button>
      </div>

      {isSaved && (
        <div className="flex items-center gap-2 rounded-xl bg-emerald-50 border border-emerald-200 p-4 text-sm font-semibold text-emerald-800 animate-fade-in">
          <CheckCircle2 className="h-5 w-5 text-emerald-600" />
          <span>{locale === 'km' ? 'ពិន្ទុត្រូវបានកត់ត្រា និងគណនានិទ្ទេសដោយស្វ័យប្រវត្តិ!' : 'Scores recorded and grades calculated successfully!'}</span>
        </div>
      )}

      {/* Grade Entry Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-600">
            <thead className="border-b border-slate-100 bg-slate-50 text-xs font-semibold text-slate-500 uppercase tracking-wider">
              <tr>
                <th className="px-6 py-4">{t.admissionNumber}</th>
                <th className="px-6 py-4">{t.khmerName}</th>
                <th className="px-6 py-4 w-36">{t.score} (/100)</th>
                <th className="px-6 py-4">{t.percentage}</th>
                <th className="px-6 py-4">{t.grade}</th>
                <th className="px-6 py-4">Remarks</th>
                <th className="px-6 py-4 text-right">Report Card</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((row) => {
                const gradeInfo = getGradeLetter(row.score);
                return (
                  <tr key={row.studentId} className="hover:bg-slate-50">
                    <td className="px-6 py-4 font-mono font-bold text-blue-600 text-xs">
                      {row.admissionNo}
                    </td>
                    <td className="px-6 py-4">
                      <div className="font-bold text-slate-900">{row.nameKhmer}</div>
                      <div className="text-xs text-slate-400">{row.nameEnglish}</div>
                    </td>
                    <td className="px-6 py-4">
                      <input
                        type="number"
                        min="0"
                        max="100"
                        value={row.score}
                        onChange={(e) => handleScoreChange(row.studentId, parseFloat(e.target.value))}
                        className="w-24 rounded-lg border border-slate-200 px-3 py-1.5 font-bold text-slate-900 text-sm focus:border-blue-500 focus:outline-none"
                      />
                    </td>
                    <td className="px-6 py-4 font-bold text-slate-700">
                      {row.score}%
                    </td>
                    <td className="px-6 py-4">
                      <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-bold ${gradeInfo.color}`}>
                        {gradeInfo.letter}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-xs text-slate-500">
                      {row.remarks}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <button
                        onClick={() => setReportCardStudent(row)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50"
                      >
                        <FileText className="h-3.5 w-3.5 text-blue-600" />
                        <span>{t.reportCard}</span>
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* PRINTABLE OFFICIAL REPORT CARD MODAL */}
      {reportCardStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="relative w-full max-w-2xl rounded-2xl bg-white p-8 shadow-2xl">
            <div className="flex items-center justify-between pb-4 border-b border-slate-200">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 text-white font-bold">
                  🎓
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-base">ព្រះរាជាណាចក្រកម្ពុជា • ជាតិ សាសនា ព្រះមហាក្សត្រ</h3>
                  <p className="text-xs text-slate-500">វិទ្យាល័យ ព្រះស៊ីសុវត្ថិ • ព្រឹត្តិបត្រពិន្ទុ និងលទ្ធផលសិក្សា</p>
                </div>
              </div>
              <button onClick={() => setReportCardStudent(null)} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100">
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Student Info Card */}
            <div className="mt-6 rounded-xl bg-slate-50 p-4 border border-slate-200/80 grid grid-cols-2 gap-4 text-xs">
              <div>
                <span className="text-slate-400 font-medium">គោត្តនាម និងនាម៖</span>
                <span className="ml-2 font-bold text-slate-900 text-sm">{reportCardStudent.nameKhmer}</span>
              </div>
              <div>
                <span className="text-slate-400 font-medium">Student Name:</span>
                <span className="ml-2 font-bold text-slate-900">{reportCardStudent.nameEnglish}</span>
              </div>
              <div>
                <span className="text-slate-400 font-medium">អត្តលេខសិស្ស៖</span>
                <span className="ml-2 font-mono font-bold text-blue-600">{reportCardStudent.admissionNo}</span>
              </div>
              <div>
                <span className="text-slate-400 font-medium">ថ្នាក់រៀន / ឆ្នាំសិក្សា៖</span>
                <span className="ml-2 font-bold text-slate-800">ថ្នាក់ទី ១០A (២០២៥-២០២៦)</span>
              </div>
            </div>

            {/* Grades Table */}
            <div className="mt-5 border border-slate-200 rounded-xl overflow-hidden">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-100 font-bold text-slate-700 border-b border-slate-200">
                  <tr>
                    <th className="p-3">មុខវិជ្ជា (Subject)</th>
                    <th className="p-3 text-center">ពិន្ទុ (Score)</th>
                    <th className="p-3 text-center">ពិន្ទុអតិបរមា</th>
                    <th className="p-3 text-center">និទ្ទេស (Grade)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  <tr>
                    <td className="p-3 font-semibold">គណិតវិទ្យា (Mathematics)</td>
                    <td className="p-3 text-center font-bold">{reportCardStudent.score}</td>
                    <td className="p-3 text-center">100</td>
                    <td className="p-3 text-center font-bold text-emerald-600">{getGradeLetter(reportCardStudent.score).letter.split(' ')[0]}</td>
                  </tr>
                  <tr>
                    <td className="p-3 font-semibold">អក្សរសាស្ត្រខ្មែរ (Khmer Literature)</td>
                    <td className="p-3 text-center font-bold">90</td>
                    <td className="p-3 text-center">100</td>
                    <td className="p-3 text-center font-bold text-emerald-600">A</td>
                  </tr>
                  <tr>
                    <td className="p-3 font-semibold">រូបវិទ្យា (Physics)</td>
                    <td className="p-3 text-center font-bold">85</td>
                    <td className="p-3 text-center">100</td>
                    <td className="p-3 text-center font-bold text-blue-600">B</td>
                  </tr>
                  <tr>
                    <td className="p-3 font-semibold">ភាសាអង់គ្លេស (English)</td>
                    <td className="p-3 text-center font-bold">92</td>
                    <td className="p-3 text-center">100</td>
                    <td className="p-3 text-center font-bold text-emerald-600">A</td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Overall Summary */}
            <div className="mt-5 grid grid-cols-3 gap-3 text-center text-xs">
              <div className="rounded-xl bg-blue-50 p-3 border border-blue-100">
                <span className="text-blue-600 font-medium">ពិន្ទុមធ្យមភាគ</span>
                <div className="text-lg font-black text-blue-900 mt-0.5">
                  {Math.round((reportCardStudent.score + 90 + 85 + 92) / 4)}%
                </div>
              </div>
              <div className="rounded-xl bg-emerald-50 p-3 border border-emerald-100">
                <span className="text-emerald-600 font-medium">និទ្ទេសទូទៅ</span>
                <div className="text-lg font-black text-emerald-900 mt-0.5">A (ល្អប្រសើរ)</div>
              </div>
              <div className="rounded-xl bg-indigo-50 p-3 border border-indigo-100">
                <span className="text-indigo-600 font-medium">ចំណាត់ថ្នាក់ក្នុងថ្នាក់</span>
                <div className="text-lg font-black text-indigo-900 mt-0.5">លេខ ១ / ៣៨ នាក់</div>
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-3 pt-4 border-t border-slate-100">
              <button
                onClick={() => window.print()}
                className="flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-xs font-bold text-white shadow-md hover:bg-slate-800"
              >
                <Printer className="h-4 w-4" />
                <span>បោះពុម្ពព្រឹត្តិបត្រ (Print Report Card)</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
