'use client';

import React, { useEffect, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/context/LanguageContext';
import { api } from '@/lib/api';
import { Student, SchoolClass, Subject, TimetableSlot, Teacher } from '@/lib/types';
import { compressImageToDataUrl, findTeacherForUser } from '@/lib/imageUtils';
import { formatStudentCode } from '@/lib/studentUtils';
import {
  CalendarDays,
  Clock,
  MapPin,
  Printer,
  User,
  GraduationCap,
  X,
  ShieldCheck,
  Calendar,
  Camera,
  School
} from 'lucide-react';

export interface LectureSession {
  id: string;
  dayOfWeek: 'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri' | 'Sat';
  startTime: string;
  endTime: string;
  courseCode: string;
  courseKhmer: string;
  courseEnglish: string;
  classNameKhmer: string;
  lecturerKhmer: string;
  lecturerEnglish: string;
  teacherPhotoUrl?: string;
  roomCode: string;
  color: string;
  isLab?: boolean;
}

const DAY_NUM_MAP: Record<number, 'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri' | 'Sat'> = {
  1: 'Mon',
  2: 'Tue',
  3: 'Wed',
  4: 'Thu',
  5: 'Fri',
  6: 'Sat'
};

const SLOT_COLORS = [
  'from-blue-600 to-indigo-600',
  'from-emerald-600 to-teal-600',
  'from-purple-600 to-pink-600',
  'from-amber-600 to-orange-600',
  'from-cyan-600 to-blue-600',
  'from-rose-600 to-red-600'
];

export default function StudentScheduleView() {
  const { user } = useAuth();
  const { locale } = useLanguage();

  const isTeacherRole = user?.role === 'Teacher';
  const isStudentOrParentRole = user?.role === 'Student' || user?.role === 'Parent';
  const isAdminStaff =
    user?.role === 'SuperAdmin' ||
    user?.role === 'SchoolAdmin' ||
    user?.role === 'Principal' ||
    user?.role === 'Registrar';

  const [scheduleModeOverride, setScheduleModeOverride] = useState<'teacher' | 'student' | null>(null);
  const scheduleMode: 'teacher' | 'student' = isTeacherRole
    ? 'teacher'
    : isStudentOrParentRole
      ? 'student'
      : (scheduleModeOverride ?? 'student');
  const isTeacherMode = scheduleMode === 'teacher';

  const [dbStudents, setDbStudents] = useState<Student[]>([]);
  const [dbTeachers, setDbTeachers] = useState<Teacher[]>([]);
  const [dbClasses, setDbClasses] = useState<SchoolClass[]>([]);
  const [dbSubjects, setDbSubjects] = useState<Subject[]>([]);
  const [dbSlots, setDbSlots] = useState<TimetableSlot[]>([]);
  const [loadingDb, setLoadingDb] = useState<boolean>(true);
  const [uploadingPhoto, setUploadingPhoto] = useState<boolean>(false);

  const [selectedStudentId, setSelectedStudentId] = useState<string>('');
  const [selectedTeacherId, setSelectedTeacherId] = useState<string>('');
  const [viewMode, setViewMode] = useState<'weekly' | 'daily'>('weekly');
  const [selectedDay, setSelectedDay] = useState<'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri' | 'Sat'>('Mon');
  const [isPrintSlipOpen, setIsPrintSlipOpen] = useState<boolean>(false);

  useEffect(() => {
    let active = true;

    const applyTeachersSelection = (teachers: Teacher[]) => {
      if (teachers.length === 0) return;
      const ownTeacher = findTeacherForUser(teachers, user);
      setSelectedTeacherId((prev) => {
        if (prev && teachers.some((t) => String(t.id) === prev)) {
          if (isTeacherRole && ownTeacher && String(ownTeacher.id) !== prev) {
            return String(ownTeacher.id);
          }
          return prev;
        }
        return ownTeacher ? String(ownTeacher.id) : String(teachers[0].id);
      });
    };

    const applyStudentsSelection = (students: Student[]) => {
      if (students.length === 0) return;
      const ownStudent = user?.studentId ? students.find((s) => s.id === user.studentId) : undefined;
      setSelectedStudentId((prev) => {
        if (prev && students.some((s) => String(s.id) === prev)) return prev;
        return ownStudent ? String(ownStudent.id) : String(students[0].id);
      });
    };

    const cStu = api.cached.getStudents();
    const cCls = api.cached.getClasses();
    const cSub = api.cached.getSubjects();
    const cTch = api.cached.getTeachers();

    Promise.resolve().then(() => {
      if (!active) return;
      if (cStu?.success && cStu.data) {
        setDbStudents(cStu.data.items);
        applyStudentsSelection(cStu.data.items);
      }
      if (cTch?.success && cTch.data) {
        setDbTeachers(cTch.data);
        applyTeachersSelection(cTch.data);
      }
      if (cCls?.success && cCls.data) setDbClasses(cCls.data);
      if (cSub?.success && cSub.data) setDbSubjects(cSub.data);
      if (cStu?.data && cCls?.data && cSub?.data && cTch?.data) {
        setLoadingDb(false);
      }
    });

    async function loadInitial() {
      const [stuRes, clsRes, subRes, tchRes] = await Promise.all([
        api.getStudents(),
        api.getClasses(),
        api.getSubjects(),
        api.getTeachers()
      ]);
      if (!active) return;
      if (stuRes.success && stuRes.data) {
        setDbStudents(stuRes.data.items);
        applyStudentsSelection(stuRes.data.items);
      }
      if (tchRes.success && tchRes.data) {
        setDbTeachers(tchRes.data);
        applyTeachersSelection(tchRes.data);
      }
      if (clsRes.success && clsRes.data) setDbClasses(clsRes.data);
      if (subRes.success && subRes.data) setDbSubjects(subRes.data);
      setLoadingDb(false);
    }
    loadInitial();

    return () => {
      active = false;
    };
  }, [user, isTeacherRole]);

  const activeDbStudent = isStudentOrParentRole && user?.studentId
    ? dbStudents.find((s) => s.id === user.studentId)
    : (dbStudents.find((s) => String(s.id) === selectedStudentId) || dbStudents[0]);

  const activeDbTeacher = isTeacherRole
    ? findTeacherForUser(dbTeachers, user)
    : (dbTeachers.find((t) => String(t.id) === selectedTeacherId) ||
       findTeacherForUser(dbTeachers, user) ||
       dbTeachers[0]);

  const activeDbClass =
    dbClasses.find((c) => c.id === activeDbStudent?.currentClassId) ||
    dbClasses.find((c) => c.name === activeDbStudent?.currentClassName) ||
    dbClasses[0];

  useEffect(() => {
    let active = true;

    async function loadSlots() {
      if (isTeacherMode) {
        const targetTeacherId = activeDbTeacher?.id;
        if (!targetTeacherId) {
          Promise.resolve().then(() => {
            if (active) setDbSlots([]);
          });
          return;
        }
        const cachedTeacherSlots = api.cached.getTeacherTimetable(targetTeacherId);
        if (cachedTeacherSlots?.success && cachedTeacherSlots.data) {
          Promise.resolve().then(() => {
            if (active) setDbSlots(cachedTeacherSlots.data || []);
          });
        }
        const res = await api.getTeacherTimetable(targetTeacherId);
        if (!active) return;
        if (res.success && res.data) {
          setDbSlots(res.data);
        } else if (!cachedTeacherSlots?.data) {
          setDbSlots([]);
        }
        return;
      }

      if (!activeDbClass?.id) {
        Promise.resolve().then(() => {
          if (active) setDbSlots([]);
        });
        return;
      }
      const cachedSlots = api.cached.getTimetable(activeDbClass.id);
      if (cachedSlots?.success && cachedSlots.data) {
        Promise.resolve().then(() => {
          if (active) setDbSlots(cachedSlots.data || []);
        });
      }
      const res = await api.getTimetable(activeDbClass.id);
      if (!active) return;
      if (res.success && res.data) {
        setDbSlots(res.data);
      } else if (!cachedSlots?.data) {
        setDbSlots([]);
      }
    }
    loadSlots();

    return () => {
      active = false;
    };
  }, [isTeacherMode, activeDbTeacher?.id, activeDbClass?.id]);

  const matchedOwnTeacher = findTeacherForUser(dbTeachers, user);
  const canEditActiveTeacherPhoto =
    isTeacherMode &&
    Boolean(activeDbTeacher) &&
    (isAdminStaff || (isTeacherRole && matchedOwnTeacher?.id === activeDbTeacher?.id));

  const handleTeacherPhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !activeDbTeacher) return;
    setUploadingPhoto(true);
    try {
      const dataUrl = await compressImageToDataUrl(file, 256, 0.85);
      const res = await api.uploadTeacherPhoto(activeDbTeacher.id, dataUrl);
      if (res.success && res.data) {
        setDbTeachers((prev) => prev.map((t) => (t.id === activeDbTeacher.id ? res.data! : t)));
      }
    } finally {
      setUploadingPhoto(false);
      e.target.value = '';
    }
  };

  const activeSchedule: LectureSession[] = dbSlots.map((slot, idx) => {
    const matchedSubject = dbSubjects.find(
      (sub) =>
        sub.khmerName === slot.subjectName ||
        sub.englishName === slot.subjectName ||
        slot.subjectName.includes(sub.khmerName) ||
        (slot.subjectCode && sub.code === slot.subjectCode)
    );
    const matchedTeacher = dbTeachers.find((t) => t.id === slot.teacherId);
    const roomStr = slot.room || (!isTeacherMode ? activeDbClass?.roomNumber : '') || 'បន្ទប់ 101';
    const dayKey = DAY_NUM_MAP[Number(slot.dayOfWeek)] || 'Mon';

    return {
      id: String(slot.id),
      dayOfWeek: dayKey,
      startTime: slot.startTime,
      endTime: slot.endTime,
      courseCode: slot.subjectCode || matchedSubject?.code || `SUB-${idx + 1}`,
      courseKhmer: matchedSubject?.khmerName || slot.subjectName,
      courseEnglish: matchedSubject?.englishName || slot.subjectName,
      classNameKhmer: slot.className || activeDbClass?.name || '—',
      lecturerKhmer: slot.teacherName || matchedTeacher?.khmerName || 'គ្រូបង្រៀនប្រចាំមុខវិជ្ជា',
      lecturerEnglish: matchedTeacher?.englishName || slot.teacherName || 'Subject Teacher',
      teacherPhotoUrl: slot.teacherPhotoUrl || matchedTeacher?.photoUrl,
      roomCode: roomStr,
      color: SLOT_COLORS[idx % SLOT_COLORS.length],
      isLab: roomStr.toLowerCase().includes('lab')
    };
  });

  const isLowerSec =
    (activeDbClass?.gradeLevel || activeDbStudent?.currentGradeLevel || '').includes('អនុវិទ្យាល័យ') ||
    /^[789]/.test(activeDbClass?.name || activeDbStudent?.currentClassName || '');

  const stripSubjectGradeSuffix = (name: string) =>
    name
      .replace(/\s*\((?:ថ្នាក់ទី|អនុវិទ្យាល័យ|Grades?|Upper|Lower|High|Science|Social)[^)]*\)\s*/gi, ' ')
      .replace(/\s+Grades?\s+\d+(?:-\d+)?/gi, '')
      .replace(/\s+/g, ' ')
      .trim() || name;

  const distinctTeacherClasses = Array.from(
    new Set(activeSchedule.map((s) => s.classNameKhmer).filter((c) => c && c !== '—'))
  );

  const teacherClassBreakdown = Array.from(
    activeSchedule.reduce((acc, s) => {
      if (s.classNameKhmer && s.classNameKhmer !== '—') {
        acc.set(s.classNameKhmer, (acc.get(s.classNameKhmer) || 0) + 1);
      }
      return acc;
    }, new Map<string, number>())
  )
    .map(([className, hours]) => ({ className, hours }))
    .sort((a, b) => a.className.localeCompare(b.className, 'km', { numeric: true }));

  const currentStudent = {
    admissionNo: formatStudentCode(activeDbStudent?.admissionNumber),
    nameKhmer: activeDbStudent?.khmerName || (loadingDb ? 'កំពុងទាញយក...' : 'មិនទាន់មានសិស្ស'),
    nameEnglish: activeDbStudent?.englishName || 'Secondary Student',
    avatarUrl: activeDbStudent?.photoUrl || '',
    cohort: activeDbClass?.name || activeDbStudent?.currentClassName || '—',
    majorKhmer: activeDbClass?.gradeLevel || activeDbStudent?.currentGradeLevel || 'មធ្យមសិក្សា (ថ្នាក់ទី ៧-១២)',
    majorEnglish: isLowerSec ? 'Lower Secondary (Grades 7-9)' : 'Upper Secondary (Grades 10-12)',
    levelKhmer: isLowerSec ? 'អនុវិទ្យាល័យ (ថ្នាក់ទី ៧-៩)' : 'វិទ្យាល័យ (ថ្នាក់ទី ១០-១២)',
    academicYear: activeDbClass?.academicYearName || '2025-2026',
    advisorKhmer: activeDbClass?.homeroomTeacherName || 'គ្រូបន្ទុកថ្នាក់',
    totalPeriods: activeSchedule.length
  };

  const currentTeacher = {
    employeeNo: activeDbTeacher?.employeeNumber || '—',
    nameKhmer: activeDbTeacher?.khmerName || (loadingDb ? 'កំពុងទាញយក...' : 'មិនទាន់មានគ្រូបង្រៀន'),
    nameEnglish: activeDbTeacher?.englishName || 'Teacher',
    avatarUrl: activeDbTeacher?.photoUrl || '',
    department: activeDbTeacher?.department || (locale === 'km' ? 'គ្រូបង្រៀនមធ្យមសិក្សា' : 'Faculty'),
    specialization: activeDbTeacher?.specialization || (locale === 'km' ? 'មុខវិជ្ជាទូទៅ (MoEYS)' : 'General Teaching'),
    classesLabel:
      distinctTeacherClasses.length > 0
        ? distinctTeacherClasses.join(', ')
        : activeDbTeacher?.assignedClasses?.join(', ') || '—',
    classesCount: distinctTeacherClasses.length || activeDbTeacher?.assignedClasses?.length || 0,
    academicYear: dbClasses[0]?.academicYearName || '2025-2026',
    totalPeriods: activeSchedule.length
  };

  const profileHero = isTeacherMode
    ? {
        codeBadge: currentTeacher.employeeNo,
        secondaryBadge: currentTeacher.department,
        photoUrl: currentTeacher.avatarUrl,
        titleKhmer: `លោកគ្រូ / អ្នកគ្រូ ${currentTeacher.nameKhmer}`,
        titleEnglish: currentTeacher.nameKhmer,
        subtitleEnglish: currentTeacher.nameEnglish,
        detailText: `${currentTeacher.specialization} • ${
          locale === 'km'
            ? `បង្រៀន ${currentTeacher.classesCount} ថ្នាក់`
            : `${currentTeacher.classesCount} Classes`
        }`,
        periodCount: currentTeacher.totalPeriods,
        periodSuffixKm: 'ម៉ោងបង្រៀន/សប្តាហ៍',
        periodSuffixEn: 'Teaching Periods/Week'
      }
    : {
        codeBadge: currentStudent.admissionNo,
        secondaryBadge: currentStudent.cohort,
        photoUrl: currentStudent.avatarUrl,
        titleKhmer: currentStudent.nameKhmer,
        titleEnglish: currentStudent.nameEnglish,
        subtitleEnglish: locale === 'km' ? currentStudent.nameEnglish : currentStudent.nameKhmer,
        detailText: locale === 'km' ? currentStudent.majorKhmer : currentStudent.majorEnglish,
        periodCount: currentStudent.totalPeriods,
        periodSuffixKm: 'ម៉ោង/សប្តាហ៍',
        periodSuffixEn: 'Periods/Week'
      };

  const teacherStandardHours = activeDbTeacher?.standardWorkloadHours || 18;
  const teacherOvertimeHours = Math.max(0, profileHero.periodCount - teacherStandardHours);

  const dailyLectures = activeSchedule
    .filter((s) => s.dayOfWeek === selectedDay)
    .sort((a, b) => a.startTime.localeCompare(b.startTime));

  const standardSchoolBells: { start: string; end: string; session: string }[] = [
    { start: '07:00', end: '07:50', session: 'ម៉ោងទី១ (AM)' },
    { start: '08:00', end: '08:50', session: 'ម៉ោងទី២ (AM)' },
    { start: '09:05', end: '09:55', session: 'ម៉ោងទី៣ (AM)' },
    { start: '10:05', end: '10:55', session: 'ម៉ោងទី៤ (AM)' },
    { start: '14:00', end: '14:50', session: 'ម៉ោងទី៥ (PM)' },
    { start: '15:00', end: '15:50', session: 'ម៉ោងទី៦ (PM)' }
  ];

  const distinctSlotPairs = Array.from(
    new Map(
      activeSchedule.map((s) => [
        `${s.startTime}|${s.endTime}`,
        { start: s.startTime, end: s.endTime }
      ])
    ).values()
  ).sort((a, b) => a.start.localeCompare(b.start));

  const mergedTeachingPairs = (() => {
    if (distinctSlotPairs.length === 0 || isTeacherMode) {
      const map = new Map<string, { start: string; end: string; session: string }>();
      standardSchoolBells.forEach((b) => map.set(b.start, b));
      distinctSlotPairs.forEach((p) => {
        if (!map.has(p.start)) {
          map.set(p.start, {
            start: p.start,
            end: p.end,
            session: p.start < '12:00' ? 'ព្រឹក (AM)' : 'រសៀល (PM)'
          });
        }
      });
      return Array.from(map.values()).sort((a, b) => a.start.localeCompare(b.start));
    }
    return distinctSlotPairs.map((pair) => ({
      start: pair.start,
      end: pair.end,
      session: pair.start < '12:00' ? 'ព្រឹក (AM)' : 'រសៀល (PM)'
    }));
  })();

  const timeSlots: { start: string; end: string; label: string; session: string; isBreak?: boolean }[] = [];
  let insertedBreak = false;
  mergedTeachingPairs.forEach((pair, index) => {
    if (!insertedBreak && pair.start >= '12:00' && index > 0) {
      timeSlots.push({
        start: '11:00',
        end: '14:00',
        label: '11:00 - 14:00',
        session: 'សម្រាកថ្ងៃត្រង់',
        isBreak: true
      });
      insertedBreak = true;
    }
    timeSlots.push({
      start: pair.start,
      end: pair.end,
      label: `${pair.start} - ${pair.end}`,
      session: pair.session
    });
  });

  const baseDays: { key: 'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri' | 'Sat'; km: string; en: string }[] = [
    { key: 'Mon', km: 'ថ្ងៃច័ន្ទ', en: 'Monday' },
    { key: 'Tue', km: 'ថ្ងៃអង្គារ', en: 'Tuesday' },
    { key: 'Wed', km: 'ថ្ងៃពុធ', en: 'Wednesday' },
    { key: 'Thu', km: 'ថ្ងៃព្រហស្បតិ៍', en: 'Thursday' },
    { key: 'Fri', km: 'ថ្ងៃសុក្រ', en: 'Friday' }
  ];
  const hasSaturday = activeSchedule.some((s) => s.dayOfWeek === 'Sat');
  const daysList = hasSaturday
    ? [...baseDays, { key: 'Sat' as const, km: 'ថ្ងៃសៅរ៍', en: 'Saturday' }]
    : baseDays;

  const avatarInitials =
    (profileHero.subtitleEnglish || profileHero.titleKhmer)
      .split(' ')
      .filter(Boolean)
      .map((n) => n[0])
      .join('')
      .slice(0, 2) || profileHero.titleKhmer.charAt(0);

  return (
    <div className="space-y-6">
      {/* HEADER & PROFILE HERO (TEACHER OR STUDENT) */}
      <div className="relative overflow-hidden rounded-3xl border border-slate-200/80 bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 p-6 sm:p-8 text-white shadow-xl">
        <div className="absolute -right-20 -top-20 h-64 w-64 rounded-full bg-blue-500/10 blur-3xl" />
        <div className="absolute -left-20 -bottom-20 h-64 w-64 rounded-full bg-purple-500/10 blur-3xl" />

        <div className="relative z-10 flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5">
            <div className="relative flex h-20 w-20 sm:h-24 sm:w-24 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-500 p-1 shadow-lg shadow-blue-500/30">
              {profileHero.photoUrl ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={profileHero.photoUrl}
                  alt={profileHero.titleEnglish}
                  className="h-full w-full rounded-xl object-cover bg-slate-900"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center rounded-xl bg-slate-900/40 text-xl sm:text-2xl font-black text-white backdrop-blur-sm">
                  {avatarInitials}
                </div>
              )}

              {canEditActiveTeacherPhoto ? (
                <label
                  title={locale === 'km' ? 'បញ្ចូល / ប្តូររូបភាពគ្រូ' : 'Upload Teacher Photo'}
                  className="absolute -bottom-1.5 -right-1.5 flex h-7 w-7 cursor-pointer items-center justify-center rounded-full bg-emerald-500 text-white ring-2 ring-slate-900 shadow-md hover:bg-emerald-400 transition-colors"
                >
                  <Camera className={`h-3.5 w-3.5 ${uploadingPhoto ? 'animate-pulse' : ''}`} />
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    disabled={uploadingPhoto}
                    onChange={handleTeacherPhotoUpload}
                  />
                </label>
              ) : (
                <div className="absolute -bottom-1 -right-1 flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500 ring-2 ring-slate-900">
                  <ShieldCheck className="h-3.5 w-3.5 text-white" />
                </div>
              )}
            </div>

            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-md bg-blue-500/20 px-2.5 py-0.5 text-[11px] font-bold text-blue-300 border border-blue-500/30">
                  {profileHero.codeBadge}
                </span>
                <span className="rounded-md bg-indigo-500/20 px-2.5 py-0.5 text-[11px] font-bold text-indigo-300 border border-indigo-500/30">
                  {profileHero.secondaryBadge}
                </span>
                <span className="rounded-md bg-emerald-500/20 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300 border border-emerald-500/30">
                  {locale === 'km' ? 'គោលការណ៍ក្រសួង (MoEYS)' : 'MoEYS Standard Schedule'}
                </span>
              </div>
              <h1 className="mt-1.5 text-2xl sm:text-3xl font-black tracking-tight text-white">
                {locale === 'km' ? profileHero.titleKhmer : profileHero.titleEnglish}
                <span className="ml-2 text-sm sm:text-base font-normal text-slate-400">
                  ({profileHero.subtitleEnglish})
                </span>
              </h1>
              <p className="mt-1 text-xs sm:text-sm text-slate-300 flex items-center gap-2 flex-wrap">
                {isTeacherMode ? (
                  <School className="h-4 w-4 text-blue-400" />
                ) : (
                  <GraduationCap className="h-4 w-4 text-blue-400" />
                )}
                <span>{profileHero.detailText}</span>
                <span className="text-slate-600">•</span>
                <span>{locale === 'km' ? '១ម៉ោង = ៥០នាទី' : '50 min/period'}</span>
                <span className="text-slate-600">•</span>
                {isTeacherMode ? (
                  <>
                    <span className="text-amber-400 font-semibold">
                      {profileHero.periodCount} / {teacherStandardHours}{' '}
                      {locale === 'km' ? profileHero.periodSuffixKm : profileHero.periodSuffixEn}
                    </span>
                    {teacherOvertimeHours > 0 ? (
                      <span className="rounded-md bg-amber-500/20 border border-amber-400/40 px-2 py-0.5 text-[11px] font-bold text-amber-300">
                        {locale === 'km'
                          ? `លើសបទដ្ឋាន +${teacherOvertimeHours} ម៉ោង (បន្ថែមម៉ោង)`
                          : `+${teacherOvertimeHours}h Overtime (Std ${teacherStandardHours}h)`}
                      </span>
                    ) : profileHero.periodCount === teacherStandardHours ? (
                      <span className="rounded-md bg-emerald-500/20 border border-emerald-400/40 px-2 py-0.5 text-[11px] font-bold text-emerald-300">
                        {locale === 'km'
                          ? `✓ គ្រប់បទដ្ឋាន ${teacherStandardHours} ម៉ោង/សប្តាហ៍`
                          : `✓ Standard ${teacherStandardHours}h/week`}
                      </span>
                    ) : (
                      <span className="rounded-md bg-slate-800/90 border border-slate-700 px-2 py-0.5 text-[11px] font-medium text-slate-300">
                        {locale === 'km'
                          ? `បទដ្ឋានគ្រូឧត្តម៖ ${teacherStandardHours} ម៉ោង/សប្តាហ៍`
                          : `Standard: ${teacherStandardHours}h/week`}
                      </span>
                    )}
                  </>
                ) : (
                  <span className="text-amber-400 font-semibold">
                    {profileHero.periodCount}{' '}
                    {locale === 'km' ? profileHero.periodSuffixKm : profileHero.periodSuffixEn}
                  </span>
                )}
              </p>
            </div>
          </div>

          <div className="flex flex-col items-stretch sm:items-end gap-3">
            {isAdminStaff && (
              <div className="inline-flex rounded-xl bg-slate-800/90 p-1 border border-slate-700/80 self-start sm:self-end">
                <button
                  type="button"
                  onClick={() => setScheduleModeOverride('teacher')}
                  className={`rounded-lg px-3 py-1.5 text-[11px] font-bold transition-all ${
                    isTeacherMode
                      ? 'bg-blue-600 text-white shadow'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {locale === 'km' ? 'កាលវិភាគគ្រូបង្រៀន' : 'Teacher Schedule'}
                </button>
                <button
                  type="button"
                  onClick={() => setScheduleModeOverride('student')}
                  className={`rounded-lg px-3 py-1.5 text-[11px] font-bold transition-all ${
                    !isTeacherMode
                      ? 'bg-blue-600 text-white shadow'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {locale === 'km' ? 'កាលវិភាគសិស្ស' : 'Student Schedule'}
                </button>
              </div>
            )}

            <div className="flex flex-wrap items-end gap-3">
              {isAdminStaff && (
                isTeacherMode ? (
                  <div className="flex flex-col">
                    <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                      {locale === 'km'
                        ? 'ប្តូរលោកគ្រូ-អ្នកគ្រូ (ពីមូលដ្ឋានទិន្នន័យ)'
                        : 'Select Teacher (Database)'}
                    </label>
                    <select
                      value={String(activeDbTeacher?.id || selectedTeacherId)}
                      onChange={(e) => setSelectedTeacherId(e.target.value)}
                      className="rounded-xl border border-slate-700 bg-slate-800/90 px-3.5 py-2 text-xs font-semibold text-white shadow-inner focus:border-blue-500 focus:outline-none"
                    >
                      {dbTeachers.length === 0 ? (
                        <option value="">{loadingDb ? 'Loading...' : 'No teachers in DB'}</option>
                      ) : (
                        dbTeachers.map((tch) => (
                          <option key={tch.id} value={String(tch.id)}>
                            {tch.employeeNumber} - {tch.khmerName} ({tch.specialization || tch.department || 'គ្រូបង្រៀន'})
                          </option>
                        ))
                      )}
                    </select>
                  </div>
                ) : (
                  <div className="flex flex-col">
                    <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                      {locale === 'km' ? 'ប្តូរសិស្ស / ថ្នាក់រៀន (ពីមូលដ្ឋានទិន្នន័យ)' : 'Select Student (Database)'}
                    </label>
                    <select
                      value={String(activeDbStudent?.id || selectedStudentId)}
                      onChange={(e) => setSelectedStudentId(e.target.value)}
                      className="rounded-xl border border-slate-700 bg-slate-800/90 px-3.5 py-2 text-xs font-semibold text-white shadow-inner focus:border-blue-500 focus:outline-none"
                    >
                      {dbStudents.length === 0 ? (
                        <option value="">{loadingDb ? 'Loading...' : 'No students in DB'}</option>
                      ) : (
                        dbStudents.map((stu) => (
                          <option key={stu.id} value={String(stu.id)}>
                            {formatStudentCode(stu.admissionNumber)} - {stu.khmerName} ({stu.currentClassName || '—'})
                          </option>
                        ))
                      )}
                    </select>
                  </div>
                )
              )}

              {canEditActiveTeacherPhoto && (
                <label className="flex cursor-pointer items-center gap-1.5 rounded-xl border border-emerald-400/40 bg-emerald-500/20 px-3.5 py-2 text-xs font-bold text-emerald-200 hover:bg-emerald-500/30 transition-colors">
                  <Camera className="h-4 w-4" />
                  <span>
                    {uploadingPhoto
                      ? locale === 'km'
                        ? 'កំពុងរក្សាទុក...'
                        : 'Saving...'
                      : locale === 'km'
                        ? 'ប្តូររូបគ្រូ'
                        : 'Teacher Photo'}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    disabled={uploadingPhoto}
                    onChange={handleTeacherPhotoUpload}
                  />
                </label>
              )}

              <button
                onClick={() => setIsPrintSlipOpen(true)}
                className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-4 py-2 text-xs font-bold text-white shadow-lg shadow-blue-600/30 transition-all hover:brightness-110 active:scale-95"
              >
                <Printer className="h-4 w-4" />
                <span>{locale === 'km' ? 'បោះពុម្ពកាលវិភាគ' : 'Print Timetable Slip'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* View Mode Tabs Pill */}
        <div className="mt-6 flex flex-wrap gap-2 border-t border-slate-800/80 pt-5">
          <button
            onClick={() => setViewMode('weekly')}
            className={`flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-all ${
              viewMode === 'weekly'
                ? 'bg-blue-600 text-white shadow-md shadow-blue-500/30'
                : 'bg-slate-800/70 text-slate-300 hover:bg-slate-800 hover:text-white'
            }`}
          >
            <CalendarDays className="h-4 w-4" />
            <span>{locale === 'km' ? 'កាលវិភាគប្រចាំសប្តាហ៍' : 'Weekly Timetable'}</span>
          </button>

          <button
            onClick={() => setViewMode('daily')}
            className={`flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-all ${
              viewMode === 'daily'
                ? 'bg-blue-600 text-white shadow-md shadow-blue-500/30'
                : 'bg-slate-800/70 text-slate-300 hover:bg-slate-800 hover:text-white'
            }`}
          >
            <Clock className="h-4 w-4" />
            <span>{locale === 'km' ? 'កាលវិភាគប្រចាំថ្ងៃ (Agenda)' : "Today's Agenda"}</span>
          </button>
        </div>
      </div>

      {/* VIEW MODE 1: WEEKLY TIMETABLE GRID */}
      {viewMode === 'weekly' && (
        <div className="space-y-4">
          <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-black text-slate-800">
                  {isTeacherMode
                    ? locale === 'km'
                      ? 'កាលវិភាគបង្រៀនប្រចាំសប្តាហ៍តាមម៉ោង (ច័ន្ទ – សៅរ៍)'
                      : 'Weekly Teaching Timetable by Hour (Mon – Sat)'
                    : locale === 'km'
                      ? 'កាលវិភាគសិក្សាប្រចាំសប្តាហ៍ (ច័ន្ទ – សៅរ៍)'
                      : 'Weekly Study Timetable (Mon – Sat)'}
                </h2>
                <p className="text-xs text-slate-500">
                  {locale === 'km'
                    ? 'រៀបចំតាមគោលការណ៍ក្រសួងអប់រំ យុវជន និងកីឡា (១ម៉ោង = ៥០នាទី) • ទិន្នន័យផ្ទាល់ពី Database'
                    : 'Structured by MoEYS curriculum guidelines (50 min/period) • Live from SQLite Database'}
                </p>
              </div>
              <div className="flex items-center gap-3 text-xs text-slate-500">
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-blue-500" />
                  <span>{locale === 'km' ? 'មុខវិជ្ជាទ្រឹស្តី' : 'Core Subjects'}</span>
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
                  <span>{locale === 'km' ? 'អនុវត្ត / កុំព្យូទ័រ' : 'Lab / Practical'}</span>
                </span>
              </div>
            </div>

            {isTeacherMode && teacherClassBreakdown.length > 0 && (
              <div className="mt-3 pt-3 border-t border-slate-100 flex flex-wrap items-center gap-2 text-xs">
                <span className="font-bold text-slate-600">
                  {locale === 'km' ? 'បែងចែកតាមថ្នាក់៖' : 'Hours by class:'}
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {teacherClassBreakdown.map((item, idx) => (
                    <span key={item.className} className="inline-flex items-center gap-1.5">
                      {idx > 0 && <span className="text-slate-300 font-bold">|</span>}
                      <span className="inline-flex items-center rounded-lg border border-blue-200 bg-blue-50/90 px-2.5 py-1 font-extrabold text-blue-800">
                        {item.className} • {item.hours} {locale === 'km' ? 'ម៉ោង' : 'h'}
                      </span>
                    </span>
                  ))}
                </div>
                <span
                  className={`sm:ml-auto inline-flex items-center rounded-lg border px-2.5 py-1 font-black ${
                    teacherOvertimeHours > 0
                      ? 'border-amber-300 bg-amber-50 text-amber-800'
                      : 'border-emerald-200 bg-emerald-50 text-emerald-800'
                  }`}
                >
                  {locale === 'km'
                    ? `សរុប៖ ${activeSchedule.length} / ${teacherStandardHours} ម៉ោង/សប្តាហ៍`
                    : `Total: ${activeSchedule.length} / ${teacherStandardHours} h/wk`}
                </span>
              </div>
            )}
          </div>

          <div className="overflow-x-auto rounded-3xl border border-slate-200/80 bg-white shadow-sm">
            <div className="min-w-[900px]">
              <div className={`grid ${daysList.length === 6 ? 'grid-cols-7' : 'grid-cols-6'} border-b border-slate-200 bg-slate-50/80 text-center text-xs font-bold text-slate-700`}>
                <div className="py-3.5 px-3 border-r border-slate-200 text-slate-400 uppercase tracking-wider text-[11px]">
                  {isTeacherMode
                    ? locale === 'km'
                      ? 'ម៉ោងបង្រៀន'
                      : 'Teaching Hour'
                    : locale === 'km'
                      ? 'ម៉ោងសិក្សា'
                      : 'Time Slot'}
                </div>
                {daysList.map(d => (
                  <div key={d.key} className="py-3.5 px-3 border-r last:border-r-0 border-slate-200">
                    <div className="text-slate-800 font-black">{locale === 'km' ? d.km : d.en}</div>
                    <div className="text-[10px] text-slate-400 font-medium">{locale === 'km' ? d.en : d.km}</div>
                  </div>
                ))}
              </div>

              <div className="divide-y divide-slate-100">
                {timeSlots.map(slot => {
                  if (slot.isBreak) {
                    return (
                      <div key={slot.start} className={`grid ${daysList.length === 6 ? 'grid-cols-7' : 'grid-cols-6'} bg-amber-50/40 border-y border-amber-100`}>
                        <div className="py-3 px-3 text-center border-r border-amber-100 flex flex-col justify-center">
                          <span className="text-[11px] font-bold text-amber-700">{slot.label}</span>
                          <span className="text-[9px] text-amber-600/80">{slot.session}</span>
                        </div>
                        <div className={`${daysList.length === 6 ? 'col-span-6' : 'col-span-5'} py-2.5 px-6 flex items-center justify-center gap-2 text-xs font-semibold text-amber-700`}>
                          <Clock className="h-4 w-4 text-amber-600" />
                          <span>{locale === 'km' ? 'សម្រាកថ្ងៃត្រង់ & បរិភោគអាហារ (Lunch Break)' : 'Lunch Break'}</span>
                        </div>
                      </div>
                    );
                  }

                  return (
                    <div key={slot.start} className={`grid ${daysList.length === 6 ? 'grid-cols-7' : 'grid-cols-6'} hover:bg-slate-50/40 transition-colors`}>
                      <div className="py-4 px-3 text-center border-r border-slate-200 bg-slate-50/30 flex flex-col justify-center">
                        <span className="text-xs font-black text-slate-800">{slot.start}</span>
                        <span className="text-[10px] text-slate-400 font-medium">to {slot.end}</span>
                        <span className="mt-1 text-[9px] font-bold uppercase tracking-wider text-blue-600 bg-blue-50 py-0.5 px-1.5 rounded-md inline-block mx-auto">
                          {slot.session}
                        </span>
                      </div>

                      {daysList.map(d => {
                        const cellSessions = activeSchedule.filter(
                          s => s.dayOfWeek === d.key && s.startTime === slot.start
                        );

                        return (
                          <div
                            key={d.key}
                            className="p-2 border-r last:border-r-0 border-slate-200 min-h-[115px] flex flex-col justify-between gap-1.5"
                          >
                            {cellSessions.length > 0 ? (
                              cellSessions.map((session) => (
                                <div
                                  key={session.id}
                                  className={`flex flex-col justify-between h-full rounded-2xl p-3 text-white shadow-md bg-gradient-to-br ${session.color}`}
                                >
                                  <div>
                                    <div className="flex items-center justify-between gap-1 mb-1">
                                      <span className="rounded-md bg-black/25 px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-white">
                                        {session.courseCode}
                                      </span>
                                      <span className="text-[10px] font-bold text-white/90 bg-white/20 px-1.5 py-0.2 rounded">
                                        {locale === 'km' ? '៥០នាទី' : '50m'}
                                      </span>
                                    </div>

                                    {isTeacherMode ? (
                                      <>
                                        <h4 className="text-sm font-black leading-snug text-white flex items-center gap-1.5">
                                          <School className="h-3.5 w-3.5 shrink-0 text-white/95" />
                                          <span className="truncate">{session.classNameKhmer}</span>
                                        </h4>
                                        <p className="mt-1 inline-flex items-center rounded-md bg-white/20 px-2 py-0.5 text-[11px] font-bold text-white max-w-full">
                                          <span className="truncate">
                                            {stripSubjectGradeSuffix(
                                              locale === 'km' ? session.courseKhmer : session.courseEnglish
                                            )}
                                          </span>
                                        </p>
                                      </>
                                    ) : (
                                      <>
                                        <h4 className="text-xs font-black leading-tight text-white line-clamp-2">
                                          {locale === 'km' ? session.courseKhmer : session.courseEnglish}
                                        </h4>
                                        <p className="mt-1 text-[10px] text-white/85 font-medium flex items-center gap-1.5">
                                          {session.teacherPhotoUrl ? (
                                            /* eslint-disable-next-line @next/next/no-img-element */
                                            <img
                                              src={session.teacherPhotoUrl}
                                              alt={session.lecturerKhmer}
                                              className="h-4 w-4 rounded-full object-cover ring-1 ring-white/60 shrink-0"
                                            />
                                          ) : (
                                            <User className="h-3 w-3 shrink-0" />
                                          )}
                                          <span className="truncate">
                                            {locale === 'km' ? session.lecturerKhmer : session.lecturerEnglish}
                                          </span>
                                        </p>
                                      </>
                                    )}
                                  </div>

                                  <div className="mt-2 flex items-center gap-1.5 rounded-xl bg-black/25 px-2 py-1 text-[10px] font-bold text-amber-200">
                                    <MapPin className="h-3 w-3 text-amber-300 shrink-0" />
                                    <span className="truncate">{session.roomCode}</span>
                                  </div>
                                </div>
                              ))
                            ) : (
                              <div className="h-full rounded-xl border border-dashed border-slate-100 p-2 flex items-center justify-center text-[10px] text-slate-300">
                                —
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* VIEW MODE 2: DAILY AGENDA */}
      {viewMode === 'daily' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
            <div className="flex items-center gap-2">
              <Calendar className="h-5 w-5 text-blue-600" />
              <span className="text-sm font-bold text-slate-800">
                {locale === 'km' ? 'ជ្រើសរើសថ្ងៃដើម្បីមើលកាលវិភាគ៖' : 'Select Day to View Agenda:'}
              </span>
            </div>

            <div className="flex flex-wrap gap-2">
              {daysList.map(d => (
                <button
                  key={d.key}
                  onClick={() => setSelectedDay(d.key)}
                  className={`rounded-xl px-4 py-2 text-xs font-bold transition-all ${
                    selectedDay === d.key
                      ? 'bg-blue-600 text-white shadow-md shadow-blue-500/30'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {locale === 'km' ? d.km : d.en}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <div>
                <h3 className="text-lg font-black text-slate-900">
                  {daysList.find(d => d.key === selectedDay)?.[locale === 'km' ? 'km' : 'en']} —{' '}
                  {isTeacherMode
                    ? locale === 'km'
                      ? 'កាលវិភាគបង្រៀនតាមម៉ោង'
                      : 'Daily Teaching Schedule'
                    : locale === 'km'
                      ? 'កាលវិភាគសិក្សា'
                      : 'Daily Schedule'}
                </h3>
                <p className="text-xs text-slate-500">
                  {dailyLectures.length}{' '}
                  {isTeacherMode
                    ? locale === 'km'
                      ? 'ម៉ោងបង្រៀនក្នុងថ្ងៃនេះ'
                      : 'teaching periods scheduled for this day'
                    : locale === 'km'
                      ? 'ម៉ោងសិក្សាក្នុងថ្ងៃនេះ'
                      : 'periods scheduled for this day'}
                </p>
              </div>
              <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-blue-600 border border-blue-200">
                {profileHero.secondaryBadge}
              </span>
            </div>

            {dailyLectures.length === 0 ? (
              <div className="py-16 text-center">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
                  <Calendar className="h-7 w-7" />
                </div>
                <h4 className="mt-3 text-sm font-bold text-slate-700">
                  {isTeacherMode
                    ? locale === 'km'
                      ? 'ពុំមានម៉ោងបង្រៀននៅថ្ងៃនេះទេ'
                      : 'No Teaching Periods Scheduled'
                    : locale === 'km'
                      ? 'ពុំមានម៉ោងសិក្សានៅថ្ងៃនេះទេ'
                      : 'No Classes Scheduled'}
                </h4>
              </div>
            ) : (
              <div className="mt-6 space-y-4">
                {dailyLectures.map((item, index) => (
                  <div
                    key={item.id}
                    className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 rounded-2xl border border-slate-200/80 bg-slate-50/60 p-5 hover:bg-slate-50 transition-all"
                  >
                    <div className="flex items-start gap-4">
                      <div className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-xl bg-blue-600 text-white shadow-md shadow-blue-500/20">
                        <span className="text-[10px] font-bold uppercase">{item.dayOfWeek}</span>
                        <span className="text-sm font-black">#{index + 1}</span>
                      </div>

                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-md bg-blue-100 text-blue-700 px-2.5 py-0.5 text-xs font-black">
                            {item.courseCode}
                          </span>
                          <span className="text-xs font-bold text-slate-500 flex items-center gap-1">
                            <Clock className="h-3.5 w-3.5 text-slate-400" />
                            {item.startTime} - {item.endTime}
                          </span>
                          <span className="rounded-md bg-slate-200 text-slate-700 px-2 py-0.5 text-[10px] font-bold">
                            {locale === 'km' ? '៥០ នាទី (១ ម៉ោងសិក្សា)' : '50 min (1 Period)'}
                          </span>
                        </div>

                        {isTeacherMode ? (
                          <>
                            <h4 className="mt-1.5 text-base font-black text-slate-900 flex items-center gap-2">
                              <School className="h-4 w-4 text-blue-600 shrink-0" />
                              <span>{item.classNameKhmer}</span>
                            </h4>
                            <div className="mt-1 text-xs font-bold text-blue-700">
                              {locale === 'km' ? 'មុខវិជ្ជា៖ ' : 'Subject: '}
                              {stripSubjectGradeSuffix(locale === 'km' ? item.courseKhmer : item.courseEnglish)}
                            </div>
                          </>
                        ) : (
                          <>
                            <h4 className="mt-1.5 text-base font-black text-slate-900">
                              {locale === 'km' ? item.courseKhmer : item.courseEnglish}
                            </h4>

                            <div className="mt-2 flex items-center gap-2 text-xs text-slate-600">
                              {item.teacherPhotoUrl ? (
                                /* eslint-disable-next-line @next/next/no-img-element */
                                <img
                                  src={item.teacherPhotoUrl}
                                  alt={item.lecturerKhmer}
                                  className="h-5 w-5 rounded-full object-cover border border-slate-300"
                                />
                              ) : (
                                <User className="h-3.5 w-3.5 text-blue-500" />
                              )}
                              <span className="font-medium">
                                {locale === 'km' ? item.lecturerKhmer : item.lecturerEnglish}
                              </span>
                            </div>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="text-right border-t md:border-t-0 pt-3 md:pt-0 w-full md:w-auto border-slate-200">
                      <div className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">
                        {locale === 'km' ? 'បន្ទប់សិក្សា' : 'Classroom'}
                      </div>
                      <div className="text-lg font-black text-blue-600">{item.roomCode}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* PRINT TIMETABLE SLIP MODAL */}
      {isPrintSlipOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm overflow-y-auto">
          <div className="relative w-full max-w-4xl rounded-3xl bg-white p-6 sm:p-10 shadow-2xl my-8">
            <div className="flex items-center justify-between pb-4 border-b border-slate-200 print:hidden">
              <h3 className="text-lg font-black text-slate-900">
                {isTeacherMode
                  ? locale === 'km'
                    ? 'ប័ណ្ណកាលវិភាគបង្រៀនប្រចាំសប្តាហ៍ (ព្រីន)'
                    : 'Printable Teacher Teaching Timetable'
                  : locale === 'km'
                    ? 'ប័ណ្ណកាលវិភាគសិក្សាប្រចាំសប្តាហ៍ (ព្រីន)'
                    : 'Printable Weekly Timetable Slip'}
              </h3>
              <div className="flex gap-2">
                <button
                  onClick={() => window.print()}
                  className="flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white shadow-md hover:bg-blue-700"
                >
                  <Printer className="h-4 w-4" />
                  <span>{locale === 'km' ? 'បោះពុម្ព (Print / Save PDF)' : 'Print / Save PDF'}</span>
                </button>
                <button
                  onClick={() => setIsPrintSlipOpen(false)}
                  className="rounded-xl p-2 bg-slate-100 text-slate-500 hover:bg-slate-200"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="mt-6 text-center border-b-2 border-slate-900 pb-5">
              <div className="text-xs font-bold uppercase tracking-widest text-blue-700">
                ព្រះរាជាណាចក្រកម្ពុជា • ក្រសួងអប់រំ យុវជន និងកីឡា
              </div>
              <h2 className="mt-1 text-2xl font-black text-slate-900">
                {isTeacherMode ? 'តារាងកាលវិភាគបង្រៀនប្រចាំសប្តាហ៍' : 'តារាងកាលវិភាគសិក្សាប្រចាំសប្តាហ៍'}
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                {isTeacherMode
                  ? `${currentTeacher.department} • ឆ្នាំសិក្សា ${currentTeacher.academicYear} • ១ម៉ោង = ៥០នាទី`
                  : `${currentStudent.levelKhmer} • ឆ្នាំសិក្សា ${currentStudent.academicYear} • ១ម៉ោង = ៥០នាទី`}
              </p>
            </div>

            <div className="my-5 flex flex-col sm:flex-row items-center gap-4 rounded-xl bg-slate-50 p-4 border border-slate-200 text-xs">
              {profileHero.photoUrl && (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={profileHero.photoUrl}
                  alt={profileHero.titleKhmer}
                  className="h-16 w-16 rounded-xl object-cover border border-slate-300 shrink-0"
                />
              )}
              <div className="grid flex-1 grid-cols-2 sm:grid-cols-4 gap-4 w-full">
                <div>
                  <span className="text-[10px] text-slate-500 uppercase font-bold block">
                    {isTeacherMode ? 'អត្តលេខគ្រូ (ID):' : 'អត្តលេខសិស្ស (ID):'}
                  </span>
                  <span className="font-black text-slate-900">{profileHero.codeBadge}</span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 uppercase font-bold block">
                    {isTeacherMode ? 'ឈ្មោះគ្រូបង្រៀន (Teacher):' : 'ឈ្មោះសិស្ស (Name):'}
                  </span>
                  <span className="font-black text-slate-900">
                    {isTeacherMode
                      ? `${currentTeacher.nameKhmer} (${currentTeacher.nameEnglish})`
                      : `${currentStudent.nameKhmer} (${currentStudent.nameEnglish})`}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 uppercase font-bold block">
                    {isTeacherMode ? 'មុខវិជ្ជាជំនាញ / ថ្នាក់:' : 'ថ្នាក់រៀន (Class):'}
                  </span>
                  <span className="font-black text-blue-700">
                    {isTeacherMode ? currentTeacher.specialization : currentStudent.cohort}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 uppercase font-bold block">
                    {isTeacherMode ? 'ម៉ោងបង្រៀនសរុប (បទដ្ឋាន ១៨):' : 'ម៉ោងសិក្សាសរុប (Weekly Hours):'}
                  </span>
                  <span className={`font-black ${isTeacherMode && teacherOvertimeHours > 0 ? 'text-amber-700' : 'text-emerald-700'}`}>
                    {isTeacherMode
                      ? `${profileHero.periodCount} / ${teacherStandardHours} ម៉ោង/សប្តាហ៍${teacherOvertimeHours > 0 ? ` (លើស +${teacherOvertimeHours} ម៉ោង)` : ''}`
                      : `${profileHero.periodCount} ម៉ោង/សប្តាហ៍`}
                  </span>
                </div>
              </div>
            </div>

            <div className="overflow-hidden rounded-xl border border-slate-300">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-100 border-b border-slate-300 text-[11px] font-black text-slate-800">
                    <th className="p-2.5 border-r border-slate-300">ថ្ងៃបង្រៀន/សិក្សា (Day)</th>
                    <th className="p-2.5 border-r border-slate-300">ម៉ោង (Time)</th>
                    <th className="p-2.5 border-r border-slate-300">កូដ & មុខវិជ្ជា (Subject)</th>
                    <th className="p-2.5 border-r border-slate-300">រយៈពេល</th>
                    <th className="p-2.5 border-r border-slate-300">
                      {isTeacherMode ? 'ថ្នាក់បង្រៀន (Class)' : 'គ្រូបង្រៀន (Teacher)'}
                    </th>
                    <th className="p-2.5">បន្ទប់សិក្សា (Room)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {activeSchedule.map((session, idx) => (
                    <tr key={idx} className="hover:bg-slate-50">
                      <td className="p-2.5 font-bold border-r border-slate-200 text-blue-700">
                        {daysList.find(d => d.key === session.dayOfWeek)?.km} ({session.dayOfWeek})
                      </td>
                      <td className="p-2.5 font-semibold border-r border-slate-200 whitespace-nowrap">
                        {session.startTime} - {session.endTime}
                      </td>
                      <td className="p-2.5 border-r border-slate-200">
                        <span className="font-bold text-slate-900">{session.courseCode}:</span>{' '}
                        {isTeacherMode ? stripSubjectGradeSuffix(session.courseKhmer) : session.courseKhmer}
                      </td>
                      <td className="p-2.5 text-center font-bold border-r border-slate-200">
                        ៥០ នាទី
                      </td>
                      <td className="p-2.5 border-r border-slate-200 font-semibold text-slate-800">
                        {isTeacherMode ? session.classNameKhmer : session.lecturerKhmer}
                      </td>
                      <td className="p-2.5 font-black text-blue-700">
                        {session.roomCode}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-6 flex justify-between items-end pt-4 border-t border-slate-200 text-xs text-slate-500">
              <div>
                <p>{isTeacherMode ? 'ហត្ថលេខាគ្រូបង្រៀន:' : 'គ្រូបន្ទុកថ្នាក់ (Homeroom Teacher):'}</p>
                <p className="font-bold text-slate-900">
                  {isTeacherMode ? currentTeacher.nameKhmer : currentStudent.advisorKhmer}
                </p>
              </div>
              <div className="text-right">
                <p>រៀបចំតាមកម្មវិធីសិក្សាក្រសួងអប់រំ យុវជន និងកីឡា</p>
                <p className="font-bold text-slate-800 mt-1">
                  ឆ្នាំសិក្សា {isTeacherMode ? currentTeacher.academicYear : currentStudent.academicYear}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
