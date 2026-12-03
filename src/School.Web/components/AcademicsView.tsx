'use client';

import React, { useEffect, useState } from 'react';
import { useLanguage } from '@/context/LanguageContext';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/lib/api';
import { usePersistedTab } from '@/lib/usePersistedTab';
import { SchoolClass, Subject, Teacher, AcademicYear, TimetableSlot } from '@/lib/types';

const ACADEMICS_TABS = ['cohorts', 'courses', 'timetable'] as const;
import {
  BookOpen, Users, Clock, GraduationCap, Plus, X, Search,
  CheckCircle2, AlertCircle, Sparkles, RefreshCw, Trash2, Printer,
  Edit2, CalendarDays
} from 'lucide-react';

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
  return { category: 'General', label: 'ព័ត៌មានវិទ្យា អប់រំកាយ & បំណិន' };
}

const DAY_NAMES = [
  { dayOfWeek: 1, km: 'ច័ន្ទ (Mon)', shortKm: 'ច័ន្ទ' },
  { dayOfWeek: 2, km: 'អង្គារ (Tue)', shortKm: 'អង្គារ' },
  { dayOfWeek: 3, km: 'ពុធ (Wed)', shortKm: 'ពុធ' },
  { dayOfWeek: 4, km: 'ព្រហស្បតិ៍ (Thu)', shortKm: 'ព្រហស្បតិ៍' },
  { dayOfWeek: 5, km: 'សុក្រ (Fri)', shortKm: 'សុក្រ' },
  { dayOfWeek: 6, km: 'សៅរ៍ (Sat)', shortKm: 'សៅរ៍' }
];

const MOEYS_BELL_SCHEDULE = [
  { start: '07:00', end: '07:50', labelKm: 'ម៉ោងទី១ (ព្រឹក)', session: 'AM' },
  { start: '08:00', end: '08:50', labelKm: 'ម៉ោងទី២ (ព្រឹក)', session: 'AM' },
  { start: '08:50', end: '09:05', labelKm: 'សម្រាក ១៥ នាទី (Recess)', session: 'BREAK' },
  { start: '09:05', end: '09:55', labelKm: 'ម៉ោងទី៣ (ព្រឹក)', session: 'AM' },
  { start: '10:05', end: '10:55', labelKm: 'ម៉ោងទី៤ (ព្រឹក)', session: 'AM' },
  { start: '11:00', end: '14:00', labelKm: 'សម្រាកថ្ងៃត្រង់ (Lunch Break)', session: 'BREAK' },
  { start: '14:00', end: '14:50', labelKm: 'ម៉ោងទី៥ (រសៀល)', session: 'PM' },
  { start: '15:00', end: '15:50', labelKm: 'ម៉ោងទី៦ (រសៀល)', session: 'PM' }
];

function classSortRank(name: string): number {
  const m = name.match(/\d+/);
  const grade = m ? parseInt(m[0], 10) : 99;
  const sub = name.includes('Soc') ? 1 : 0;
  return grade * 10 + sub;
}

