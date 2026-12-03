'use client';

import React, { useEffect, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/context/LanguageContext';
import { api } from '@/lib/api';
import { Teacher, SchoolClass } from '@/lib/types';
import { compressImageToDataUrl, findTeacherForUser, getHomeroomClassesForUser } from '@/lib/imageUtils';
import ChangePasswordModal from './ChangePasswordModal';
import {
  CalendarDays,
  CalendarCheck,
  Award,
  Users,
  Megaphone,
  Sparkles,
  ArrowRight,
  Camera,
  KeyRound
} from 'lucide-react';

interface TeacherPortalViewProps {
  onNavigate: (tab: string) => void;
}

export default function TeacherPortalView({ onNavigate }: TeacherPortalViewProps) {
  const { user } = useAuth();
  const { locale } = useLanguage();
  const [matchedTeacher, setMatchedTeacher] = useState<Teacher | null>(null);
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [isChangePasswordOpen, setIsChangePasswordOpen] = useState(false);

  useEffect(() => {
    let active = true;
    const cached = api.cached.getTeachers();
    const cachedClasses = api.cached.getClasses();
    if ((cached?.data || cachedClasses?.data) && active) {
      Promise.resolve().then(() => {
        if (!active) return;
        const found = findTeacherForUser(cached?.data || [], user);
        if (found) setMatchedTeacher(found);
        if (cachedClasses?.data) setClasses(cachedClasses.data);
      });
    }
    Promise.all([api.getTeachers(), api.getClasses()]).then(([tRes, cRes]) => {
      if (!active) return;
      if (tRes.success && tRes.data) {
        const found = findTeacherForUser(tRes.data, user);
        if (found) setMatchedTeacher(found);
      }
      if (cRes.success && cRes.data) {
        setClasses(cRes.data);
      }
    });
    return () => {
      active = false;
    };
  }, [user]);

  const homeroomClasses = getHomeroomClassesForUser(
    classes,
    user,
    matchedTeacher ? [matchedTeacher] : undefined
  );

  const handlePortalPhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !matchedTeacher) return;
    setUploadingPhoto(true);
    try {
      const dataUrl = await compressImageToDataUrl(file, 256, 0.85);
      const res = await api.uploadTeacherPhoto(matchedTeacher.id, dataUrl);
      if (res.success && res.data) {
        setMatchedTeacher(res.data);
      }
    } finally {
      setUploadingPhoto(false);
      e.target.value = '';
    }
  };

  const teacherName = locale === 'km' 
    ? (user?.fullNameKhmer || 'លោកគ្រូ-អ្នកគ្រូ') 
    : (user?.fullNameEnglish || 'Teacher');

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-blue-700 via-indigo-700 to-blue-800 p-8 text-white shadow-xl">
        <div className="absolute -right-10 -bottom-10 h-64 w-64 rounded-full bg-white/10 blur-2xl" />
        <div className="absolute right-20 top-4 h-32 w-32 rounded-full bg-blue-400/20 blur-xl" />

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold backdrop-blur-md">
                <Sparkles className="h-3.5 w-3.5 text-amber-300" />
                <span>{locale === 'km' ? 'ទំព័រដើមលោកគ្រូ-អ្នកគ្រូ' : 'Teacher Portal'}</span>
              </div>
              {homeroomClasses.length > 0 && (
                <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-400/20 border border-emerald-300/30 px-3 py-1 text-xs font-bold text-emerald-100">
                  <span>
                    {locale === 'km'
                      ? `🏠 គ្រូបន្ទុកថ្នាក់៖ ${homeroomClasses.map((c) => c.name).join(', ')}`
                      : `🏠 Homeroom: ${homeroomClasses.map((c) => c.name).join(', ')}`}
                  </span>
                </div>
              )}
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
              {locale === 'km' ? `សូមស្វាគមន៍ លោកគ្រូ / អ្នកគ្រូ ${teacherName}` : `Welcome, ${teacherName}!`}
            </h1>
            <p className="text-sm text-blue-100 max-w-xl leading-relaxed">
              {locale === 'km'
                ? 'នេះជាគេហទំព័រផ្ទាល់ខ្លួនសម្រាប់លោកគ្រូ-អ្នកគ្រូ ដើម្បីស្រង់វត្តមានសិស្ស បញ្ចូលពិន្ទុ និងពិនិត្យកាលវិភាគបង្រៀនប្រចាំសប្តាហ៍។'
                : 'Your dedicated portal to manage class attendance, record student exam grades, and view your weekly schedule.'}
            </p>
            <div className="pt-2 flex flex-wrap items-center gap-3 text-xs text-blue-200">
              <span>📧 Gmail: <strong className="text-white">{user?.email || user?.username}</strong></span>
              {user?.phone && <span>📱 ទូរស័ព្ទ: <strong className="text-white">{user.phone}</strong></span>}
              <button
                type="button"
                onClick={() => setIsChangePasswordOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 px-3 py-1.5 text-xs font-bold text-white transition-colors"
              >
                <KeyRound className="h-3.5 w-3.5 text-amber-300" />
                <span>{locale === 'km' ? 'ប្តូរពាក្យសម្ងាត់' : 'Change Password'}</span>
              </button>
            </div>
          </div>

          <div className="shrink-0">
            <div className="relative group">
              {matchedTeacher?.photoUrl ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={matchedTeacher.photoUrl}
                  alt={teacherName}
                  className="h-24 w-24 rounded-2xl object-cover shadow-lg border-2 border-white/30 bg-slate-900"
                />
              ) : (
                <div className="flex h-24 w-24 items-center justify-center rounded-2xl bg-white/15 text-3xl font-black shadow-inner border border-white/20">
                  {teacherName.charAt(0)}
                </div>
              )}
              {matchedTeacher && (
                <label
                  title={locale === 'km' ? 'ប្តូររូបភាពគ្រូ' : 'Upload Teacher Photo'}
                  className="absolute -bottom-2 -right-2 flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl bg-white text-blue-700 shadow-lg ring-2 ring-blue-700 hover:bg-blue-50 transition-colors"
                >
                  <Camera className={`h-4 w-4 ${uploadingPhoto ? 'animate-pulse' : ''}`} />
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    disabled={uploadingPhoto}
                    onChange={handlePortalPhotoUpload}
                  />
                </label>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Main Action Portals Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {/* Card 1: Attendance */}
        <div 
          onClick={() => onNavigate('attendance')}
          className="group cursor-pointer rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm hover:shadow-lg hover:border-blue-400 transition-all active:scale-[0.99] flex flex-col justify-between"
        >
          <div>
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 mb-4 group-hover:bg-emerald-600 group-hover:text-white transition-colors">
              <CalendarCheck className="h-6 w-6" />
            </div>
            <h3 className="text-lg font-bold text-slate-900 group-hover:text-blue-600 transition-colors">
              {locale === 'km' ? 'ស្រង់វត្តមានសិស្ស' : 'Mark Attendance'}
            </h3>
            <p className="mt-1.5 text-xs text-slate-500 leading-relaxed">
              {locale === 'km' 
                ? 'កត់ត្រាវត្តមានសិស្សប្រចាំថ្ងៃ (មានវត្តមាន, អវត្តមាន, ច្បាប់, ឬយឺត) តាមថ្នាក់នីមួយៗ'
                : 'Record daily student attendance (Present, Absent, Leave, Late) by class.'}
            </p>
          </div>
          <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between text-xs font-bold text-emerald-600">
            <span>{locale === 'km' ? 'ចូលទៅកាន់ការស្រង់វត្តមាន' : 'Go to Attendance'}</span>
            <ArrowRight className="h-4 w-4 transform group-hover:translate-x-1 transition-transform" />
          </div>
        </div>

        {/* Card 2: Grades & Scores */}
        <div 
          onClick={() => onNavigate('grades')}
          className="group cursor-pointer rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm hover:shadow-lg hover:border-blue-400 transition-all active:scale-[0.99] flex flex-col justify-between"
        >
          <div>
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-50 text-amber-600 mb-4 group-hover:bg-amber-600 group-hover:text-white transition-colors">
              <Award className="h-6 w-6" />
            </div>
            <h3 className="text-lg font-bold text-slate-900 group-hover:text-blue-600 transition-colors">
              {locale === 'km' ? 'បញ្ចូលពិន្ទុ និងចំណាត់ថ្នាក់' : 'Enter Grades & Ranking'}
            </h3>
            <p className="mt-1.5 text-xs text-slate-500 leading-relaxed">
              {locale === 'km'
                ? 'បញ្ចូលពិន្ទុប្រចាំខែ និងឆមាសសម្រាប់មុខវិជ្ជាដែលលោកគ្រូ-អ្នកគ្រូបង្រៀន'
                : 'Enter monthly and semester scores for your assigned subjects.'}
            </p>
          </div>
          <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between text-xs font-bold text-amber-600">
            <span>{locale === 'km' ? 'ចូលទៅបញ្ចូលពិន្ទុ' : 'Enter Exam Grades'}</span>
            <ArrowRight className="h-4 w-4 transform group-hover:translate-x-1 transition-transform" />
          </div>
        </div>

        {/* Card 3: Teaching Schedule */}
        <div 
          onClick={() => onNavigate('schedule')}
          className="group cursor-pointer rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm hover:shadow-lg hover:border-blue-400 transition-all active:scale-[0.99] flex flex-col justify-between"
        >
          <div>
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-600 mb-4 group-hover:bg-blue-600 group-hover:text-white transition-colors">
              <CalendarDays className="h-6 w-6" />
            </div>
            <h3 className="text-lg font-bold text-slate-900 group-hover:text-blue-600 transition-colors">
              {locale === 'km' ? 'កាលវិភាគបង្រៀន' : 'Teaching Timetable'}
            </h3>
            <p className="mt-1.5 text-xs text-slate-500 leading-relaxed">
              {locale === 'km'
                ? 'ពិនិត្យម៉ោងបង្រៀន និងបន្ទប់សិក្សាតាមកាលវិភាគស្តង់ដារក្រសួង MoEYS'
                : 'Check your weekly schedule, periods, and assigned classrooms.'}
            </p>
          </div>
          <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between text-xs font-bold text-blue-600">
            <span>{locale === 'km' ? 'មើលកាលវិភាគបង្រៀន' : 'View Timetable'}</span>
            <ArrowRight className="h-4 w-4 transform group-hover:translate-x-1 transition-transform" />
          </div>
        </div>
      </div>

      {/* Secondary Quick Links */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* Class Students */}
        <div 
          onClick={() => onNavigate('students')}
          className="group cursor-pointer rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm hover:shadow-md transition-all flex items-center justify-between"
        >
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
              <Users className="h-6 w-6" />
            </div>
            <div>
              <h4 className="text-sm font-bold text-slate-900 group-hover:text-blue-600 transition-colors">
                {locale === 'km' ? 'បញ្ជីឈ្មោះសិស្ស' : 'Student Directory'}
              </h4>
              <p className="text-xs text-slate-500">
                {locale === 'km' ? 'មើលព័ត៌មានលម្អិត និងលេខទំនាក់ទំនងរបស់សិស្ស' : 'Browse enrolled students and class lists'}
              </p>
            </div>
          </div>
          <ArrowRight className="h-4 w-4 text-slate-400 group-hover:text-blue-600 group-hover:translate-x-1 transition-all" />
        </div>

        {/* Announcements */}
        <div 
          onClick={() => onNavigate('announcements')}
          className="group cursor-pointer rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm hover:shadow-md transition-all flex items-center justify-between"
        >
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
              <Megaphone className="h-6 w-6" />
            </div>
            <div>
              <h4 className="text-sm font-bold text-slate-900 group-hover:text-blue-600 transition-colors">
                {locale === 'km' ? 'សេចក្តីជូនដំណឹងសាលា' : 'School Bulletins'}
              </h4>
              <p className="text-xs text-slate-500">
                {locale === 'km' ? 'ទទួលបានដំណឹងថ្មីៗពីគណៈគ្រប់គ្រងសាលា' : 'Read latest announcements and official notices'}
              </p>
            </div>
          </div>
          <ArrowRight className="h-4 w-4 text-slate-400 group-hover:text-blue-600 group-hover:translate-x-1 transition-all" />
        </div>
      </div>

      <ChangePasswordModal
        isOpen={isChangePasswordOpen}
        onClose={() => setIsChangePasswordOpen(false)}
        locale={locale}
      />
    </div>
  );
}
