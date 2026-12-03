'use client';

import React, { useEffect, useState } from 'react';
import { useLanguage } from '@/context/LanguageContext';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/lib/api';
import { getHomeroomClassesForUser } from '@/lib/imageUtils';
import { formatStudentCode } from '@/lib/studentUtils';
import { GRADE_PERIODS, calculateHighSchoolGrade, isSubjectApplicable } from '@/lib/grading';
import StudentPromotionModal from './StudentPromotionModal';
import {
  SchoolClass,
  Subject,
  Teacher,
  ClassSheetSubject,
  ClassSheetStudentRow,
  GradeSubmissionNotification,
  GradeSubmissionStatus
} from '@/lib/types';
import {
  Award,
  GraduationCap,
  Save,
  Send,
  ClipboardCheck,
  CheckCircle2,
  Plus,
  AlertCircle,
  Search,
  Users,
  ShieldCheck,
  Calendar
} from 'lucide-react';

interface GradesViewProps {
  initialTarget?: { classId: number; period: string; key: number } | null;
}

export default function GradesView({ initialTarget }: GradesViewProps = {}) {
  const { t, locale } = useLanguage();
  const { user, hasRole } = useAuth();
  const isTeacher = user?.role === 'Teacher';
  const isAdminReviewer =
    user?.role === 'SuperAdmin' ||
    user?.role === 'SchoolAdmin' ||
    user?.role === 'Principal';
  const canPromote = hasRole('SuperAdmin', 'SchoolAdmin', 'Principal', 'Registrar');

  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [allSubjects, setAllSubjects] = useState<Subject[]>([]);

  const [selectedClassId, setSelectedClassId] = useState<number>(initialTarget?.classId || 0);
  const [selectedPeriod, setSelectedPeriod] = useState<string>(initialTarget?.period || 'sem1');
  const [gradeSubmissions, setGradeSubmissions] = useState<GradeSubmissionNotification[]>([]);
  const [gradeSubmissionStatus, setGradeSubmissionStatus] = useState<GradeSubmissionStatus | null>(null);
  const [studentSearch, setStudentSearch] = useState('');
  const [sheetSubjects, setSheetSubjects] = useState<ClassSheetSubject[]>([]);
  const [sheetRows, setSheetRows] = useState<ClassSheetStudentRow[]>([]);
  const [dirtyCells, setDirtyCells] = useState<Record<string, number | null>>({});
  const [extraSubjectId, setExtraSubjectId] = useState<number>(0);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [showPromotionModal, setShowPromotionModal] = useState(false);

  const handlePromotionCompleted = async (summary: string) => {
    setFeedback({ type: 'success', text: `បានតម្លើងថ្នាក់សិស្សប្រចាំឆ្នាំជោគជ័យ៖ ${summary}` });
    const clsRes = await api.getClasses();
    if (clsRes.success && clsRes.data) setClasses(clsRes.data);
    await loadScoreSheet(selectedClassId, selectedPeriod);
  };

  const loadGradeSubmissions = async () => {
    if (!isAdminReviewer) return;
    const res = await api.getGradeSubmissions(true);
    if (res.success && res.data) {
      setGradeSubmissions(res.data);
    }
  };

  useEffect(() => {
    if (!initialTarget) return;
    Promise.resolve().then(() => {
      if (initialTarget.classId > 0) setSelectedClassId(initialTarget.classId);
      if (initialTarget.period) setSelectedPeriod(initialTarget.period);
    });
  }, [initialTarget]);

  useEffect(() => {
    if (!isAdminReviewer) return;
    Promise.resolve().then(() => {
      loadGradeSubmissions();
    });
  }, [isAdminReviewer]);

  const loadScoreSheet = async (clsId?: number, period?: string) => {
    const activePeriod = period || selectedPeriod;
    const targetCls = clsId && clsId > 0 ? clsId : undefined;

    const cachedSheet = api.cached.getClassScoreSheet(targetCls, activePeriod);
    if (cachedSheet?.success && cachedSheet.data) {
      setSheetSubjects(cachedSheet.data.subjects);
      setSheetRows(cachedSheet.data.students);
    }

    const [res, statusRes] = await Promise.all([
      api.getClassScoreSheet(targetCls, activePeriod),
      targetCls ? api.getGradeSubmissionStatus(targetCls, activePeriod) : Promise.resolve(null)
    ]);
    if (res.success && res.data) {
      setSheetSubjects(res.data.subjects);
      setSheetRows(res.data.students);
      setDirtyCells({});
    }
    if (statusRes?.success && statusRes.data) {
      setGradeSubmissionStatus(statusRes.data);
    } else {
      setGradeSubmissionStatus(null);
    }
  };

  useEffect(() => {
    async function init() {
      const cCls = api.cached.getClasses();
      const cSubj = api.cached.getSubjects();
      const cTch = user?.role === 'Teacher' ? api.cached.getTeachers() : null;
      let cachedClassId = 0;

      if (cTch?.success && cTch.data) {
        setTeachers(cTch.data);
      }
      if (cSubj?.success && cSubj.data) {
        setAllSubjects(cSubj.data);
        if (cSubj.data.length > 0) setExtraSubjectId(cSubj.data[0].id);
      }
      const cachedHr =
        cCls?.success && cCls.data
          ? getHomeroomClassesForUser(cCls.data, user, cTch?.data)
          : [];
      if (cCls?.success && cCls.data) {
        setClasses(cCls.data);
        const scopedCachedClasses = user?.role === 'Teacher' && cachedHr.length > 0 ? cachedHr : cCls.data;
        if (initialTarget?.classId && scopedCachedClasses.some(c => c.id === initialTarget.classId)) {
          cachedClassId = initialTarget.classId;
          setSelectedClassId(cachedClassId);
        } else if (scopedCachedClasses.length > 0) {
          cachedClassId = scopedCachedClasses[0].id;
          setSelectedClassId(cachedClassId);
        }
      }

      const initialPeriod = initialTarget?.period || 'sem1';
      const cSheet = api.cached.getClassScoreSheet(cachedClassId > 0 ? cachedClassId : undefined, initialPeriod);
      if (cSheet?.success && cSheet.data) {
        setSheetSubjects(cSheet.data.subjects);
        setSheetRows(cSheet.data.students);
      }

      if (cCls?.data?.length && cSubj?.data?.length && cSheet?.data) {
        setLoading(false);
      } else {
        setLoading(true);
      }

      const [clsRes, subjRes, tchRes] = await Promise.all([
        api.getClasses(),
        api.getSubjects(),
        user?.role === 'Teacher' ? api.getTeachers() : Promise.resolve(null)
      ]);

      const loadedTeachers = tchRes?.success && tchRes.data ? tchRes.data : cTch?.data || [];
      if (tchRes?.success && tchRes.data) {
        setTeachers(tchRes.data);
      }
      if (subjRes.success && subjRes.data) {
        setAllSubjects(subjRes.data);
        if (subjRes.data.length > 0) setExtraSubjectId(prev => prev > 0 ? prev : subjRes.data![0].id);
      }
      let initialClassId = cachedClassId;
      const loadedHr =
        clsRes.success && clsRes.data
          ? getHomeroomClassesForUser(clsRes.data, user, loadedTeachers)
          : [];
      if (clsRes.success && clsRes.data) {
        setClasses(clsRes.data);
        const scopedClasses = user?.role === 'Teacher' && loadedHr.length > 0 ? loadedHr : clsRes.data;
        if (initialTarget?.classId && scopedClasses.some(c => c.id === initialTarget.classId)) {
          initialClassId = initialTarget.classId;
          setSelectedClassId(initialClassId);
        } else if (scopedClasses.length > 0) {
          initialClassId = scopedClasses[0].id;
          setSelectedClassId(prev =>
            scopedClasses.some(c => c.id === prev) ? prev : initialClassId
          );
        }
      }
      await loadScoreSheet(initialClassId, initialPeriod);
      setLoading(false);
    }
    init();
  }, []);

  useEffect(() => {
    if (!loading) {
      loadScoreSheet(selectedClassId, selectedPeriod);
    }
  }, [selectedClassId, selectedPeriod]);

  const handleCellChange = (studentId: number, subjectId: number, rawValue: string, maxAllowed: number) => {
    const key = `${studentId}:${subjectId}`;
    let parsed: number | null = null;
    if (rawValue.trim() !== '') {
      const n = parseFloat(rawValue);
      parsed = isNaN(n) ? null : Math.min(maxAllowed, Math.max(0, Math.round(n * 100) / 100));
    }
    setDirtyCells(prev => ({ ...prev, [key]: parsed }));
    setSheetRows(prev =>
      prev.map(row =>
        row.studentId === studentId
          ? { ...row, scores: { ...row.scores, [subjectId]: parsed } }
          : row
      )
    );
  };

  const handleAddSubjectColumn = () => {
    const subj = allSubjects.find(s => s.id === extraSubjectId);
    if (!subj || sheetSubjects.some(s => s.subjectId === subj.id)) return;
    setSheetSubjects(prev => [
      ...prev,
      {
        subjectId: subj.id,
        code: subj.code,
        khmerName: subj.khmerName,
        englishName: subj.englishName,
        maxScore: 50
      }
    ]);
  };

  const handleSaveAllScores = async () => {
    const entries: { studentId: number; subjectId: number; score: number | null }[] = [];
    Object.entries(dirtyCells).forEach(([key, score]) => {
      const [sid, subId] = key.split(':').map(Number);
      if (sid && subId) {
        entries.push({ studentId: sid, subjectId: subId, score });
      }
    });

    if (entries.length === 0 && !isTeacher) {
      setFeedback({
        type: 'success',
        text: locale === 'km' ? 'មិនមានពិន្ទុផ្លាស់ប្តូរថ្មីទេ (ទិន្នន័យរក្សាទុករួចហើយ)។' : 'No new score changes to save.'
      });
      setTimeout(() => setFeedback(null), 3000);
      return;
    }

    if (entries.length === 0 && isTeacher && selectedClassId <= 0) {
      return;
    }

    setSaving(true);
    const res = await api.saveClassScoreSheet({
      classId: selectedClassId > 0 ? selectedClassId : undefined,
      period: selectedPeriod,
      submitToAdmin: isTeacher,
      entries
    });
    setSaving(false);

    if (res.success && res.data) {
      setSheetSubjects(res.data.subjects);
      setSheetRows(res.data.students);
      setDirtyCells({});
      if (!res.offlineQueued && selectedClassId > 0) {
        const statusRes = await api.getGradeSubmissionStatus(selectedClassId, selectedPeriod);
        if (statusRes.success && statusRes.data) {
          setGradeSubmissionStatus(statusRes.data);
        }
      }
      if (isAdminReviewer) {
        await loadGradeSubmissions();
      }
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('sms-notifications-updated'));
      }
      setFeedback({
        type: 'success',
        text: res.offlineQueued
          ? (locale === 'km'
              ? (isTeacher
                  ? `បានរក្សាទុកពិន្ទុ Offline — នឹងបញ្ជូនទៅអ្នកគ្រប់គ្រងដោយស្វ័យប្រវត្តិពេលមាន Internet!`
                  : `បានរក្សាទុកពិន្ទុ ${entries.length} មុខវិជ្ជា-សិស្ស ក្នុងឧបករណ៍ (Offline) — នឹង Sync ស្វ័យប្រវត្តិពេលមាន Internet!`)
              : (isTeacher
                  ? `Saved scores offline — will submit to administrator automatically when online!`
                  : `Saved ${entries.length} score entry/entries offline — will sync automatically when online!`))
          : (locale === 'km'
              ? (isTeacher
                  ? `បានរក្សាទុក និងបញ្ជូនពិន្ទុថ្នាក់ទៅអ្នកគ្រប់គ្រងដោយជោគជ័យ!`
                  : `បានរក្សាទុកពិន្ទុ ${entries.length} មុខវិជ្ជា-សិស្ស ចូល SQLite Database ដោយជោគជ័យ!`)
              : (isTeacher
                  ? `Saved and submitted class scores to administrator!`
                  : `Saved ${entries.length} score entry/entries cleanly to SQLite database!`))
      });
      setTimeout(() => setFeedback(null), 4000);
    } else {
      setFeedback({
        type: 'error',
        text: res.message || res.error?.message || 'Failed to save grades to database'
      });
    }
  };

  if (loading) {
    return <div className="py-16 text-center text-sm text-slate-400">Loading student grades from database...</div>;
  }

  const filteredRows = sheetRows.filter(r => {
    if (!studentSearch.trim()) return true;
    const q = studentSearch.toLowerCase();
    return (
      r.khmerName.toLowerCase().includes(q) ||
      (r.englishName || '').toLowerCase().includes(q) ||
      r.admissionNumber.toLowerCase().includes(q) ||
      r.className.toLowerCase().includes(q)
    );
  });

  const currentClass = classes.find(c => c.id === selectedClassId);
  const displaySubjects = sheetSubjects.filter(subj => {
    if (currentClass) {
      return isSubjectApplicable(currentClass.name, currentClass.gradeLevel, subj.code);
    }
    return true;
  });

  const computedStatsByStudent = new Map<number, { total: number; totalMax: number; count: number; avg: number; rank: number }>();
  const rankedList = sheetRows.map(row => {
    let total = 0;
    let totalMax = 0;
    let count = 0;
    Object.entries(row.scores).forEach(([subIdStr, val]) => {
      if (val !== null && val !== undefined) {
        const subId = Number(subIdStr);
        const subj = displaySubjects.find(s => s.subjectId === subId);
        if (!subj) return;
        if (!isSubjectApplicable(row.className, row.gradeLevel, subj.code)) return;
        const subjFallback = subj?.maxScore ?? 100;
        const maxVal = row.maxScores?.[subId] ?? subjFallback;
        total += val;
        totalMax += maxVal;
        count++;
      }
    });
    const avg = totalMax > 0 ? (total / totalMax) * 100 : 0;
    return { studentId: row.studentId, total, totalMax, count, avg };
  }).sort((a, b) => {
    if ((a.count > 0) !== (b.count > 0)) return a.count > 0 ? -1 : 1;
    return b.avg - a.avg;
  });

  // Competition ranking (ties share identical rank, e.g. 1, 2, 3, 4, 5, 5)
  let currentRank = 1;
  rankedList.forEach((item, idx) => {
    if (item.count === 0) {
      computedStatsByStudent.set(item.studentId, { ...item, rank: 999 });
      return;
    }
    if (idx > 0 && rankedList[idx - 1].count > 0 && Math.abs(rankedList[idx - 1].avg - item.avg) >= 0.001) {
      currentRank = idx + 1;
    }
    computedStatsByStudent.set(item.studentId, { ...item, rank: currentRank });
  });

  const dirtyCount = Object.keys(dirtyCells).length;
  const homeroomClasses = getHomeroomClassesForUser(classes, user, teachers);
  const isHomeroomScoped = user?.role === 'Teacher' && homeroomClasses.length > 0;
  const displayedClasses = isHomeroomScoped ? homeroomClasses : classes;

  return (
    <div className="space-y-6">
      {isAdminReviewer && gradeSubmissions.length > 0 && (
        <div className="rounded-2xl border border-blue-200 bg-blue-50/80 p-3.5 shadow-sm space-y-2.5 no-print">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-black text-blue-950">
              <ClipboardCheck className="h-4 w-4 text-blue-600 shrink-0" />
              <span>
                {locale === 'km'
                  ? `ពិន្ទុសិស្សដែលលោកគ្រូ-អ្នកគ្រូបានបញ្ជូនមក (${gradeSubmissions.length})`
                  : `Submitted Class Scores from Teachers (${gradeSubmissions.length})`}
              </span>
            </div>
          </div>
          <div className="grid gap-2 md:grid-cols-2 lg:grid-cols-3">
            {gradeSubmissions.map((sub) => {
              const isSelected = sub.classId === selectedClassId && sub.period === selectedPeriod;
              return (
                <button
                  key={sub.notificationId}
                  type="button"
                  onClick={() => {
                    setSelectedClassId(sub.classId);
                    setSelectedPeriod(sub.period);
                  }}
                  className={`text-left rounded-xl border px-3 py-2.5 bg-white transition-all ${
                    isSelected ? 'border-blue-500 ring-2 ring-blue-200' : 'border-blue-200/80 hover:border-blue-300'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <span className="text-xs font-black text-slate-900">{sub.className}</span>
                    <span className="rounded bg-blue-50 border border-blue-200 px-1.5 py-0.5 text-[10px] font-bold text-blue-700">
                      {sub.periodLabel}
                    </span>
                  </div>
                  <div className="mt-1 flex items-center justify-between gap-2 text-[11px] font-semibold">
                    <span className="text-slate-600 truncate">{sub.submittedByName || 'លោកគ្រូ / អ្នកគ្រូ'}</span>
                    <span className="text-emerald-700 font-bold whitespace-nowrap">
                      {sub.scoredStudentCount}/{sub.totalStudentCount} {locale === 'km' ? 'នាក់' : 'students'}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Header & Period Bar */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm no-print">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-bold text-white shadow-md">
            <Award className="h-4 w-4" />
            <span>
              {locale === 'km'
                ? (isTeacher ? 'តារាងបញ្ចូលពិន្ទុសិស្ស (គ្រូបង្រៀន)' : 'តារាងបញ្ចូលពិន្ទុ និងចំណាត់ថ្នាក់សិស្ស')
                : 'Score Entry Matrix'}
            </span>
          </div>
          {isTeacher && gradeSubmissionStatus?.isSubmitted && (
            <div className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-800">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              <span>{locale === 'km' ? 'បានបញ្ជូនទៅអ្នកគ្រប់គ្រងរួចរាល់' : 'Submitted to Admin'}</span>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1.5">
            <Calendar className="h-4 w-4 text-blue-600 shrink-0" />
            <select
              value={selectedPeriod}
              onChange={(e) => setSelectedPeriod(e.target.value)}
              className="rounded-xl border border-blue-200 bg-blue-50/70 px-3 py-2 text-xs font-bold text-blue-900 shadow-xs focus:border-blue-500 focus:outline-none"
              title="ប្រភេទតារាង៖ ប្រចាំខែ / ប្រចាំឆមាស / ប្រចាំឆ្នាំ"
            >
              <optgroup label="ប្រចាំឆមាស (Semester)">
                {GRADE_PERIODS.filter(p => p.groupKm === 'ប្រចាំឆមាស').map(p => (
                  <option key={p.id} value={p.id}>{locale === 'km' ? p.labelKm : p.labelEn}</option>
                ))}
              </optgroup>
              <optgroup label="ប្រចាំឆ្នាំ (Annual)">
                {GRADE_PERIODS.filter(p => p.groupKm === 'ប្រចាំឆ្នាំ').map(p => (
                  <option key={p.id} value={p.id}>{locale === 'km' ? p.labelKm : p.labelEn}</option>
                ))}
              </optgroup>
              <optgroup label="ប្រចាំខែ (Monthly)">
                {GRADE_PERIODS.filter(p => p.groupKm === 'ប្រចាំខែ').map(p => (
                  <option key={p.id} value={p.id}>{locale === 'km' ? p.labelKm : p.labelEn}</option>
                ))}
              </optgroup>
            </select>
          </div>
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

      {/* STUDENT NAMES x SUBJECTS SCORE MATRIX (MOEYS MAX SCORES + SQLITE) */}
      <div className="space-y-4">
          {!isTeacher && (
            /* Official MoEYS Grades 7-12 Scoring Standard Banner */
            <div className="rounded-2xl border border-blue-200 bg-gradient-to-r from-blue-50 via-indigo-50/70 to-emerald-50/60 p-4 text-xs shadow-xs">
              <div className="flex flex-wrap items-center gap-2 font-bold text-slate-900 mb-1.5">
                <ShieldCheck className="h-4 w-4 text-blue-700 shrink-0" />
                <span>គោលការណ៍កំណត់ពិន្ទុអតិបរមា និងនិទ្ទេសតាមក្រសួងអប់រំ យុវជន និងកីឡា (ថ្នាក់ទី ៧ ដល់ ទី១២)</span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-2 text-[11px] text-slate-700">
                <div className="rounded-lg bg-white/80 px-2.5 py-1.5 border border-blue-100">
                  <strong className="text-blue-800">ទី៧–ទី៨ (អនុវិទ្យាល័យ):</strong> ខ្មែរ/គណិត <strong>/100</strong> • រូប/គីមី/ជីវ/ផែនដី/ប្រវត្តិ/ភូមិ/ពលរដ្ឋ/អង់គ្លេស/ICT/កីឡា <strong>/50</strong>
                </div>
                <div className="rounded-lg bg-white/80 px-2.5 py-1.5 border border-indigo-100">
                  <strong className="text-indigo-800">ទី៩ (វិញ្ញាបនបត្រ):</strong> ខ្មែរ/គណិត <strong>/100</strong> • រូប/គីមី/ជីវ/ផែនដី/ប្រវត្តិ/ភូមិ/ពលរដ្ឋ/អង់គ្លេស <strong>/50</strong>
                </div>
                <div className="rounded-lg bg-white/80 px-2.5 py-1.5 border border-emerald-100">
                  <strong className="text-emerald-800">ទី១១–១២ វិទ្យាសាស្ត្រ (បាក់ឌុប):</strong> គណិត <strong>/125</strong> • រូប/គីមី/ជីវ/ខ្មែរ <strong>/75</strong> • ប្រវត្តិ/អង់គ្លេស <strong>/50</strong>
                </div>
                <div className="rounded-lg bg-white/80 px-2.5 py-1.5 border border-amber-100">
                  <strong className="text-amber-800">ទី១១–១២ សង្គម (បាក់ឌុប):</strong> ខ្មែរ <strong>/125</strong> • ប្រវត្តិ/ភូមិ/ពលរដ្ឋ/គណិត <strong>/75</strong> • ផែនដី/អង់គ្លេស <strong>/50</strong>
                </div>
              </div>
            </div>
          )}

          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-center gap-3">
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">
                  {locale === 'km' ? 'ថ្នាក់រៀន (Class)' : 'Filter by Class'}
                  {isHomeroomScoped && (
                    <span className="ml-1.5 rounded bg-blue-50 px-1.5 py-0.5 text-[9px] font-bold text-blue-700 border border-blue-200 normal-case">
                      {locale === 'km' ? 'ថ្នាក់បន្ទុក' : 'Homeroom'}
                    </span>
                  )}
                </label>
                <select
                  value={selectedClassId}
                  onChange={(e) => setSelectedClassId(Number(e.target.value))}
                  className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-800 focus:border-blue-500 focus:outline-none"
                >
                  {!isHomeroomScoped && (
                    <option value={0}>{locale === 'km' ? 'ទាំងអស់ (គ្រប់ថ្នាក់)' : 'All Classes'}</option>
                  )}
                  {displayedClasses.map(c => (
                    <option key={c.id} value={c.id}>{c.name} — {c.gradeLevel}</option>
                  ))}
                </select>
              </div>

              <div className="min-w-[210px]">
                <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">
                  {locale === 'km' ? 'ស្វែងរកសិស្ស' : 'Search Student'}
                </label>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                  <input
                    type="text"
                    placeholder={locale === 'km' ? 'ឈ្មោះ ឬអត្តលេខសិស្ស...' : 'Student name or ID...'}
                    value={studentSearch}
                    onChange={e => setStudentSearch(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 py-2 pl-8 pr-3 text-xs focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {!isTeacher && (
                <>
                  <select
                    value={extraSubjectId}
                    onChange={e => setExtraSubjectId(Number(e.target.value))}
                    className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold max-w-[230px]"
                  >
                    {allSubjects.map(s => (
                      <option key={s.id} value={s.id}>{s.code} - {s.khmerName}</option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={handleAddSubjectColumn}
                    className="inline-flex items-center gap-1 rounded-xl border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-bold text-blue-700 hover:bg-blue-100"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>{locale === 'km' ? 'បន្ថែមមុខវិជ្ជា' : 'Add Subject'}</span>
                  </button>
                </>
              )}
              <button
                onClick={handleSaveAllScores}
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-bold text-white shadow-md hover:bg-blue-700 disabled:opacity-50"
              >
                {isTeacher ? <Send className="h-4 w-4" /> : <Save className="h-4 w-4" />}
                <span>
                  {saving
                    ? (locale === 'km' ? 'កំពុងបញ្ជូន...' : 'Submitting...')
                    : isTeacher
                      ? (dirtyCount > 0
                          ? (locale === 'km' ? `Submit (${dirtyCount}) • បញ្ជូនទៅអ្នកគ្រប់គ្រង` : `Submit (${dirtyCount}) to Admin`)
                          : (locale === 'km' ? 'Submit • បញ្ជូនទៅអ្នកគ្រប់គ្រង' : 'Submit to Admin'))
                      : dirtyCount > 0
                        ? (locale === 'km' ? `រក្សាទុកពិន្ទុ (${dirtyCount})` : `Save Scores (${dirtyCount})`)
                        : t.save}
                </span>
              </button>

              {canPromote && (
                <button
                  type="button"
                  onClick={() => setShowPromotionModal(true)}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2.5 text-xs font-bold shadow-xs transition-all active:scale-95 ${
                    selectedPeriod === 'annual'
                      ? 'bg-emerald-600 text-white shadow-emerald-600/20 hover:bg-emerald-700'
                      : 'border border-purple-300 bg-purple-50 text-purple-800 hover:bg-purple-100'
                  }`}
                  title={locale === 'km' ? 'តម្លើងថ្នាក់ / ត្រួតថ្នាក់ / បញ្ចប់ការសិក្សាតាមលទ្ធផលប្រចាំឆ្នាំ' : 'Promote, Repeat or Graduate students by annual results'}
                >
                  <GraduationCap className="h-4 w-4" />
                  <span>{locale === 'km' ? 'តម្លើងថ្នាក់ប្រចាំឆ្នាំ' : 'Promote Students'}</span>
                </button>
              )}
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-700 border-collapse">
                <thead>
                  <tr className="bg-slate-900 text-white font-bold">
                    <th className="sticky left-0 z-30 bg-slate-900 w-12 min-w-[48px] max-w-[48px] px-1 py-3.5 text-center border-r border-slate-700">
                      #
                    </th>
                    <th className="sticky left-[48px] z-30 bg-slate-900 min-w-[220px] max-w-[260px] px-4 py-3.5 border-r-2 border-slate-700 shadow-[3px_0_8px_-2px_rgba(0,0,0,0.35)]">
                      {locale === 'km' ? 'ឈ្មោះសិស្ស (Student Name)' : 'Student Name'}
                    </th>
                    {displaySubjects.map(subj => (
                      <th
                        key={subj.subjectId}
                        className="px-2.5 py-3 text-center border-r border-slate-700 min-w-[115px]"
                      >
                        <div className="text-[10px] font-mono text-blue-300">{subj.code}</div>
                        <div className="font-bold text-white leading-tight mt-0.5 line-clamp-2">
                          {subj.khmerName.replace(/\s*\([^)]*\)\s*/g, '').trim()}
                        </div>
                        <div className="mt-1 inline-block rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-black text-amber-300">
                          /{subj.maxScore}
                        </div>
                      </th>
                    ))}
                    <th className="px-3 py-3.5 text-center border-r border-slate-700 bg-slate-800 whitespace-nowrap">
                      {locale === 'km' ? 'ពិន្ទុសរុប' : 'Total'}
                    </th>
                    <th className="px-3 py-3.5 text-center border-r border-slate-700 bg-slate-800 whitespace-nowrap">
                      {locale === 'km' ? 'មធ្យម (%)' : 'Avg (%)'}
                    </th>
                    <th className="px-3 py-3.5 text-center bg-slate-800 whitespace-nowrap">
                      {locale === 'km' ? 'និទ្ទេស' : 'Grade'}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filteredRows.length === 0 ? (
                    <tr>
                      <td colSpan={displaySubjects.length + 5} className="py-14 text-center text-slate-400">
                        <Users className="mx-auto h-8 w-8 text-slate-300 mb-2" />
                        <p className="font-semibold">
                          {locale === 'km'
                            ? 'មិនទាន់មានសិស្សក្នុងថ្នាក់នេះទេ។ សូមចុះឈ្មោះសិស្សក្នុងទំព័រ "សិស្សានុសិស្ស" ជាមុនសិន!'
                            : 'No active students found in this class.'}
                        </p>
                      </td>
                    </tr>
                  ) : (
                    filteredRows.map((row, idx) => {
                      const stats = computedStatsByStudent.get(row.studentId) || { total: 0, totalMax: 0, count: 0, avg: 0, rank: idx + 1 };
                      const rowGrade = calculateHighSchoolGrade(stats.avg);
                      return (
                        <tr key={row.studentId} className="hover:bg-blue-50/30 transition-colors">
                          <td className="sticky left-0 z-20 bg-white w-12 min-w-[48px] max-w-[48px] px-1 py-3 text-center font-mono font-bold text-slate-400 border-r border-slate-200">
                            {idx + 1}
                          </td>
                          <td className="sticky left-[48px] z-20 bg-white min-w-[220px] max-w-[260px] px-4 py-3 border-r-2 border-slate-200 shadow-[3px_0_8px_-2px_rgba(0,0,0,0.12)]">
                            <div className="font-bold text-slate-900 truncate" title={row.khmerName}>{row.khmerName}</div>
                            <div className="flex items-center gap-1.5 mt-0.5 text-[10px]">
                              <span className="font-mono font-semibold text-blue-600 whitespace-nowrap">{formatStudentCode(row.admissionNumber)}</span>
                              {row.className && (
                                <span className="rounded bg-slate-100 px-1.5 py-0.5 font-bold text-slate-600 whitespace-nowrap truncate max-w-[140px]">
                                  {row.className}
                                </span>
                              )}
                            </div>
                          </td>
                          {displaySubjects.map(subj => {
                            const isApp = isSubjectApplicable(row.className, row.gradeLevel, subj.code);
                            if (!isApp) {
                              return (
                                <td
                                  key={subj.subjectId}
                                  className="px-2 py-2.5 text-center border-r border-slate-200 bg-slate-50/70 select-none"
                                >
                                  <span className="text-slate-300 font-bold text-sm">—</span>
                                </td>
                              );
                            }
                            const cellMax = row.maxScores?.[subj.subjectId] ?? subj.maxScore ?? 100;
                            const val = row.scores[subj.subjectId];
                            const hasScore = val !== null && val !== undefined;
                            const isDirty = Object.prototype.hasOwnProperty.call(dirtyCells, `${row.studentId}:${subj.subjectId}`);
                            const pct = hasScore && cellMax > 0 ? (val / cellMax) * 100 : 0;
                            const mention = hasScore ? calculateHighSchoolGrade(pct) : null;
                            return (
                              <td
                                key={subj.subjectId}
                                className={`px-2 py-2.5 text-center border-r border-slate-200 ${isDirty ? 'bg-amber-50/70' : ''}`}
                              >
                                <div className="flex flex-col items-center">
                                  <input
                                    type="number"
                                    min="0"
                                    max={cellMax}
                                    step="0.5"
                                    placeholder="—"
                                    value={hasScore ? val : ''}
                                    onChange={e => handleCellChange(row.studentId, subj.subjectId, e.target.value, cellMax)}
                                    className={`w-16 rounded-lg border px-2 py-1.5 text-center text-xs font-bold focus:border-blue-500 focus:outline-none ${
                                      isDirty ? 'border-amber-400 bg-white' : 'border-slate-200 bg-slate-50/50'
                                    }`}
                                  />
                                  <div className="mt-1 flex items-center gap-1">
                                    <span className="text-[10px] text-slate-400 font-semibold">/{cellMax}</span>
                                    {mention && (
                                      <span className={`inline-block rounded-full border px-1.5 py-0 text-[10px] font-bold ${mention.color}`}>
                                        {mention.mention}
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </td>
                            );
                          })}
                          <td className="px-3 py-3 text-center font-black text-slate-900 border-r border-slate-200 bg-slate-50/60 whitespace-nowrap">
                            {stats.count > 0 ? `${stats.total.toFixed(1).replace(/\.0$/, '')} / ${stats.totalMax}` : '—'}
                          </td>
                          <td className="px-3 py-3 text-center font-black text-blue-700 border-r border-slate-200 bg-slate-50/60">
                            {stats.count > 0 ? `${stats.avg.toFixed(1)}%` : '—'}
                          </td>
                          <td className="px-3 py-3 text-center bg-slate-50/60">
                            {stats.count > 0 ? (
                              <div className="flex flex-col items-center gap-0.5">
                                <span className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-bold ${rowGrade.color}`}>
                                  {rowGrade.mention}
                                </span>
                                <span className="text-[10px] font-bold text-slate-500">#{stats.rank}</span>
                              </div>
                            ) : (
                              '—'
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

      <StudentPromotionModal
        isOpen={showPromotionModal}
        onClose={() => setShowPromotionModal(false)}
        initialClassId={selectedClassId > 0 ? selectedClassId : classes[0]?.id}
        locale={locale}
        onPromoted={handlePromotionCompleted}
      />
    </div>
  );
}
