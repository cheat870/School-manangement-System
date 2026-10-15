'use client';

import React, { useState } from 'react';
import { useLanguage } from '@/context/LanguageContext';
import {
  Award,
  Save,
  Printer,
  CheckCircle2,
  FileText,
  X,
  GraduationCap,
  Sparkles,
  ChevronRight,
  TrendingUp,
  BookOpen,
  Calendar,
  ShieldCheck,
  QrCode
} from 'lucide-react';

interface UniversityCourseGrade {
  courseCode: string;
  courseKhmer: string;
  courseEnglish: string;
  credits: number;
  score: number;
  term: string;
}

interface StudentTranscriptProfile {
  studentId: number;
  admissionNo: string;
  nameKhmer: string;
  nameEnglish: string;
  gender: 'Male' | 'Female';
  faculty: string;
  major: string;
  degree: string;
  cohort: string;
  advisor: string;
  totalDegreeCredits: number;
  completedCredits: number;
  photoUrl?: string;
  courses: UniversityCourseGrade[];
}

const mockTranscripts: StudentTranscriptProfile[] = [
  {
    studentId: 1,
    admissionNo: 'U-2022-0045',
    nameKhmer: 'សេង តារា',
    nameEnglish: 'Seng Dara',
    gender: 'Male',
    faculty: 'មហាវិទ្យាល័យវិទ្យាសាស្ត្រ (Faculty of Science)',
    major: 'វិទ្យាសាស្ត្រកុំព្យូទ័រ (Computer Science)',
    degree: 'បរិញ្ញាបត្រវិទ្យាសាស្ត្រ (Bachelor of Science)',
    cohort: 'CS-Y3-M1 (ជំនាន់ទី ២២)',
    advisor: 'បណ្ឌិត ឡាយ សុវណ្ណ (Dr. Sovann Lay)',
    totalDegreeCredits: 120,
    completedCredits: 78,
    photoUrl: 'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?auto=format&fit=crop&q=80&w=256',
    courses: [
      { courseCode: 'CS301', courseKhmer: 'ប្រព័ន្ធគ្រប់គ្រងមូលដ្ឋានទិន្នន័យ', courseEnglish: 'Database Management Systems', credits: 3, score: 95, term: 'Year 3, Sem 1' },
      { courseCode: 'CS201', courseKhmer: 'រចនាសម្ព័ន្ធទិន្នន័យ និងក្បួនដោះស្រាយ', courseEnglish: 'Data Structures & Algorithms', credits: 4, score: 92, term: 'Year 3, Sem 1' },
      { courseCode: 'ENG201', courseKhmer: 'ភាសាអង់គ្លេសសម្រាប់បច្ចេកវិទ្យា', courseEnglish: 'English for IT & Academia', credits: 3, score: 88, term: 'Year 3, Sem 1' },
      { courseCode: 'MATH101', courseKhmer: 'គណិតវិទ្យាវិស្វកម្ម និងស្ថិតិ', courseEnglish: 'Engineering Mathematics', credits: 3, score: 84, term: 'Year 3, Sem 1' },
      { courseCode: 'CS102', courseKhmer: 'សរសេរកម្មវិធីតម្រង់ទិសវត្ថុ (OOP)', courseEnglish: 'Object-Oriented Programming', credits: 4, score: 94, term: 'Year 2, Sem 2' },
      { courseCode: 'CS105', courseKhmer: 'គណិតវិទ្យាដាច់ដោយឡែក', courseEnglish: 'Discrete Mathematics', credits: 3, score: 89, term: 'Year 2, Sem 2' },
      { courseCode: 'CS101', courseKhmer: 'សេចក្តីផ្តើមវិទ្យាសាស្ត្រកុំព្យូទ័រ', courseEnglish: 'Intro to Computer Science', credits: 3, score: 96, term: 'Year 1, Sem 1' },
    ]
  },
  {
    studentId: 2,
    admissionNo: 'U-2022-0078',
    nameKhmer: 'រ័ត្ន ធីតា',
    nameEnglish: 'Roth Thida',
    gender: 'Female',
    faculty: 'មហាវិទ្យាល័យវិទ្យាសាស្ត្រ (Faculty of Science)',
    major: 'វិទ្យាសាស្ត្រកុំព្យូទ័រ (Computer Science)',
    degree: 'បរិញ្ញាបត្រវិទ្យាសាស្ត្រ (Bachelor of Science)',
    cohort: 'CS-Y3-M1 (ជំនាន់ទី ២២)',
    advisor: 'បណ្ឌិត ឡាយ សុវណ្ណ (Dr. Sovann Lay)',
    totalDegreeCredits: 120,
    completedCredits: 75,
    courses: [
      { courseCode: 'CS301', courseKhmer: 'ប្រព័ន្ធគ្រប់គ្រងមូលដ្ឋានទិន្នន័យ', courseEnglish: 'Database Management Systems', credits: 3, score: 89, term: 'Year 3, Sem 1' },
      { courseCode: 'CS201', courseKhmer: 'រចនាសម្ព័ន្ធទិន្នន័យ និងក្បួនដោះស្រាយ', courseEnglish: 'Data Structures & Algorithms', credits: 4, score: 87, term: 'Year 3, Sem 1' },
      { courseCode: 'ENG201', courseKhmer: 'ភាសាអង់គ្លេសសម្រាប់បច្ចេកវិទ្យា', courseEnglish: 'English for IT & Academia', credits: 3, score: 92, term: 'Year 3, Sem 1' },
      { courseCode: 'MATH101', courseKhmer: 'គណិតវិទ្យាវិស្វកម្ម និងស្ថិតិ', courseEnglish: 'Engineering Mathematics', credits: 3, score: 81, term: 'Year 3, Sem 1' },
    ]
  },
  {
    studentId: 3,
    admissionNo: 'U-2022-0102',
    nameKhmer: 'ម៉ៅ វីរៈ',
    nameEnglish: 'Mao Virak',
    gender: 'Male',
    faculty: 'មហាវិទ្យាល័យវិទ្យាសាស្ត្រ (Faculty of Science)',
    major: 'វិទ្យាសាស្ត្រកុំព្យូទ័រ (Computer Science)',
    degree: 'បរិញ្ញាបត្រវិទ្យាសាស្ត្រ (Bachelor of Science)',
    cohort: 'CS-Y3-M1 (ជំនាន់ទី ២២)',
    advisor: 'បណ្ឌិត ឡាយ សុវណ្ណ (Dr. Sovann Lay)',
    totalDegreeCredits: 120,
    completedCredits: 72,
    courses: [
      { courseCode: 'CS301', courseKhmer: 'ប្រព័ន្ធគ្រប់គ្រងមូលដ្ឋានទិន្នន័យ', courseEnglish: 'Database Management Systems', credits: 3, score: 76, term: 'Year 3, Sem 1' },
      { courseCode: 'CS201', courseKhmer: 'រចនាសម្ព័ន្ធទិន្នន័យ និងក្បួនដោះស្រាយ', courseEnglish: 'Data Structures & Algorithms', credits: 4, score: 78, term: 'Year 3, Sem 1' },
      { courseCode: 'ENG201', courseKhmer: 'ភាសាអង់គ្លេសសម្រាប់បច្ចេកវិទ្យា', courseEnglish: 'English for IT & Academia', credits: 3, score: 85, term: 'Year 3, Sem 1' },
      { courseCode: 'MATH101', courseKhmer: 'គណិតវិទ្យាវិស្វកម្ម និងស្ថិតិ', courseEnglish: 'Engineering Mathematics', credits: 3, score: 72, term: 'Year 3, Sem 1' },
    ]
  },
  {
    studentId: 4,
    admissionNo: 'U-2023-0019',
    nameKhmer: 'ហេង ចិន្តា',
    nameEnglish: 'Heng Chenda',
    gender: 'Female',
    faculty: 'មហាវិទ្យាល័យវិទ្យាសាស្ត្រ (Faculty of Science)',
    major: 'វិទ្យាសាស្ត្រកុំព្យូទ័រ (Computer Science)',
    degree: 'បរិញ្ញាបត្រវិទ្យាសាស្ត្រ (Bachelor of Science)',
    cohort: 'CS-Y3-M2 (ជំនាន់ទី ២២)',
    advisor: 'បណ្ឌិត ឡាយ សុវណ្ណ (Dr. Sovann Lay)',
    totalDegreeCredits: 120,
    completedCredits: 82,
    courses: [
      { courseCode: 'CS301', courseKhmer: 'ប្រព័ន្ធគ្រប់គ្រងមូលដ្ឋានទិន្នន័យ', courseEnglish: 'Database Management Systems', credits: 3, score: 94, term: 'Year 3, Sem 1' },
      { courseCode: 'CS201', courseKhmer: 'រចនាសម្ព័ន្ធទិន្នន័យ និងក្បួនដោះស្រាយ', courseEnglish: 'Data Structures & Algorithms', credits: 4, score: 90, term: 'Year 3, Sem 1' },
      { courseCode: 'ENG201', courseKhmer: 'ភាសាអង់គ្លេសសម្រាប់បច្ចេកវិទ្យា', courseEnglish: 'English for IT & Academia', credits: 3, score: 93, term: 'Year 3, Sem 1' },
      { courseCode: 'MATH101', courseKhmer: 'គណិតវិទ្យាវិស្វកម្ម និងស្ថិតិ', courseEnglish: 'Engineering Mathematics', credits: 3, score: 88, term: 'Year 3, Sem 1' },
    ]
  },
  {
    studentId: 5,
    admissionNo: 'U-2021-0067',
    nameKhmer: 'ស៊ុន សុភា',
    nameEnglish: 'Sun Sophear',
    gender: 'Female',
    faculty: 'មហាវិទ្យាល័យវិស្វកម្ម (Faculty of Engineering)',
    major: 'បច្ចេកវិទ្យាព័ត៌មាន (Information Technology)',
    degree: 'បរិញ្ញាបត្រវិទ្យាសាស្ត្រ (Bachelor of Science)',
    cohort: 'IT-Y2-A (ជំនាន់ទី ២៣)',
    advisor: 'បណ្ឌិត ហេង វុទ្ធី (Dr. Vuthy Heng)',
    totalDegreeCredits: 120,
    completedCredits: 48,
    courses: [
      { courseCode: 'CS102', courseKhmer: 'សរសេរកម្មវិធីតម្រង់ទិសវត្ថុ (OOP)', courseEnglish: 'Object-Oriented Programming', credits: 4, score: 85, term: 'Year 2, Sem 1' },
      { courseCode: 'MATH101', courseKhmer: 'គណិតវិទ្យាវិស្វកម្ម និងស្ថិតិ', courseEnglish: 'Engineering Mathematics', credits: 3, score: 82, term: 'Year 2, Sem 1' },
      { courseCode: 'ENG201', courseKhmer: 'ភាសាអង់គ្លេសសម្រាប់បច្ចេកវិទ្យា', courseEnglish: 'English for IT & Academia', credits: 3, score: 89, term: 'Year 2, Sem 1' },
    ]
  },
  {
    studentId: 6,
    admissionNo: 'U-2022-0215',
    nameKhmer: 'ជា សុភ័ក្ត្រ',
    nameEnglish: 'Chea Sopheak',
    gender: 'Male',
    faculty: 'មហាវិទ្យាល័យពាណិជ្ជកម្ម និងសេដ្ឋកិច្ច (Faculty of Business)',
    major: 'គ្រប់គ្រងពាណិជ្ជកម្ម (Business Administration)',
    degree: 'បរិញ្ញាបត្ររដ្ឋបាលពាណិជ្ជកម្ម (B.B.A.)',
    cohort: 'BA-Y4-Grad (ជំនាន់ទី ២១)',
    advisor: 'សាស្ត្រាចារ្យរង កែវ ចរិយា (Assoc. Prof. Chariya Keo)',
    totalDegreeCredits: 120,
    completedCredits: 112,
    courses: [
      { courseCode: 'BUS102', courseKhmer: 'គោលការណ៍គណនេយ្យហិរញ្ញវត្ថុ', courseEnglish: 'Principles of Financial Accounting', credits: 3, score: 92, term: 'Year 4, Sem 1' },
      { courseCode: 'BUS401', courseKhmer: 'ការគ្រប់គ្រងយុទ្ធសាស្ត្រអាជីវកម្ម', courseEnglish: 'Strategic Business Management', credits: 3, score: 88, term: 'Year 4, Sem 1' },
      { courseCode: 'BUS405', courseKhmer: 'ហិរញ្ញវត្ថុអន្តរជាតិ និងការវិនិយោគ', courseEnglish: 'International Finance & Investments', credits: 3, score: 90, term: 'Year 4, Sem 1' },
    ]
  }
];

