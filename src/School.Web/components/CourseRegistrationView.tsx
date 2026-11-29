'use client';

import React, { useEffect, useState } from 'react';
import { useLanguage } from '@/context/LanguageContext';
import { api } from '@/lib/api';
import { Student, Subject, StudentSubjectEnrollment } from '@/lib/types';
import {
  CheckCircle2,
  Plus,
  Trash2,
  Printer,
  Search,
  AlertCircle,
  Sparkles,
  ShieldCheck,
  X
} from 'lucide-react';

function getSubjectTrack(code: string): 'Science' | 'Social' | 'Junior' | 'Core' {
  const c = (code || '').toUpperCase();
  if (c.endsWith('07') || c.endsWith('08') || c.endsWith('09') || c.includes('79')) return 'Junior';
  if (['MATH12', 'PHYS12', 'CHEM12', 'BIO12'].some(p => c.startsWith(p))) return 'Science';
  if (['HIST12', 'GEO12', 'CIV12', 'ES12'].some(p => c.startsWith(p))) return 'Social';
  return 'Core';
}

export default function CourseRegistrationView() {
  const { locale } = useLanguage();
  const [students, setStudents] = useState<Student[]>([]);
  const [catalogSubjects, setCatalogSubjects] = useState<Subject[]>([]);
  const [selectedStudentId, setSelectedStudentId] = useState<number>(0);
  const [enrolledList, setEnrolledList] = useState<StudentSubjectEnrollment[]>([]);
  const [loading, setLoading] = useState(true);

  const [filterTrack, setFilterTrack] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [registrationMessage, setRegistrationMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [showSlipModal, setShowSlipModal] = useState(false);

  useEffect(() => {
    async function loadInitial() {
      setLoading(true);
      const [stRes, subjRes] = await Promise.all([api.getStudents(), api.getSubjects()]);
      if (subjRes.success && subjRes.data) setCatalogSubjects(subjRes.data);
      if (stRes.success && stRes.data && stRes.data.items.length > 0) {
        setStudents(stRes.data.items);
        setSelectedStudentId(stRes.data.items[0].id);
      }
      setLoading(false);
    }
    loadInitial();
  }, []);

  const loadStudentSubjects = async (studentId: number) => {
    if (!studentId) return;
    const res = await api.getStudentSubjects(studentId);
    if (res.success && res.data) {
      setEnrolledList(res.data);
    }
  };

  useEffect(() => {
    if (selectedStudentId) {
      loadStudentSubjects(selectedStudentId);
    }
  }, [selectedStudentId]);

  const selectedStudent = students.find(s => s.id === selectedStudentId) || students[0];
  const totalWeeklyHours = enrolledList.reduce((sum, c) => sum + c.creditHours, 0);

  const handleAddSubject = async (subj: Subject) => {
    if (!selectedStudent) return;
    const res = await api.enrollStudentSubject(selectedStudent.id, subj.id);
    if (res.success) {
      await loadStudentSubjects(selectedStudent.id);
      setRegistrationMessage({
        type: 'success',
        text: `បានបញ្ចូលមុខវិជ្ជា ${subj.khmerName} ចូលក្នុង Database ដោយឥតគិតថ្លៃ!`
      });
    } else {
      setRegistrationMessage({
        type: 'error',
        text: res.error?.message || 'មុខវិជ្ជានេះត្រូវបានជ្រើសរើសរួចរាល់ហើយ!'
      });
    }
    setTimeout(() => setRegistrationMessage(null), 3500);
  };

  const handleDropSubject = async (subjectId: number, code: string) => {
    if (!selectedStudent) return;
    const res = await api.dropStudentSubject(selectedStudent.id, subjectId);
    if (res.success) {
      await loadStudentSubjects(selectedStudent.id);
      setRegistrationMessage({
        type: 'success',
        text: `បានដកមុខវិជ្ជា ${code} ចេញពី Database រួចរាល់។`
      });
    } else {
      setRegistrationMessage({ type: 'error', text: res.error?.message || 'Drop failed' });
    }
    setTimeout(() => setRegistrationMessage(null), 3500);
  };

  const filteredCatalog = catalogSubjects.filter(c => {
    const track = getSubjectTrack(c.code);
    const matchesTrack = filterTrack === 'All' || track === filterTrack;
    const matchesQuery =
      c.code.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.khmerName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (c.englishName || '').toLowerCase().includes(searchQuery.toLowerCase());
    return matchesTrack && matchesQuery;
  });

  if (loading || !selectedStudent) {
    return <div className="py-16 text-center text-sm text-slate-400">Loading student tracks & subjects from database...</div>;
  }

  return (
    <div className="space-y-6">
      {/* Free Education Banner */}
      <div className="rounded-2xl border border-blue-200 bg-gradient-to-r from-blue-50 to-indigo-50 p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-600 text-white font-black text-xl shadow-md">
            🏛️
          </div>
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-800 mb-1">
              <ShieldCheck className="h-3.5 w-3.5" /> សាលារដ្ឋ • សិក្សាដោយឥតគិតថ្លៃ ១០០% (Database Synced)
            </div>
            <h3 className="text-base font-black text-slate-900">
              {locale === 'km' ? 'កម្មវិធីជ្រើសរើសផ្នែក & មុខវិជ្ជាសិក្សា (ថ្នាក់ទី៧-១២)' : 'Track & Subject Registration (Grades 7-12)'}
            </h3>
            <p className="text-xs text-slate-600">
              {locale === 'km'
                ? 'រាល់ការបន្ថែម ឬដកមុខវិជ្ជាត្រូវបានរក្សាទុកជាអចិន្ត្រៃយ៍ក្នុង Database និងឥតគិតថ្លៃ ១០០%។'
                : 'All subject additions and drops persist permanently in SQLite with $0.00 tuition.'}
            </p>
          </div>
        </div>
        <span className="rounded-xl bg-white px-3 py-1.5 text-xs font-black text-emerald-700 border border-emerald-200 shadow-sm">
          ថ្លៃសិក្សា៖ $0.00 (ឥតគិតថ្លៃ)
        </span>
      </div>

      {/* Student Switcher */}
      <div className="flex flex-wrap items-center gap-2 bg-white p-3.5 rounded-2xl border border-slate-200/80 shadow-sm">
        <span className="text-xs font-bold text-slate-500 mr-1">
          {locale === 'km' ? 'ជ្រើសរើសសិស្ស៖' : 'Select Student:'}
        </span>
        {students.map((st) => (
          <button
            key={st.id}
            onClick={() => setSelectedStudentId(st.id)}
            className={`rounded-xl px-3 py-1.5 text-xs font-bold transition-all ${
              selectedStudent.id === st.id
                ? 'bg-blue-600 text-white shadow-md shadow-blue-600/20'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            {st.currentClassName || 'Class'}: {st.khmerName}
          </button>
        ))}
      </div>

      {/* Student Profile Card */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-slate-900 via-blue-950 to-slate-900 p-6 sm:p-8 text-white shadow-xl shadow-blue-950/20">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            <div className="flex h-16 w-16 sm:h-20 sm:w-20 items-center justify-center rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-500 text-white font-black text-2xl sm:text-3xl shadow-lg">
              {selectedStudent.khmerName.charAt(0)}
            </div>
            <div>
              <div className="inline-flex items-center gap-1.5 rounded-full bg-blue-500/20 px-3 py-0.5 text-xs font-bold text-blue-300 border border-blue-400/30 mb-1">
                <span>{selectedStudent.currentGradeLevel || selectedStudent.currentClassName}</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-black">{selectedStudent.khmerName}</h2>
              <p className="text-xs sm:text-sm text-slate-300 font-semibold">
                {selectedStudent.englishName || '—'} • <span className="font-mono text-sky-400">{selectedStudent.admissionNumber}</span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs">
            <div className="rounded-2xl bg-white/10 backdrop-blur-md p-3.5 border border-white/15 min-w-[130px] text-center">
              <span className="text-slate-300 block">មុខវិជ្ជាសរុប</span>
              <span className="text-xl font-black text-white mt-0.5 block">{enrolledList.length} មុខ</span>
            </div>
            <div className="rounded-2xl bg-white/10 backdrop-blur-md p-3.5 border border-white/15 min-w-[130px] text-center">
              <span className="text-slate-300 block">ម៉ោងសិក្សា/សប្តាហ៍</span>
              <span className="text-xl font-black text-sky-300 mt-0.5 block">{totalWeeklyHours} ម៉ោង</span>
            </div>
            <div className="rounded-2xl bg-emerald-500/20 backdrop-blur-md p-3.5 border border-emerald-400/30 min-w-[140px] text-center">
              <span className="text-emerald-200 block">ថ្លៃសិក្សា (Free)</span>
              <span className="text-xl font-black text-emerald-300 mt-0.5 block">$0.00</span>
            </div>
          </div>
        </div>
      </div>

      {registrationMessage && (
        <div
          className={`flex items-center gap-2 rounded-2xl p-4 text-sm font-bold animate-fade-in ${
            registrationMessage.type === 'success'
              ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
              : 'bg-red-50 border border-red-200 text-red-800'
          }`}
        >
          {registrationMessage.type === 'success' ? (
            <CheckCircle2 className="h-5 w-5 text-emerald-600" />
          ) : (
            <AlertCircle className="h-5 w-5 text-red-600" />
          )}
          <span>{registrationMessage.text}</span>
        </div>
      )}

      {/* Enrolled Subjects Table */}
      <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-100">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700 mb-1">
              <Sparkles className="h-3.5 w-3.5" /> ឆ្នាំសិក្សា ២០២៥-២០២៦ • Database Persistent
            </div>
            <h3 className="text-lg font-black text-slate-900">
              {locale === 'km' ? 'បញ្ជីមុខវិជ្ជាកំពុងរៀន (Enrolled Subjects)' : 'Current Enrolled Subjects'}
            </h3>
          </div>

          <button
            onClick={() => setShowSlipModal(true)}
            className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 shadow-sm"
          >
            <Printer className="h-4 w-4 text-blue-600" />
            <span>{locale === 'km' ? 'បោះពុម្ពប័ណ្ណសិក្សា' : 'Print Slip'}</span>
          </button>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-600">
            <thead className="border-b border-slate-100 bg-slate-50 font-bold text-slate-500 uppercase tracking-wider">
              <tr>
                <th className="p-3">កូដ</th>
                <th className="p-3">មុខវិជ្ជា</th>
                <th className="p-3 text-center">ម៉ោង/សប្តាហ៍</th>
                <th className="p-3">គ្រូបង្រៀន</th>
                <th className="p-3 text-center">ថ្លៃសិក្សា</th>
                <th className="p-3 text-right">ដកចេញ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {enrolledList.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-slate-400">
                    សិស្សនេះមិនទាន់បានជ្រើសរើសមុខវិជ្ជាទេ — សូមជ្រើសពីបញ្ជីខាងក្រោម។
                  </td>
                </tr>
              ) : (
                enrolledList.map((item) => (
                  <tr key={item.subjectId} className="hover:bg-slate-50">
                    <td className="p-3 font-mono font-bold text-blue-700">{item.code}</td>
                    <td className="p-3">
                      <div className="font-bold text-slate-900">{item.khmerName}</div>
                      <div className="text-[11px] text-slate-400">{item.englishName}</div>
                    </td>
                    <td className="p-3 text-center font-bold text-slate-800">{item.creditHours} ម៉ោង</td>
                    <td className="p-3 font-semibold text-slate-700">{item.teacherName || 'គណៈគ្រូបច្ចេកទេស'}</td>
                    <td className="p-3 text-center font-bold text-emerald-600">$0.00</td>
                    <td className="p-3 text-right">
                      <button
                        onClick={() => handleDropSubject(item.subjectId, item.code)}
                        className="inline-flex items-center gap-1 rounded-lg bg-red-50 px-2.5 py-1 text-xs font-bold text-red-600 hover:bg-red-100"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>{locale === 'km' ? 'ដកចេញ' : 'Drop'}</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Subject Catalog Browser */}
      <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <h3 className="text-lg font-black text-slate-900">
            {locale === 'km' ? 'ជ្រើសរើសមុខវិជ្ជាបន្ថែមពី Database (Grades 7-12)' : 'Available Subjects Catalog (Grades 7-12)'}
          </h3>
          <div className="relative max-w-xs w-full">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              placeholder="ស្វែងរកមុខវិជ្ជា..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-4 text-xs focus:border-blue-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {['All', 'Science', 'Social', 'Junior', 'Core'].map(track => (
            <button
              key={track}
              onClick={() => setFilterTrack(track)}
              className={`rounded-xl px-3.5 py-1.5 text-xs font-bold ${
                filterTrack === track ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {track === 'All' ? 'ទាំងអស់' : track === 'Science' ? '🔬 ទី១២ វិទ្យាសាស្ត្រ' : track === 'Social' ? '📚 ទី១២ សង្គម' : track === 'Junior' ? '🏫 អនុវិទ្យាល័យ ៧-៩' : '🌐 មុខវិជ្ជាស្នូល'}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredCatalog.map(subj => {
            const isEnrolled = enrolledList.some(e => e.subjectId === subj.id);
            return (
              <div key={subj.id} className="rounded-2xl border border-slate-200 p-4 flex flex-col justify-between hover:border-blue-300 transition-all">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-mono text-xs font-black text-blue-700 bg-blue-50 px-2.5 py-0.5 rounded-lg">{subj.code}</span>
                    <span className="text-xs font-bold text-slate-500">{subj.creditHours} ម៉ោង/សប្តាហ៍</span>
                  </div>
                  <h4 className="font-bold text-slate-900 text-sm">{subj.khmerName}</h4>
                  <p className="text-xs text-slate-400 mt-0.5">{subj.englishName}</p>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
                  <span className="text-xs font-bold text-emerald-600">$0.00 (ឥតគិតថ្លៃ)</span>
                  <button
                    disabled={isEnrolled}
                    onClick={() => handleAddSubject(subj)}
                    className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold transition-all ${
                      isEnrolled
                        ? 'bg-emerald-50 text-emerald-700 cursor-default'
                        : 'bg-blue-600 text-white hover:bg-blue-700 active:scale-95'
                    }`}
                  >
                    {isEnrolled ? (
                      <>
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>បានចុះឈ្មោះរួច</span>
                      </>
                    ) : (
                      <>
                        <Plus className="h-3.5 w-3.5" />
                        <span>ជ្រើសរើស</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* PRINT SLIP MODAL */}
      {showSlipModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="relative w-full max-w-xl rounded-2xl bg-white p-8 shadow-2xl">
            <button onClick={() => setShowSlipModal(false)} className="absolute right-4 top-4 text-slate-400 hover:text-slate-600">
              <X className="h-5 w-5" />
            </button>
            <div className="text-center pb-4 border-b border-slate-200">
              <div className="font-bold text-slate-900 text-sm">ព្រះរាជាណាចក្រកម្ពុជា • ជាតិ សាសនា ព្រះមហាក្សត្រ</div>
              <div className="text-xs text-slate-600 font-semibold">ក្រសួងអប់រំ យុវជន និងកីឡា</div>
              <div className="mt-1 text-lg font-black text-blue-950">អនុវិទ្យាល័យ និងវិទ្យាល័យ (GRADES 7-12)</div>
              <div className="mt-2 inline-block rounded bg-blue-950 px-3 py-1 text-xs font-bold text-white">
                ប័ណ្ណចុះឈ្មោះមុខវិជ្ជាសិក្សាផ្លូវការ ($0.00 Tuition)
              </div>
            </div>

            <div className="mt-4 text-xs grid grid-cols-2 gap-2 bg-slate-50 p-3 rounded-xl border border-slate-200">
              <div>ឈ្មោះសិស្ស៖ <strong>{selectedStudent.khmerName}</strong></div>
              <div>អត្តលេខ៖ <strong className="font-mono text-blue-700">{selectedStudent.admissionNumber}</strong></div>
              <div>ថ្នាក់រៀន៖ <strong>{selectedStudent.currentClassName}</strong></div>
              <div>មុខវិជ្ជាសរុប៖ <strong>{enrolledList.length} មុខ ({totalWeeklyHours} ម៉ោង)</strong></div>
            </div>

            <div className="mt-4 max-h-60 overflow-y-auto border border-slate-200 rounded-xl">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-100 font-bold">
                  <tr>
                    <th className="p-2">កូដ</th>
                    <th className="p-2">មុខវិជ្ជា</th>
                    <th className="p-2 text-center">ម៉ោង/សប្តាហ៍</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {enrolledList.map(item => (
                    <tr key={item.subjectId}>
                      <td className="p-2 font-mono font-bold text-blue-700">{item.code}</td>
                      <td className="p-2 font-semibold">{item.khmerName}</td>
                      <td className="p-2 text-center">{item.creditHours}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-6 flex justify-end">
              <button onClick={() => window.print()} className="flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2 text-xs font-bold text-white hover:bg-blue-700">
                <Printer className="h-4 w-4" />
                <span>បោះពុម្ព</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
