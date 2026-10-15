'use client';

import React, { useEffect, useState } from 'react';
import { useLanguage } from '@/context/LanguageContext';
import { api } from '@/lib/api';
import { SchoolClass } from '@/lib/types';
import { BookOpen, Users, Clock, Calendar, GraduationCap, Building2, MapPin, Search } from 'lucide-react';

interface UniversityCourse {
  id: number;
  code: string;
  khmerName: string;
  englishName: string;
  faculty: 'Science' | 'Engineering' | 'Business' | 'IFL';
  facultyName: string;
  credits: number;
  lecturer: string;
  room: string;
  enrolledStudents: number;
  scheduleTime: string;
}

const mockUniversityCourses: UniversityCourse[] = [
  {
    id: 1,
    code: 'CS301',
    khmerName: 'ប្រព័ន្ធគ្រប់គ្រងមូលដ្ឋានទិន្នន័យ (DBMS)',
    englishName: 'Database Management Systems',
    faculty: 'Science',
    facultyName: 'មហាវិទ្យាល័យវិទ្យាសាស្ត្រ (Faculty of Science)',
    credits: 3,
    lecturer: 'បណ្ឌិត ឡាយ សុវណ្ណ (Dr. Sovann Lay)',
    room: 'Hall-302',
    enrolledStudents: 38,
    scheduleTime: 'Mon, Wed 07:30 - 09:00'
  },
  {
    id: 2,
    code: 'CS201',
    khmerName: 'រចនាសម្ព័ន្ធទិន្នន័យ និងក្បួនដោះស្រាយ',
    englishName: 'Data Structures & Algorithms',
    faculty: 'Science',
    facultyName: 'មហាវិទ្យាល័យវិទ្យាសាស្ត្រ (Faculty of Science)',
    credits: 4,
    lecturer: 'បណ្ឌិត ឡាយ សុវណ្ណ (Dr. Sovann Lay)',
    room: 'Lab-104',
    enrolledStudents: 35,
    scheduleTime: 'Tue, Thu 09:15 - 10:45'
  },
  {
    id: 3,
    code: 'SE401',
    khmerName: 'វិស្វកម្មសូហ្វវែរ និងស្ថាបត្យកម្មប្រព័ន្ធ',
    englishName: 'Software Engineering & Cloud Architecture',
    faculty: 'Engineering',
    facultyName: 'មហាវិទ្យាល័យវិស្វកម្ម (Faculty of Engineering)',
    credits: 4,
    lecturer: 'បណ្ឌិត ហេង វុទ្ធី (Dr. Vuthy Heng)',
    room: 'STEM-201',
    enrolledStudents: 32,
    scheduleTime: 'Mon, Wed 13:30 - 15:00'
  },
  {
    id: 4,
    code: 'MATH101',
    khmerName: 'គណិតវិទ្យាវិស្វកម្ម និងស្ថិតិអនុវត្ត',
    englishName: 'Engineering Mathematics & Applied Statistics',
    faculty: 'Engineering',
    facultyName: 'មហាវិទ្យាល័យវិស្វកម្ម (Faculty of Engineering)',
    credits: 3,
    lecturer: 'បណ្ឌិត ហេង វុទ្ធី (Dr. Vuthy Heng)',
    room: 'Hall-105',
    enrolledStudents: 40,
    scheduleTime: 'Fri 07:30 - 10:45'
  },
  {
    id: 5,
    code: 'BUS102',
    khmerName: 'គោលការណ៍គណនេយ្យហិរញ្ញវត្ថុ',
    englishName: 'Principles of Financial Accounting',
    faculty: 'Business',
    facultyName: 'មហាវិទ្យាល័យពាណិជ្ជកម្ម និងសេដ្ឋកិច្ច (Faculty of Business)',
    credits: 3,
    lecturer: 'សាស្ត្រាចារ្យរង កែវ ចរិយា (Assoc. Prof. Chariya Keo)',
    room: 'Biz-405',
    enrolledStudents: 42,
    scheduleTime: 'Tue, Thu 13:30 - 15:00'
  },
  {
    id: 6,
    code: 'BUS401',
    khmerName: 'ការគ្រប់គ្រងយុទ្ធសាស្ត្រ និងការវិនិយោគ',
    englishName: 'Strategic Business & Investment Analysis',
    faculty: 'Business',
    facultyName: 'មហាវិទ្យាល័យពាណិជ្ជកម្ម និងសេដ្ឋកិច្ច (Faculty of Business)',
    credits: 3,
    lecturer: 'សាស្ត្រាចារ្យរង កែវ ចរិយា (Assoc. Prof. Chariya Keo)',
    room: 'Biz-202',
    enrolledStudents: 38,
    scheduleTime: 'Mon, Wed 15:15 - 16:45'
  },
  {
    id: 7,
    code: 'ENG201',
    khmerName: 'ភាសាអង់គ្លេសសម្រាប់ទំនាក់ទំនងវិជ្ជាជីវៈ',
    englishName: 'Professional English & Academic Research',
    faculty: 'IFL',
    facultyName: 'វិទ្យាស្ថានភាសាបរទេស (Institute of Foreign Languages)',
    credits: 3,
    lecturer: 'សាស្ត្រាចារ្យ ម៉ម សុភ័ក្ត្រ (Lecturer Sopheak Mom)',
    room: 'IFL-E2',
    enrolledStudents: 45,
    scheduleTime: 'Tue, Thu 07:30 - 09:00'
  }
];

