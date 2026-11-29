'use client';

import React, { useEffect, useState } from 'react';
import { useLanguage } from '@/context/LanguageContext';
import { api } from '@/lib/api';
import { SchoolClass, Subject, Teacher, AcademicYear, TimetableSlot } from '@/lib/types';
import { BookOpen, Users, Clock, GraduationCap, Plus, X, Search, CheckCircle2, AlertCircle } from 'lucide-react';

function classifySubject(subj: Subject): { category: 'Science' | 'Social' | 'Junior' | 'Language' | 'General'; label: string } {
  const code = (subj.code || '').toUpperCase();
  if (code.endsWith('07') || code.endsWith('08') || code.endsWith('09') || code.includes('79')) {
    return { category: 'Junior', label: 'អនុវិទ្យាល័យ (Lower Secondary 7-9)' };
  }
  if (['MATH12', 'PHYS12', 'CHEM12', 'BIO12'].some(p => code.startsWith(p))) {
    return { category: 'Science', label: 'ថ្នាក់ទី១២ វិទ្យាសាស្ត្រ (Science Track)' };
  }
  if (['KHM12', 'HIST12', 'GEO12', 'CIV12', 'ES12'].some(p => code.startsWith(p))) {
    return { category: 'Social', label: 'ថ្នាក់ទី១២ សង្គម (Social Science)' };
  }
  if (code.startsWith('ENG') || code.startsWith('FR')) {
    return { category: 'Language', label: 'ភាសាបរទេស (Foreign Languages)' };
  }
  return { category: 'General', label: 'ចំណេះដឹងទូទៅ & បច្ចេកវិទ្យា' };
}

const DAY_NAMES = [
  { dayOfWeek: 1, km: 'ចន្ទ (Mon)' },
  { dayOfWeek: 2, km: 'អង្គារ (Tue)' },
  { dayOfWeek: 3, km: 'ពុធ (Wed)' },
  { dayOfWeek: 4, km: 'ព្រហស្បតិ៍ (Thu)' },
  { dayOfWeek: 5, km: 'សុក្រ (Fri)' },
  { dayOfWeek: 6, km: 'សៅរ៍ (Sat)' }
];

