'use client';

import React, { useEffect, useState } from 'react';
import { useLanguage } from '@/context/LanguageContext';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/lib/api';
import { usePersistedTab } from '@/lib/usePersistedTab';
import { getHomeroomClassesForUser, isStudentInClasses } from '@/lib/imageUtils';

const GRADES_TABS = ['grading', 'honor', 'transcript', 'followup'] as const;
import { GRADE_PERIODS, calculateHighSchoolGrade, isSubjectApplicable } from '@/lib/grading';
import HonorRollPoster, { RankedHonorEntry } from './HonorRollPoster';
import StudentPromotionModal from './StudentPromotionModal';

export { GRADE_PERIODS, calculateHighSchoolGrade, isSubjectApplicable };
import {
  Student,
  SchoolClass,
  Subject,
  Teacher,
  StudentReportCard,
  ClassSheetSubject,
  ClassSheetStudentRow,
  GradeSubmissionNotification,
  GradeSubmissionStatus
} from '@/lib/types';
import {
  Award,
  GraduationCap,
  Printer,
  Save,
  Send,
  ClipboardCheck,
  Star,
  CheckCircle2,
  X,
  Plus,
  AlertCircle,
  Search,
  Users,
  ShieldCheck,
  FileSpreadsheet,
  Download,
  Trophy,
  BookOpen,
  Calendar
} from 'lucide-react';

type FollowUpTier = 'good' | 'fairlyGood' | 'average' | 'weak' | '';

interface FollowUpEntry {
  conduct: string;
  diligence: string;
  participation: string;
  teacherNote: string;
  guardianNote: string;
  subjectTiers?: Record<string, FollowUpTier>;
  subjectAdvice?: Record<string, string>;
  updatedAt?: string;
}

const DEFAULT_FOLLOWUP: FollowUpEntry = {
  conduct: 'ល្អណាស់',
  diligence: 'ល្អណាស់',
  participation: 'សកម្មក្នុងការសិក្សា',
  teacherNote: 'សិស្សមានវិន័យល្អ គោរពគ្រូ និងមិត្តភក្តិ ខិតខំរៀនសូត្រទៀងទាត់។',
  guardianNote: '',
  subjectTiers: {},
  subjectAdvice: {}
};