export function calculateGradePoint(score: number): { letter: string; gpa: number; labelKhmer: string; color: string } {
  if (score >= 90) return { letter: 'A', gpa: 4.0, labelKhmer: 'ល្អប្រសើរ (Excellent)', color: 'bg-emerald-50 text-emerald-700 border-emerald-200' };
  if (score >= 85) return { letter: 'B+', gpa: 3.5, labelKhmer: 'ល្អណាស់ (Very Good)', color: 'bg-teal-50 text-teal-700 border-teal-200' };
  if (score >= 80) return { letter: 'B', gpa: 3.0, labelKhmer: 'ល្អ (Good)', color: 'bg-blue-50 text-blue-700 border-blue-200' };
  if (score >= 70) return { letter: 'C+', gpa: 2.5, labelKhmer: 'ល្អបង្គួរ (Fairly Good)', color: 'bg-indigo-50 text-indigo-700 border-indigo-200' };
  if (score >= 60) return { letter: 'C', gpa: 2.0, labelKhmer: 'មធ្យម (Satisfactory)', color: 'bg-amber-50 text-amber-700 border-amber-200' };
  if (score >= 50) return { letter: 'D', gpa: 1.0, labelKhmer: 'ខ្សោយ (Pass)', color: 'bg-orange-50 text-orange-700 border-orange-200' };
  return { letter: 'F', gpa: 0.0, labelKhmer: 'ធ្លាក់ (Fail)', color: 'bg-red-50 text-red-700 border-red-200' };
}