export default function AcademicsView() {
  const { t, locale } = useLanguage();
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [selectedFaculty, setSelectedFaculty] = useState<'All' | 'Science' | 'Engineering' | 'Business' | 'IFL'>('All');
  const [courseSearch, setCourseSearch] = useState('');
  const [selectedCohort, setSelectedCohort] = useState<string>('CS-Y3-M1');
  const [activeTab, setActiveTab] = useState<'courses' | 'cohorts' | 'timetable'>('courses');

  const universityTimetable = [
    { time: '07:30 - 09:00', mon: 'CS301 (DBMS) - Hall-302', tue: 'ENG201 (English) - IFL-E2', wed: 'CS301 (DBMS) - Hall-302', thu: 'ENG201 (English) - IFL-E2', fri: 'MATH101 - Hall-105' },
    { time: '09:15 - 10:45', mon: 'Lab Research / Study', tue: 'CS201 (Algorithms) - Lab-104', wed: 'Lab Research / Study', thu: 'CS201 (Algorithms) - Lab-104', fri: 'MATH101 - Hall-105' },
    { time: '10:45 - 13:30', mon: 'សម្រាកថ្ងៃត្រង់ (Lunch Break)', tue: 'សម្រាកថ្ងៃត្រង់ (Lunch Break)', wed: 'សម្រាកថ្ងៃត្រង់ (Lunch Break)', thu: 'សម្រាកថ្ងៃត្រង់ (Lunch Break)', fri: 'សម្រាកថ្ងៃត្រង់ (Lunch Break)' },
    { time: '13:30 - 15:00', mon: 'SE401 - STEM-201', tue: 'Library Seminar', wed: 'SE401 - STEM-201', thu: 'Library Seminar', fri: 'Faculty Consultation' },
    { time: '15:15 - 16:45', mon: 'Independent Project', tue: 'Department Forum', wed: 'Independent Project', thu: 'Department Forum', fri: 'Sports & Student Club' },
  ];

  useEffect(() => {
    async function load() {
      const res = await api.getClasses();
      if (res.success && res.data) {
        setClasses(res.data);
      }
    }
    load();
  }, []);

  const filteredCourses = mockUniversityCourses.filter(c => {
    const matchesFaculty = selectedFaculty === 'All' || c.faculty === selectedFaculty;
    const matchesQuery =
      c.code.toLowerCase().includes(courseSearch.toLowerCase()) ||
      c.khmerName.toLowerCase().includes(courseSearch.toLowerCase()) ||
      c.englishName.toLowerCase().includes(courseSearch.toLowerCase()) ||
      c.lecturer.toLowerCase().includes(courseSearch.toLowerCase());
    return matchesFaculty && matchesQuery;
  });

  return (
    <div className="space-y-6">
      {/* Navigation Tabs */}
      <div className="flex border-b border-slate-200">
        <button
          onClick={() => setActiveTab('courses')}
          className={`pb-3 px-6 text-xs sm:text-sm font-bold border-b-2 transition-all ${
            activeTab === 'courses'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          {locale === 'km' ? 'កម្មវិធីសិក្សា & មុខវិជ្ជាក្រេឌីត (Course Curriculum)' : 'Curriculum & Credit Courses'}
        </button>
        <button
          onClick={() => setActiveTab('cohorts')}
          className={`pb-3 px-6 text-xs sm:text-sm font-bold border-b-2 transition-all ${
            activeTab === 'cohorts'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          {locale === 'km' ? 'ក្រុមនិស្សិត & បន្ទប់បង្រៀន (Cohorts & Lecture Halls)' : 'Cohorts & Lecture Halls'}
        </button>
        <button
          onClick={() => setActiveTab('timetable')}
          className={`pb-3 px-6 text-xs sm:text-sm font-bold border-b-2 transition-all ${
            activeTab === 'timetable'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          {locale === 'km' ? 'កាលវិភាគបង្រៀនប្រចាំសប្តាហ៍ (Lecture Timetable)' : 'Weekly Lecture Timetable'}
        </button>
      </div>

      {activeTab === 'courses' ? (
        /* FACULTY-COURSE CURRICULUM BROWSER */
        <div className="space-y-6">
          {/* Faculty Filter Tabs and Search Bar */}
          <div className="flex flex-col gap-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold text-slate-400 mr-2 uppercase tracking-wider">
                {locale === 'km' ? 'មហាវិទ្យាល័យ៖' : 'Faculty:'}
              </span>
              <button
                onClick={() => setSelectedFaculty('All')}
                className={`rounded-xl px-3.5 py-1.5 text-xs font-bold transition-all ${
                  selectedFaculty === 'All'
                    ? 'bg-blue-600 text-white shadow-md shadow-blue-600/20'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                All Faculties ({mockUniversityCourses.length})
              </button>
              <button
                onClick={() => setSelectedFaculty('Science')}
                className={`rounded-xl px-3.5 py-1.5 text-xs font-bold transition-all ${
                  selectedFaculty === 'Science'
                    ? 'bg-blue-600 text-white shadow-md shadow-blue-600/20'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                🔬 វិទ្យាសាស្ត្រ (Science)
              </button>
              <button
                onClick={() => setSelectedFaculty('Engineering')}
                className={`rounded-xl px-3.5 py-1.5 text-xs font-bold transition-all ${
                  selectedFaculty === 'Engineering'
                    ? 'bg-blue-600 text-white shadow-md shadow-blue-600/20'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                ⚙️ វិស្វកម្ម (Engineering)
              </button>
              <button
                onClick={() => setSelectedFaculty('Business')}
                className={`rounded-xl px-3.5 py-1.5 text-xs font-bold transition-all ${
                  selectedFaculty === 'Business'
                    ? 'bg-blue-600 text-white shadow-md shadow-blue-600/20'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                📈 ពាណិជ្ជកម្ម (Business)
              </button>
              <button
                onClick={() => setSelectedFaculty('IFL')}
                className={`rounded-xl px-3.5 py-1.5 text-xs font-bold transition-all ${
                  selectedFaculty === 'IFL'
                    ? 'bg-blue-600 text-white shadow-md shadow-blue-600/20'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                🌐 IFL (Foreign Languages)
              </button>
            </div>

            {/* Search Input */}
            <div className="relative max-w-md">
              <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder={locale === 'km' ? 'ស្វែងរកមុខវិជ្ជា, កូដ, ឬសាស្ត្រាចារ្យ...' : 'Search courses, codes, or professors...'}
                value={courseSearch}
                onChange={(e) => setCourseSearch(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-10 pr-4 text-xs font-medium text-slate-800 placeholder-slate-400 focus:border-blue-500 focus:outline-none"
              />
            </div>
          </div>

          {/* Course Cards Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredCourses.map((c) => (
              <div
                key={c.id}
                className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm hover:border-blue-400 hover:shadow-md transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                    <span className="font-mono text-xs font-black text-blue-700 bg-blue-50 px-2.5 py-1 rounded-lg">
                      {c.code}
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-slate-700 bg-slate-100 px-2.5 py-1 rounded-lg">
                      <GraduationCap className="h-3.5 w-3.5 text-blue-600" />
                      {c.credits} Credits
                    </span>
                  </div>

                  <div className="mt-4">
                    <h4 className="text-base font-bold text-slate-900 leading-snug">{c.khmerName}</h4>
                    <p className="text-xs text-slate-500 font-medium mt-1">{c.englishName}</p>
                  </div>

                  <div className="mt-4 rounded-xl bg-slate-50 p-3 border border-slate-100 space-y-2 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400 font-medium">សាស្ត្រាចារ្យ (Faculty):</span>
                      <span className="font-bold text-slate-800 text-right">{c.lecturer.split('(')[0]}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400 font-medium">បន្ទប់បង្រៀន (Hall):</span>
                      <span className="font-bold text-blue-600">{c.room}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400 font-medium">ម៉ោងបង្រៀន (Schedule):</span>
                      <span className="font-semibold text-slate-700">{c.scheduleTime}</span>
                    </div>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs font-semibold">
                  <span className="text-slate-400">{c.facultyName.split('(')[0]}</span>
                  <span className="text-emerald-600">{c.enrolledStudents} Enrolled</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : activeTab === 'cohorts' ? (
        /* COHORTS AND LECTURE HALLS */
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {classes.map((cls) => (
              <div
                key={cls.id}
                className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm hover:border-blue-300 transition-all"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-blue-600 bg-blue-50 px-2.5 py-1 rounded-lg">
                    {cls.roomNumber ? `Hall ${cls.roomNumber}` : 'Hall TBA'}
                  </span>
                  <span className="text-xs font-medium text-slate-400">
                    RUPP {cls.academicYearName}
                  </span>
                </div>

                <div className="mt-4">
                  <h3 className="text-2xl font-black text-slate-900">{cls.name}</h3>
                  <p className="text-xs font-semibold text-slate-500 mt-0.5">{cls.gradeLevel}</p>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 space-y-2 text-xs">
                  <div className="flex justify-between">
                    <span className="text-slate-500">សាស្ត្រាចារ្យទទួលបន្ទុក៖</span>
                    <span className="font-bold text-slate-800">{cls.homeroomTeacherName || '—'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">និស្សិតក្នុងក្រុម៖</span>
                    <span className="font-bold text-slate-900">{cls.enrolledStudentCount} / {cls.capacity}</span>
                  </div>
                </div>

                {/* Capacity Progress bar */}
                <div className="mt-3 h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                  <div
                    style={{ width: `${(cls.enrolledStudentCount / cls.capacity) * 100}%` }}
                    className="h-full rounded-full bg-blue-600"
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        /* WEEKLY UNIVERSITY LECTURE TIMETABLE */
        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                {locale === 'km' ? 'កាលវិភាគបង្រៀនប្រចាំសប្តាហ៍ (Weekly Lecture Timetable)' : 'Weekly University Lecture Timetable'}
              </h3>
              <p className="text-xs text-slate-500">
                {selectedCohort} • សាកលវិទ្យាល័យភូមិន្ទភ្នំពេញ (Royal University of Phnom Penh)
              </p>
            </div>

            <div className="flex gap-2">
              {['CS-Y3-M1', 'CS-Y3-M2', 'IT-Y2-A', 'BA-Y4-Grad'].map((cohort) => (
                <button
                  key={cohort}
                  onClick={() => setSelectedCohort(cohort)}
                  className={`rounded-xl px-3.5 py-1.5 text-xs font-bold transition-all ${
                    selectedCohort === cohort
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {cohort}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-center text-xs">
              <thead>
                <tr className="bg-slate-900 text-white font-bold">
                  <th className="border border-slate-700 p-3 w-32">ម៉ោង (Lecture Time)</th>
                  <th className="border border-slate-700 p-3">ចន្ទ (Monday)</th>
                  <th className="border border-slate-700 p-3">អង្គារ (Tuesday)</th>
                  <th className="border border-slate-700 p-3">ពុធ (Wednesday)</th>
                  <th className="border border-slate-700 p-3">ព្រហស្បតិ៍ (Thursday)</th>
                  <th className="border border-slate-700 p-3">សុក្រ (Friday)</th>
                </tr>
              </thead>
              <tbody>
                {universityTimetable.map((row, idx) => (
                  <tr key={idx} className={row.mon.includes('Break') ? 'bg-amber-50 font-bold text-amber-800' : 'hover:bg-slate-50'}>
                    <td className="border border-slate-200 p-3 font-mono font-semibold bg-slate-50">{row.time}</td>
                    <td className="border border-slate-200 p-3 font-medium">{row.mon}</td>
                    <td className="border border-slate-200 p-3 font-medium">{row.tue}</td>
                    <td className="border border-slate-200 p-3 font-medium">{row.wed}</td>
                    <td className="border border-slate-200 p-3 font-medium">{row.thu}</td>
                    <td className="border border-slate-200 p-3 font-medium">{row.fri}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