function getScoreTier10(score10: number): FollowUpTier {
  if (score10 >= 8) return 'good';
  if (score10 >= 6.5) return 'fairlyGood';
  if (score10 >= 5) return 'average';
  return 'weak';
}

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
  const [activeTab, setActiveTab] = usePersistedTab('sms_subtab_grades', GRADES_TABS, 'grading');
  const effectiveTab = isTeacher ? 'grading' : activeTab;

  const [students, setStudents] = useState<Student[]>([]);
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

  const [selectedStudentId, setSelectedStudentId] = useState<number>(0);
  const [transcriptSearch, setTranscriptSearch] = useState('');
  const [reportCard, setReportCard] = useState<StudentReportCard | null>(null);
  const [followUpData, setFollowUpData] = useState<FollowUpEntry>(DEFAULT_FOLLOWUP);
  const [twoUpFollowUp, setTwoUpFollowUp] = useState<boolean>(false);
  const [secondPeriod, setSecondPeriod] = useState<string>('month-05');
  const [secondReportCard, setSecondReportCard] = useState<StudentReportCard | null>(null);
  const [secondFollowUpData, setSecondFollowUpData] = useState<FollowUpEntry>(DEFAULT_FOLLOWUP);
  const [attendanceBreakdown, setAttendanceBreakdown] = useState<{ excused: number; absent: number }>({ excused: 0, absent: 0 });

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [showPrintModal, setShowPrintModal] = useState(false);
  const [showClassReportModal, setShowClassReportModal] = useState(false);
  const [showPromotionModal, setShowPromotionModal] = useState(false);
  const [absentMap, setAbsentMap] = useState<Record<number, number>>({});
  const [reportSortBy, setReportSortBy] = useState<'name' | 'rank'>('name');

  const handlePromotionCompleted = async (summary: string) => {
    setFeedback({ type: 'success', text: `បានតម្លើងថ្នាក់សិស្សប្រចាំឆ្នាំជោគជ័យ៖ ${summary}` });
    const [stRes, clsRes] = await Promise.all([api.getStudents(), api.getClasses()]);
    if (stRes.success && stRes.data) setStudents(stRes.data.items);
    if (clsRes.success && clsRes.data) setClasses(clsRes.data);
    await loadScoreSheet(selectedClassId, selectedPeriod);
  };

  const applyAttendanceCounts = (attData: any[] | undefined, activePeriod: string) => {
    if (!attData) return;
    const counts: Record<number, number> = {};
    const monthMatch = activePeriod.startsWith('month-') ? activePeriod.slice(6) : null;
    const monthFiltered = monthMatch
      ? attData.filter(r => (r.attendanceDate || '').slice(5, 7) === monthMatch)
      : attData;
    const sourceRecords = monthMatch && monthFiltered.length > 0 ? monthFiltered : attData;
    sourceRecords.forEach(r => {
      if (r.status === 'Absent') {
        counts[r.studentId] = (counts[r.studentId] || 0) + 1;
      }
    });
    setAbsentMap(counts);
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
    const cachedAtt = api.cached.getAttendance(targetCls);
    if (cachedSheet?.success && cachedSheet.data) {
      setSheetSubjects(cachedSheet.data.subjects);
      setSheetRows(cachedSheet.data.students);
    }
    if (cachedAtt?.success && cachedAtt.data) {
      applyAttendanceCounts(cachedAtt.data, activePeriod);
    }

    const [res, attRes, statusRes] = await Promise.all([
      api.getClassScoreSheet(targetCls, activePeriod),
      api.getAttendance(targetCls),
      targetCls ? api.getGradeSubmissionStatus(targetCls, activePeriod) : Promise.resolve(null)
    ]);
    if (res.success && res.data) {
      setSheetSubjects(res.data.subjects);
      setSheetRows(res.data.students);
      setDirtyCells({});
    }
    if (attRes.success && attRes.data) {
      applyAttendanceCounts(attRes.data, activePeriod);
    }
    if (statusRes?.success && statusRes.data) {
      setGradeSubmissionStatus(statusRes.data);
    } else {
      setGradeSubmissionStatus(null);
    }
  };

  useEffect(() => {
    async function init() {
      const cSt = api.cached.getStudents();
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
      if (cSt?.success && cSt.data && cSt.data.items.length > 0) {
        setStudents(cSt.data.items);
        const scopedCachedStudents =
          user?.role === 'Teacher' && cachedHr.length > 0
            ? cSt.data.items.filter(s => isStudentInClasses(s, cachedHr))
            : cSt.data.items;
        if (scopedCachedStudents.length > 0) {
          setSelectedStudentId(scopedCachedStudents[0].id);
        }
      }

      const cSheet = api.cached.getClassScoreSheet(cachedClassId > 0 ? cachedClassId : undefined, 'sem1');
      if (cSheet?.success && cSheet.data) {
        setSheetSubjects(cSheet.data.subjects);
        setSheetRows(cSheet.data.students);
      }

      if (cSt?.data?.items?.length && cCls?.data?.length && cSubj?.data?.length && cSheet?.data) {
        setLoading(false);
      } else {
        setLoading(true);
      }

      const [stRes, clsRes, subjRes, tchRes] = await Promise.all([
        api.getStudents(),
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
      const initialPeriod = initialTarget?.period || 'sem1';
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
      if (stRes.success && stRes.data && stRes.data.items.length > 0) {
        setStudents(stRes.data.items);
        const scopedStudents =
          user?.role === 'Teacher' && loadedHr.length > 0
            ? stRes.data.items.filter(s => isStudentInClasses(s, loadedHr))
            : stRes.data.items;
        if (scopedStudents.length > 0) {
          setSelectedStudentId(prev =>
            scopedStudents.some(s => s.id === prev) ? prev : scopedStudents[0].id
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

  const loadReportCard = async (studentId: number, period?: string) => {
    if (!studentId) return;
    const p = period || selectedPeriod;
    const cached = api.cached.getStudentReportCard(studentId, p);
    if (cached?.success && cached.data) {
      setReportCard(cached.data);
    }
    const res = await api.getStudentReportCard(studentId, p);
    if (res.success && res.data) {
      setReportCard(res.data);
    }
  };

  const loadFollowUpEntry = (studentId: number, periodId: string): FollowUpEntry => {
    if (typeof window === 'undefined') return DEFAULT_FOLLOWUP;
    try {
      const raw = localStorage.getItem(`sms_followup:${studentId}:${periodId}`);
      return raw ? { ...DEFAULT_FOLLOWUP, ...JSON.parse(raw) } : DEFAULT_FOLLOWUP;
    } catch {
      return DEFAULT_FOLLOWUP;
    }
  };

  useEffect(() => {
    if (selectedStudentId) {
      loadReportCard(selectedStudentId, selectedPeriod);
      setFollowUpData(loadFollowUpEntry(selectedStudentId, selectedPeriod));
      setSecondFollowUpData(loadFollowUpEntry(selectedStudentId, secondPeriod));

      const st = students.find(s => s.id === selectedStudentId);
      if (st?.currentClassId) {
        api.getAttendance(st.currentClassId).then(attRes => {
          if (attRes.success && attRes.data) {
            const mine = attRes.data.filter(r => r.studentId === selectedStudentId);
            setAttendanceBreakdown({
              excused: mine.filter(r => r.status === 'Excused').length,
              absent: mine.filter(r => r.status === 'Absent').length
            });
          }
        }).catch(() => {});
      }
    }
  }, [selectedStudentId, selectedPeriod]);

  useEffect(() => {
    if (selectedStudentId && twoUpFollowUp) {
      setSecondFollowUpData(loadFollowUpEntry(selectedStudentId, secondPeriod));
      api.getStudentReportCard(selectedStudentId, secondPeriod).then(res => {
        if (res.success && res.data) setSecondReportCard(res.data);
      }).catch(() => {});
    }
  }, [selectedStudentId, twoUpFollowUp, secondPeriod]);

  const handleSaveFollowUp = () => {
    if (!selectedStudentId) return;
    const nowIso = new Date().toISOString();
    const payload: FollowUpEntry = { ...followUpData, updatedAt: nowIso };
    if (typeof window !== 'undefined') {
      localStorage.setItem(`sms_followup:${selectedStudentId}:${selectedPeriod}`, JSON.stringify(payload));
      if (twoUpFollowUp) {
        const secondPayload: FollowUpEntry = { ...secondFollowUpData, updatedAt: nowIso };
        localStorage.setItem(`sms_followup:${selectedStudentId}:${secondPeriod}`, JSON.stringify(secondPayload));
        setSecondFollowUpData(secondPayload);
      }
    }
    setFollowUpData(payload);
    setFeedback({
      type: 'success',
      text: locale === 'km'
        ? `បានរក្សាទុកសៀវភៅតាមដានសម្រាប់ ${currentStudent?.khmerName || 'សិស្ស'} ដោយជោគជ័យ!`
        : `Saved follow-up book entry for ${currentStudent?.khmerName || 'student'}!`
    });
    setTimeout(() => setFeedback(null), 3500);
  };

  const currentStudent = students.find(s => s.id === selectedStudentId);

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
      if (selectedStudentId && !res.offlineQueued && !isTeacher) {
        await loadReportCard(selectedStudentId, selectedPeriod);
      }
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

  const sortedForReport = [...filteredRows].sort((a, b) => {
    if (reportSortBy === 'name') {
      return a.khmerName.localeCompare(b.khmerName, 'km');
    }
    const statA = computedStatsByStudent.get(a.studentId)?.avg ?? 0;
    const statB = computedStatsByStudent.get(b.studentId)?.avg ?? 0;
    return statB - statA;
  });

  const studentMetaById = new Map(students.map(s => [s.id, s]));
  const femaleCount = filteredRows.filter(r => studentMetaById.get(r.studentId)?.gender === 'Female').length;
  const maleCount = filteredRows.filter(r => studentMetaById.get(r.studentId)?.gender === 'Male').length;
  const passCount = filteredRows.filter(r => {
    const s = computedStatsByStudent.get(r.studentId);
    return s && s.count > 0 && s.avg >= 50;
  }).length;
  const failCount = filteredRows.filter(r => {
    const s = computedStatsByStudent.get(r.studentId);
    return s && s.count > 0 && s.avg < 50;
  }).length;

  const currentPeriodObj = GRADE_PERIODS.find(p => p.id === selectedPeriod) || GRADE_PERIODS[0];
  const currentPeriodLabelKm = currentPeriodObj.labelKm;

  // Top 1 to Top 5 Ranked Students (Honor Roll — supports ties up to 6 slots)
  const topFiveStudents = [...sheetRows]
    .map(row => {
      const stats = computedStatsByStudent.get(row.studentId) || { total: 0, totalMax: 0, count: 0, avg: 0, rank: 999 };
      return { row, stats };
    })
    .filter(item => item.stats.count > 0 && item.stats.rank <= 5)
    .sort((a, b) => a.stats.rank - b.stats.rank || b.stats.avg - a.stats.avg)
    .slice(0, 6);

  const honorEntries: RankedHonorEntry[] = topFiveStudents.map(({ row, stats }) => ({
    row,
    studentMeta: studentMetaById.get(row.studentId),
    rank: stats.rank,
    total: stats.total,
    totalMax: stats.totalMax,
    avg: stats.avg,
    mention: calculateHighSchoolGrade(stats.avg).mention
  }));

  const gradeStats = { A: 0, B: 0, C: 0, D: 0, E: 0, F: 0 };
  sortedForReport.forEach(row => {
    const s = computedStatsByStudent.get(row.studentId);
    if (s && s.count > 0) {
      const g = calculateHighSchoolGrade(s.avg);
      if (g.mention === 'A') gradeStats.A++;
      else if (g.mention === 'B') gradeStats.B++;
      else if (g.mention === 'C') gradeStats.C++;
      else if (g.mention === 'D') gradeStats.D++;
      else if (g.mention === 'E') gradeStats.E++;
      else gradeStats.F++;
    }
  });

  const handleExportExcel = () => {
    if (filteredRows.length === 0) {
      setFeedback({
        type: 'error',
        text: locale === 'km' ? 'គ្មានទិន្នន័យសិស្សសម្រាប់ទាញយកជា Excel ទេ!' : 'No student data available to export!'
      });
      return;
    }

    const currentClassName = currentClass?.name || (selectedClassId === 0 ? 'គ្រប់ថ្នាក់ទាំងអស់' : 'ថ្នាក់រៀន');
    const now = new Date();
    const dateStr = now.toISOString().split('T')[0];

    // Build CSV with UTF-8 BOM so Excel opens with perfect Khmer font
    let csv = '\uFEFF';
    csv += `"ព្រះរាជាណាចក្រកម្ពុជា • ជាតិ សាសនា ព្រះមហាក្សត្រ"\n`;
    csv += `"ក្រសួងអប់រំ យុវជន និងកីឡា • តារាងស្រង់ពិន្ទុ និងចំណាត់ថ្នាក់សិស្ស (${currentPeriodLabelKm})"\n`;
    csv += `"ថ្នាក់រៀន: ${currentClassName}","ប្រភេទតារាង: ${currentPeriodLabelKm}","សិស្សសរុប: ${filteredRows.length} នាក់ (ស្រី ${femaleCount} • ប្រុស ${maleCount})","កាលបរិច្ឆេទនាំចេញ: ${dateStr}"\n\n`;

    if (topFiveStudents.length > 0) {
      csv += `"តារាងកិត្តិយស • ចំណាត់ថ្នាក់លេខ ១ ដល់ លេខ ៥ (Top 1 - 5)"\n`;
      csv += `"ចំណាត់ថ្នាក់","អត្តលេខ","គោត្តនាម និងនាម","ថ្នាក់","ពិន្ទុសរុប","មធ្យម (%)","និទ្ទេស"\n`;
      topFiveStudents.forEach(({ row, stats }) => {
        const g = calculateHighSchoolGrade(stats.avg);
        csv += `"លេខ ${stats.rank}","${row.admissionNumber}","${row.khmerName}","${row.className}",${stats.total.toFixed(1).replace(/\.0$/, '')}/${stats.totalMax},"${stats.avg.toFixed(1)}%","${g.mention}"\n`;
      });
      csv += '\n';
    }

    // Headers
    const headers = ['"ល.រ"', '"អត្តលេខ"', '"គោត្តនាម និងនាម"', '"ភេទ"', '"ថ្នាក់"'];
    displaySubjects.forEach(s => {
      headers.push(`"${s.khmerName.replace(/"/g, '""')} (/${s.maxScore})"`);
    });
    headers.push('"ពិន្ទុសរុប"', '"ពិន្ទុពេញ"', '"មធ្យម (%)"', '"ចំណាត់ថ្នាក់"', '"និទ្ទេស"', '"លទ្ធផល"', '"អវត្តមាន"');
    csv += headers.join(',') + '\n';

    sortedForReport.forEach((row, idx) => {
      const stats = computedStatsByStudent.get(row.studentId) || { total: 0, totalMax: 0, count: 0, avg: 0, rank: idx + 1 };
      const grade = calculateHighSchoolGrade(stats.avg);
      const genderKm = studentMetaById.get(row.studentId)?.gender === 'Female' ? 'ស្រី' : 'ប្រុស';
      const passResult = stats.count > 0 ? (stats.avg >= 50 ? 'ជាប់' : 'ធ្លាក់') : 'គ្មាន';
      const rowCols = [
        (idx + 1).toString(),
        `"${row.admissionNumber}"`,
        `"${row.khmerName}"`,
        `"${genderKm}"`,
        `"${row.className}"`
      ];

      displaySubjects.forEach(s => {
        const isApp = isSubjectApplicable(row.className, row.gradeLevel, s.code);
        if (!isApp) {
          rowCols.push('"—"');
        } else {
          const val = row.scores[s.subjectId];
          rowCols.push(val !== null && val !== undefined ? val.toString() : '"—"');
        }
      });

      rowCols.push(
        stats.count > 0 ? stats.total.toFixed(1).replace(/\.0$/, '') : '"—"',
        stats.count > 0 ? stats.totalMax.toString() : '"—"',
        stats.count > 0 ? `${stats.avg.toFixed(2)}%` : '"—"',
        stats.count > 0 ? `"${stats.rank}"` : '"—"',
        stats.count > 0 ? `"${grade.mention}"` : '"គ្មាន"',
        `"${passResult}"`,
        (absentMap[row.studentId] ?? 0).toString()
      );

      csv += rowCols.join(',') + '\n';
    });

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `តារាងពិន្ទុ_${currentClassName.replace(/\s+/g, '_')}_${dateStr}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    setFeedback({
      type: 'success',
      text: locale === 'km' 
        ? `បានទាញយកតារាងពិន្ទុថ្នាក់ ${currentClassName} ជា Excel (.csv) ដោយជោគជ័យ!` 
        : `Class score sheet for ${currentClassName} exported to Excel successfully!`
    });
  };

  const dirtyCount = Object.keys(dirtyCells).length;
  const averageScore = reportCard?.averageScore || 0;
  const overallGrade = calculateHighSchoolGrade(averageScore);
  const scoresList = reportCard?.subjectGrades || [];

  const matchesStudentQuery = (s: Student, rawQuery: string) => {
    const q = rawQuery.toLowerCase().trim();
    if (!q) return true;
    return (
      s.khmerName.toLowerCase().includes(q) ||
      (s.englishName || '').toLowerCase().includes(q) ||
      s.admissionNumber.toLowerCase().includes(q) ||
      String(s.id).includes(q) ||
      (s.currentClassName || '').toLowerCase().includes(q)
    );
  };

  const homeroomClasses = getHomeroomClassesForUser(classes, user, teachers);
  const isHomeroomScoped = user?.role === 'Teacher' && homeroomClasses.length > 0;
  const displayedClasses = isHomeroomScoped ? homeroomClasses : classes;
  const displayedStudents = isHomeroomScoped
    ? students.filter(s => isStudentInClasses(s, homeroomClasses))
    : students;

  const filteredTranscriptStudents = displayedStudents.filter(s => matchesStudentQuery(s, transcriptSearch));

  const handleTranscriptSearchChange = (value: string) => {
    setTranscriptSearch(value);
    if (!value.trim()) return;
    const matches = displayedStudents.filter(s => matchesStudentQuery(s, value));
    if (matches.length > 0 && !matches.some(m => m.id === selectedStudentId)) {
      setSelectedStudentId(matches[0].id);
    }
  };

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
                    setActiveTab('grading');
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

      {/* View Switcher Bar */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm no-print">
        {isTeacher ? (
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-bold text-white shadow-md">
              <Award className="h-4 w-4" />
              <span>{locale === 'km' ? 'តារាងបញ្ចូលពិន្ទុសិស្ស (គ្រូបង្រៀន)' : 'Score Entry Matrix'}</span>
            </div>
            {gradeSubmissionStatus?.isSubmitted && (
              <div className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-800">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                <span>{locale === 'km' ? 'បានបញ្ជូនទៅអ្នកគ្រប់គ្រងរួចរាល់' : 'Submitted to Admin'}</span>
              </div>
            )}
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={() => setActiveTab('grading')}
              className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition-all ${
                effectiveTab === 'grading' ? 'bg-blue-600 text-white shadow-md' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              <Award className="h-4 w-4" />
              <span>{locale === 'km' ? 'តារាងពិន្ទុ & ចំណាត់ថ្នាក់ (លេខ១-៥)' : 'Grade Matrix & Top 1-5'}</span>
            </button>
            <button
              onClick={() => setActiveTab('honor')}
              className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition-all ${
                effectiveTab === 'honor'
                  ? 'bg-amber-500 text-white shadow-md'
                  : 'bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100'
              }`}
            >
              <Trophy className="h-4 w-4" />
              <span>{locale === 'km' ? 'តារាងកិត្តិយស (លេខ ១-៥)' : 'Honor Roll Poster'}</span>
            </button>
            <button
              onClick={() => setActiveTab('transcript')}
              className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition-all ${
                effectiveTab === 'transcript' ? 'bg-blue-600 text-white shadow-md' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              <GraduationCap className="h-4 w-4" />
              <span>{locale === 'km' ? 'ព្រឹត្តិបត្រពិន្ទុ (Database)' : 'Report Card'}</span>
            </button>
            <button
              onClick={() => setActiveTab('followup')}
              className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition-all ${
                effectiveTab === 'followup' ? 'bg-emerald-600 text-white shadow-md' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              <BookOpen className="h-4 w-4" />
              <span>{locale === 'km' ? 'សៀវភៅតាមដានសិស្ស' : 'Follow-up Book'}</span>
            </button>
          </div>
        )}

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

          {(effectiveTab === 'transcript' || effectiveTab === 'followup') && students.length > 0 && (
            <>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={transcriptSearch}
                  onChange={(e) => handleTranscriptSearchChange(e.target.value)}
                  placeholder={locale === 'km' ? 'ស្វែងរកឈ្មោះ ឬ អត្តលេខ (ID)...' : 'Search name or student ID...'}
                  className="w-52 sm:w-56 rounded-xl border border-slate-200 bg-slate-50/60 pl-8 pr-8 py-2 text-xs font-medium text-slate-800 shadow-xs focus:border-blue-500 focus:bg-white focus:outline-none"
                />
                {transcriptSearch && (
                  <button
                    type="button"
                    onClick={() => setTranscriptSearch('')}
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-0.5 text-slate-400 hover:bg-slate-200 hover:text-slate-600"
                    title={locale === 'km' ? 'សម្អាត' : 'Clear'}
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              <select
                value={filteredTranscriptStudents.some(s => s.id === selectedStudentId) ? selectedStudentId : ''}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  if (val) setSelectedStudentId(val);
                }}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-800 shadow-sm focus:border-blue-500 focus:outline-none"
              >
                {filteredTranscriptStudents.length === 0 ? (
                  <option value="" disabled>
                    {locale === 'km' ? 'រកមិនឃើញសិស្សទេ' : 'No matching students'}
                  </option>
                ) : (
                  filteredTranscriptStudents.map(s => (
                    <option key={s.id} value={s.id}>
                      {s.admissionNumber} - {s.khmerName} ({s.currentClassName || 'Class'})
                    </option>
                  ))
                )}
              </select>
            </>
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

      {effectiveTab === 'grading' ? (
        /* STUDENT NAMES x SUBJECTS SCORE MATRIX (MOEYS MAX SCORES + SQLITE) */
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

              {!isTeacher && (
                <>
                  <button
                    type="button"
                    onClick={handleExportExcel}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2.5 text-xs font-bold text-emerald-800 hover:bg-emerald-100 shadow-xs transition-all active:scale-95"
                    title={locale === 'km' ? 'ទាញយកពិន្ទុសិស្សថ្នាក់នេះជា Excel (.csv)' : 'Export Class Scores to Excel'}
                  >
                    <FileSpreadsheet className="h-4 w-4 text-emerald-700" />
                    <span>{locale === 'km' ? 'ទាញយកជា Excel' : 'Export Excel'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowClassReportModal(true)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-300 bg-indigo-50 px-3.5 py-2.5 text-xs font-bold text-indigo-800 hover:bg-indigo-100 shadow-xs transition-all active:scale-95"
                    title={locale === 'km' ? 'បើកតារាងស្រង់ពិន្ទុប្រចាំខែ/ឆមាស/ឆ្នាំ និងបោះពុម្ព' : 'Download Monthly/Semester/Annual Score Sheet Report'}
                  >
                    <Printer className="h-4 w-4 text-indigo-700" />
                    <span>{locale === 'km' ? 'តារាងពិន្ទុប្រចាំខែ / Report' : 'Monthly Sheet / Report'}</span>
                  </button>
                </>
              )}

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

          {!isTeacher && (
            /* TOP 1 TO TOP 5 HONOR ROLL SHOWCASE */
            <div className="rounded-2xl border border-amber-200/90 bg-gradient-to-br from-amber-50/70 via-white to-blue-50/50 p-5 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3.5">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-100 text-amber-600 shadow-xs">
                    <Trophy className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-black text-slate-900">
                      {locale === 'km'
                        ? `តារាងកិត្តិយស • ចំណាត់ថ្នាក់លេខ ១ ដល់ លេខ ៥ (${currentPeriodLabelKm})`
                        : `Top 1 – 5 Honor Roll (${currentPeriodObj.labelEn})`}
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      {selectedPeriod === 'annual'
                        ? 'គណនាមធ្យមភាគប្រចាំឆ្នាំពីលទ្ធផលគ្រប់ឆមាស/ខែដែលបានកត់ត្រា'
                        : 'សិស្សឆ្នើមចំណាត់ថ្នាក់ខ្ពស់ជាងគេប្រចាំថ្នាក់ និងប្រភេទតារាងដែលបានជ្រើស'}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveTab('honor')}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-3 py-1.5 text-[11px] font-bold text-white shadow-xs hover:bg-amber-600 transition-all"
                  >
                    <Printer className="h-3.5 w-3.5" />
                    <span>{locale === 'km' ? 'បើកតារាងកិត្តិយស (បោះពុម្ព A4)' : 'Honor Poster (Print A4)'}</span>
                  </button>
                  <span className="rounded-full bg-amber-100 px-3 py-1 text-[11px] font-bold text-amber-900 border border-amber-200">
                    Top {topFiveStudents.length} / 5
                  </span>
                </div>
              </div>

              {topFiveStudents.length === 0 ? (
                <div className="rounded-xl border border-dashed border-amber-200 bg-white/70 p-4 text-center text-xs text-slate-500">
                  {locale === 'km'
                    ? `មិនទាន់មានពិន្ទុសម្រាប់ "${currentPeriodLabelKm}" នៅឡើយទេ — សូមបញ្ចូលពិន្ទុក្នុងតារាងខាងក្រោម រួចចុចរក្សាទុក!`
                    : 'No scores recorded for this period yet — enter scores in the table below and save!'}
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                  {topFiveStudents.map(({ row, stats }) => {
                    const g = calculateHighSchoolGrade(stats.avg);
                    const medal = stats.rank === 1 ? '🥇' : stats.rank === 2 ? '🥈' : stats.rank === 3 ? '🥉' : '🏅';
                    const rankStyles =
                      stats.rank === 1
                        ? 'border-amber-300 bg-gradient-to-b from-amber-50 to-white ring-1 ring-amber-300/60'
                        : stats.rank === 2
                          ? 'border-slate-300 bg-gradient-to-b from-slate-50 to-white'
                          : stats.rank === 3
                            ? 'border-orange-200 bg-gradient-to-b from-orange-50/70 to-white'
                            : 'border-blue-100 bg-white';
                    return (
                      <div
                        key={row.studentId}
                        className={`rounded-xl border p-3.5 shadow-xs transition-all hover:shadow-md flex flex-col justify-between ${rankStyles}`}
                      >
                        <div>
                          <div className="flex items-center justify-between gap-1 mb-2">
                            <span className="inline-flex items-center gap-1 rounded-full bg-slate-900 px-2.5 py-0.5 text-[11px] font-black text-white">
                              <span>{medal}</span>
                              <span>លេខ {stats.rank}</span>
                            </span>
                            <span className={`inline-flex rounded-full border px-2 py-0 text-[10px] font-bold ${g.color}`}>
                              និទ្ទេស {g.mention}
                            </span>
                          </div>
                          <div className="font-black text-sm text-slate-900 truncate" title={row.khmerName}>
                            {row.khmerName}
                          </div>
                          <div className="text-[11px] font-mono text-blue-600 font-semibold mt-0.5">
                            {row.admissionNumber} • {row.className}
                          </div>
                        </div>

                        <div className="mt-3 pt-2.5 border-t border-slate-100">
                          <div className="flex items-baseline justify-between text-xs">
                            <span className="text-slate-500">ពិន្ទុ: <strong className="text-slate-800">{stats.total.toFixed(1).replace(/\.0$/, '')}/{stats.totalMax}</strong></span>
                            <span className="font-black text-blue-700 text-sm">{stats.avg.toFixed(1)}%</span>
                          </div>
                          <div className="mt-2 flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedStudentId(row.studentId);
                                setActiveTab('transcript');
                              }}
                              className="flex-1 rounded-lg bg-blue-50 py-1 text-[10px] font-bold text-blue-700 hover:bg-blue-100"
                            >
                              ព្រឹត្តិបត្រ
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedStudentId(row.studentId);
                                setActiveTab('followup');
                              }}
                              className="flex-1 rounded-lg bg-emerald-50 py-1 text-[10px] font-bold text-emerald-700 hover:bg-emerald-100"
                            >
                              សៀវភៅតាមដាន
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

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
                    <th className="px-3 py-3.5 text-center border-r border-slate-700 bg-slate-800 whitespace-nowrap">
                      {locale === 'km' ? 'និទ្ទេស' : 'Grade'}
                    </th>
                    {!isTeacher && (
                      <th className="px-3 py-3.5 text-center bg-slate-800 whitespace-nowrap">
                        {locale === 'km' ? 'លម្អិត' : 'Card'}
                      </th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filteredRows.length === 0 ? (
                    <tr>
                      <td colSpan={displaySubjects.length + (isTeacher ? 5 : 6)} className="py-14 text-center text-slate-400">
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
                              <span className="font-mono font-semibold text-blue-600 whitespace-nowrap">{row.admissionNumber}</span>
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
                          <td className="px-3 py-3 text-center border-r border-slate-200 bg-slate-50/60">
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
                          {!isTeacher && (
                            <td className="px-3 py-3 text-center bg-slate-50/60">
                              <div className="flex items-center justify-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedStudentId(row.studentId);
                                    setActiveTab('transcript');
                                  }}
                                  className="rounded-lg border border-blue-200 bg-white px-2 py-1 text-[10px] font-bold text-blue-700 hover:bg-blue-50"
                                >
                                  {locale === 'km' ? 'ព្រឹត្តិបត្រ' : 'Card'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedStudentId(row.studentId);
                                    setActiveTab('followup');
                                  }}
                                  className="rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-1 text-[10px] font-bold text-emerald-700 hover:bg-emerald-100"
                                >
                                  {locale === 'km' ? 'តាមដាន' : 'Book'}
                                </button>
                              </div>
                            </td>
                          )}
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : effectiveTab === 'honor' ? (
        <HonorRollPoster
          entries={honorEntries}
          classes={displayedClasses}
          selectedClassId={selectedClassId}
          onSelectClassId={setSelectedClassId}
          currentClass={currentClass}
          periodLabelKm={currentPeriodLabelKm}
          periodId={selectedPeriod}
          locale={locale}
        />
      ) : !currentStudent ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-400">
          {locale === 'km' ? 'មិនទាន់មានសិស្សក្នុង Database នៅឡើយទេ។' : 'No students in database yet.'}
        </div>
      ) : effectiveTab === 'transcript' ? (
        /* REPORT CARD & CLASS RANK TRANSCRIPT */
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-3.5 rounded-2xl border border-slate-200/80 shadow-sm">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold text-slate-500 mr-1">
                {locale === 'km'
                  ? `សិស្ស${isHomeroomScoped ? 'ក្នុងថ្នាក់បន្ទុក' : 'ទាំងអស់'} (${filteredTranscriptStudents.length}/${displayedStudents.length})៖`
                  : `Students (${filteredTranscriptStudents.length}/${displayedStudents.length}):`}
              </span>
              {filteredTranscriptStudents.length === 0 ? (
                <span className="text-xs text-slate-400 italic">
                  {locale === 'km'
                    ? `រកមិនឃើញសិស្សដែលត្រូវនឹង "${transcriptSearch}" ទេ`
                    : `No students match "${transcriptSearch}"`}
                </span>
              ) : (
                filteredTranscriptStudents.map((st) => (
                  <button
                    key={st.id}
                    onClick={() => setSelectedStudentId(st.id)}
                    className={`rounded-xl px-3 py-1.5 text-xs font-bold transition-all ${
                      selectedStudentId === st.id ? 'bg-blue-600 text-white shadow-md' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    <span className={`font-mono text-[10px] mr-1.5 ${selectedStudentId === st.id ? 'text-blue-100' : 'text-blue-600'}`}>
                      {st.admissionNumber}
                    </span>
                    {st.khmerName} ({st.currentClassName || 'Class'})
                  </button>
                ))
              )}
            </div>
            {transcriptSearch && (
              <button
                type="button"
                onClick={() => setTranscriptSearch('')}
                className="text-xs font-semibold text-blue-600 hover:underline whitespace-nowrap"
              >
                {locale === 'km' ? 'បង្ហាញសិស្សទាំងអស់' : 'Show all students'}
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm lg:col-span-2">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
                <div className="flex items-center gap-4">
                  <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-tr from-blue-700 to-indigo-600 text-white font-black text-2xl shadow-lg">
                    {currentStudent.khmerName.charAt(0)}
                  </div>
                  <div>
                    <div className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-bold text-blue-700 mb-1">
                      <span>{reportCard?.gradeLevel || currentStudent.currentGradeLevel || currentStudent.currentClassName}</span>
                    </div>
                    <h2 className="text-xl font-black text-slate-900">{currentStudent.khmerName}</h2>
                    <p className="text-xs text-slate-500 font-semibold">{currentStudent.englishName} • អត្តលេខ: {currentStudent.admissionNumber}</p>
                  </div>
                </div>

                <button
                  onClick={() => setShowPrintModal(true)}
                  className="flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-bold text-white shadow-md hover:bg-slate-800"
                >
                  <Printer className="h-4 w-4" />
                  <span>{locale === 'km' ? 'បោះពុម្ពព្រឹត្តិបត្រពិន្ទុ' : 'Print Official Report Card'}</span>
                </button>
              </div>

              <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div className="rounded-xl bg-slate-50 p-3 border border-slate-100">
                  <span className="text-slate-400 font-medium">ថ្នាក់រៀន (Class):</span>
                  <div className="font-bold text-blue-600 mt-0.5">{reportCard?.className || currentStudent.currentClassName || '—'}</div>
                </div>
                <div className="rounded-xl bg-slate-50 p-3 border border-slate-100">
                  <span className="text-slate-400 font-medium">ពិន្ទុសរុប (MoEYS Scale):</span>
                  <div className="font-bold text-slate-900 mt-0.5">
                    {reportCard ? `${reportCard.totalScore} / ${reportCard.totalMaxScore}` : '—'}
                  </div>
                </div>
                <div className="rounded-xl bg-slate-50 p-3 border border-slate-100">
                  <span className="text-slate-400 font-medium">វត្តមានសរុប (Attendance):</span>
                  <div className="font-bold text-slate-800 mt-0.5">
                    មក {reportCard?.attendancePresentDays ?? 0} ថ្ងៃ • អវត្តមាន {reportCard?.attendanceAbsentDays ?? 0} ថ្ងៃ
                  </div>
                </div>
              </div>
              {reportCard?.gradingRuleLabel && (
                <div className="mt-3 rounded-xl bg-blue-50/70 border border-blue-100 px-3 py-2 text-[11px] font-semibold text-blue-800">
                  📘 {reportCard.gradingRuleLabel}
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-slate-200/80 bg-gradient-to-br from-white to-blue-50/50 p-6 shadow-sm flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">ចំណាត់ថ្នាក់ប្រចាំឆមាស</span>
                  <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700 border border-emerald-200">
                    Database Live
                  </span>
                </div>
                <div className="mt-3 flex items-baseline gap-2">
                  <span className="text-4xl font-black text-blue-900">លេខ {reportCard?.classRank ?? 1}</span>
                  <span className="text-sm font-bold text-slate-400">/ {reportCard?.totalStudentsInClass ?? 1} នាក់</span>
                </div>
                <div className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-white px-3 py-1.5 border border-slate-200 text-xs font-bold">
                  <Star className="h-4 w-4 text-amber-500 fill-amber-500" />
                  <span className="text-slate-800">និទ្ទេស {overallGrade.mention}</span> • <span className="text-blue-700">{overallGrade.mentionKhmer.split('(')[0]}</span>
                </div>
              </div>

              <div className="mt-6 pt-4 border-t border-slate-200/60">
                <div className="flex items-center justify-between text-xs font-bold mb-1.5">
                  <span className="text-slate-700">ភាគរយមធ្យមភាគ (MoEYS)</span>
                  <span className="text-blue-600 text-sm font-black">{averageScore.toFixed(2)}%</span>
                </div>
                <div className="h-3 w-full rounded-full bg-slate-200 overflow-hidden">
                  <div style={{ width: `${Math.min(100, averageScore)}%` }} className="h-full rounded-full bg-gradient-to-r from-blue-600 to-indigo-600 transition-all duration-500" />
                </div>
              </div>
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
            <div className="p-5 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">លទ្ធផលពិន្ទុតាមមុខវិជ្ជា (Saved in Database)</h3>
              <span className="text-xs font-bold text-blue-600 bg-blue-50 px-3 py-1 rounded-xl">{scoresList.length} មុខវិជ្ជា</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm text-slate-600">
                <thead className="border-b border-slate-100 bg-slate-50 text-xs font-semibold text-slate-500 uppercase">
                  <tr>
                    <th className="px-6 py-4">កូដ</th>
                    <th className="px-6 py-4">មុខវិជ្ជា</th>
                    <th className="px-6 py-4 text-center">ពិន្ទុ / អតិបរមា</th>
                    <th className="px-6 py-4 text-center">និទ្ទេស</th>
                    <th className="px-6 py-4 text-right">ការវាយតម្លៃ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {scoresList.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="p-8 text-center text-slate-400">
                        មិនទាន់មានពិន្ទុសម្រាប់សិស្សនេះទេ — សូមចូល Tab "បញ្ចូលពិន្ទុ" ដើម្បីកត់ត្រា!
                      </td>
                    </tr>
                  ) : (
                    scoresList.map((c) => {
                      const pct = c.maxScore > 0 ? (c.score / c.maxScore) * 100 : 0;
                      const g = calculateHighSchoolGrade(pct);
                      return (
                        <tr key={c.subjectId} className="hover:bg-slate-50">
                          <td className="px-6 py-4 font-mono font-bold text-blue-600 text-xs">{c.subjectCode}</td>
                          <td className="px-6 py-4">
                            <div className="font-bold text-slate-900">{c.subjectNameKhmer}</div>
                            <div className="text-xs text-slate-400">{c.subjectNameEnglish}</div>
                          </td>
                          <td className="px-6 py-4 text-center font-bold text-slate-900">
                            {c.score} <span className="text-xs font-semibold text-slate-400">/ {c.maxScore}</span>
                          </td>
                          <td className="px-6 py-4 text-center">
                            <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-bold ${g.color}`}>{g.mention}</span>
                          </td>
                          <td className="px-6 py-4 text-right text-xs font-bold text-emerald-700">{g.mentionKhmer.split('(')[0]}</td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        /* STUDENT FOLLOW-UP BOOK (សៀវភៅតាមដានការសិក្សាប្រចាំខែ / ឆមាស / ឆ្នាំ - MoEYS Blue Booklet) */
        <div className="space-y-5">
          {/* Student Quick Pills & Booklet Layout Toolbar */}
          <div className="flex flex-col gap-3 bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm no-print">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold text-slate-500 mr-1">
                  {locale === 'km'
                    ? `សិស្ស (${filteredTranscriptStudents.length}/${displayedStudents.length})៖`
                    : `Students (${filteredTranscriptStudents.length}/${displayedStudents.length}):`}
                </span>
                {filteredTranscriptStudents.length === 0 ? (
                  <span className="text-xs text-slate-400 italic">
                    {locale === 'km'
                      ? `រកមិនឃើញសិស្សដែលត្រូវនឹង "${transcriptSearch}" ទេ`
                      : `No students match "${transcriptSearch}"`}
                  </span>
                ) : (
                  filteredTranscriptStudents.map((st) => (
                    <button
                      key={st.id}
                      onClick={() => setSelectedStudentId(st.id)}
                      className={`rounded-xl px-3 py-1.5 text-xs font-bold transition-all ${
                        selectedStudentId === st.id ? 'bg-emerald-600 text-white shadow-md' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      <span className={`font-mono text-[10px] mr-1.5 ${selectedStudentId === st.id ? 'text-emerald-100' : 'text-emerald-700'}`}>
                        {st.admissionNumber}
                      </span>
                      {st.khmerName}
                    </button>
                  ))
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setTwoUpFollowUp(prev => !prev)}
                  className={`rounded-xl border px-3 py-2 text-xs font-bold transition-all ${
                    twoUpFollowUp
                      ? 'border-blue-500 bg-blue-50 text-blue-800'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {twoUpFollowUp
                    ? (locale === 'km' ? '📖 ទំព័រភ្លោះ ២ ខែទន្ទឹមគ្នា (ON)' : '2-Up Booklet (ON)')
                    : (locale === 'km' ? '📄 ទម្រង់ ១ ទំព័រ (ចុចប្តូរជា ២ ខែទន្ទឹមគ្នា)' : 'Single Page (Switch to 2-Up)')}
                </button>
                {twoUpFollowUp && (
                  <select
                    value={secondPeriod}
                    onChange={(e) => setSecondPeriod(e.target.value)}
                    className="rounded-xl border border-blue-200 bg-blue-50/70 px-3 py-2 text-xs font-bold text-blue-900 focus:outline-none"
                    title="ជ្រើសរើសខែ/ឆមាសទី២ សម្រាប់ទំព័រខាងស្ដាំ"
                  >
                    {GRADE_PERIODS.map(p => (
                      <option key={p.id} value={p.id}>{locale === 'km' ? p.labelKm : p.labelEn}</option>
                    ))}
                  </select>
                )}
                <button
                  type="button"
                  onClick={handleSaveFollowUp}
                  className="flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-emerald-700"
                >
                  <Save className="h-3.5 w-3.5" />
                  <span>{locale === 'km' ? 'រក្សាទុកសៀវភៅតាមដាន' : 'Save Follow-up'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-slate-800"
                >
                  <Printer className="h-3.5 w-3.5" />
                  <span>{locale === 'km' ? 'បោះពុម្ព / Save PDF' : 'Print Follow-up Book'}</span>
                </button>
              </div>
            </div>
          </div>

          {/* Authentic MoEYS Follow-up Booklet(s) */}
          <div
            id="followup-book-printable"
            className={twoUpFollowUp ? 'grid grid-cols-1 xl:grid-cols-2 gap-5' : 'max-w-4xl mx-auto'}
          >
            {([
              {
                periodId: selectedPeriod,
                card: reportCard,
                entry: followUpData,
                setEntry: setFollowUpData
              },
              ...(twoUpFollowUp
                ? [{
                    periodId: secondPeriod,
                    card: secondReportCard,
                    entry: secondFollowUpData,
                    setEntry: setSecondFollowUpData
                  }]
                : [])
            ]).map((pane) => {
              const pObj = GRADE_PERIODS.find(p => p.id === pane.periodId) || GRADE_PERIODS[0];
              const cardData = pane.card;
              const avgPct = cardData?.averageScore ?? 0;
              const avg10 = avgPct / 10;
              const cardGrade = calculateHighSchoolGrade(avgPct);
              const scoreBySubjId = new Map<number, { score: number; maxScore: number }>();
              (cardData?.subjectGrades || []).forEach(sg => {
                scoreBySubjId.set(sg.subjectId, { score: sg.score, maxScore: sg.maxScore });
              });

              const applicableSubjects = allSubjects.filter(s =>
                isSubjectApplicable(
                  cardData?.className || currentStudent.currentClassName,
                  cardData?.gradeLevel || currentStudent.currentGradeLevel,
                  s.code
                )
              );
              const bookletSubjects = applicableSubjects.length > 0
                ? applicableSubjects.map(s => ({ id: s.id, code: s.code, name: s.khmerName.replace(/\s*\([^)]*\)\s*/g, '').trim() }))
                : (cardData?.subjectGrades || []).map(sg => ({ id: sg.subjectId, code: sg.subjectCode, name: sg.subjectNameKhmer }));

              const excusedCount = attendanceBreakdown.excused;
              const unexcusedCount = Math.max(attendanceBreakdown.absent, cardData?.attendanceAbsentDays ?? 0);

              const selectTier = (subjKey: string, tier: FollowUpTier) => {
                pane.setEntry(prev => ({
                  ...prev,
                  subjectTiers: {
                    ...(prev.subjectTiers || {}),
                    [subjKey]: prev.subjectTiers?.[subjKey] === tier ? '' : tier
                  }
                }));
              };

              const updateSubjectAdvice = (subjKey: string, text: string) => {
                pane.setEntry(prev => ({
                  ...prev,
                  subjectAdvice: {
                    ...(prev.subjectAdvice || {}),
                    [subjKey]: text
                  }
                }));
              };

              return (
                <div
                  key={pane.periodId}
                  className="rounded-2xl border-2 border-blue-900/30 bg-white p-5 sm:p-6 shadow-sm text-blue-900 space-y-3"
                >
                  {/* Official Blue Title Matching MoEYS Follow-up Book */}
                  <div className="text-center">
                    <div className="text-base sm:text-lg font-black text-blue-800">
                      លទ្ធផលនៃការសិក្សា{pObj.labelKm}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[11px] font-semibold text-slate-700">
                      <span>សិស្ស៖ <strong className="text-blue-950">{currentStudent.khmerName}</strong></span>
                      <span>អត្តលេខ៖ <strong className="font-mono text-blue-700">{currentStudent.admissionNumber}</strong></span>
                      <span>ថ្នាក់៖ <strong className="text-blue-950">{cardData?.className || currentStudent.currentClassName || '—'}</strong></span>
                    </div>
                  </div>

                  {/* Exact 6-Column Follow-up Table */}
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse border border-blue-800/70 text-[11px] text-blue-900">
                      <thead>
                        <tr className="bg-blue-50/60 font-bold text-center">
                          <th rowSpan={2} className="border border-blue-800/70 px-2.5 py-2 min-w-[130px] text-center">
                            មុខវិជ្ជា
                          </th>
                          <th colSpan={4} className="border border-blue-800/70 px-2 py-1.5 text-center">
                            និទ្ទេស
                          </th>
                          <th rowSpan={2} className="border border-blue-800/70 px-2.5 py-2 min-w-[155px] text-center leading-tight">
                            ចំណុចដែលត្រូវជួយ<br />ពង្រឹងបន្ថែម
                          </th>
                        </tr>
                        <tr className="bg-blue-50/40 text-center font-bold">
                          <th className="border border-blue-800/70 px-1.5 py-1 min-w-[60px]">
                            <div>ល្អ</div>
                            <div className="text-[9px] font-medium">ពិន្ទុ 8-10</div>
                          </th>
                          <th className="border border-blue-800/70 px-1.5 py-1 min-w-[65px]">
                            <div>ល្អបង្គួរ</div>
                            <div className="text-[9px] font-medium">ពិន្ទុ 6.5-7.99</div>
                          </th>
                          <th className="border border-blue-800/70 px-1.5 py-1 min-w-[60px]">
                            <div>មធ្យម</div>
                            <div className="text-[9px] font-medium">ពិន្ទុ 5-6.49</div>
                          </th>
                          <th className="border border-blue-800/70 px-1.5 py-1 min-w-[60px]">
                            <div>ខ្សោយ</div>
                            <div className="text-[9px] font-medium">ពិន្ទុ 4.99-0</div>
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {bookletSubjects.map((subj) => {
                          const subjKey = String(subj.id);
                          const gradeInfo = scoreBySubjId.get(subj.id);
                          const score10 = gradeInfo && gradeInfo.maxScore > 0
                            ? (gradeInfo.score / gradeInfo.maxScore) * 10
                            : null;
                          const manualTier = pane.entry.subjectTiers?.[subjKey] || '';
                          const activeTier: FollowUpTier = manualTier || (score10 !== null ? getScoreTier10(score10) : '');
                          const adviceText = pane.entry.subjectAdvice?.[subjKey] ?? '';

                          return (
                            <tr key={subj.id} className="hover:bg-blue-50/30">
                              <td className="border border-blue-800/70 px-2.5 py-1.5 font-semibold text-blue-950">
                                {subj.name}
                              </td>
                              {(['good', 'fairlyGood', 'average', 'weak'] as const).map((tierKey) => {
                                const isChecked = activeTier === tierKey;
                                return (
                                  <td
                                    key={tierKey}
                                    onClick={() => selectTier(subjKey, tierKey)}
                                    className="border border-blue-800/70 px-1 py-1.5 text-center cursor-pointer select-none hover:bg-blue-100/50"
                                    title="ចុចដើម្បីគូស ✓"
                                  >
                                    {isChecked && (
                                      <span className="inline-flex items-center justify-center gap-0.5 font-black text-emerald-700 text-xs">
                                        <span>✓</span>
                                        {score10 !== null && !manualTier && (
                                          <span className="text-[9px] font-mono text-blue-800">({score10.toFixed(1)})</span>
                                        )}
                                      </span>
                                    )}
                                  </td>
                                );
                              })}
                              <td className="border border-blue-800/70 px-1.5 py-1">
                                <input
                                  type="text"
                                  value={adviceText}
                                  onChange={(e) => updateSubjectAdvice(subjKey, e.target.value)}
                                  placeholder="..."
                                  className="w-full bg-transparent text-[11px] text-slate-800 focus:bg-blue-50/50 focus:outline-none px-1"
                                />
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {/* Exact Footer Summary Line from MoEYS Follow-up Book */}
                  <div className="pt-2 space-y-2 text-[11px] font-semibold text-blue-900">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <span>
                        មធ្យមភាគ៖ <strong className="underline decoration-dotted underline-offset-4 text-slate-900 px-1">
                          {cardData && cardData.totalMaxScore > 0 ? `${avg10.toFixed(2)} (${avgPct.toFixed(1)}%)` : '............'}
                        </strong>
                      </span>
                      <span>
                        ចំណាត់ថ្នាក់៖ <strong className="underline decoration-dotted underline-offset-4 text-slate-900 px-1">
                          {cardData ? `លេខ ${cardData.classRank}/${cardData.totalStudentsInClass}` : '.........'}
                        </strong>
                      </span>
                      <span>
                        និទ្ទេស៖ <strong className="underline decoration-dotted underline-offset-4 text-slate-900 px-1">
                          {cardData && cardData.totalMaxScore > 0 ? cardGrade.mention : '.........'}
                        </strong>
                      </span>
                      <span>
                        អវត្តមាន មានច្បាប់ <strong className="underline decoration-dotted underline-offset-4 text-slate-900 px-1">{excusedCount}</strong> ដង
                        {' '}ឥតច្បាប់ <strong className="underline decoration-dotted underline-offset-4 text-slate-900 px-1">{unexcusedCount}</strong> ដង
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="whitespace-nowrap">វិធីអប់រំសិលធម៌៖</span>
                      <input
                        type="text"
                        value={pane.entry.teacherNote}
                        onChange={(e) => pane.setEntry(prev => ({ ...prev, teacherNote: e.target.value }))}
                        placeholder="...................................................................................................."
                        className="flex-1 border-b border-dotted border-blue-800/60 bg-transparent text-[11px] text-slate-800 pb-0.5 focus:border-blue-600 focus:outline-none"
                      />
                    </div>

                    <div className="flex items-center justify-between text-[11px] pt-1">
                      <span>ថ្ងៃទី........ ខែ.......... ឆ្នាំ ២០........</span>
                      <span>ថ្ងៃទី........ ខែ.......... ឆ្នាំ ២០........</span>
                    </div>

                    {/* Exact 3-Column Signatures matching image */}
                    <div className="grid grid-cols-3 gap-3 pt-1 text-center text-[11px]">
                      <div>
                        <div className="font-semibold">បានឃើញ និង ឯកភាព</div>
                        <div className="font-black text-blue-950 text-xs mt-0.5">នាយកសាលា</div>
                        <div className="mt-10 border-t border-dotted border-blue-800/50 pt-1 text-[10px] text-slate-500">
                          ហត្ថលេខា និងត្រា
                        </div>
                      </div>
                      <div>
                        <div className="font-semibold">មតិរបស់មាតាបិតា ឬអាណាព្យាបាលសិស្ស</div>
                        <input
                          type="text"
                          value={pane.entry.guardianNote}
                          onChange={(e) => pane.setEntry(prev => ({ ...prev, guardianNote: e.target.value }))}
                          placeholder="សរសេរមតិអាណាព្យាបាល..."
                          className="mt-2 w-full border-b border-dotted border-blue-800/60 bg-transparent text-center text-[10px] text-slate-800 focus:outline-none"
                        />
                        <div className="mt-7 border-t border-dotted border-blue-800/50 pt-1 text-[10px] text-slate-700 font-bold">
                          {currentStudent.guardianName || 'ហត្ថលេខាអាណាព្យាបាល'}
                        </div>
                      </div>
                      <div>
                        <div className="font-black text-blue-950 text-xs mt-4">គ្រូប្រចាំថ្នាក់</div>
                        <div className="mt-10 border-t border-dotted border-blue-800/50 pt-1 text-[10px] text-slate-500">
                          {classes.find(c => c.id === currentStudent.currentClassId)?.homeroomTeacherName || 'ហត្ថលេខាគ្រូ'}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* PRINTABLE REPORT CARD MODAL */}
      {showPrintModal && currentStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm overflow-y-auto">
          <div className="relative w-full max-w-3xl rounded-2xl bg-white p-8 shadow-2xl border-4 border-double border-blue-900/30 my-8">
            <button onClick={() => setShowPrintModal(false)} className="absolute right-4 top-4 rounded-lg p-1 text-slate-400 hover:bg-slate-100">
              <X className="h-5 w-5" />
            </button>

            <div className="text-center pb-5 border-b-2 border-slate-900">
              <div className="font-bold text-slate-900 text-sm">ព្រះរាជាណាចក្រកម្ពុជា • ជាតិ សាសនា ព្រះមហាក្សត្រ</div>
              <div className="font-bold text-blue-900 text-xs uppercase tracking-wider mt-1">
                ក្រសួងអប់រំ យុវជន និងកីឡា • អនុវិទ្យាល័យ និងវិទ្យាល័យ
              </div>
              <div className="mt-3 inline-block rounded-md bg-blue-950 px-6 py-1.5 text-xs font-black text-white uppercase">
                ព្រឹត្តិបត្រពិន្ទុ និងចំណាត់ថ្នាក់សិស្សផ្លូវការ ({currentPeriodLabelKm})
              </div>
            </div>

            <div className="mt-5 rounded-xl bg-slate-50 p-4 border border-slate-200 grid grid-cols-2 gap-x-6 gap-y-2 text-xs">
              <div>គោត្តនាម និងនាម: <strong className="text-slate-900">{currentStudent.khmerName} ({currentStudent.englishName})</strong></div>
              <div>អត្តលេខសិស្ស: <strong className="font-mono text-blue-700">{currentStudent.admissionNumber}</strong></div>
              <div>ថ្នាក់ និងកម្រិត: <strong className="text-slate-800">{reportCard?.className || currentStudent.currentClassName}</strong></div>
              <div>ឆ្នាំសិក្សា: <strong className="text-slate-800">២០២៥ - ២០២៦ ({currentPeriodLabelKm})</strong></div>
            </div>

            <div className="mt-5 border border-slate-300 rounded-xl overflow-hidden">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-100 font-bold text-slate-800 border-b border-slate-300">
                  <tr>
                    <th className="p-3">ល.រ</th>
                    <th className="p-3">មុខវិជ្ជា (Subject)</th>
                    <th className="p-3 text-center">ពិន្ទុ / អតិបរមា</th>
                    <th className="p-3 text-center">និទ្ទេស</th>
                    <th className="p-3">ការវាយតម្លៃ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {scoresList.map((course, idx) => {
                    const pct = course.maxScore > 0 ? (course.score / course.maxScore) * 100 : 0;
                    const g = calculateHighSchoolGrade(pct);
                    return (
                      <tr key={course.subjectId}>
                        <td className="p-3 text-slate-400 font-mono">{idx + 1}</td>
                        <td className="p-3 font-semibold text-slate-900">{course.subjectNameKhmer}</td>
                        <td className="p-3 text-center font-bold text-slate-900">{course.score} / {course.maxScore}</td>
                        <td className="p-3 text-center font-bold text-blue-900">{g.mention}</td>
                        <td className="p-3 text-slate-700 font-medium">{g.mentionKhmer}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="mt-5 grid grid-cols-3 gap-3 text-center text-xs">
              <div className="rounded-xl bg-blue-50 p-3.5 border border-blue-200">
                <span className="text-blue-700 font-bold">ពិន្ទុសរុប & មធ្យម</span>
                <div className="text-xl font-black text-blue-950 mt-1">
                  {reportCard?.totalScore ?? 0}/{reportCard?.totalMaxScore ?? 0} ({averageScore.toFixed(1)}%)
                </div>
              </div>
              <div className="rounded-xl bg-emerald-50 p-3.5 border border-emerald-200">
                <span className="text-emerald-700 font-bold">ចំណាត់ថ្នាក់</span>
                <div className="text-2xl font-black text-emerald-950 mt-1">លេខ {reportCard?.classRank ?? 1} / {reportCard?.totalStudentsInClass ?? 1}</div>
              </div>
              <div className="rounded-xl bg-amber-50 p-3.5 border border-amber-200">
                <span className="text-amber-800 font-bold">និទ្ទេសរួម</span>
                <div className="text-xl font-black text-amber-950 mt-1">និទ្ទេស {overallGrade.mention}</div>
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-3 pt-4 border-t border-slate-100">
              <button onClick={() => window.print()} className="flex items-center gap-2 rounded-xl bg-blue-600 px-6 py-2.5 text-xs font-bold text-white shadow-md hover:bg-blue-700">
                <Printer className="h-4 w-4" />
                <span>បោះពុម្ពព្រឹត្តិបត្រពិន្ទុ</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PRINTABLE OFFICIAL CLASS GRADE REPORT MODAL (MoEYS Monthly/Semester/Annual Blue Register) */}
      {showClassReportModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm overflow-y-auto">
          <div className="relative w-full max-w-6xl rounded-2xl bg-white p-6 shadow-2xl border-4 border-double border-sky-800/30 my-8 max-h-[92vh] overflow-y-auto">
            {/* Action Bar (hidden on print) */}
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 mb-4 border-b border-slate-200 no-print">
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-sky-100 text-sky-700">
                  <Printer className="h-4 w-4" />
                </span>
                <span className="text-sm font-bold text-slate-800">
                  {locale === 'km' ? `តារាងស្រង់ពិន្ទុ${currentPeriodLabelKm} • ទម្រង់ផ្លូវការក្រសួង` : 'Official Monthly / Semester Score Register'}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setReportSortBy(prev => prev === 'name' ? 'rank' : 'name')}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100"
                >
                  {reportSortBy === 'name'
                    ? '🔀 តម្រៀប៖ តាមឈ្មោះ (ចុចប្ដូរតាមចំណាត់ថ្នាក់)'
                    : '🏆 តម្រៀប៖ តាមចំណាត់ថ្នាក់ (ចុចប្ដូរតាមឈ្មោះ)'}
                </button>
                <button
                  type="button"
                  onClick={handleExportExcel}
                  className="flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-2 text-xs font-bold text-emerald-800 hover:bg-emerald-100 transition-all"
                >
                  <FileSpreadsheet className="h-4 w-4 text-emerald-700" />
                  <span>{locale === 'km' ? 'ទាញយកជា Excel' : 'Export Excel'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="flex items-center gap-1.5 rounded-xl bg-blue-600 px-5 py-2 text-xs font-bold text-white shadow-md hover:bg-blue-700 transition-all"
                >
                  <Printer className="h-4 w-4" />
                  <span>{locale === 'km' ? 'បោះពុម្ព / Save PDF' : 'Print / Save PDF'}</span>
                </button>
                {canPromote && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowClassReportModal(false);
                      setShowPromotionModal(true);
                    }}
                    className="flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white shadow-md hover:bg-emerald-700 transition-all"
                  >
                    <GraduationCap className="h-4 w-4" />
                    <span>{locale === 'km' ? 'តម្លើងថ្នាក់តាមលទ្ធផលឆ្នាំ' : 'Promote Students'}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowClassReportModal(false)}
                  className="rounded-xl p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            {/* Printable Content Area */}
            <div id="class-report-printable" className="p-2 sm:p-4 bg-white text-slate-900">
              {/* Official Top Summary Strip Matching MoEYS Monthly Register */}
              <div className="text-center pb-2 mb-2 border-b border-sky-700/40">
                <div className="text-[11px] font-bold text-blue-950">
                  ព្រះរាជាណាចក្រកម្ពុជា • ជាតិ សាសនា ព្រះមហាក្សត្រ • ក្រសួងអប់រំ យុវជន និងកីឡា
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 text-xs font-black text-slate-900">
                <div>
                  {currentClass?.name || (selectedClassId === 0 ? 'គ្រប់ថ្នាក់ទាំងអស់' : 'ថ្នាក់រៀន')}
                  {' • '}
                  <span className="text-blue-900">
                    តារាងស្រង់ពិន្ទុ{currentPeriodLabelKm} ឆ្នាំសិក្សា ២០២៥-២០២៦
                  </span>
                </div>
                <div className="text-[11px] font-bold text-slate-800">
                  សិស្សសរុប <span className="text-blue-700">{filteredRows.length}</span> នាក់
                  {' • '}សិស្សស្រីចំនួន <span className="text-pink-700">{femaleCount}</span> នាក់
                  {' • '}សិស្សប្រុសចំនួន <span className="text-blue-700">{maleCount}</span> នាក់
                </div>
              </div>

              {/* Exact Blue-Bordered MoEYS Score Register Table */}
              <div className="overflow-x-auto border border-sky-700/80">
                <table className="w-full text-[11px] border-collapse">
                  <thead>
                    <tr className="bg-sky-100/80 text-blue-950 font-bold">
                      <th colSpan={3} className="border border-sky-700/70 px-2 py-1.5 text-center text-[10px]">
                        បង្រៀនដោយ៖ {currentClass?.homeroomTeacherName || 'គ្រូបន្ទុកថ្នាក់'}
                      </th>
                      <th colSpan={displaySubjects.length} className="border border-sky-700/70 px-2 py-1.5 text-center">
                        ពិន្ទុតាមមុខវិជ្ជា (MoEYS Scale)
                      </th>
                      <th colSpan={5} className="border border-sky-700/70 px-2 py-1.5 text-center">
                        លទ្ធផល{currentPeriodLabelKm}
                      </th>
                      <th rowSpan={2} className="border border-sky-700/70 px-1.5 py-2 text-center w-12">
                        <div className="mx-auto [writing-mode:vertical-rl] rotate-180 whitespace-nowrap py-1">
                          អវត្តមាន
                        </div>
                      </th>
                    </tr>
                    <tr className="bg-sky-50 text-blue-950 font-bold">
                      <th className="border border-sky-700/70 px-1.5 py-2 text-center w-8">ល.រ</th>
                      <th className="border border-sky-700/70 px-2 py-2 text-left min-w-[130px]">គោត្តនាម នាម</th>
                      <th className="border border-sky-700/70 px-1.5 py-2 text-center w-10">ភេទ</th>
                      {displaySubjects.map(s => (
                        <th key={s.subjectId} className="border border-sky-700/70 px-1 py-1.5 text-center align-bottom min-w-[34px]">
                          <div className="mx-auto [writing-mode:vertical-rl] rotate-180 whitespace-nowrap text-[10px] leading-tight py-1">
                            {s.khmerName.replace(/\s*\([^)]*\)\s*/g, '').trim()}
                          </div>
                          <div className="text-[9px] text-blue-700 border-t border-sky-200 pt-0.5">/{s.maxScore}</div>
                        </th>
                      ))}
                      <th className="border border-sky-700/70 px-1 py-1.5 text-center align-bottom min-w-[38px]">
                        <div className="mx-auto [writing-mode:vertical-rl] rotate-180 whitespace-nowrap py-1">ពិន្ទុសរុប</div>
                      </th>
                      <th className="border border-sky-700/70 px-1 py-1.5 text-center align-bottom min-w-[42px]">
                        <div className="mx-auto [writing-mode:vertical-rl] rotate-180 whitespace-nowrap py-1">មធ្យមភាគ</div>
                      </th>
                      <th className="border border-sky-700/70 px-1 py-1.5 text-center align-bottom min-w-[36px]">
                        <div className="mx-auto [writing-mode:vertical-rl] rotate-180 whitespace-nowrap py-1">ចំណាត់ថ្នាក់</div>
                      </th>
                      <th className="border border-sky-700/70 px-1 py-1.5 text-center align-bottom min-w-[32px]">
                        <div className="mx-auto [writing-mode:vertical-rl] rotate-180 whitespace-nowrap py-1">និទ្ទេស</div>
                      </th>
                      <th className="border border-sky-700/70 px-1 py-1.5 text-center align-bottom min-w-[36px]">
                        <div className="mx-auto [writing-mode:vertical-rl] rotate-180 whitespace-nowrap py-1">លទ្ធផល</div>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {sortedForReport.map((row, idx) => {
                      const stats = computedStatsByStudent.get(row.studentId) || { total: 0, totalMax: 0, count: 0, avg: 0, rank: idx + 1 };
                      const grade = calculateHighSchoolGrade(stats.avg);
                      const genderKm = studentMetaById.get(row.studentId)?.gender === 'Female' ? 'ស្រី' : 'ប្រុស';
                      const absCount = absentMap[row.studentId] ?? 0;
                      const isPass = stats.avg >= 50;
                      const mentionColorClass =
                        grade.mention === 'A'
                          ? 'text-red-600'
                          : grade.mention === 'B'
                            ? 'text-pink-600'
                            : grade.mention === 'C'
                              ? 'text-blue-700'
                              : grade.mention === 'D'
                                ? 'text-emerald-700'
                                : grade.mention === 'E'
                                  ? 'text-amber-700'
                                  : 'text-red-700';
                      return (
                        <tr key={row.studentId} className={idx % 2 === 0 ? 'bg-white hover:bg-sky-50/40' : 'bg-sky-50/25 hover:bg-sky-50/60'}>
                          <td className="border border-sky-700/60 px-1.5 py-1 text-center font-mono text-slate-700">{idx + 1}</td>
                          <td className="border border-sky-700/60 px-2 py-1 font-bold text-slate-900 whitespace-nowrap">{row.khmerName}</td>
                          <td className="border border-sky-700/60 px-1.5 py-1 text-center text-slate-700">{genderKm}</td>
                          {displaySubjects.map(s => {
                            const isApp = isSubjectApplicable(row.className, row.gradeLevel, s.code);
                            const val = row.scores[s.subjectId];
                            return (
                              <td key={s.subjectId} className="border border-sky-700/60 px-1 py-1 text-center font-semibold text-slate-800">
                                {!isApp ? (
                                  <span className="text-slate-300">—</span>
                                ) : val !== null && val !== undefined ? (
                                  <span>{val}</span>
                                ) : (
                                  <span className="text-slate-300">0</span>
                                )}
                              </td>
                            );
                          })}
                          <td className="border border-sky-700/60 px-1.5 py-1 text-center font-black text-slate-900">
                            {stats.count > 0 ? stats.total.toFixed(1).replace(/\.0$/, '') : '0'}
                          </td>
                          <td className="border border-sky-700/60 px-1.5 py-1 text-center font-black text-blue-900">
                            {stats.count > 0 ? `${stats.avg.toFixed(2)}%` : 'គ្មាន'}
                          </td>
                          <td className="border border-sky-700/60 px-1.5 py-1 text-center font-black text-red-600">
                            {stats.count > 0 ? stats.rank : 'គ្មាន'}
                          </td>
                          <td className={`border border-sky-700/60 px-1.5 py-1 text-center font-black ${stats.count > 0 ? mentionColorClass : 'text-red-500'}`}>
                            {stats.count > 0 ? grade.mention : 'គ្មាន'}
                          </td>
                          <td className={`border border-sky-700/60 px-1.5 py-1 text-center font-bold ${stats.count === 0 ? 'text-slate-500' : isPass ? 'text-emerald-700' : 'text-red-600'}`}>
                            {stats.count > 0 ? (isPass ? 'ជាប់' : 'ធ្លាក់') : 'គ្មាន'}
                          </td>
                          <td className="border border-sky-700/60 px-1.5 py-1 text-center font-mono text-slate-700">
                            {absCount}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Top 1 - Top 5 Honor Roll & Pass/Fail Statistics */}
              <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-3">
                {topFiveStudents.length > 0 && (
                  <div className="rounded-xl border border-amber-300 bg-amber-50/50 p-3">
                    <div className="text-xs font-black text-amber-950 mb-2">
                      🏆 តារាងកិត្តិយស • ចំណាត់ថ្នាក់លេខ ១ ដល់ លេខ ៥ ({currentPeriodLabelKm})
                    </div>
                    <div className="grid grid-cols-5 gap-1.5 text-[10px]">
                      {topFiveStudents.map(({ row, stats }) => {
                        const g = calculateHighSchoolGrade(stats.avg);
                        return (
                          <div key={row.studentId} className="rounded-lg bg-white border border-amber-200 p-1.5">
                            <div className="font-black text-blue-900">
                              {stats.rank === 1 ? '🥇' : stats.rank === 2 ? '🥈' : stats.rank === 3 ? '🥉' : '🏅'} លេខ {stats.rank}
                            </div>
                            <div className="font-bold text-slate-900 truncate">{row.khmerName}</div>
                            <div className="text-slate-600">{stats.avg.toFixed(1)}% ({g.mention})</div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="rounded-xl border border-sky-200 bg-sky-50/40 p-3 flex flex-col justify-between">
                  <div className="flex items-center justify-between text-xs font-bold text-slate-800 mb-2">
                    <span>សង្ខេបលទ្ធផល៖ <strong className="text-emerald-700">ជាប់ {passCount} នាក់</strong> • <strong className="text-red-600">ធ្លាក់ {failCount} នាក់</strong></span>
                  </div>
                  <div className="grid grid-cols-6 gap-1.5 text-center text-[10px]">
                    <div className="rounded-lg bg-emerald-50 p-1.5 border border-emerald-200">
                      <span className="text-emerald-700 font-bold">A</span>
                      <div className="font-black text-emerald-950">{gradeStats.A}</div>
                    </div>
                    <div className="rounded-lg bg-teal-50 p-1.5 border border-teal-200">
                      <span className="text-teal-700 font-bold">B</span>
                      <div className="font-black text-teal-950">{gradeStats.B}</div>
                    </div>
                    <div className="rounded-lg bg-blue-50 p-1.5 border border-blue-200">
                      <span className="text-blue-700 font-bold">C</span>
                      <div className="font-black text-blue-950">{gradeStats.C}</div>
                    </div>
                    <div className="rounded-lg bg-indigo-50 p-1.5 border border-indigo-200">
                      <span className="text-indigo-700 font-bold">D</span>
                      <div className="font-black text-indigo-950">{gradeStats.D}</div>
                    </div>
                    <div className="rounded-lg bg-amber-50 p-1.5 border border-amber-200">
                      <span className="text-amber-800 font-bold">E</span>
                      <div className="font-black text-amber-950">{gradeStats.E}</div>
                    </div>
                    <div className="rounded-lg bg-red-50 p-1.5 border border-red-200">
                      <span className="text-red-700 font-bold">F</span>
                      <div className="font-black text-red-950">{gradeStats.F}</div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Signatures & Approvals */}
              <div className="mt-6 grid grid-cols-3 gap-6 text-center text-xs text-slate-800 pt-2">
                <div>
                  <div className="font-bold">គ្រូបន្ទុកថ្នាក់</div>
                  <div className="text-[10px] text-slate-500 mt-0.5">ហត្ថលេខា និងឈ្មោះ</div>
                  <div className="mt-12 font-bold text-slate-900 border-t border-dotted border-slate-400 pt-1 mx-6">
                    {currentClass?.homeroomTeacherName || '...................................................'}
                  </div>
                </div>

                <div>
                  <div className="font-bold">ការិយាល័យសិក្សាធិការ</div>
                  <div className="text-[10px] text-slate-500 mt-0.5">បានត្រួតពិនិត្យ និងផ្ទៀងផ្ទាត់</div>
                  <div className="mt-12 font-bold text-slate-900 border-t border-dotted border-slate-400 pt-1 mx-6">
                    ...................................................
                  </div>
                </div>

                <div>
                  <div className="text-[11px] text-slate-600">ថ្ងៃ.................. ខែ......... ឆ្នាំ២០២...</div>
                  <div className="font-bold text-slate-900 mt-0.5">បានឃើញ និងឯកភាព • នាយកសាលា</div>
                  <div className="text-[10px] text-slate-500">ហត្ថលេខា និងត្រា</div>
                  <div className="mt-10 font-bold text-slate-900 border-t border-dotted border-slate-400 pt-1 mx-6">
                    ...................................................
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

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