export function calculateCGPA(courses: UniversityCourseGrade[]): number {
  if (courses.length === 0) return 0;
  const totalWeighted = courses.reduce((sum, c) => sum + (calculateGradePoint(c.score).gpa * c.credits), 0);
  const totalCredits = courses.reduce((sum, c) => sum + c.credits, 0);
  return totalCredits > 0 ? parseFloat((totalWeighted / totalCredits).toFixed(2)) : 0;
}

export default function GradesView() {
  const { t, locale } = useLanguage();
  const [activeTab, setActiveTab] = useState<'transcript' | 'grading'>('transcript');
  const [selectedStudentId, setSelectedStudentId] = useState<number>(1);
  const [transcripts, setTranscripts] = useState<StudentTranscriptProfile[]>(mockTranscripts);
  const [isSaved, setIsSaved] = useState(false);
  const [showPrintModal, setShowPrintModal] = useState(false);

  const currentStudent = transcripts.find(s => s.studentId === selectedStudentId) || transcripts[0];
  const cgpa = calculateCGPA(currentStudent.courses);
  const progressPercent = Math.round((currentStudent.completedCredits / currentStudent.totalDegreeCredits) * 100);

  const handleScoreChange = (courseCode: string, newScore: number) => {
    const valid = Math.min(100, Math.max(0, isNaN(newScore) ? 0 : newScore));
    setTranscripts(prev =>
      prev.map(student => {
        if (student.studentId === selectedStudentId) {
          return {
            ...student,
            courses: student.courses.map(c => c.courseCode === courseCode ? { ...c, score: valid } : c)
          };
        }
        return student;
      })
    );
    setIsSaved(false);
  };

  const handleSaveGrades = () => {
    setIsSaved(true);
    setTimeout(() => setIsSaved(false), 3000);
  };

  return (
    <div className="space-y-6">
      {/* View Switcher Bar */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
        <div className="flex items-center gap-3">
          <button
            onClick={() => setActiveTab('transcript')}
            className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition-all ${
              activeTab === 'transcript'
                ? 'bg-blue-600 text-white shadow-md shadow-blue-600/20'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            <GraduationCap className="h-4 w-4" />
            <span>{locale === 'km' ? 'ប្រតិចារិកសិក្សា & GPA (Academic Transcript)' : 'Official Academic Transcript & CGPA'}</span>
          </button>
          <button
            onClick={() => setActiveTab('grading')}
            className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition-all ${
              activeTab === 'grading'
                ? 'bg-blue-600 text-white shadow-md shadow-blue-600/20'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            <Award className="h-4 w-4" />
            <span>{locale === 'km' ? 'កត់ត្រាពិន្ទុឆមាស (Semester Grade Entry)' : 'Faculty Grade Entry'}</span>
          </button>
        </div>

        {/* Student Selector */}
        <div className="flex items-center gap-2">
          <label className="text-xs font-semibold text-slate-500 whitespace-nowrap">
            {locale === 'km' ? 'ជ្រើសរើសនិស្សិត៖' : 'Select Student:'}
          </label>
          <select
            value={selectedStudentId}
            onChange={(e) => setSelectedStudentId(parseInt(e.target.value))}
            className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-800 shadow-sm focus:border-blue-500 focus:outline-none"
          >
            {transcripts.map(s => (
              <option key={s.studentId} value={s.studentId}>
                {s.admissionNo} - {s.nameKhmer} ({s.nameEnglish})
              </option>
            ))}
          </select>
        </div>
      </div>

      {isSaved && (
        <div className="flex items-center gap-2 rounded-xl bg-emerald-50 border border-emerald-200 p-4 text-sm font-semibold text-emerald-800 animate-fade-in">
          <CheckCircle2 className="h-5 w-5 text-emerald-600" />
          <span>{locale === 'km' ? 'ពិន្ទុ និង GPA ត្រូវបានគណនាឡើងវិញដោយស្វ័យប្រវត្តិតាមមាត្រដ្ឋាន 4.0!' : 'Scores & credit-weighted 4.0 GPA calculated successfully!'}</span>
        </div>
      )}

      {activeTab === 'transcript' ? (
        /* OFFICIAL UNIVERSITY TRANSCRIPT VIEW */
        <div className="space-y-6">
          {/* Header Profile & KPI Summary */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            {/* Student University Bio Card */}
            <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm lg:col-span-2">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
                <div className="flex items-center gap-4">
                  {currentStudent.photoUrl ? (
                    <img
                      src={currentStudent.photoUrl}
                      alt={currentStudent.nameEnglish}
                      className="h-16 w-16 rounded-2xl object-cover ring-2 ring-slate-100 shadow-md"
                    />
                  ) : (
                    <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-tr from-blue-700 to-indigo-600 text-white font-black text-2xl shadow-lg shadow-blue-600/20">
                      {currentStudent.nameKhmer.charAt(0)}
                    </div>
                  )}
                  <div>
                    <div className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-bold text-blue-700 mb-1">
                      <span>RUPP Undergrad</span> • <span>{currentStudent.cohort}</span>
                    </div>
                    <h2 className="text-xl font-black text-slate-900">{currentStudent.nameKhmer}</h2>
                    <p className="text-xs text-slate-500 font-semibold">{currentStudent.nameEnglish} • {currentStudent.gender}</p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setShowPrintModal(true)}
                    className="flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-bold text-white shadow-md hover:bg-slate-800 transition-all active:scale-95"
                  >
                    <Printer className="h-4 w-4" />
                    <span>{locale === 'km' ? 'បោះពុម្ពប្រតិចារិក (Print Official)' : 'Print Official Transcript'}</span>
                  </button>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="rounded-xl bg-slate-50 p-3 border border-slate-100">
                  <span className="text-slate-400 font-medium">{locale === 'km' ? 'មហាវិទ្យាល័យ / Faculty:' : 'Faculty:'}</span>
                  <div className="font-bold text-slate-900 mt-0.5">{currentStudent.faculty}</div>
                </div>
                <div className="rounded-xl bg-slate-50 p-3 border border-slate-100">
                  <span className="text-slate-400 font-medium">{locale === 'km' ? 'ជំនាញឯកទេស / Major:' : 'Major:'}</span>
                  <div className="font-bold text-blue-600 mt-0.5">{currentStudent.major}</div>
                </div>
                <div className="rounded-xl bg-slate-50 p-3 border border-slate-100">
                  <span className="text-slate-400 font-medium">{locale === 'km' ? 'កម្រិតសញ្ញាបត្រ / Degree:' : 'Degree Awarded:'}</span>
                  <div className="font-bold text-slate-800 mt-0.5">{currentStudent.degree}</div>
                </div>
                <div className="rounded-xl bg-slate-50 p-3 border border-slate-100">
                  <span className="text-slate-400 font-medium">{locale === 'km' ? 'សាស្ត្រាចារ្យណែនាំ / Advisor:' : 'Academic Advisor:'}</span>
                  <div className="font-bold text-slate-800 mt-0.5">{currentStudent.advisor}</div>
                </div>
              </div>
            </div>

            {/* GPA & Standing Card */}
            <div className="rounded-2xl border border-slate-200/80 bg-gradient-to-br from-white to-blue-50/50 p-6 shadow-sm flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                    {locale === 'km' ? 'ពិន្ទុមធ្យមភាគសរុប (CGPA)' : 'Cumulative GPA'}
                  </span>
                  <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700 border border-emerald-200">
                    Dean's List
                  </span>
                </div>
                <div className="mt-4 flex items-baseline gap-2">
                  <span className="text-4xl font-black text-blue-900">{cgpa.toFixed(2)}</span>
                  <span className="text-sm font-bold text-slate-400">/ 4.00</span>
                </div>
                <p className="mt-1 text-xs font-semibold text-emerald-600">
                  {cgpa >= 3.8 ? '🌟 First Class Honors (មហាកិត្តិយស)' : cgpa >= 3.5 ? '✨ Second Class Upper (កិត្តិយស)' : 'Good Academic Standing'}
                </p>
              </div>

              {/* Graduation Credit Progress Bar */}
              <div className="mt-6 pt-4 border-t border-slate-200/60">
                <div className="flex items-center justify-between text-xs font-bold mb-1.5">
                  <span className="text-slate-700">{locale === 'km' ? 'វឌ្ឍនភាពក្រេឌីតបញ្ចប់ការសិក្សា' : 'Graduation Credit Progress'}</span>
                  <span className="text-blue-600">{currentStudent.completedCredits} / {currentStudent.totalDegreeCredits} Cr ({progressPercent}%)</span>
                </div>
                <div className="h-3 w-full rounded-full bg-slate-200 overflow-hidden">
                  <div
                    style={{ width: `${progressPercent}%` }}
                    className="h-full rounded-full bg-gradient-to-r from-blue-600 to-indigo-600 transition-all duration-500"
                  />
                </div>
                <span className="mt-1.5 block text-[11px] text-slate-400">
                  {currentStudent.totalDegreeCredits - currentStudent.completedCredits} credits remaining until B.Sc. graduation
                </span>
              </div>
            </div>
          </div>

          {/* Courses & Grades Completed Table */}
          <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
            <div className="p-5 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900">{locale === 'km' ? 'កំណត់ត្រាមុខវិជ្ជា និងលទ្ធផលសិក្សា' : 'Academic Course Record & Grade Points'}</h3>
                <p className="text-xs text-slate-400">RUPP Standard 4.0 Grade Point System</p>
              </div>
              <span className="text-xs font-bold text-blue-600 bg-blue-50 px-3 py-1 rounded-xl">
                {currentStudent.courses.length} Courses Recorded
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm text-slate-600">
                <thead className="border-b border-slate-100 bg-slate-50 text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  <tr>
                    <th className="px-6 py-4">Course Code</th>
                    <th className="px-6 py-4">Subject Title</th>
                    <th className="px-6 py-4 text-center">Credits</th>
                    <th className="px-6 py-4 text-center">Score (/100)</th>
                    <th className="px-6 py-4 text-center">Letter Grade</th>
                    <th className="px-6 py-4 text-center">Grade Point</th>
                    <th className="px-6 py-4 text-center">Semester</th>
                    <th className="px-6 py-4 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {currentStudent.courses.map((course) => {
                    const gradeInfo = calculateGradePoint(course.score);
                    return (
                      <tr key={course.courseCode} className="hover:bg-slate-50/80 transition-colors">
                        <td className="px-6 py-4 font-mono font-bold text-blue-600 text-xs">
                          {course.courseCode}
                        </td>
                        <td className="px-6 py-4">
                          <div className="font-bold text-slate-900">{course.courseKhmer}</div>
                          <div className="text-xs text-slate-400">{course.courseEnglish}</div>
                        </td>
                        <td className="px-6 py-4 text-center font-bold text-slate-800">
                          {course.credits} Cr
                        </td>
                        <td className="px-6 py-4 text-center font-bold text-slate-900">
                          {course.score}
                        </td>
                        <td className="px-6 py-4 text-center">
                          <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-bold ${gradeInfo.color}`}>
                            {gradeInfo.letter}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-center font-mono font-bold text-slate-800">
                          {gradeInfo.gpa.toFixed(2)}
                        </td>
                        <td className="px-6 py-4 text-center text-xs text-slate-500 font-medium">
                          {course.term}
                        </td>
                        <td className="px-6 py-4 text-right">
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700">
                            <CheckCircle2 className="h-3 w-3" /> Passed
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        /* FACULTY SEMESTER GRADE ENTRY VIEW */
        <div className="space-y-6">
          <div className="flex items-center justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                {locale === 'km' ? 'ការបញ្ចូល និងកែសម្រួលពិន្ទុឆមាសទី១ (Semester 1 Grade Registry)' : 'Semester 1 Grade Registry'}
              </h3>
              <p className="text-xs text-slate-500">
                {currentStudent.nameKhmer} ({currentStudent.admissionNo}) • {currentStudent.major}
              </p>
            </div>
            <button
              onClick={handleSaveGrades}
              className="flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-bold text-white shadow-md shadow-blue-600/20 hover:bg-blue-700 transition-all active:scale-95"
            >
              <Save className="h-4 w-4" />
              <span>{t.save}</span>
            </button>
          </div>

          <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm text-slate-600">
                <thead className="border-b border-slate-100 bg-slate-50 text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  <tr>
                    <th className="px-6 py-4">Course Code</th>
                    <th className="px-6 py-4">Course Name</th>
                    <th className="px-6 py-4 text-center">Credits</th>
                    <th className="px-6 py-4 w-36 text-center">Score (/100)</th>
                    <th className="px-6 py-4 text-center">Grade Letter</th>
                    <th className="px-6 py-4 text-center">Grade Point</th>
                    <th className="px-6 py-4">Evaluation</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {currentStudent.courses.map((c) => {
                    const gradeInfo = calculateGradePoint(c.score);
                    return (
                      <tr key={c.courseCode} className="hover:bg-slate-50">
                        <td className="px-6 py-4 font-mono font-bold text-blue-600 text-xs">{c.courseCode}</td>
                        <td className="px-6 py-4">
                          <div className="font-bold text-slate-900">{c.courseKhmer}</div>
                          <div className="text-xs text-slate-400">{c.courseEnglish}</div>
                        </td>
                        <td className="px-6 py-4 text-center font-bold text-slate-700">{c.credits}</td>
                        <td className="px-6 py-4 text-center">
                          <input
                            type="number"
                            min="0"
                            max="100"
                            value={c.score}
                            onChange={(e) => handleScoreChange(c.courseCode, parseFloat(e.target.value))}
                            className="w-24 rounded-lg border border-slate-200 px-3 py-1.5 font-bold text-slate-900 text-sm text-center focus:border-blue-500 focus:outline-none"
                          />
                        </td>
                        <td className="px-6 py-4 text-center">
                          <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-bold ${gradeInfo.color}`}>
                            {gradeInfo.letter}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-center font-mono font-bold text-slate-900">
                          {gradeInfo.gpa.toFixed(2)}
                        </td>
                        <td className="px-6 py-4 text-xs font-medium text-slate-600">
                          {gradeInfo.labelKhmer}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* PRINTABLE OFFICIAL UNIVERSITY ACADEMIC TRANSCRIPT MODAL */}
      {showPrintModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm overflow-y-auto">
          <div className="relative w-full max-w-3xl rounded-2xl bg-white p-8 shadow-2xl border-4 border-double border-amber-500/40 my-8">
            <button
              onClick={() => setShowPrintModal(false)}
              className="absolute right-4 top-4 rounded-lg p-1 text-slate-400 hover:bg-slate-100"
            >
              <X className="h-5 w-5" />
            </button>

            {/* Official National & University Header */}
            <div className="text-center pb-5 border-b-2 border-slate-900">
              <div className="font-bold text-slate-900 text-sm tracking-wide">ព្រះរាជាណាចក្រកម្ពុជា</div>
              <div className="font-semibold text-slate-700 text-xs">ជាតិ សាសនា ព្រះមហាក្សត្រ</div>
              <div className="h-4" />
              <div className="flex items-center justify-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-900 text-white font-black text-xl shadow-md">
                  🎓
                </div>
                <div>
                  <h1 className="text-xl font-black text-blue-950 uppercase tracking-wide">
                    សាកលវិទ្យាល័យភូមិន្ទភ្នំពេញ
                  </h1>
                  <h2 className="text-xs font-bold text-slate-600 tracking-wider uppercase">
                    Royal University of Phnom Penh (RUPP)
                  </h2>
                </div>
              </div>
              <div className="mt-3 inline-block rounded-md bg-blue-950 px-6 py-1.5 text-xs font-black text-white tracking-widest uppercase">
                ព្រឹត្តិបត្រពិន្ទុ និងប្រតិចារិកសិក្សាផ្លូវការ • OFFICIAL ACADEMIC TRANSCRIPT
              </div>
            </div>

            {/* Student & Degree Metadata */}
            <div className="mt-5 rounded-xl bg-slate-50 p-4 border border-slate-200 grid grid-cols-2 gap-x-6 gap-y-2 text-xs">
              <div>
                <span className="text-slate-500 font-medium">គោត្តនាម និងនាម (Student Name):</span>
                <span className="ml-2 font-bold text-slate-900 text-sm">{currentStudent.nameKhmer} ({currentStudent.nameEnglish})</span>
              </div>
              <div>
                <span className="text-slate-500 font-medium">អត្តលេខនិស្សិត (Student ID):</span>
                <span className="ml-2 font-mono font-bold text-blue-700">{currentStudent.admissionNo}</span>
              </div>
              <div>
                <span className="text-slate-500 font-medium">មហាវិទ្យាល័យ (Faculty):</span>
                <span className="ml-2 font-bold text-slate-800">{currentStudent.faculty}</span>
              </div>
              <div>
                <span className="text-slate-500 font-medium">ជំនាញឯកទេស (Major):</span>
                <span className="ml-2 font-bold text-blue-900">{currentStudent.major}</span>
              </div>
              <div>
                <span className="text-slate-500 font-medium">កម្រិតសញ្ញាបត្រ (Degree):</span>
                <span className="ml-2 font-bold text-slate-800">{currentStudent.degree}</span>
              </div>
              <div>
                <span className="text-slate-500 font-medium">ជំនាន់ / ក្រុម (Cohort):</span>
                <span className="ml-2 font-bold text-slate-800">{currentStudent.cohort}</span>
              </div>
            </div>

            {/* Official Academic Transcript Course Table */}
            <div className="mt-5 border border-slate-300 rounded-xl overflow-hidden">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-100 font-bold text-slate-800 border-b border-slate-300">
                  <tr>
                    <th className="p-3">កូដមុខវិជ្ជា (Code)</th>
                    <th className="p-3">ឈ្មោះមុខវិជ្ជា (Course Title)</th>
                    <th className="p-3 text-center">ក្រេឌីត (Cr)</th>
                    <th className="p-3 text-center">ពិន្ទុ (Score)</th>
                    <th className="p-3 text-center">និទ្ទេស (Grade)</th>
                    <th className="p-3 text-center">GPA (4.0)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {currentStudent.courses.map((course) => {
                    const g = calculateGradePoint(course.score);
                    return (
                      <tr key={course.courseCode}>
                        <td className="p-3 font-mono font-bold text-blue-800">{course.courseCode}</td>
                        <td className="p-3 font-semibold text-slate-900">
                          {course.courseKhmer} <span className="text-slate-400 font-normal">({course.courseEnglish})</span>
                        </td>
                        <td className="p-3 text-center font-bold text-slate-700">{course.credits}</td>
                        <td className="p-3 text-center font-bold text-slate-900">{course.score}</td>
                        <td className="p-3 text-center font-bold text-blue-900">{g.letter}</td>
                        <td className="p-3 text-center font-mono font-bold text-slate-800">{g.gpa.toFixed(2)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Official CGPA & Credit Summary Block */}
            <div className="mt-5 grid grid-cols-3 gap-3 text-center text-xs">
              <div className="rounded-xl bg-blue-50 p-3.5 border border-blue-200">
                <span className="text-blue-700 font-bold">ក្រេឌីតបញ្ចប់សរុប (Credits Earned)</span>
                <div className="text-2xl font-black text-blue-950 mt-1">
                  {currentStudent.completedCredits} / {currentStudent.totalDegreeCredits} Cr
                </div>
              </div>
              <div className="rounded-xl bg-emerald-50 p-3.5 border border-emerald-200">
                <span className="text-emerald-700 font-bold">ពិន្ទុមធ្យមភាគសរុប (Cumulative GPA)</span>
                <div className="text-2xl font-black text-emerald-950 mt-1">
                  {cgpa.toFixed(2)} / 4.00
                </div>
              </div>
              <div className="rounded-xl bg-amber-50 p-3.5 border border-amber-200">
                <span className="text-amber-800 font-bold">លទ្ធផលកិត្តិយស (Academic Standing)</span>
                <div className="text-sm font-black text-amber-950 mt-2">
                  {cgpa >= 3.8 ? 'First Class Honors' : 'Good Standing'}
                </div>
              </div>
            </div>

            {/* Signatures & Seal Area */}
            <div className="mt-8 grid grid-cols-3 text-center text-xs pt-4 border-t border-slate-200">
              <div>
                <div className="font-bold text-slate-800">ប្រធានដេប៉ាតឺម៉ង់</div>
                <div className="text-slate-400 text-[10px]">Head of Department</div>
                <div className="h-16" />
                <div className="text-slate-600 font-bold">បណ្ឌិត ឡាយ សុវណ្ណ</div>
              </div>

              {/* RUPP Verification Stamp */}
              <div className="flex flex-col items-center justify-center">
                <div className="h-20 w-20 rounded-full border-4 border-red-600 text-red-600 flex flex-col items-center justify-center font-bold text-[8px] rotate-[-10deg] opacity-90 p-1">
                  <span>ROYAL UNIVERSITY</span>
                  <span className="text-[10px] font-black">RUPP</span>
                  <span>OFFICIAL SEAL</span>
                </div>
                <span className="mt-1 text-[9px] font-mono text-slate-400">RUPP-SEC-VERIFIED</span>
              </div>

              <div>
                <div className="font-bold text-slate-800">ព្រឹទ្ធបុរសមហាវិទ្យាល័យ</div>
                <div className="text-slate-400 text-[10px]">Dean of Academic Affairs</div>
                <div className="h-16" />
                <div className="text-slate-600 font-bold">សាស្ត្រាចារ្យរង កែវ ចរិយា</div>
              </div>
            </div>

            {/* Modal Actions */}
            <div className="mt-6 flex justify-end gap-3 pt-4 border-t border-slate-100">
              <button
                onClick={() => window.print()}
                className="flex items-center gap-2 rounded-xl bg-blue-600 px-6 py-2.5 text-xs font-bold text-white shadow-md hover:bg-blue-700 active:scale-95"
              >
                <Printer className="h-4 w-4" />
                <span>{locale === 'km' ? 'បោះពុម្ពប្រតិចារិក (Print Document)' : 'Print Transcript'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