export default function AcademicsView() {
  const { locale } = useLanguage();
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [years, setYears] = useState<AcademicYear[]>([]);
  const [timetableSlots, setTimetableSlots] = useState<TimetableSlot[]>([]);
  const [loading, setLoading] = useState(true);

  const [selectedCategory, setSelectedCategory] = useState<'All' | 'Science' | 'Social' | 'Junior' | 'Language' | 'General'>('All');
  const [courseSearch, setCourseSearch] = useState('');
  const [selectedClassId, setSelectedClassId] = useState<number>(0);
  const [activeTab, setActiveTab] = useState<'courses' | 'cohorts' | 'timetable'>('courses');

  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Add Subject modal
  const [showAddSubject, setShowAddSubject] = useState(false);
  const [subjectForm, setSubjectForm] = useState({ code: '', khmerName: '', englishName: '', creditHours: 4 });

  // Add Class modal
  const [showAddClass, setShowAddClass] = useState(false);
  const [classForm, setClassForm] = useState({ name: '', gradeLevel: 'ថ្នាក់ទី១២ វិទ្យាសាស្ត្រ (Grade 12 Science)', roomNumber: '', capacity: 45, homeroomTeacherId: 0 });

  // Add Timetable slot modal
  const [showAddSlot, setShowAddSlot] = useState(false);
  const [slotForm, setSlotForm] = useState({ subjectId: 0, teacherId: 0, dayOfWeek: 1, startTime: '07:00', endTime: '08:40', room: '' });

  const loadAll = async () => {
    setLoading(true);
    const [subjRes, clsRes, teachRes, yrsRes] = await Promise.all([
      api.getSubjects(),
      api.getClasses(),
      api.getTeachers(),
      api.getAcademicYears()
    ]);

    if (subjRes.success && subjRes.data) setSubjects(subjRes.data);
    if (teachRes.success && teachRes.data) setTeachers(teachRes.data);
    if (yrsRes.success && yrsRes.data) setYears(yrsRes.data);
    if (clsRes.success && clsRes.data) {
      setClasses(clsRes.data);
      if (clsRes.data.length > 0 && selectedClassId === 0) {
        setSelectedClassId(clsRes.data[0].id);
      }
    }
    setLoading(false);
  };

  useEffect(() => {
    loadAll();
  }, []);

  useEffect(() => {
    async function loadTimetable() {
      if (!selectedClassId) return;
      const res = await api.getTimetable(selectedClassId);
      if (res.success && res.data) {
        setTimetableSlots(res.data);
      }
    }
    loadTimetable();
  }, [selectedClassId]);

  const showToast = (type: 'success' | 'error', text: string) => {
    setFeedback({ type, text });
    setTimeout(() => setFeedback(null), 4000);
  };

  const handleCreateSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subjectForm.code.trim() || !subjectForm.khmerName.trim()) return;
    const res = await api.createSubject(subjectForm);
    if (res.success) {
      setShowAddSubject(false);
      setSubjectForm({ code: '', khmerName: '', englishName: '', creditHours: 4 });
      await loadAll();
      showToast('success', locale === 'km' ? 'បានរក្សាទុកមុខវិជ្ជាថ្មីចូល Database!' : 'Subject saved to database!');
    } else {
      showToast('error', res.error?.message || 'Failed to save subject');
    }
  };

  const handleCreateClass = async (e: React.FormEvent) => {
    e.preventDefault();
    const activeYear = years.find(y => y.isActive) || years[0];
    if (!classForm.name.trim() || !activeYear) return;
    const res = await api.createClass({
      name: classForm.name,
      gradeLevel: classForm.gradeLevel,
      academicYearId: activeYear.id,
      homeroomTeacherId: classForm.homeroomTeacherId || undefined,
      roomNumber: classForm.roomNumber || undefined,
      capacity: classForm.capacity
    });
    if (res.success) {
      setShowAddClass(false);
      setClassForm({ name: '', gradeLevel: 'ថ្នាក់ទី១២ វិទ្យាសាស្ត្រ (Grade 12 Science)', roomNumber: '', capacity: 45, homeroomTeacherId: 0 });
      await loadAll();
      showToast('success', locale === 'km' ? 'បានបង្កើតថ្នាក់រៀនថ្មីចូល Database!' : 'Class saved to database!');
    } else {
      showToast('error', res.error?.message || 'Failed to save class');
    }
  };

  const handleCreateSlot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedClassId || !slotForm.subjectId || !slotForm.teacherId) return;
    const res = await api.createTimetableSlot({
      classId: selectedClassId,
      subjectId: slotForm.subjectId,
      teacherId: slotForm.teacherId,
      dayOfWeek: slotForm.dayOfWeek,
      startTime: slotForm.startTime,
      endTime: slotForm.endTime,
      room: slotForm.room || undefined
    });
    if (res.success) {
      setShowAddSlot(false);
      const tRes = await api.getTimetable(selectedClassId);
      if (tRes.success && tRes.data) setTimetableSlots(tRes.data);
      showToast('success', locale === 'km' ? 'បានរក្សាទុកកាលវិភាគចូល Database!' : 'Timetable slot saved!');
    } else {
      showToast('error', res.error?.message || 'Failed to save timetable slot');
    }
  };

  const filteredSubjects = subjects.filter(c => {
    const clsInfo = classifySubject(c);
    const matchesCategory = selectedCategory === 'All' || clsInfo.category === selectedCategory;
    const matchesQuery =
      c.code.toLowerCase().includes(courseSearch.toLowerCase()) ||
      c.khmerName.toLowerCase().includes(courseSearch.toLowerCase()) ||
      (c.englishName || '').toLowerCase().includes(courseSearch.toLowerCase()) ||
      (c.teacherName || '').toLowerCase().includes(courseSearch.toLowerCase());
    return matchesCategory && matchesQuery;
  });

  const activeClassObj = classes.find(c => c.id === selectedClassId);

  return (
    <div className="space-y-6">
      {/* Navigation Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200">
        <div className="flex">
          <button
            onClick={() => setActiveTab('courses')}
            className={`pb-3 px-6 text-xs sm:text-sm font-bold border-b-2 transition-all ${
              activeTab === 'courses'
                ? 'border-blue-600 text-blue-600'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            {locale === 'km' ? 'មុខវិជ្ជាចំណេះទូទៅ & កម្មវិធីសិក្សា' : 'Subjects & Curriculum'}
          </button>
          <button
            onClick={() => setActiveTab('cohorts')}
            className={`pb-3 px-6 text-xs sm:text-sm font-bold border-b-2 transition-all ${
              activeTab === 'cohorts'
                ? 'border-blue-600 text-blue-600'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            {locale === 'km' ? 'ថ្នាក់រៀន & បន្ទប់សិក្សា (ទី៧-១២)' : 'Classes & Rooms (Grades 7-12)'}
          </button>
          <button
            onClick={() => setActiveTab('timetable')}
            className={`pb-3 px-6 text-xs sm:text-sm font-bold border-b-2 transition-all ${
              activeTab === 'timetable'
                ? 'border-blue-600 text-blue-600'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            {locale === 'km' ? 'កាលវិភាគបង្រៀនប្រចាំសប្តាហ៍' : 'Weekly Class Timetable'}
          </button>
        </div>

        <div className="flex gap-2 pb-2">
          {activeTab === 'courses' && (
            <button
              onClick={() => setShowAddSubject(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-blue-700"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{locale === 'km' ? 'បន្ថែមមុខវិជ្ជា' : 'Add Subject'}</span>
            </button>
          )}
          {activeTab === 'cohorts' && (
            <button
              onClick={() => setShowAddClass(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-blue-700"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{locale === 'km' ? 'បន្ថែមថ្នាក់រៀន' : 'Add Class'}</span>
            </button>
          )}
          {activeTab === 'timetable' && (
            <button
              onClick={() => {
                setSlotForm({
                  subjectId: subjects[0]?.id || 0,
                  teacherId: teachers[0]?.id || 0,
                  dayOfWeek: 1,
                  startTime: '07:00',
                  endTime: '08:40',
                  room: activeClassObj?.roomNumber || ''
                });
                setShowAddSlot(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-blue-700"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{locale === 'km' ? 'បន្ថែមម៉ោងសិក្សា' : 'Add Slot'}</span>
            </button>
          )}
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

      {loading ? (
        <div className="py-12 text-center text-sm text-slate-400">Loading academic data from database...</div>
      ) : activeTab === 'courses' ? (
        /* SUBJECTS CURRICULUM BROWSER (LIVE DB) */
        <div className="space-y-6">
          <div className="flex flex-col gap-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold text-slate-400 mr-2 uppercase tracking-wider">
                {locale === 'km' ? 'ផ្នែកសិក្សា៖' : 'Track / Category:'}
              </span>
              <button
                onClick={() => setSelectedCategory('All')}
                className={`rounded-xl px-3.5 py-1.5 text-xs font-bold transition-all ${
                  selectedCategory === 'All' ? 'bg-blue-600 text-white shadow-md' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {locale === 'km' ? `មុខវិជ្ជាទាំងអស់ (${subjects.length})` : `All Subjects (${subjects.length})`}
              </button>
              <button
                onClick={() => setSelectedCategory('Junior')}
                className={`rounded-xl px-3.5 py-1.5 text-xs font-bold transition-all ${
                  selectedCategory === 'Junior' ? 'bg-blue-600 text-white shadow-md' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                🏫 {locale === 'km' ? 'អនុវិទ្យាល័យ (ថ្នាក់ទី ៧-៩)' : 'Lower Secondary (7-9)'}
              </button>
              <button
                onClick={() => setSelectedCategory('Science')}
                className={`rounded-xl px-3.5 py-1.5 text-xs font-bold transition-all ${
                  selectedCategory === 'Science' ? 'bg-blue-600 text-white shadow-md' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                🔬 {locale === 'km' ? 'ថ្នាក់ទី១២ វិទ្យាសាស្ត្រ' : 'Grade 12 Science'}
              </button>
              <button
                onClick={() => setSelectedCategory('Social')}
                className={`rounded-xl px-3.5 py-1.5 text-xs font-bold transition-all ${
                  selectedCategory === 'Social' ? 'bg-blue-600 text-white shadow-md' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                📚 {locale === 'km' ? 'ថ្នាក់ទី១២ សង្គម' : 'Grade 12 Social'}
              </button>
              <button
                onClick={() => setSelectedCategory('Language')}
                className={`rounded-xl px-3.5 py-1.5 text-xs font-bold transition-all ${
                  selectedCategory === 'Language' ? 'bg-blue-600 text-white shadow-md' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                🌐 {locale === 'km' ? 'ភាសាបរទេស' : 'Languages'}
              </button>
              <button
                onClick={() => setSelectedCategory('General')}
                className={`rounded-xl px-3.5 py-1.5 text-xs font-bold transition-all ${
                  selectedCategory === 'General' ? 'bg-blue-600 text-white shadow-md' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                💻 {locale === 'km' ? 'ពត៌មានវិទ្យា & ទូទៅ' : 'ICT & General'}
              </button>
            </div>

            <div className="relative max-w-md">
              <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder={locale === 'km' ? 'ស្វែងរកមុខវិជ្ជា, កូដ, ឬគ្រូបង្រៀន...' : 'Search subjects, codes, or teachers...'}
                value={courseSearch}
                onChange={(e) => setCourseSearch(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-10 pr-4 text-xs font-medium text-slate-800 placeholder-slate-400 focus:border-blue-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredSubjects.map((c) => {
              const info = classifySubject(c);
              return (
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
                        {c.creditHours} {locale === 'km' ? 'ម៉ោង/សប្តាហ៍' : 'Hrs/Week'}
                      </span>
                    </div>

                    <div className="mt-4">
                      <h4 className="text-base font-bold text-slate-900 leading-snug">{c.khmerName}</h4>
                      <p className="text-xs text-slate-500 font-medium mt-1">{c.englishName || '—'}</p>
                    </div>

                    <div className="mt-4 rounded-xl bg-slate-50 p-3 border border-slate-100 space-y-2 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="text-slate-400 font-medium">{locale === 'km' ? 'គ្រូទទួលបន្ទុក៖' : 'Teacher:'}</span>
                        <span className="font-bold text-slate-800 text-right">{c.teacherName || 'គណៈគ្រូបច្ចេកទេស'}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-slate-400 font-medium">{locale === 'km' ? 'ស្ថានភាព៖' : 'Status:'}</span>
                        <span className="font-bold text-emerald-600">{c.isActive ? 'Active in Database' : 'Inactive'}</span>
                      </div>
                    </div>
                  </div>

                  <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs font-semibold">
                    <span className="text-slate-400">{info.label}</span>
                    <span className="text-blue-600">{c.enrolledCount ?? 0} {locale === 'km' ? 'សិស្សរៀន' : 'Enrolled'}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : activeTab === 'cohorts' ? (
        /* CLASSES AND ROOMS (LIVE DB) */
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {classes.map((cls) => (
            <div
              key={cls.id}
              className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm hover:border-blue-300 transition-all"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-blue-600 bg-blue-50 px-2.5 py-1 rounded-lg">
                  {cls.roomNumber || 'បន្ទប់ TBA'}
                </span>
                <span className="text-xs font-medium text-slate-400">
                  ឆ្នាំសិក្សា {cls.academicYearName}
                </span>
              </div>

              <div className="mt-4">
                <h3 className="text-2xl font-black text-slate-900">{cls.name}</h3>
                <p className="text-xs font-semibold text-slate-500 mt-0.5">{cls.gradeLevel}</p>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-500">{locale === 'km' ? 'គ្រូបន្ទុកថ្នាក់៖' : 'Homeroom Teacher:'}</span>
                  <span className="font-bold text-slate-800">{cls.homeroomTeacherName || '—'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">{locale === 'km' ? 'ចំនួនសិស្សក្នុងថ្នាក់៖' : 'Enrolled Students:'}</span>
                  <span className="font-bold text-slate-900">{cls.enrolledStudentCount} / {cls.capacity}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        /* WEEKLY TIMETABLE (LIVE DB) */
        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                {locale === 'km' ? 'កាលវិភាគបង្រៀនប្រចាំសប្តាហ៍ (ថ្នាក់ទី ៧ ដល់ ទី១២)' : 'Weekly Timetable (Grades 7-12)'}
              </h3>
              <p className="text-xs text-slate-500">
                {activeClassObj?.name} • {activeClassObj?.gradeLevel}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {classes.map((cls) => (
                <button
                  key={cls.id}
                  onClick={() => setSelectedClassId(cls.id)}
                  className={`rounded-xl px-3 py-1.5 text-xs font-bold transition-all ${
                    selectedClassId === cls.id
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
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="bg-slate-900 text-white font-bold">
                  <th className="border border-slate-700 p-3">ថ្ងៃសិក្សា (Day)</th>
                  <th className="border border-slate-700 p-3">ម៉ោងសិក្សា (Time)</th>
                  <th className="border border-slate-700 p-3">មុខវិជ្ជា (Subject)</th>
                  <th className="border border-slate-700 p-3">គ្រូបង្រៀន (Teacher)</th>
                  <th className="border border-slate-700 p-3">បន្ទប់ (Room)</th>
                </tr>
              </thead>
              <tbody>
                {timetableSlots.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="border border-slate-200 p-8 text-center text-slate-400">
                      មិនទាន់មានកាលវិភាគសម្រាប់ថ្នាក់នេះទេ (ចុច "បន្ថែមម៉ោងសិក្សា" ខាងលើ)
                    </td>
                  </tr>
                ) : (
                  timetableSlots.map((slot) => {
                    const dayObj = DAY_NAMES.find(d => d.dayOfWeek === Number(slot.dayOfWeek));
                    return (
                      <tr key={slot.id} className="hover:bg-slate-50">
                        <td className="border border-slate-200 p-3 font-bold text-blue-700">{dayObj?.km || slot.dayName}</td>
                        <td className="border border-slate-200 p-3 font-mono font-bold text-slate-700">{slot.startTime} - {slot.endTime}</td>
                        <td className="border border-slate-200 p-3 font-bold text-slate-900">{slot.subjectName}</td>
                        <td className="border border-slate-200 p-3 text-slate-700">{slot.teacherName}</td>
                        <td className="border border-slate-200 p-3 font-semibold text-blue-600">{slot.room || '—'}</td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ADD SUBJECT MODAL */}
      {showAddSubject && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-bold text-slate-900">{locale === 'km' ? 'បន្ថែមមុខវិជ្ជាថ្មី' : 'Add Subject'}</h3>
              <button onClick={() => setShowAddSubject(false)} className="text-slate-400 hover:text-slate-600"><X className="h-5 w-5" /></button>
            </div>
            <form onSubmit={handleCreateSubject} className="mt-4 space-y-3 text-xs">
              <div>
                <label className="font-bold text-slate-600 block mb-1">កូដមុខវិជ្ជា (Code) *</label>
                <input required placeholder="e.g. PHY11 or KHM08" value={subjectForm.code} onChange={e => setSubjectForm({ ...subjectForm, code: e.target.value })} className="w-full rounded-lg border border-slate-200 px-3 py-2" />
              </div>
              <div>
                <label className="font-bold text-slate-600 block mb-1">ឈ្មោះមុខវិជ្ជាខ្មែរ *</label>
                <input required placeholder="ឧ. រូបវិទ្យា (ថ្នាក់ទី១១)" value={subjectForm.khmerName} onChange={e => setSubjectForm({ ...subjectForm, khmerName: e.target.value })} className="w-full rounded-lg border border-slate-200 px-3 py-2" />
              </div>
              <div>
                <label className="font-bold text-slate-600 block mb-1">English Name</label>
                <input placeholder="e.g. Physics Grade 11" value={subjectForm.englishName} onChange={e => setSubjectForm({ ...subjectForm, englishName: e.target.value })} className="w-full rounded-lg border border-slate-200 px-3 py-2" />
              </div>
              <div>
                <label className="font-bold text-slate-600 block mb-1">ម៉ោងសិក្សា/សប្តាហ៍ (Hours/Week)</label>
                <input type="number" min={1} max={12} value={subjectForm.creditHours} onChange={e => setSubjectForm({ ...subjectForm, creditHours: Number(e.target.value) })} className="w-full rounded-lg border border-slate-200 px-3 py-2" />
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button type="button" onClick={() => setShowAddSubject(false)} className="px-4 py-2 rounded-lg border border-slate-200 font-semibold">Cancel</button>
                <button type="submit" className="px-4 py-2 rounded-lg bg-blue-600 text-white font-bold">Save to DB</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ADD CLASS MODAL */}
      {showAddClass && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-bold text-slate-900">{locale === 'km' ? 'បន្ថែមថ្នាក់រៀនថ្មី' : 'Add New Class'}</h3>
              <button onClick={() => setShowAddClass(false)} className="text-slate-400 hover:text-slate-600"><X className="h-5 w-5" /></button>
            </div>
            <form onSubmit={handleCreateClass} className="mt-4 space-y-3 text-xs">
              <div>
                <label className="font-bold text-slate-600 block mb-1">ឈ្មោះថ្នាក់ (Class Code) *</label>
                <input required placeholder="e.g. 12Sc-B or 7B" value={classForm.name} onChange={e => setClassForm({ ...classForm, name: e.target.value })} className="w-full rounded-lg border border-slate-200 px-3 py-2" />
              </div>
              <div>
                <label className="font-bold text-slate-600 block mb-1">កម្រិតថ្នាក់ (Grade Level) *</label>
                <select value={classForm.gradeLevel} onChange={e => setClassForm({ ...classForm, gradeLevel: e.target.value })} className="w-full rounded-lg border border-slate-200 px-3 py-2">
                  <option value="ថ្នាក់ទី៧ (Grade 7 - Lower Secondary)">ថ្នាក់ទី៧ (អនុវិទ្យាល័យ)</option>
                  <option value="ថ្នាក់ទី៨ (Grade 8 - Lower Secondary)">ថ្នាក់ទី៨ (អនុវិទ្យាល័យ)</option>
                  <option value="ថ្នាក់ទី៩ (Grade 9 - Lower Secondary Diploma)">ថ្នាក់ទី៩ (ត្រៀមឌីប្លូម)</option>
                  <option value="ថ្នាក់ទី១០ (Grade 10 - Upper Secondary Foundation)">ថ្នាក់ទី១០ (មូលដ្ឋានទូទៅ)</option>
                  <option value="ថ្នាក់ទី១១ វិទ្យាសាស្ត្រ (Grade 11 Science)">ថ្នាក់ទី១១ វិទ្យាសាស្ត្រ</option>
                  <option value="ថ្នាក់ទី១១ សង្គម (Grade 11 Social Science)">ថ្នាក់ទី១១ សង្គម</option>
                  <option value="ថ្នាក់ទី១២ វិទ្យាសាស្ត្រ (Grade 12 Science - BACII)">ថ្នាក់ទី១២ វិទ្យាសាស្ត្រ (បាក់ឌុប)</option>
                  <option value="ថ្នាក់ទី១២ សង្គម (Grade 12 Social Science - BACII)">ថ្នាក់ទី១២ សង្គម (បាក់ឌុប)</option>
                </select>
              </div>
              <div>
                <label className="font-bold text-slate-600 block mb-1">បន្ទប់ (Room)</label>
                <input placeholder="e.g. អគារ A-305" value={classForm.roomNumber} onChange={e => setClassForm({ ...classForm, roomNumber: e.target.value })} className="w-full rounded-lg border border-slate-200 px-3 py-2" />
              </div>
              <div>
                <label className="font-bold text-slate-600 block mb-1">គ្រូបន្ទុកថ្នាក់ (Homeroom Teacher)</label>
                <select value={classForm.homeroomTeacherId} onChange={e => setClassForm({ ...classForm, homeroomTeacherId: Number(e.target.value) })} className="w-full rounded-lg border border-slate-200 px-3 py-2">
                  <option value={0}>-- មិនទាន់ជ្រើស --</option>
                  {teachers.map(tc => <option key={tc.id} value={tc.id}>{tc.khmerName}</option>)}
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button type="button" onClick={() => setShowAddClass(false)} className="px-4 py-2 rounded-lg border border-slate-200 font-semibold">Cancel</button>
                <button type="submit" className="px-4 py-2 rounded-lg bg-blue-600 text-white font-bold">Save to DB</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ADD TIMETABLE SLOT MODAL */}
      {showAddSlot && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-bold text-slate-900">បន្ថែមម៉ោងសិក្សា ({activeClassObj?.name})</h3>
              <button onClick={() => setShowAddSlot(false)} className="text-slate-400 hover:text-slate-600"><X className="h-5 w-5" /></button>
            </div>
            <form onSubmit={handleCreateSlot} className="mt-4 space-y-3 text-xs">
              <div>
                <label className="font-bold text-slate-600 block mb-1">ថ្ងៃសិក្សា (Day)</label>
                <select value={slotForm.dayOfWeek} onChange={e => setSlotForm({ ...slotForm, dayOfWeek: Number(e.target.value) })} className="w-full rounded-lg border border-slate-200 px-3 py-2">
                  {DAY_NAMES.map(d => <option key={d.dayOfWeek} value={d.dayOfWeek}>{d.km}</option>)}
                </select>
              </div>
              <div>
                <label className="font-bold text-slate-600 block mb-1">មុខវិជ្ជា (Subject)</label>
                <select value={slotForm.subjectId} onChange={e => setSlotForm({ ...slotForm, subjectId: Number(e.target.value) })} className="w-full rounded-lg border border-slate-200 px-3 py-2">
                  {subjects.map(s => <option key={s.id} value={s.id}>{s.code} - {s.khmerName}</option>)}
                </select>
              </div>
              <div>
                <label className="font-bold text-slate-600 block mb-1">គ្រូបង្រៀន (Teacher)</label>
                <select value={slotForm.teacherId} onChange={e => setSlotForm({ ...slotForm, teacherId: Number(e.target.value) })} className="w-full rounded-lg border border-slate-200 px-3 py-2">
                  {teachers.map(tc => <option key={tc.id} value={tc.id}>{tc.khmerName}</option>)}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-600 block mb-1">ចាប់ផ្តើម (Start)</label>
                  <input value={slotForm.startTime} onChange={e => setSlotForm({ ...slotForm, startTime: e.target.value })} className="w-full rounded-lg border border-slate-200 px-3 py-2" />
                </div>
                <div>
                  <label className="font-bold text-slate-600 block mb-1">បញ្ចប់ (End)</label>
                  <input value={slotForm.endTime} onChange={e => setSlotForm({ ...slotForm, endTime: e.target.value })} className="w-full rounded-lg border border-slate-200 px-3 py-2" />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button type="button" onClick={() => setShowAddSlot(false)} className="px-4 py-2 rounded-lg border border-slate-200 font-semibold">Cancel</button>
                <button type="submit" className="px-4 py-2 rounded-lg bg-blue-600 text-white font-bold">Save to DB</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