export default function AcademicsView() {
  const { locale } = useLanguage();
  const { hasRole } = useAuth();
  const canManageClasses = hasRole('SuperAdmin', 'SchoolAdmin', 'Principal');

  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [years, setYears] = useState<AcademicYear[]>([]);
  const [timetableSlots, setTimetableSlots] = useState<TimetableSlot[]>([]);
  const [loading, setLoading] = useState(true);

  const [selectedCategory, setSelectedCategory] = useState<'All' | 'Science' | 'Social' | 'Junior' | 'Language' | 'General'>('All');
  const [courseSearch, setCourseSearch] = useState('');
  const [classFilter, setClassFilter] = useState<'ALL' | 'LOWER' | 'UPPER'>('ALL');
  const [selectedClassId, setSelectedClassId] = useState<number>(0);
  const [activeTab, setActiveTab] = usePersistedTab('sms_subtab_academics', ACADEMICS_TABS, 'cohorts');

  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Add Subject modal
  const [showAddSubject, setShowAddSubject] = useState(false);
  const [subjectForm, setSubjectForm] = useState({ code: '', khmerName: '', englishName: '', creditHours: 4 });

  // Add / Edit Class modal
  const [showAddClass, setShowAddClass] = useState(false);
  const [editingClass, setEditingClass] = useState<SchoolClass | null>(null);
  const [savingClass, setSavingClass] = useState(false);
  const [autoGenerateOnCreate, setAutoGenerateOnCreate] = useState(true);
  const [customGradeLevel, setCustomGradeLevel] = useState('');
  const [classForm, setClassForm] = useState({
    name: '',
    gradeLevel: 'ថ្នាក់ទី១២ វិទ្យាសាស្ត្រ (Grade 12 Science - BACII)',
    academicYearId: 0,
    roomNumber: '',
    capacity: 45,
    homeroomTeacherId: 0
  });

  // Add / Edit Timetable slot modal
  const [showAddSlot, setShowAddSlot] = useState(false);
  const [editingSlot, setEditingSlot] = useState<TimetableSlot | null>(null);
  const [savingSlot, setSavingSlot] = useState(false);
  const [slotForm, setSlotForm] = useState({ subjectId: 0, teacherId: 0, dayOfWeek: 1, startTime: '07:00', endTime: '07:50', room: '' });
  const [generating, setGenerating] = useState(false);

  const applyAcademicData = (
    subjRes?: { success: boolean; data?: Subject[] } | null,
    clsRes?: { success: boolean; data?: SchoolClass[] } | null,
    teachRes?: { success: boolean; data?: Teacher[] } | null,
    yrsRes?: { success: boolean; data?: AcademicYear[] } | null
  ) => {
    if (subjRes?.success && subjRes.data) setSubjects(subjRes.data);
    if (teachRes?.success && teachRes.data) setTeachers(teachRes.data);
    if (yrsRes?.success && yrsRes.data) {
      setYears(yrsRes.data);
      const activeY = yrsRes.data.find(y => y.isActive) || yrsRes.data[0];
      if (activeY) {
        setClassForm(prev => (prev.academicYearId > 0 ? prev : { ...prev, academicYearId: activeY.id }));
      }
    }
    if (clsRes?.success && clsRes.data) {
      const sorted = [...clsRes.data].sort((a, b) => classSortRank(a.name) - classSortRank(b.name));
      setClasses(sorted);
      if (sorted.length > 0) {
        setSelectedClassId(prev => (prev === 0 || !sorted.some(c => c.id === prev) ? sorted[0].id : prev));
      }
    }
  };

  const loadAll = async () => {
    const cSubj = api.cached.getSubjects();
    const cCls = api.cached.getClasses();
    const cTeach = api.cached.getTeachers();
    const cYrs = api.cached.getAcademicYears();
    const hasAnyCached = Boolean(cSubj?.data || cCls?.data || cTeach?.data || cYrs?.data);
    if (hasAnyCached) {
      applyAcademicData(cSubj, cCls, cTeach, cYrs);
      setLoading(false);
    } else {
      setLoading(true);
    }

    const [subjRes, clsRes, teachRes, yrsRes] = await Promise.all([
      api.getSubjects(),
      api.getClasses(),
      api.getTeachers(),
      api.getAcademicYears()
    ]);

    applyAcademicData(subjRes, clsRes, teachRes, yrsRes);
    setLoading(false);
  };

  useEffect(() => {
    loadAll();
  }, []);

  useEffect(() => {
    async function loadTimetable() {
      if (!selectedClassId) return;
      const cached = api.cached.getTimetable(selectedClassId);
      if (cached?.success && cached.data) {
        setTimetableSlots(cached.data);
      }
      const res = await api.getTimetable(selectedClassId);
      if (res.success && res.data) {
        setTimetableSlots(res.data);
      }
    }
    loadTimetable();
  }, [selectedClassId]);

  const showToast = (type: 'success' | 'error', text: string) => {
    setFeedback({ type, text });
    setTimeout(() => setFeedback(null), 4500);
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
      showToast('error', res.message || res.error?.message || 'Failed to save subject');
    }
  };

  const PRESET_GRADES = [
    'ថ្នាក់ទី៧ (Grade 7 - Lower Secondary)',
    'ថ្នាក់ទី៨ (Grade 8 - Lower Secondary)',
    'ថ្នាក់ទី៩ (Grade 9 - Lower Secondary Diploma)',
    'ថ្នាក់ទី១០ (Grade 10 - Upper Secondary Foundation)',
    'ថ្នាក់ទី១១ វិទ្យាសាស្ត្រ (Grade 11 Science)',
    'ថ្នាក់ទី១១ សង្គម (Grade 11 Social Science)',
    'ថ្នាក់ទី១២ វិទ្យាសាស្ត្រ (Grade 12 Science - BACII)',
    'ថ្នាក់ទី១២ សង្គម (Grade 12 Social Science - BACII)'
  ];

  const openAddClassModal = () => {
    const activeYear = years.find(y => y.isActive) || years[0];
    setEditingClass(null);
    setCustomGradeLevel('');
    setAutoGenerateOnCreate(true);
    setClassForm({
      name: '',
      gradeLevel: PRESET_GRADES[6],
      academicYearId: activeYear?.id || 0,
      roomNumber: '',
      capacity: 45,
      homeroomTeacherId: 0
    });
    setShowAddClass(true);
  };

  const openEditClassModal = (cls: SchoolClass) => {
    const isPreset = PRESET_GRADES.includes(cls.gradeLevel);
    setEditingClass(cls);
    setCustomGradeLevel(isPreset ? '' : cls.gradeLevel);
    setClassForm({
      name: cls.name,
      gradeLevel: isPreset ? cls.gradeLevel : '__CUSTOM__',
      academicYearId: cls.academicYearId,
      roomNumber: cls.roomNumber || '',
      capacity: cls.capacity || 45,
      homeroomTeacherId: cls.homeroomTeacherId || 0
    });
    setShowAddClass(true);
  };

  const handleSaveClass = async (e: React.FormEvent) => {
    e.preventDefault();
    const resolvedGrade = classForm.gradeLevel === '__CUSTOM__' ? customGradeLevel.trim() : classForm.gradeLevel;
    if (!classForm.name.trim() || !resolvedGrade) return;

    const activeYear = years.find(y => y.isActive) || years[0];
    const yearId = classForm.academicYearId || activeYear?.id || 0;

    setSavingClass(true);
    const payload = {
      name: classForm.name.trim(),
      gradeLevel: resolvedGrade,
      academicYearId: yearId,
      homeroomTeacherId: classForm.homeroomTeacherId || undefined,
      roomNumber: classForm.roomNumber.trim() || undefined,
      capacity: Number(classForm.capacity) || 45
    };

    const res = editingClass
      ? await api.updateClass(editingClass.id, payload)
      : await api.createClass(payload);

    if (!res.success || !res.data) {
      setSavingClass(false);
      showToast('error', res.message || res.error?.message || 'មិនអាចរក្សាទុកថ្នាក់រៀនបានទេ (Failed to save class)');
      return;
    }

    const savedClass = res.data;
    if (!editingClass && autoGenerateOnCreate) {
      await api.generateMoeysTimetable(savedClass.id);
    }

    setSavingClass(false);
    setShowAddClass(false);
    setEditingClass(null);
    await loadAll();
    setSelectedClassId(savedClass.id);
    showToast(
      'success',
      editingClass
        ? (locale === 'km' ? `បានកែប្រែថ្នាក់ "${savedClass.name}" រក្សាទុកក្នុង Database!` : `Class ${savedClass.name} updated!`)
        : (locale === 'km'
            ? `បានបង្កើតថ្នាក់ "${savedClass.name}"${autoGenerateOnCreate ? ' និងកាលវិភាគ MoEYS' : ''} រក្សាទុកក្នុង Database!`
            : `Class ${savedClass.name} created and saved to DB!`)
    );
  };

  const handleDeleteClass = async (cls: SchoolClass) => {
    const msg = locale === 'km'
      ? `តើអ្នកពិតជាចង់លុបថ្នាក់ "${cls.name}" ចេញពី Database មែនទេ?`
      : `Delete class "${cls.name}" from database?`;
    if (!window.confirm(msg)) return;

    const res = await api.deleteClass(cls.id);
    if (res.success) {
      await loadAll();
      showToast('success', locale === 'km' ? `បានលុបថ្នាក់ "${cls.name}" ចេញពី Database!` : `Deleted class ${cls.name}`);
    } else {
      showToast('error', res.message || res.error?.message || 'មិនអាចលុបថ្នាក់នេះបានទេ');
    }
  };

  const openAddSlotForCell = (dayOfWeek = 1, startTime = '07:00', endTime = '07:50') => {
    setEditingSlot(null);
    const availableTeacher =
      teachers.find(tc => tc.activeWorkloadHours < (tc.standardWorkloadHours || 18)) || teachers[0];
    setSlotForm({
      subjectId: subjects[0]?.id || 0,
      teacherId: availableTeacher?.id || 0,
      dayOfWeek,
      startTime,
      endTime,
      room: activeClassObj?.roomNumber || ''
    });
    setShowAddSlot(true);
  };

  const openEditSlotModal = (slot: TimetableSlot) => {
    setEditingSlot(slot);
    setSlotForm({
      subjectId: slot.subjectId,
      teacherId: slot.teacherId,
      dayOfWeek: Number(slot.dayOfWeek) || 1,
      startTime: slot.startTime,
      endTime: slot.endTime,
      room: slot.room || activeClassObj?.roomNumber || ''
    });
    setShowAddSlot(true);
  };

  const handleSaveSlot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedClassId || !slotForm.subjectId || !slotForm.teacherId) return;

    setSavingSlot(true);
    const payload = {
      classId: selectedClassId,
      subjectId: slotForm.subjectId,
      teacherId: slotForm.teacherId,
      dayOfWeek: slotForm.dayOfWeek,
      startTime: slotForm.startTime,
      endTime: slotForm.endTime,
      room: slotForm.room.trim() || undefined
    };

    const res = editingSlot
      ? await api.updateTimetableSlot(editingSlot.id, payload)
      : await api.createTimetableSlot(payload);

    setSavingSlot(false);
    if (res.success) {
      setShowAddSlot(false);
      setEditingSlot(null);
      const [tRes, tchRes] = await Promise.all([api.getTimetable(selectedClassId), api.getTeachers()]);
      if (tRes.success && tRes.data) setTimetableSlots(tRes.data);
      if (tchRes.success && tchRes.data) setTeachers(tchRes.data);
      showToast(
        'success',
        editingSlot
          ? (locale === 'km' ? 'បានកែប្រែកាលវិភាគរក្សាទុកក្នុង Database!' : 'Timetable slot updated in database!')
          : (locale === 'km' ? 'បានបន្ថែមម៉ោងសិក្សាចូល Database!' : 'Timetable slot saved to database!')
      );
    } else {
      showToast('error', res.message || res.error?.message || 'Failed to save timetable slot');
    }
  };

  const handleGenerateMoeys = async (targetClassId?: number) => {
    setGenerating(true);
    const res = await api.generateMoeysTimetable(targetClassId);
    if (res.success) {
      await loadAll();
      if (selectedClassId) {
        const tRes = await api.getTimetable(selectedClassId);
        if (tRes.success && tRes.data) setTimetableSlots(tRes.data);
      }
      showToast(
        'success',
        locale === 'km'
          ? `បានបង្កើតកាលវិភាគស្តង់ដារក្រសួងអប់រំ (${res.data ?? 0} ម៉ោងសិក្សា) រក្សាទុកក្នុង Database!`
          : `Generated MoEYS timetable (${res.data ?? 0} periods) and saved to DB!`
      );
    } else {
      showToast('error', res.error?.message || res.message || 'Failed to generate MoEYS timetable');
    }
    setGenerating(false);
  };

  const handleDeleteSlot = async (slotId: number) => {
    const res = await api.deleteTimetableSlot(slotId);
    if (res.success) {
      setTimetableSlots(prev => prev.filter(s => s.id !== slotId));
      showToast('success', locale === 'km' ? 'បានលុបម៉ោងសិក្សាចេញពី Database!' : 'Timetable slot deleted!');
    } else {
      showToast('error', res.error?.message || 'Failed to delete slot');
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
            onClick={() => setActiveTab('cohorts')}
            className={`pb-3 px-5 sm:px-6 text-xs sm:text-sm font-bold border-b-2 transition-all ${
              activeTab === 'cohorts'
                ? 'border-blue-600 text-blue-600'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            {locale === 'km' ? 'ថ្នាក់រៀន & បន្ទប់សិក្សា (ទី៧-១២)' : 'Classes & Rooms (Grades 7-12)'}
          </button>
          <button
            onClick={() => setActiveTab('courses')}
            className={`pb-3 px-5 sm:px-6 text-xs sm:text-sm font-bold border-b-2 transition-all ${
              activeTab === 'courses'
                ? 'border-blue-600 text-blue-600'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            {locale === 'km' ? 'មុខវិជ្ជាចំណេះទូទៅ & កម្មវិធីសិក្សា' : 'Subjects & Curriculum'}
          </button>
          <button
            onClick={() => setActiveTab('timetable')}
            className={`pb-3 px-5 sm:px-6 text-xs sm:text-sm font-bold border-b-2 transition-all ${
              activeTab === 'timetable'
                ? 'border-blue-600 text-blue-600'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            {locale === 'km' ? 'កាលវិភាគបង្រៀនប្រចាំសប្តាហ៍' : 'Weekly Class Timetable'}
          </button>
        </div>

        <div className="flex flex-wrap gap-2 pb-2">
          {canManageClasses && (
            <button
              onClick={openAddClassModal}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-blue-700 transition-all active:scale-95"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{locale === 'km' ? 'បង្កើតថ្នាក់រៀនថ្មី' : 'Create New Class'}</span>
            </button>
          )}
          {activeTab === 'courses' && canManageClasses && (
            <button
              onClick={() => setShowAddSubject(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-4 py-2 text-xs font-bold text-blue-700 hover:bg-blue-100"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{locale === 'km' ? 'បន្ថែមមុខវិជ្ជា' : 'Add Subject'}</span>
            </button>
          )}
          {activeTab === 'timetable' && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => handleGenerateMoeys()}
                disabled={generating}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-50 transition-all"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>
                  {generating
                    ? (locale === 'km' ? 'កំពុងបង្កើត...' : 'Generating...')
                    : (locale === 'km' ? 'បង្កើតកាលវិភាគក្រសួង (ទី៧-ទី១២)' : 'Generate MoEYS Schedule (7-12)')}
                </span>
              </button>
              <button
                onClick={() => handleGenerateMoeys(selectedClassId)}
                disabled={generating || !selectedClassId}
                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-700 hover:bg-emerald-100 disabled:opacity-50 transition-all"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${generating ? 'animate-spin' : ''}`} />
                <span>{locale === 'km' ? 'បង្កើតថ្នាក់នេះ' : 'This Class'}</span>
              </button>
              <button
                onClick={() => openAddSlotForCell(1, '07:00', '07:50')}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-blue-700"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{locale === 'km' ? 'បន្ថែមម៉ោងសិក្សា' : 'Add Slot'}</span>
              </button>
            </div>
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
        /* CLASSES AND ROOMS (LIVE DB - ADMIN CREATE / EDIT / DELETE) */
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => setClassFilter('ALL')}
                className={`rounded-xl px-3.5 py-1.5 text-xs font-bold transition-all ${
                  classFilter === 'ALL' ? 'bg-blue-600 text-white shadow-sm' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {locale === 'km' ? `ទាំងអស់ (${classes.length})` : `All Classes (${classes.length})`}
              </button>
              <button
                onClick={() => setClassFilter('LOWER')}
                className={`rounded-xl px-3.5 py-1.5 text-xs font-bold transition-all ${
                  classFilter === 'LOWER' ? 'bg-indigo-600 text-white shadow-sm' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {locale === 'km' ? '🏫 អនុវិទ្យាល័យ (ទី៧-៩)' : '🏫 Lower Secondary (7-9)'}
              </button>
              <button
                onClick={() => setClassFilter('UPPER')}
                className={`rounded-xl px-3.5 py-1.5 text-xs font-bold transition-all ${
                  classFilter === 'UPPER' ? 'bg-emerald-600 text-white shadow-sm' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {locale === 'km' ? '🎓 វិទ្យាល័យ (ទី១០-១២)' : '🎓 Upper Secondary (10-12)'}
              </button>
            </div>

            {canManageClasses && (
              <button
                onClick={openAddClassModal}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-emerald-700 shadow-xs"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{locale === 'km' ? 'បង្កើតថ្នាក់រៀនដោយខ្លួនឯង' : 'Create Class'}</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {classes
              .filter(cls => {
                if (classFilter === 'ALL') return true;
                const label = `${cls.name} ${cls.gradeLevel}`;
                const isUpper =
                  label.includes('10') || label.includes('១០') ||
                  label.includes('11') || label.includes('១១') ||
                  label.includes('12') || label.includes('១២');
                return classFilter === 'UPPER' ? isUpper : !isUpper;
              })
              .map((cls) => (
                <div
                  key={cls.id}
                  className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm hover:border-blue-300 transition-all flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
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

                  <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                    <button
                      onClick={() => {
                        setSelectedClassId(cls.id);
                        setActiveTab('timetable');
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-blue-50 hover:text-blue-700 transition-all"
                    >
                      <CalendarDays className="h-3.5 w-3.5" />
                      <span>{locale === 'km' ? 'កាលវិភាគ' : 'Timetable'}</span>
                    </button>

                    {canManageClasses && (
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => openEditClassModal(cls)}
                          className="inline-flex items-center gap-1 rounded-xl border border-blue-200 bg-blue-50/70 px-2.5 py-1.5 text-xs font-bold text-blue-700 hover:bg-blue-100"
                          title={locale === 'km' ? 'កែប្រែថ្នាក់' : 'Edit Class'}
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          onClick={() => handleDeleteClass(cls)}
                          className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50/70 px-2.5 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-100"
                          title={locale === 'km' ? 'លុបថ្នាក់' : 'Delete Class'}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
          </div>
        </div>
      ) : (
        /* WEEKLY MOEYS TIMETABLE MATRIX (GRADES 7-12, MON-SAT, 50-MIN PERIODS) */
        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm">
            <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 pb-4 border-b border-slate-100">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-base font-black text-slate-900">
                    {locale === 'km'
                      ? 'កាលវិភាគប្រចាំសប្តាហ៍តាមគោលការណ៍ក្រសួងអប់រំ (MoEYS ទី៧-ទី១២)'
                      : 'Official MoEYS Weekly Timetable (Grades 7-12)'}
                  </h3>
                  <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                    {timetableSlots.length} {locale === 'km' ? 'ម៉ោង/សប្តាហ៍ • ១ម៉ោង = ៥០នាទី' : 'Periods/Wk • 50m/Period'}
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  {activeClassObj?.name} • {activeClassObj?.gradeLevel} • {activeClassObj?.roomNumber || 'បន្ទប់រៀន'}
                  {activeClassObj?.homeroomTeacherName ? ` • គ្រូបន្ទុកថ្នាក់៖ ${activeClassObj.homeroomTeacherName}` : ''}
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
                <button
                  onClick={() => window.print()}
                  className="ml-1 inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                  title="Print Timetable"
                >
                  <Printer className="h-3.5 w-3.5 text-blue-600" />
                  <span>{locale === 'km' ? 'បោះពុម្ព' : 'Print'}</span>
                </button>
              </div>
            </div>

            {/* Subject Weekly Allocation Summary Badges (MoEYS Standard Check) */}
            {timetableSlots.length > 0 && (
              <div className="my-4 rounded-xl bg-slate-50 p-3.5 border border-slate-200/80">
                <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-2">
                  {locale === 'km'
                    ? 'បំណែងចែកចំនួនម៉ោងសិក្សាតាមមុខវិជ្ជាក្នុង ១ សប្តាហ៍ (ទិន្នន័យ Database):'
                    : 'Weekly Period Allocation by Subject (Database Live):'}
                </div>
                <div className="flex flex-wrap gap-2">
                  {Object.entries(
                    timetableSlots.reduce<Record<string, number>>((acc, s) => {
                      const shortName = s.subjectName.replace(/\s*\(.*?\)\s*/g, '').trim();
                      acc[shortName] = (acc[shortName] || 0) + 1;
                      return acc;
                    }, {})
                  )
                    .sort((a, b) => b[1] - a[1])
                    .map(([subjName, count]) => (
                      <span
                        key={subjName}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-white border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 shadow-xs"
                      >
                        <span>{subjName}</span>
                        <span className="rounded bg-blue-100 px-1.5 py-0.2 text-[11px] font-black text-blue-700">
                          {count} {locale === 'km' ? 'ម៉ោង' : 'h'}
                        </span>
                      </span>
                    ))}
                </div>
              </div>
            )}

            {/* Mon-Sat Weekly Matrix Table */}
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full min-w-[920px] border-collapse text-left text-xs">
                <thead>
                  <tr className="bg-slate-900 text-white font-bold">
                    <th className="border-r border-slate-700 p-3 w-36 text-center">
                      {locale === 'km' ? 'ម៉ោងសិក្សា (៥០នាទី)' : 'Bell Period (50m)'}
                    </th>
                    {DAY_NAMES.map(d => (
                      <th key={d.dayOfWeek} className="border-r last:border-r-0 border-slate-700 p-3 text-center">
                        {d.km}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {(() => {
                    const customRows = Array.from(
                      new Map(
                        timetableSlots
                          .filter(s => !MOEYS_BELL_SCHEDULE.some(b => b.start === s.startTime && b.session !== 'BREAK'))
                          .map(s => [`${s.startTime}|${s.endTime}`, { start: s.startTime, end: s.endTime, labelKm: 'ម៉ោងបន្ថែម', session: 'CUSTOM' }])
                      ).values()
                    );
                    const allRows = [...MOEYS_BELL_SCHEDULE, ...customRows];

                    return allRows.map((row, rIdx) => {
                      if (row.session === 'BREAK') {
                        return (
                          <tr key={`break-${rIdx}`} className="bg-amber-50/70">
                            <td className="border-r border-amber-200 px-3 py-2 text-center font-mono text-[11px] font-bold text-amber-800">
                              {row.start} - {row.end}
                            </td>
                            <td colSpan={6} className="px-4 py-2 text-center text-[11px] font-bold text-amber-800">
                              ☕ {row.labelKm}
                            </td>
                          </tr>
                        );
                      }

                      return (
                        <tr key={`${row.start}-${rIdx}`} className="hover:bg-slate-50/60">
                          <td className="border-r border-slate-200 bg-slate-50/80 p-3 text-center">
                            <div className="font-mono text-xs font-black text-slate-900">{row.start} - {row.end}</div>
                            <div className="text-[10px] font-semibold text-blue-600 mt-0.5">{row.labelKm}</div>
                          </td>
                          {DAY_NAMES.map(d => {
                            const cellSlot = timetableSlots.find(
                              s => Number(s.dayOfWeek) === d.dayOfWeek && s.startTime === row.start
                            );
                            return (
                              <td key={d.dayOfWeek} className="border-r last:border-r-0 border-slate-200 p-2 align-top">
                                {cellSlot ? (
                                  <div
                                    onClick={() => canManageClasses && openEditSlotModal(cellSlot)}
                                    className={`group relative rounded-xl border border-blue-100 bg-blue-50/50 p-2.5 transition-all ${
                                      canManageClasses ? 'cursor-pointer hover:border-blue-400 hover:bg-blue-50 hover:shadow-xs' : ''
                                    }`}
                                    title={canManageClasses ? (locale === 'km' ? 'ចុចដើម្បីកែប្រែម៉ោងសិក្សា' : 'Click to edit slot') : undefined}
                                  >
                                    {canManageClasses && (
                                      <div className="flex items-center justify-end gap-1 mb-1">
                                        <button
                                          type="button"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            openEditSlotModal(cellSlot);
                                          }}
                                          className="flex h-5 w-5 items-center justify-center rounded-md bg-white/90 text-blue-600 shadow-xs hover:bg-blue-100"
                                          title={locale === 'km' ? 'កែប្រែម៉ោងនេះ' : 'Edit Slot'}
                                        >
                                          <Edit2 className="h-3 w-3" />
                                        </button>
                                        <button
                                          type="button"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            handleDeleteSlot(cellSlot.id);
                                          }}
                                          className="flex h-5 w-5 items-center justify-center rounded-md bg-white/90 text-rose-600 shadow-xs hover:bg-rose-100"
                                          title={locale === 'km' ? 'លុបម៉ោងនេះ' : 'Delete Slot'}
                                        >
                                          <Trash2 className="h-3 w-3" />
                                        </button>
                                      </div>
                                    )}
                                    <div className="font-bold text-slate-900 text-xs leading-snug">
                                      {cellSlot.subjectName.replace(/\s*\([^)]*ថ្នាក់ទី[^)]*\)\s*/g, '').replace(/\s*\(អនុវិទ្យាល័យ[^)]*\)\s*/g, '').trim()}
                                    </div>
                                    <div className="mt-1 text-[11px] text-slate-600 truncate">
                                      {cellSlot.teacherName}
                                    </div>
                                    {cellSlot.room && (
                                      <div className="mt-1 inline-block rounded bg-white px-1.5 py-0.5 text-[10px] font-semibold text-blue-700 border border-blue-100">
                                        {cellSlot.room}
                                      </div>
                                    )}
                                  </div>
                                ) : canManageClasses ? (
                                  <button
                                    type="button"
                                    onClick={() => openAddSlotForCell(d.dayOfWeek, row.start, row.end)}
                                    className="w-full min-h-[68px] rounded-xl border border-dashed border-slate-200 flex flex-col items-center justify-center text-slate-400 hover:border-blue-400 hover:bg-blue-50/40 hover:text-blue-600 transition-all text-[11px] font-semibold"
                                    title={locale === 'km' ? 'ចុចដើម្បីបន្ថែមមុខវិជ្ជាក្នុងម៉ោងនេះ' : 'Add subject to this slot'}
                                  >
                                    <Plus className="h-3.5 w-3.5 mb-0.5" />
                                    <span>{locale === 'km' ? 'បន្ថែម' : 'Add'}</span>
                                  </button>
                                ) : (
                                  <div className="h-14 flex items-center justify-center text-slate-300 text-xs">—</div>
                                )}
                              </td>
                            );
                          })}
                        </tr>
                      );
                    });
                  })()}
                </tbody>
              </table>
            </div>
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

      {/* ADD / EDIT CLASS MODAL (ADMIN) */}
      {showAddClass && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm overflow-y-auto">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl my-8">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-bold text-base text-slate-900">
                {editingClass
                  ? (locale === 'km' ? `កែប្រែថ្នាក់រៀន "${editingClass.name}"` : `Edit Class "${editingClass.name}"`)
                  : (locale === 'km' ? 'បង្កើតថ្នាក់រៀនថ្មីដោយខ្លួនឯង (Create Class)' : 'Create New Class')}
              </h3>
              <button
                onClick={() => {
                  setShowAddClass(false);
                  setEditingClass(null);
                }}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSaveClass} className="mt-4 space-y-3.5 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-600 block mb-1">
                    {locale === 'km' ? 'ឈ្មោះថ្នាក់ (Class Name) *' : 'Class Name *'}
                  </label>
                  <input
                    required
                    placeholder="e.g. 12Sc-B, 7B, 10B"
                    value={classForm.name}
                    onChange={e => setClassForm({ ...classForm, name: e.target.value })}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-600 block mb-1">
                    {locale === 'km' ? 'ឆ្នាំសិក្សា (Academic Year)' : 'Academic Year'}
                  </label>
                  <select
                    value={classForm.academicYearId}
                    onChange={e => setClassForm({ ...classForm, academicYearId: Number(e.target.value) })}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 focus:border-blue-500 focus:outline-none"
                  >
                    {years.map(y => (
                      <option key={y.id} value={y.id}>{y.name}{y.isActive ? ' (Active)' : ''}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-600 block mb-1">
                  {locale === 'km' ? 'កម្រិតថ្នាក់ & ផ្នែកសិក្សា (Grade Level) *' : 'Grade Level *'}
                </label>
                <select
                  value={classForm.gradeLevel}
                  onChange={e => setClassForm({ ...classForm, gradeLevel: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 focus:border-blue-500 focus:outline-none"
                >
                  {PRESET_GRADES.map(g => (
                    <option key={g} value={g}>{g}</option>
                  ))}
                  <option value="__CUSTOM__">
                    {locale === 'km' ? '✏️ កំណត់កម្រិតថ្នាក់ដោយខ្លួនឯង (Custom Grade)...' : '✏️ Custom Grade Level...'}
                  </option>
                </select>
              </div>

              {classForm.gradeLevel === '__CUSTOM__' && (
                <div>
                  <label className="font-bold text-slate-600 block mb-1">
                    {locale === 'km' ? 'វាយបញ្ចូលកម្រិតថ្នាក់ផ្ទាល់ខ្លួន *' : 'Enter Custom Grade Level *'}
                  </label>
                  <input
                    required
                    placeholder="ឧ. ថ្នាក់ទី១២ ពូកែវិទ្យាសាស្ត្រ (Grade 12 Honors)"
                    value={customGradeLevel}
                    onChange={e => setCustomGradeLevel(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 focus:border-blue-500 focus:outline-none"
                  />
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-600 block mb-1">
                    {locale === 'km' ? 'បន្ទប់រៀន (Room)' : 'Classroom / Room'}
                  </label>
                  <input
                    placeholder="e.g. បន្ទប់ 305"
                    value={classForm.roomNumber}
                    onChange={e => setClassForm({ ...classForm, roomNumber: e.target.value })}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-600 block mb-1">
                    {locale === 'km' ? 'ចំនួនសិស្សអតិបរមា (Capacity)' : 'Max Capacity'}
                  </label>
                  <input
                    type="number"
                    min={10}
                    max={120}
                    value={classForm.capacity}
                    onChange={e => setClassForm({ ...classForm, capacity: Number(e.target.value) })}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-600 block mb-1">
                  {locale === 'km' ? 'គ្រូបន្ទុកថ្នាក់ (Homeroom Teacher)' : 'Homeroom Teacher'}
                </label>
                <select
                  value={classForm.homeroomTeacherId}
                  onChange={e => setClassForm({ ...classForm, homeroomTeacherId: Number(e.target.value) })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 focus:border-blue-500 focus:outline-none"
                >
                  <option value={0}>-- មិនទាន់ជ្រើស --</option>
                  {teachers.map(tc => <option key={tc.id} value={tc.id}>{tc.khmerName}</option>)}
                </select>
              </div>

              {!editingClass && (
                <label className="flex items-center gap-2 rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-emerald-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={autoGenerateOnCreate}
                    onChange={e => setAutoGenerateOnCreate(e.target.checked)}
                    className="h-4 w-4 rounded border-emerald-400 text-emerald-600"
                  />
                  <span className="font-semibold">
                    {locale === 'km'
                      ? 'បង្កើតកាលវិភាគតាមគោលការណ៍ក្រសួង (MoEYS ៥០នាទី) ដោយស្វ័យប្រវត្តិ'
                      : 'Auto-generate official MoEYS timetable for this class'}
                  </span>
                </label>
              )}

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => {
                    setShowAddClass(false);
                    setEditingClass(null);
                  }}
                  className="px-4 py-2 rounded-lg border border-slate-200 font-semibold text-slate-600 hover:bg-slate-50"
                >
                  {locale === 'km' ? 'បោះបង់' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={savingClass}
                  className="px-5 py-2 rounded-lg bg-blue-600 text-white font-bold hover:bg-blue-700 disabled:opacity-50"
                >
                  {savingClass
                    ? (locale === 'km' ? 'កំពុងរក្សាទុក...' : 'Saving...')
                    : (locale === 'km' ? 'រក្សាទុកក្នុង Database' : 'Save to DB')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ADD / EDIT TIMETABLE SLOT MODAL */}
      {showAddSlot && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm overflow-y-auto">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl my-8">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-bold text-base text-slate-900">
                {editingSlot
                  ? (locale === 'km' ? `កែប្រែកាលវិភាគ (${activeClassObj?.name})` : `Edit Timetable Slot (${activeClassObj?.name})`)
                  : (locale === 'km' ? `បន្ថែមម៉ោងសិក្សា (${activeClassObj?.name})` : `Add Timetable Slot (${activeClassObj?.name})`)}
              </h3>
              <button
                onClick={() => {
                  setShowAddSlot(false);
                  setEditingSlot(null);
                }}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSaveSlot} className="mt-4 space-y-3.5 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-600 block mb-1">
                    {locale === 'km' ? 'ថ្ងៃសិក្សា (Day)' : 'Day of Week'}
                  </label>
                  <select
                    value={slotForm.dayOfWeek}
                    onChange={e => setSlotForm({ ...slotForm, dayOfWeek: Number(e.target.value) })}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 focus:border-blue-500 focus:outline-none"
                  >
                    {DAY_NAMES.map(d => <option key={d.dayOfWeek} value={d.dayOfWeek}>{d.km}</option>)}
                  </select>
                </div>
                <div>
                  <label className="font-bold text-slate-600 block mb-1">
                    {locale === 'km' ? 'បន្ទប់សិក្សា (Room)' : 'Classroom / Room'}
                  </label>
                  <input
                    placeholder="e.g. បន្ទប់ 101"
                    value={slotForm.room}
                    onChange={e => setSlotForm({ ...slotForm, room: e.target.value })}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-600 block mb-1">
                  {locale === 'km' ? 'ជ្រើសម៉ោងសិក្សាស្តង់ដារ MoEYS (៥០នាទី)' : 'Quick Select MoEYS Period (50 min)'}
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {MOEYS_BELL_SCHEDULE.filter(b => b.session !== 'BREAK').map(b => (
                    <button
                      key={b.start}
                      type="button"
                      onClick={() => setSlotForm({ ...slotForm, startTime: b.start, endTime: b.end })}
                      className={`rounded-lg px-2.5 py-1 text-[11px] font-bold border transition-all ${
                        slotForm.startTime === b.start && slotForm.endTime === b.end
                          ? 'bg-blue-600 text-white border-blue-600'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {b.start}-{b.end}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-600 block mb-1">
                  {locale === 'km' ? 'មុខវិជ្ជា (Subject)' : 'Subject'}
                </label>
                <select
                  value={slotForm.subjectId}
                  onChange={e => setSlotForm({ ...slotForm, subjectId: Number(e.target.value) })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 focus:border-blue-500 focus:outline-none"
                >
                  {subjects.map(s => <option key={s.id} value={s.id}>{s.code} - {s.khmerName}</option>)}
                </select>
              </div>

              <div>
                <label className="font-bold text-slate-600 block mb-1">
                  {locale === 'km' ? 'គ្រូបង្រៀន (Teacher)' : 'Teacher'}
                </label>
                <select
                  value={slotForm.teacherId}
                  onChange={e => setSlotForm({ ...slotForm, teacherId: Number(e.target.value) })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 focus:border-blue-500 focus:outline-none"
                >
                  {teachers.map(tc => {
                    const std = tc.standardWorkloadHours || 18;
                    const over = tc.activeWorkloadHours >= std;
                    const lockedOut = over && editingSlot?.teacherId !== tc.id;
                    const primarySub = tc.assignedSubjects?.[0];
                    return (
                      <option key={tc.id} value={tc.id} disabled={lockedOut}>
                        {tc.khmerName}
                        {primarySub ? ` [${primarySub}]` : ''} ({tc.activeWorkloadHours}/{std} {locale === 'km' ? 'ម៉ោង' : 'h'}
                        {over ? (locale === 'km' ? ' - ពេញ ១៨ ម៉ោង' : ' - Full') : ''})
                      </option>
                    );
                  })}
                </select>
                {(() => {
                  const selTch = teachers.find(tc => tc.id === slotForm.teacherId);
                  const selSub = subjects.find(s => s.id === slotForm.subjectId);
                  const std = selTch?.standardWorkloadHours || 18;
                  const subPrefix = (selSub?.code || '').replace(/\d+$/, '');
                  const existingSubName = selTch?.assignedSubjects?.[0];
                  const matchingSubObj = existingSubName
                    ? subjects.find(s => s.khmerName === existingSubName)
                    : undefined;
                  const existingPrefix = (matchingSubObj?.code || '').replace(/\d+$/, '');
                  const mismatchSubject = Boolean(
                    selTch &&
                    existingSubName &&
                    subPrefix &&
                    existingPrefix &&
                    subPrefix !== existingPrefix
                  );

                  if (selTch && selTch.activeWorkloadHours >= std && editingSlot?.teacherId !== selTch.id) {
                    return (
                      <p className="mt-1 text-[11px] font-semibold text-rose-700">
                        {locale === 'km'
                          ? `${selTch.khmerName} មាន ${selTch.activeWorkloadHours}/${std} ម៉ោង/សប្តាហ៍រួចហើយ (មិនអាចដាក់លើស ១៨ ម៉ោងបានទេ)។`
                          : `${selTch.khmerName} already reached ${selTch.activeWorkloadHours}/${std} weekly hours (18h max).`}
                      </p>
                    );
                  }
                  if (mismatchSubject && selTch) {
                    return (
                      <p className="mt-1 text-[11px] font-semibold text-rose-700">
                        {locale === 'km'
                          ? `${selTch.khmerName} កំពុងបង្រៀន «${existingSubName}» រួចហើយ — គ្រូម្នាក់បង្រៀនបានតែមួយមុខវិជ្ជាប៉ុណ្ណោះ។`
                          : `${selTch.khmerName} already teaches ${existingSubName} — each teacher teaches 1 subject only.`}
                      </p>
                    );
                  }
                  return null;
                })()}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-600 block mb-1">
                    {locale === 'km' ? 'ចាប់ផ្តើម (Start)' : 'Start Time'}
                  </label>
                  <input
                    value={slotForm.startTime}
                    onChange={e => setSlotForm({ ...slotForm, startTime: e.target.value })}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-600 block mb-1">
                    {locale === 'km' ? 'បញ្ចប់ (End)' : 'End Time'}
                  </label>
                  <input
                    value={slotForm.endTime}
                    onChange={e => setSlotForm({ ...slotForm, endTime: e.target.value })}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>

              {editingSlot && (
                <p className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                  {locale === 'km'
                    ? '💡 ចំណាំ៖ ប្រសិនបើប្តូរទៅថ្ងៃ/ម៉ោងដែលមានមុខវិជ្ជាផ្សេងរួចហើយ ប្រព័ន្ធនឹងប្តូរទីតាំងឆ្លាស់គ្នាដោយស្វ័យប្រវត្តិ។'
                    : 'Tip: Moving to an already-occupied period automatically swaps the two slots cleanly.'}
                </p>
              )}

              <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100">
                <div>
                  {editingSlot && (
                    <button
                      type="button"
                      onClick={async () => {
                        await handleDeleteSlot(editingSlot.id);
                        setShowAddSlot(false);
                        setEditingSlot(null);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 font-bold text-rose-700 hover:bg-rose-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>{locale === 'km' ? 'លុបម៉ោងនេះ' : 'Delete'}</span>
                    </button>
                  )}
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setShowAddSlot(false);
                      setEditingSlot(null);
                    }}
                    className="px-4 py-2 rounded-lg border border-slate-200 font-semibold text-slate-600 hover:bg-slate-50"
                  >
                    {locale === 'km' ? 'បោះបង់' : 'Cancel'}
                  </button>
                  <button
                    type="submit"
                    disabled={savingSlot}
                    className="px-5 py-2 rounded-lg bg-blue-600 text-white font-bold hover:bg-blue-700 disabled:opacity-50"
                  >
                    {savingSlot
                      ? (locale === 'km' ? 'កំពុងរក្សាទុក...' : 'Saving...')
                      : (locale === 'km' ? 'រក្សាទុកក្នុង Database' : 'Save to DB')}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
