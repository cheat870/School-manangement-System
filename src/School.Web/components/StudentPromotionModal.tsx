'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { api } from '@/lib/api';
import {
  AcademicYear,
  ClassScoreSheet,
  PromoteAction,
  SchoolClass,
  Student
} from '@/lib/types';
import { calculateHighSchoolGrade, isSubjectApplicable } from '@/lib/grading';
import { formatStudentCode } from '@/lib/studentUtils';
import {
  AlertCircle,
  ArrowRight,
  CalendarPlus,
  CheckCircle2,
  GraduationCap,
  RefreshCw,
  Repeat,
  TrendingUp,
  X
} from 'lucide-react';

interface StudentPromotionModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialClassId?: number;
  locale: 'km' | 'en';
  onPromoted?: (summary: string) => void;
}

interface StudentDecisionRow {
  student: Student;
  avg: number | null;
  mention: string;
  passed: boolean | null;
  action: PromoteAction;
  targetClassId: number | null;
}

const KHMER_TO_ASCII_DIGITS: Record<string, string> = {
  '០': '0',
  '១': '1',
  '២': '2',
  '៣': '3',
  '៤': '4',
  '៥': '5',
  '៦': '6',
  '៧': '7',
  '៨': '8',
  '៩': '9'
};

function extractGradeNumber(cls?: SchoolClass): number | null {
  if (!cls) return null;
  const normalized = `${cls.name} ${cls.gradeLevel}`.replace(/[០-៩]/g, (d) => KHMER_TO_ASCII_DIGITS[d] || d);
  const match = normalized.match(/\b(1[012]|[789])\b|ទី\s*(1[012]|[789])|Grade\s*(1[012]|[789])/i);
  const numStr = match?.[1] || match?.[2] || match?.[3];
  return numStr ? parseInt(numStr, 10) : null;
}

function isSocialTrackClass(cls?: SchoolClass): boolean {
  if (!cls) return false;
  const text = `${cls.name} ${cls.gradeLevel}`;
  return text.includes('Soc') || text.includes('សង្គម') || text.includes('Social');
}

function isScienceTrackClass(cls?: SchoolClass): boolean {
  if (!cls) return false;
  const text = `${cls.name} ${cls.gradeLevel}`;
  return text.includes('Sc') || text.includes('វិទ្យាសាស្ត្រ') || text.includes('Science');
}

function suggestNextClass(sourceClass: SchoolClass | undefined, allClasses: SchoolClass[]): SchoolClass | undefined {
  if (!sourceClass) return undefined;
  const currentGrade = extractGradeNumber(sourceClass);
  if (!currentGrade || currentGrade >= 12) return undefined;

  const targetGrade = currentGrade + 1;
  const candidates = allClasses.filter((c) => c.id !== sourceClass.id && extractGradeNumber(c) === targetGrade);
  if (candidates.length === 0) return undefined;

  if (isSocialTrackClass(sourceClass)) {
    const matchSocial = candidates.find((c) => isSocialTrackClass(c));
    if (matchSocial) return matchSocial;
  }
  if (isScienceTrackClass(sourceClass)) {
    const matchScience = candidates.find((c) => isScienceTrackClass(c));
    if (matchScience) return matchScience;
  }
  return candidates[0];
}

