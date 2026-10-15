'use client';

import React, { useEffect, useState } from 'react';
import { useLanguage } from '@/context/LanguageContext';
import { api } from '@/lib/api';
import { SchoolClass, Subject } from '@/lib/types';
import { BookOpen, Users, Clock, Calendar } from 'lucide-react';

export default function AcademicsView() {
  const { t, locale } = useLanguage();
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [selectedClass, setSelectedClass] = useState<number>(1);
  const [activeTab, setActiveTab] = useState<'classes' | 'timetable'>('classes');

  const subjects: Subject[] = [
    { id: 1, code: 'KHM10', khmerName: 'អក្សរសាស្ត្រខ្មែរ', englishName: 'Khmer Literature', creditHours: 4, isActive: true },
    { id: 2, code: 'MATH10', khmerName: 'គណិតវិទ្យា', englishName: 'Mathematics', creditHours: 5, isActive: true },
    { id: 3, code: 'PHY10', khmerName: 'រូបវិទ្យា', englishName: 'Physics', creditHours: 3, isActive: true },
    { id: 4, code: 'CHEM10', khmerName: 'គីមីវិទ្យា', englishName: 'Chemistry', creditHours: 3, isActive: true },
    { id: 5, code: 'BIO10', khmerName: 'ជីវវិទ្យា', englishName: 'Biology', creditHours: 3, isActive: true },
    { id: 6, code: 'ENG10', khmerName: 'ភាសាអង់គ្លេស', englishName: 'English', creditHours: 4, isActive: true },
    { id: 7, code: 'HIST10', khmerName: 'ប្រវត្តិវិទ្យា', englishName: 'History', creditHours: 2, isActive: true },
  ];

  const timetableSchedule = [
    { time: '07:30 - 08:30', mon: 'គណិតវិទ្យា', tue: 'អក្សរសាស្ត្រខ្មែរ', wed: 'រូបវិទ្យា', thu: 'គណិតវិទ្យា', fri: 'ភាសាអង់គ្លេស' },
    { time: '08:35 - 09:35', mon: 'គណិតវិទ្យា', tue: 'អក្សរសាស្ត្រខ្មែរ', wed: 'រូបវិទ្យា', thu: 'គីមីវិទ្យា', fri: 'ភាសាអង់គ្លេស' },
    { time: '09:35 - 10:00', mon: 'សម្រាក (Break)', tue: 'សម្រាក (Break)', wed: 'សម្រាក (Break)', thu: 'សម្រាក (Break)', fri: 'សម្រាក (Break)' },
    { time: '10:00 - 11:00', mon: 'ភាសាអង់គ្លេស', tue: 'ជីវវិទ្យា', wed: 'គីមីវិទ្យា', thu: 'ប្រវត្តិវិទ្យា', fri: 'គណិតវិទ្យា' },
    { time: '11:05 - 12:00', mon: 'ប្រវត្តិវិទ្យា', tue: 'ជីវវិទ្យា', wed: 'អក្សរសាស្ត្រខ្មែរ', thu: 'អក្សរសាស្ត្រខ្មែរ', fri: 'រូបវិទ្យា' },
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

  return (
    <div className="space-y-6">
      {/* Tab Switcher */}
      <div className="flex border-b border-slate-200">
        <button
          onClick={() => setActiveTab('classes')}
          className={`pb-3 px-6 text-sm font-bold border-b-2 transition-colors ${
            activeTab === 'classes'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          {t.classesAndSections}
        </button>
        <button
          onClick={() => setActiveTab('timetable')}
          className={`pb-3 px-6 text-sm font-bold border-b-2 transition-colors ${
            activeTab === 'timetable'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          {t.timetable}
        </button>
      </div>

      {activeTab === 'classes' ? (
        <div className="space-y-6">
          {/* Class Cards */}
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {classes.map((cls) => (
              <div
                key={cls.id}
                className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm hover:border-blue-300 transition-all"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-blue-600 bg-blue-50 px-2.5 py-1 rounded-lg">
                    {cls.roomNumber ? `Room ${cls.roomNumber}` : 'Room TBA'}
                  </span>
                  <span className="text-xs font-medium text-slate-400">
                    {cls.academicYearName}
                  </span>
                </div>

                <div className="mt-4">
                  <h3 className="text-2xl font-black text-slate-900">{cls.name}</h3>
                  <p className="text-xs font-medium text-slate-500 mt-0.5">{cls.gradeLevel}</p>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 space-y-2 text-xs">
                  <div className="flex justify-between">
                    <span className="text-slate-500">{t.homeroomTeacher}:</span>
                    <span className="font-semibold text-slate-800">{cls.homeroomTeacherName || '—'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">{t.enrolled}:</span>
                    <span className="font-bold text-slate-900">{cls.enrolledStudentCount} / {cls.capacity}</span>
                  </div>
                </div>

                {/* Progress bar */}
                <div className="mt-3 h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                  <div
                    style={{ width: `${(cls.enrolledStudentCount / cls.capacity) * 100}%` }}
                    className="h-full rounded-full bg-blue-600"
                  />
                </div>
              </div>
            ))}
          </div>

          {/* Subjects Table */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm">
            <h3 className="text-base font-bold text-slate-900 mb-4">{t.subjects}</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm text-slate-600">
                <thead className="border-b border-slate-100 bg-slate-50/75 text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  <tr>
                    <th className="px-4 py-3">Code</th>
                    <th className="px-4 py-3">{t.khmerName}</th>
                    <th className="px-4 py-3">{t.englishName}</th>
                    <th className="px-4 py-3">{t.creditHours}</th>
                    <th className="px-4 py-3">{t.status}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {subjects.map((sub) => (
                    <tr key={sub.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-mono font-bold text-blue-600 text-xs">{sub.code}</td>
                      <td className="px-4 py-3 font-semibold text-slate-900">{sub.khmerName}</td>
                      <td className="px-4 py-3 text-slate-600">{sub.englishName}</td>
                      <td className="px-4 py-3 font-medium text-slate-700">{sub.creditHours} hrs/week</td>
                      <td className="px-4 py-3">
                        <span className="inline-flex rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700">
                          Active
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        /* Timetable View */
        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h3 className="text-base font-bold text-slate-900">កាលវិភាគបង្រៀនប្រចាំសប្តាហ៍ (Weekly Class Schedule)</h3>
              <p className="text-xs text-slate-500">ថ្នាក់ទី ១០A • បន្ទប់ A-201 • គ្រូបន្ទុកថ្នាក់៖ សុខ សំណាង</p>
            </div>

            <div className="flex gap-2">
              {classes.map((cls) => (
                <button
                  key={cls.id}
                  onClick={() => setSelectedClass(cls.id)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-all ${
                    selectedClass === cls.id
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {cls.name}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-center text-xs">
              <thead>
                <tr className="bg-slate-900 text-white font-bold">
                  <th className="border border-slate-700 p-3 w-28">ម៉ោង (Time)</th>
                  <th className="border border-slate-700 p-3">ចន្ទ (Monday)</th>
                  <th className="border border-slate-700 p-3">អង្គារ (Tuesday)</th>
                  <th className="border border-slate-700 p-3">ពុធ (Wednesday)</th>
                  <th className="border border-slate-700 p-3">ព្រហស្បតិ៍ (Thursday)</th>
                  <th className="border border-slate-700 p-3">សុក្រ (Friday)</th>
                </tr>
              </thead>
              <tbody>
                {timetableSchedule.map((row, idx) => (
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