export default function StudentPromotionModal({
  isOpen,
  onClose,
  initialClassId,
  locale,
  onPromoted
}: StudentPromotionModalProps) {
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [years, setYears] = useState<AcademicYear[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [annualSheet, setAnnualSheet] = useState<ClassScoreSheet | null>(null);

  const [sourceClassId, setSourceClassId] = useState<number>(initialClassId || 0);
  const [targetAcademicYearId, setTargetAcademicYearId] = useState<number>(0);
  const [batchTargetOverrides, setBatchTargetOverrides] = useState<Record<number, number>>({});
  const [studentOverrides, setStudentOverrides] = useState<
    Record<string, { action: PromoteAction; targetClassId: number | null }>
  >({});

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Quick New Academic Year Form
  const [showNewYearForm, setShowNewYearForm] = useState(false);
  const [newYearName, setNewYearName] = useState('2026-2027');
  const [creatingYear, setCreatingYear] = useState(false);

  // Load initial classes & academic years when modal opens
  useEffect(() => {
    if (!isOpen) return;
    let active = true;

    async function loadMeta() {
      setErrorMsg('');
      const cCls = api.cached.getClasses();
      const cYrs = api.cached.getAcademicYears();
      if (cCls?.success && cCls.data) {
        setClasses(cCls.data);
        if (cCls.data.length > 0) {
          setSourceClassId((prev) => {
            if (initialClassId && cCls.data!.some((c) => c.id === initialClassId)) return initialClassId;
            if (prev && cCls.data!.some((c) => c.id === prev)) return prev;
            return cCls.data![0].id;
          });
        }
      }
      if (cYrs?.success && cYrs.data) {
        setYears(cYrs.data);
        if (cYrs.data.length > 0) {
          const activeY = cYrs.data.find((y) => y.isActive) || cYrs.data[0];
          setTargetAcademicYearId((prev) => prev || activeY.id);
        }
      }

      const [clsRes, yrsRes] = await Promise.all([api.getClasses(), api.getAcademicYears()]);
      if (!active) return;

      if (clsRes.success && clsRes.data) {
        setClasses(clsRes.data);
        if (clsRes.data.length > 0) {
          setSourceClassId((prev) => {
            if (initialClassId && clsRes.data!.some((c) => c.id === initialClassId)) return initialClassId;
            if (prev && clsRes.data!.some((c) => c.id === prev)) return prev;
            return clsRes.data![0].id;
          });
        }
      }
      if (yrsRes.success && yrsRes.data) {
        setYears(yrsRes.data);
        if (yrsRes.data.length > 0) {
          const activeY = yrsRes.data.find((y) => y.isActive) || yrsRes.data[0];
          setTargetAcademicYearId((prev) => prev || activeY.id);
        }
      }
    }

    loadMeta();
    return () => {
      active = false;
    };
  }, [isOpen, initialClassId]);

  const sourceClass = useMemo(
    () => classes.find((c) => c.id === sourceClassId),
    [classes, sourceClassId]
  );

  // Load students and annual scores whenever sourceClassId changes
  useEffect(() => {
    if (!isOpen || !sourceClassId) return;
    let active = true;

    async function loadClassData() {
      setErrorMsg('');
      const cSt = api.cached.getStudents('', sourceClassId);
      const cSheet = api.cached.getClassScoreSheet(sourceClassId, 'annual');
      if (cSt?.success && cSt.data && cSheet?.success && cSheet.data) {
        setStudents(cSt.data.items.filter((s) => s.status === 'Active'));
        setAnnualSheet(cSheet.data);
        setLoading(false);
      } else {
        setLoading(true);
      }

      const [stRes, sheetRes] = await Promise.all([
        api.getStudents('', sourceClassId),
        api.getClassScoreSheet(sourceClassId, 'annual')
      ]);
      if (!active) return;

      if (stRes.success && stRes.data) {
        setStudents(stRes.data.items.filter((s) => s.status === 'Active'));
      }
      if (sheetRes.success && sheetRes.data) {
        setAnnualSheet(sheetRes.data);
      }
      setLoading(false);
    }

    loadClassData();
    return () => {
      active = false;
    };
  }, [isOpen, sourceClassId]);

  const suggestedNext = useMemo(
    () => suggestNextClass(sourceClass, classes),
    [sourceClass, classes]
  );

  const isGrade12 = extractGradeNumber(sourceClass) === 12;
  const batchTargetClassId = batchTargetOverrides[sourceClassId] ?? (suggestedNext?.id || 0);

  const rows: StudentDecisionRow[] = useMemo(() => {
    const sheetRowByStudent = new Map((annualSheet?.students || []).map((r) => [r.studentId, r]));
    const sheetSubjects = annualSheet?.subjects || [];

    return students.map((student) => {
      const row = sheetRowByStudent.get(student.id);
      let avg: number | null = null;
      if (row) {
        let total = 0;
        let totalMax = 0;
        let count = 0;
        Object.entries(row.scores || {}).forEach(([subIdStr, val]) => {
          if (val !== null && val !== undefined) {
            const subId = Number(subIdStr);
            const subj = sheetSubjects.find((s) => s.subjectId === subId);
            if (!subj) return;
            if (!isSubjectApplicable(row.className, row.gradeLevel, subj.code)) return;
            total += val;
            totalMax += row.maxScores?.[subId] ?? subj.maxScore ?? 100;
            count++;
          }
        });
        if (count > 0 && totalMax > 0) {
          avg = (total / totalMax) * 100;
        }
      }

      const mention = avg !== null ? calculateHighSchoolGrade(avg).mention : '—';
      const passed = avg !== null ? avg >= 50 : null;
      const key = `${sourceClassId}:${student.id}`;
      const override = studentOverrides[key];

      const defaultAction: PromoteAction =
        avg !== null && avg < 50 ? 'Repeat' : isGrade12 ? 'Graduate' : 'Promote';
      const action = override?.action ?? defaultAction;
      const targetClassId =
        override !== undefined
          ? override.targetClassId
          : action === 'Graduate'
            ? null
            : action === 'Repeat'
              ? sourceClassId
              : (batchTargetClassId || null);

      return {
        student,
        avg,
        mention,
        passed,
        action,
        targetClassId
      };
    });
  }, [students, annualSheet, studentOverrides, sourceClassId, isGrade12, batchTargetClassId]);

  const promotedCount = rows.filter((r) => r.action === 'Promote').length;
  const repeatedCount = rows.filter((r) => r.action === 'Repeat').length;
  const graduatedCount = rows.filter((r) => r.action === 'Graduate').length;

  const applyBatchTargetToPassers = (newTargetId: number) => {
    setBatchTargetOverrides((prev) => ({ ...prev, [sourceClassId]: newTargetId }));
    setStudentOverrides((prev) => {
      const next = { ...prev };
      Object.keys(next).forEach((k) => {
        if (k.startsWith(`${sourceClassId}:`) && next[k].action === 'Promote') {
          next[k] = { ...next[k], targetClassId: newTargetId || null };
        }
      });
      return next;
    });
  };

  const handleCreateAcademicYear = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newYearName.trim()) return;
    setCreatingYear(true);
    setErrorMsg('');
    const nowYear = new Date().getFullYear();
    const res = await api.createAcademicYear({
      name: newYearName.trim(),
      startDate: `${nowYear}-11-01T00:00:00Z`,
      endDate: `${nowYear + 1}-09-30T00:00:00Z`,
      isActive: false
    });
    setCreatingYear(false);
    if (res.success && res.data) {
      setYears((prev) => [res.data!, ...prev]);
      setTargetAcademicYearId(res.data.id);
      setShowNewYearForm(false);
    } else {
      setErrorMsg(res.error?.message || 'មិនអាចបង្កើតឆ្នាំសិក្សាថ្មីបានទេ');
    }
  };

  const handleSubmitPromotion = async () => {
    if (rows.length === 0) return;

    const missingTarget = rows.find((r) => r.action === 'Promote' && (!r.targetClassId || r.targetClassId <= 0));
    if (missingTarget) {
      setErrorMsg(
        locale === 'km'
          ? `សូមជ្រើសរើសថ្នាក់គោលដៅសម្រាប់សិស្ស ${missingTarget.student.khmerName} (ឬបង្កើតថ្នាក់កម្រិតបន្ទាប់ជាមុនសិន)`
          : `Please select a target class for ${missingTarget.student.khmerName}.`
      );
      return;
    }

    setSubmitting(true);
    setErrorMsg('');
    const res = await api.bulkPromoteStudents({
      sourceClassId,
      targetAcademicYearId: targetAcademicYearId > 0 ? targetAcademicYearId : null,
      students: rows.map((r) => ({
        studentId: r.student.id,
        action: r.action,
        targetClassId: r.action === 'Graduate' ? null : (r.targetClassId || sourceClassId)
      }))
    });
    setSubmitting(false);

    if (res.success) {
      const msg =
        res.data?.summaryMessage ||
        res.message ||
        `ឡើងថ្នាក់ ${promotedCount} នាក់ • ត្រួតថ្នាក់ ${repeatedCount} នាក់ • បញ្ចប់ការសិក្សា ${graduatedCount} នាក់`;
      setStudentOverrides({});
      onPromoted?.(msg);
      onClose();
    } else {
      setErrorMsg(res.error?.message || 'Failed to save student promotion');
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm overflow-y-auto no-print">
      <div className="relative w-full max-w-5xl rounded-3xl bg-white p-6 shadow-2xl border border-slate-200 my-6 max-h-[92vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-200">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-tr from-emerald-600 to-teal-500 text-white shadow-md">
              <GraduationCap className="h-6 w-6" />
            </div>
            <div>
              <h3 className="text-lg font-black text-slate-900">
                {locale === 'km'
                  ? 'ប្រកាសលទ្ធផល & តម្លើងថ្នាក់សិស្សប្រចាំឆ្នាំ'
                  : 'Year-End Student Promotion & Graduation'}
              </h3>
              <p className="text-xs text-slate-500">
                {locale === 'km'
                  ? 'ផ្អែកលើលទ្ធផលពិន្ទុប្រចាំឆ្នាំ (≥50% ឡើងថ្នាក់ • <50% ត្រួតថ្នាក់ • ទី១២ ជាប់ → បញ្ចប់ការសិក្សា) ដោយរក្សាប្រវត្តិឆ្នាំចាស់ទុកដដែល'
                  : 'Uses annual scores (≥50% promote / <50% repeat / Grade 12 graduate) while archiving previous enrollments as Completed'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Settings Bar */}
        <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-3 rounded-2xl bg-slate-50 p-4 border border-slate-200/80">
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">
              ១. ជ្រើសរើសថ្នាក់ប្រភព (Source Class)
            </label>
            <select
              value={sourceClassId}
              onChange={(e) => setSourceClassId(Number(e.target.value))}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-800 focus:border-blue-500 focus:outline-none"
            >
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.gradeLevel}) — {c.enrolledStudentCount} នាក់
                </option>
              ))}
            </select>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-[11px] font-bold text-slate-600">
                ២. ឆ្នាំសិក្សាថ្មី / គោលដៅ
              </label>
              <button
                type="button"
                onClick={() => setShowNewYearForm((p) => !p)}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-blue-600 hover:underline"
              >
                <CalendarPlus className="h-3 w-3" />
                <span>បង្កើតឆ្នាំថ្មី</span>
              </button>
            </div>
            {showNewYearForm ? (
              <form onSubmit={handleCreateAcademicYear} className="flex gap-1.5">
                <input
                  type="text"
                  value={newYearName}
                  onChange={(e) => setNewYearName(e.target.value)}
                  placeholder="2026-2027"
                  className="w-full rounded-xl border border-blue-300 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-800"
                />
                <button
                  type="submit"
                  disabled={creatingYear}
                  className="rounded-xl bg-blue-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  {creatingYear ? '...' : 'បន្ថែម'}
                </button>
              </form>
            ) : (
              <select
                value={targetAcademicYearId}
                onChange={(e) => setTargetAcademicYearId(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-800 focus:border-blue-500 focus:outline-none"
              >
                {years.map((y) => (
                  <option key={y.id} value={y.id}>
                    ឆ្នាំសិក្សា {y.name} {y.isActive ? '(បច្ចុប្បន្ន)' : ''}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">
              ៣. កំណត់ថ្នាក់ឡើងរួម (សម្រាប់សិស្សជាប់)
            </label>
            {isGrade12 ? (
              <div className="rounded-xl border border-purple-200 bg-purple-50 px-3 py-2 text-xs font-bold text-purple-800">
                🎓 ថ្នាក់ទី ១២ ជាប់ → បញ្ចប់ការសិក្សា (Graduated)
              </div>
            ) : (
              <select
                value={batchTargetClassId}
                onChange={(e) => applyBatchTargetToPassers(Number(e.target.value))}
                className="w-full rounded-xl border border-emerald-300 bg-emerald-50/70 px-3 py-2 text-xs font-bold text-emerald-900 focus:border-emerald-500 focus:outline-none"
              >
                <option value={0}>-- ជ្រើសថ្នាក់កម្រិតបន្ទាប់ --</option>
                {classes
                  .filter((c) => c.id !== sourceClassId)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      ឡើងទៅ ➔ {c.name} ({c.gradeLevel})
                    </option>
                  ))}
              </select>
            )}
          </div>
        </div>

        {errorMsg && (
          <div className="mt-3 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-bold text-red-700">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Summary Counters */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 border border-emerald-200 px-2.5 py-1 font-bold text-emerald-800">
              <TrendingUp className="h-3.5 w-3.5" /> ឡើងថ្នាក់: {promotedCount} នាក់
            </span>
            <span className="inline-flex items-center gap-1 rounded-lg bg-amber-50 border border-amber-200 px-2.5 py-1 font-bold text-amber-800">
              <Repeat className="h-3.5 w-3.5" /> ត្រួតថ្នាក់: {repeatedCount} នាក់
            </span>
            <span className="inline-flex items-center gap-1 rounded-lg bg-purple-50 border border-purple-200 px-2.5 py-1 font-bold text-purple-800">
              <GraduationCap className="h-3.5 w-3.5" /> បញ្ចប់ការសិក្សា: {graduatedCount} នាក់
            </span>
          </div>
          <span className="text-[11px] font-medium text-slate-500">
            សិស្សសរុបក្នុងថ្នាក់៖ {rows.length} នាក់
          </span>
        </div>

        {/* Students Promotion Table */}
        <div className="mt-3 overflow-x-auto rounded-2xl border border-slate-200">
          {loading ? (
            <div className="py-12 text-center text-xs text-slate-400">
              <RefreshCw className="h-5 w-5 animate-spin mx-auto mb-2 text-blue-600" />
              កំពុងទាញទិន្នន័យសិស្ស និងលទ្ធផលប្រចាំឆ្នាំ...
            </div>
          ) : rows.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-400">
              មិនមានសិស្សសកម្ម (Active) នៅក្នុងថ្នាក់នេះទេ។
            </div>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-900 text-white font-bold">
                <tr>
                  <th className="p-3 w-10 text-center">#</th>
                  <th className="p-3">សិស្សានុសិស្ស</th>
                  <th className="p-3 text-center">មធ្យមភាគប្រចាំឆ្នាំ</th>
                  <th className="p-3 text-center">លទ្ធផល</th>
                  <th className="p-3">សកម្មភាព (កែដូរបាន)</th>
                  <th className="p-3">ថ្នាក់គោលដៅថ្មី</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((item, idx) => (
                  <tr
                    key={item.student.id}
                    className={
                      item.action === 'Graduate'
                        ? 'bg-purple-50/35'
                        : item.action === 'Repeat'
                          ? 'bg-amber-50/45'
                          : 'hover:bg-slate-50'
                    }
                  >
                    <td className="p-3 text-center font-mono text-slate-400">{idx + 1}</td>
                    <td className="p-3">
                      <div className="font-bold text-slate-900">{item.student.khmerName}</div>
                      <div className="text-[11px] font-mono text-blue-600">
                        {formatStudentCode(item.student.admissionNumber)} • {item.student.gender === 'Female' ? 'ស្រី' : 'ប្រុស'}
                      </div>
                    </td>
                    <td className="p-3 text-center">
                      {item.avg !== null ? (
                        <div>
                          <span className="font-black text-slate-900">{item.avg.toFixed(1)}%</span>
                          <span className="ml-1.5 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-700">
                            និទ្ទេស {item.mention}
                          </span>
                        </div>
                      ) : (
                        <span className="text-[11px] text-slate-400">មិនទាន់មានពិន្ទុ</span>
                      )}
                    </td>
                    <td className="p-3 text-center">
                      {item.passed === true ? (
                        <span className="inline-flex rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-black text-emerald-800">
                          ជាប់
                        </span>
                      ) : item.passed === false ? (
                        <span className="inline-flex rounded-full bg-rose-100 px-2.5 py-0.5 text-[11px] font-black text-rose-800">
                          ធ្លាក់
                        </span>
                      ) : (
                        <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-600">
                          រង់ចាំ
                        </span>
                      )}
                    </td>
                    <td className="p-3">
                      <select
                        value={item.action}
                        onChange={(e) => {
                          const nextAction = e.target.value as PromoteAction;
                          const key = `${sourceClassId}:${item.student.id}`;
                          setStudentOverrides((prev) => ({
                            ...prev,
                            [key]: {
                              action: nextAction,
                              targetClassId:
                                nextAction === 'Graduate'
                                  ? null
                                  : nextAction === 'Repeat'
                                    ? sourceClassId
                                    : (prev[key]?.targetClassId || batchTargetClassId || null)
                            }
                          }));
                        }}
                        className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-800 focus:border-blue-500 focus:outline-none"
                      >
                        <option value="Promote">⬆️ ឡើងថ្នាក់ (Promote)</option>
                        <option value="Repeat">🔁 ត្រួតថ្នាក់ (Repeat)</option>
                        <option value="Graduate">🎓 បញ្ចប់ការសិក្សា (Graduate)</option>
                      </select>
                    </td>
                    <td className="p-3">
                      {item.action === 'Graduate' ? (
                        <span className="inline-flex items-center gap-1 rounded-lg bg-purple-100 px-2.5 py-1 text-[11px] font-bold text-purple-800">
                          បញ្ចប់ការសិក្សា (Graduated)
                        </span>
                      ) : (
                        <select
                          value={item.targetClassId || ''}
                          onChange={(e) => {
                            const val = e.target.value ? Number(e.target.value) : null;
                            const key = `${sourceClassId}:${item.student.id}`;
                            setStudentOverrides((prev) => ({
                              ...prev,
                              [key]: {
                                action: item.action,
                                targetClassId: val
                              }
                            }));
                          }}
                          className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-800 focus:border-blue-500 focus:outline-none"
                        >
                          <option value="">-- ជ្រើសថ្នាក់ --</option>
                          {classes.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.name} {c.id === sourceClassId ? '(ថ្នាក់ដដែល)' : ''}
                            </option>
                          ))}
                        </select>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* Footer Actions */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-200">
          <div className="text-[11px] text-slate-500 flex items-center gap-1.5">
            <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
            <span>ពិន្ទុ និងវត្តមានឆ្នាំចាស់របស់សិស្សត្រូវបានរក្សាទុកជាឯកសារ (`Completed`) ដោយសុវត្ថិភាព។</span>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-50"
            >
              បោះបង់
            </button>
            <button
              type="button"
              disabled={submitting || rows.length === 0}
              onClick={handleSubmitPromotion}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-bold text-white shadow-md hover:bg-emerald-700 disabled:opacity-50 active:scale-95 transition-all"
            >
              <span>{submitting ? 'កំពុងដំណើរការ...' : 'បញ្ជាក់ការតម្លើងថ្នាក់ប្រចាំឆ្នាំ'}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
