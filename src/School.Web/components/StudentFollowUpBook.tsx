/* eslint-disable @next/next/no-img-element */
'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AttendanceRecord,
  ClassSheetStudentRow,
  ClassSheetSubject,
  SchoolClass,
  Student,
  StudentAttendanceCount,
  StudentReportCard,
  Subject
} from '@/lib/types';
import { calculateHighSchoolGrade, GRADE_PERIODS, isSubjectApplicable } from '@/lib/grading';
import { ImageIcon, Pencil, Printer, RotateCcw, Save } from 'lucide-react';

const KHMER_DIGITS = ['០', '១', '២', '៣', '៤', '៥', '៦', '៧', '៨', '៩'];

function toKhmerNum(value: number | string): string {
  return String(value)
    .split('')
    .map((ch) => {
      const idx = Number(ch);
      return !Number.isNaN(idx) && ch >= '0' && ch <= '9' ? KHMER_DIGITS[idx] : ch;
    })
    .join('');
}

function padTwoDigits(n: number): string {
  return String(Math.max(0, n)).padStart(2, '0');
}

function formatKhmerSolarDate(): string {
  const months = [
    'មករា', 'កុម្ភៈ', 'មីនា', 'មេសា', 'ឧសភា', 'មិថុនា',
    'កក្កដា', 'សីហា', 'កញ្ញា', 'តុលា', 'វិច្ឆិកា', 'ធ្នូ'
  ];
  const d = new Date();
  const day = toKhmerNum(padTwoDigits(d.getDate()));
  const month = months[d.getMonth()] || '';
  const year = toKhmerNum(d.getFullYear());
  return `ថ្ងៃទី${day} ខែ${month} ឆ្នាំ${year}`;
}

function getRemarkKhmer(pct: number): string {
  if (pct >= 80) return 'ល្អ';
  if (pct >= 65) return 'ល្អបង្គួរ';
  if (pct >= 50) return 'មធ្យម';
  return 'ខ្សោយ';
}

export interface FollowUpSchoolPrefs {
  kingdomTitle: string;
  mottoTitle: string;
  ministryLine1: string;
  ministryLine2: string;
  schoolNameLine: string;
  academicYearLine: string;
  principalTitle: string;
  principalName: string;
  lunarDateLine: string;
  solarDateLine: string;
  legalFootnote: string;
}

export interface FollowUpStudentOverride {
  customPhotoUrl?: string;
  remarksBullet1?: string;
  remarksBullet2?: string;
  teacherName?: string;
  subjectNotes?: Record<string, string>;
  periodExcusedText?: string;
  totalExcusedText?: string;
  periodAbsentText?: string;
  totalAbsentText?: string;
  updatedAt?: string;
}

const HEADER_PREFS_KEY = 'sms_followup_school_prefs_v1';

const DEFAULT_PREFS: FollowUpSchoolPrefs = {
  kingdomTitle: 'ព្រះរាជាណាចក្រកម្ពុជា',
  mottoTitle: 'ជាតិ សាសនា ព្រះមហាក្សត្រ',
  ministryLine1: 'មន្ទីរអប់រំ យុវជន និងកីឡា',
  ministryLine2: 'ការិយាល័យអប់រំ យុវជន និងកីឡា',
  schoolNameLine: 'អនុវិទ្យាល័យ និងវិទ្យាល័យគំរូ',
  academicYearLine: 'ឆ្នាំសិក្សា ២០២៥ - ២០២៦',
  principalTitle: 'នាយកសាលា',
  principalName: 'នាយកសាលា',
  lunarDateLine: 'ថ្ងៃ............ ខែ............ ឆ្នាំ............ ពុទ្ធសករាជ ២៥៦៩',
  solarDateLine: formatKhmerSolarDate(),
  legalFootnote:
    'យោងតាមបទបញ្ជាផ្ទៃក្នុងសម្រាប់គ្រឹះស្ថានមធ្យមសិក្សាចំណេះទូទៅ៖ ចំពោះសិស្សដែលឈប់អត់ច្បាប់លើសពី១៥ដង ត្រូវលុបឈ្មោះចេញពីបញ្ជីរបស់គ្រឹះស្ថានសិក្សា។ សិស្សឈប់អត់ច្បាប់ បើសិនជាឈប់អត់ច្បាប់ និងមានច្បាប់ លើសពី៤០ដងឡើង និងឈប់អត់ច្បាប់លើសពី១៥ដងឡើង ត្រូវរៀនត្រួតថ្នាក់ ករណីប្រាក់បបេសកកម្មគឺខុសប្រព័ន្ធ។ ករណីដាក់បញ្ឈរតាមកម្រិតយល់ដឹង ត្រូវប្រឡងឡើងថ្នាក់។'
};

interface StudentFollowUpBookProps {
  student: Student;
  periodId: string;
  reportCard: StudentReportCard | null;
  allSubjects: Subject[];
  classStudents: Student[];
  schoolClass?: SchoolClass;
  sheetSubjects: ClassSheetSubject[];
  sheetRows: ClassSheetStudentRow[];
  classAttendanceRecords: AttendanceRecord[];
  studentAttendanceCount?: StudentAttendanceCount;
  locale: 'km' | 'en';
  onSavedNotice?: (msg: string) => void;
}

function loadSchoolPrefs(): FollowUpSchoolPrefs {
  if (typeof window === 'undefined') return DEFAULT_PREFS;
  try {
    const raw = localStorage.getItem(HEADER_PREFS_KEY);
    return raw ? { ...DEFAULT_PREFS, ...JSON.parse(raw) } : DEFAULT_PREFS;
  } catch {
    return DEFAULT_PREFS;
  }
}

function loadStudentOverride(studentId: number, periodId: string): FollowUpStudentOverride {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(`sms_followup_v2:${studentId}:${periodId}`);
    return raw ? (JSON.parse(raw) as FollowUpStudentOverride) : {};
  } catch {
    return {};
  }
}

export default function StudentFollowUpBook({
  student,
  periodId,
  reportCard,
  allSubjects,
  classStudents,
  schoolClass,
  sheetSubjects,
  sheetRows,
  classAttendanceRecords,
  studentAttendanceCount,
  locale,
  onSavedNotice
}: StudentFollowUpBookProps) {
  const [isEditMode, setIsEditMode] = useState(false);
  const [schoolPrefs, setSchoolPrefs] = useState<FollowUpSchoolPrefs>(DEFAULT_PREFS);
  const [studentOverride, setStudentOverride] = useState<FollowUpStudentOverride>({});
  const photoInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    Promise.resolve().then(() => {
      setSchoolPrefs(loadSchoolPrefs());
      setStudentOverride(loadStudentOverride(student.id, periodId));
    });
  }, [student.id, periodId]);

  const periodObj = GRADE_PERIODS.find((p) => p.id === periodId) || GRADE_PERIODS[0];
  const className = reportCard?.className || schoolClass?.name || student.currentClassName || 'ថ្នាក់រៀន';
  const gradeLevel = reportCard?.gradeLevel || schoolClass?.gradeLevel || student.currentGradeLevel;
  const academicYear = reportCard?.academicYear || schoolClass?.academicYearName || '';
  const totalStudentsInClass = Math.max(classStudents.length, reportCard?.totalStudentsInClass ?? 0);
  const femaleStudentsInClass = classStudents.filter((s) => s.gender === 'Female').length;
  const genderText = student.gender === 'Female' ? 'ស្រី' : student.gender === 'Male' ? 'ប្រុស' : '—';

  // Compute subject rows + live subject ranks among classmates in sheetRows
  const subjectRows = useMemo(() => {
    const cardScoreMap = new Map<number, { score: number; maxScore: number }>();
    (reportCard?.subjectGrades || []).forEach((sg) => {
      cardScoreMap.set(sg.subjectId, { score: sg.score, maxScore: sg.maxScore });
    });

    const activeStudentSheet = sheetRows.find((r) => r.studentId === student.id);

    const candidateSubjects =
      sheetSubjects.length > 0
        ? sheetSubjects.map((s) => ({
            id: s.subjectId,
            code: s.code,
            name: s.khmerName.replace(/\s*\([^)]*\)\s*/g, '').trim(),
            defaultMax: s.maxScore
          }))
        : allSubjects
            .filter((s) => isSubjectApplicable(className, gradeLevel, s.code))
            .map((s) => ({
              id: s.id,
              code: s.code,
              name: s.khmerName.replace(/\s*\([^)]*\)\s*/g, '').trim(),
              defaultMax: 50
            }));

    const filteredSubjects = candidateSubjects.filter((s) =>
      isSubjectApplicable(className, gradeLevel, s.code)
    );

    const list = filteredSubjects.length > 0 ? filteredSubjects : candidateSubjects;

    return list.map((subj, idx) => {
      const fromCard = cardScoreMap.get(subj.id);
      const fromSheetVal = activeStudentSheet?.scores?.[subj.id];
      const maxScore =
        fromCard?.maxScore ??
        activeStudentSheet?.maxScores?.[subj.id] ??
        subj.defaultMax ??
        50;

      const score: number | null =
        fromCard !== undefined
          ? fromCard.score
          : fromSheetVal !== undefined && fromSheetVal !== null
            ? fromSheetVal
            : null;

      // Rank for this subject across classmates with entered scores
      let rank: number | null = null;
      if (score !== null && sheetRows.length > 0) {
        const scoresForSubject = sheetRows
          .map((r) => ({ id: r.studentId, val: r.scores?.[subj.id] }))
          .filter((x): x is { id: number; val: number } => x.val !== null && x.val !== undefined)
          .sort((a, b) => b.val - a.val);

        let currentRank = 1;
        for (let i = 0; i < scoresForSubject.length; i++) {
          if (i > 0 && scoresForSubject[i].val < scoresForSubject[i - 1].val) {
            currentRank = i + 1;
          }
          if (scoresForSubject[i].id === student.id) {
            rank = currentRank;
            break;
          }
        }
      }

      const pct = score !== null && maxScore > 0 ? (score / maxScore) * 100 : null;
      const g = pct !== null ? calculateHighSchoolGrade(pct) : null;
      const passed = pct !== null ? pct >= 50 : null;

      return {
        index: idx + 1,
        subjectId: subj.id,
        name: subj.name,
        maxScore,
        score,
        rank,
        grade: g?.mention ?? '',
        remark: pct !== null ? getRemarkKhmer(pct) : '',
        result: passed === null ? '' : passed ? 'ជាប់' : 'ធ្លាក់'
      };
    });
  }, [reportCard, sheetRows, sheetSubjects, allSubjects, className, gradeLevel, student.id]);

  // Overall totals & averages
  const summaryStats = useMemo(() => {
    const scored = subjectRows.filter((r) => r.score !== null);
    const totalMax = subjectRows.reduce((sum, r) => sum + (r.maxScore || 0), 0);
    const totalScore = scored.reduce((sum, r) => sum + (r.score || 0), 0);
    const divisor = reportCard && reportCard.totalMaxScore > 0 ? reportCard.totalMaxScore : totalMax;
    const avgPct = divisor > 0 && scored.length > 0
      ? (reportCard && reportCard.averageScore > 0 ? reportCard.averageScore : (totalScore / divisor) * 100)
      : 0;
    const avgGrade = scored.length > 0 ? calculateHighSchoolGrade(avgPct) : null;
    const passedCount = scored.filter((r) => r.result === 'ជាប់').length;

    return {
      totalMax: reportCard && reportCard.totalMaxScore > 0 ? reportCard.totalMaxScore : totalMax,
      totalScore: reportCard && reportCard.totalScore > 0 ? reportCard.totalScore : totalScore,
      scoredCount: scored.length,
      avgPct,
      avgGrade,
      classRank: reportCard?.classRank ?? null,
      passedCount
    };
  }, [subjectRows, reportCard]);

  // Attendance counts for selected period + overall cumulative
  const attendanceStats = useMemo(() => {
    const mine = classAttendanceRecords.filter((r) => r.studentId === student.id);
    const monthMatch = periodId.startsWith('month-') ? periodId.slice(6) : null;
    const periodFiltered = monthMatch
      ? mine.filter((r) => (r.attendanceDate || '').slice(5, 7) === monthMatch)
      : mine;

    const totalExcused = Math.max(
      studentAttendanceCount?.excusedCount ?? 0,
      mine.filter((r) => r.status === 'Excused').length
    );
    const totalAbsent = Math.max(
      studentAttendanceCount?.absentCount ?? 0,
      mine.filter((r) => r.status === 'Absent').length,
      reportCard?.attendanceAbsentDays ?? 0
    );
    const periodExcused = monthMatch
      ? periodFiltered.filter((r) => r.status === 'Excused').length
      : totalExcused;
    const periodAbsent = monthMatch
      ? periodFiltered.filter((r) => r.status === 'Absent').length
      : totalAbsent;

    return { totalExcused, totalAbsent, periodExcused, periodAbsent };
  }, [classAttendanceRecords, student.id, periodId, studentAttendanceCount, reportCard]);

  const photoSrc = studentOverride.customPhotoUrl || student.photoUrl || '';
  const defaultRemark2 =
    summaryStats.scoredCount === 0
      ? 'ត្រូវខិតខំរៀនសូត្រ និងចូលរួមការសិក្សាឱ្យបានទៀងទាត់'
      : summaryStats.avgPct >= 80
        ? 'ការសិក្សាល្អ ត្រូវខិតខំរៀនសូត្របន្ថែមទៀត'
        : summaryStats.avgPct >= 50
          ? 'ការសិក្សាមធ្យម ត្រូវខិតខំប្រឹងប្រែងរៀនសូត្របន្ថែមទៀត'
          : 'ត្រូវយកចិត្តទុកដាក់រៀនសូត្រ និងធ្វើលំហាត់បន្ថែមឱ្យបានច្រើន';

  const persistAll = (nextPrefs: FollowUpSchoolPrefs, nextOverride: FollowUpStudentOverride) => {
    if (typeof window === 'undefined') return;
    try {
      localStorage.setItem(HEADER_PREFS_KEY, JSON.stringify(nextPrefs));
      localStorage.setItem(`sms_followup_v2:${student.id}:${periodId}`, JSON.stringify({
        ...nextOverride,
        updatedAt: new Date().toISOString()
      }));
    } catch {}
  };

  const handleSaveChanges = () => {
    persistAll(schoolPrefs, studentOverride);
    setIsEditMode(false);
    onSavedNotice?.(
      locale === 'km'
        ? `បានរក្សាទុកសៀវភៅតាមដានសម្រាប់ ${student.khmerName} ដោយជោគជ័យ!`
        : `Saved follow-up booklet for ${student.khmerName}!`
    );
  };

  const handleResetStudentOverride = () => {
    setStudentOverride({});
    if (typeof window !== 'undefined') {
      localStorage.removeItem(`sms_followup_v2:${student.id}:${periodId}`);
    }
    onSavedNotice?.(
      locale === 'km'
        ? 'បានកំណត់ទិន្នន័យសិស្សឡើងវិញតាមទិន្នន័យ Database ដើម!'
        : 'Reset student overrides to live database values!'
    );
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        const next = { ...studentOverride, customPhotoUrl: reader.result };
        setStudentOverride(next);
        persistAll(schoolPrefs, next);
      }
    };
    reader.readAsDataURL(file);
  };

  const updatePref = (key: keyof FollowUpSchoolPrefs, val: string) => {
    setSchoolPrefs((prev) => {
      const next = { ...prev, [key]: val.trim() || prev[key] };
      return next;
    });
  };

  const updateOverride = (patch: Partial<FollowUpStudentOverride>) => {
    setStudentOverride((prev) => ({ ...prev, ...patch }));
  };

  const reportPeriodHeading = periodId === 'sem1'
    ? 'ព្រឹត្តិបត្រពិន្ទុប្រឡងឆមាសទី១'
    : periodId === 'sem2'
      ? 'ព្រឹត្តិបត្រពិន្ទុប្រឡងឆមាសទី២'
      : periodId === 'annual'
        ? 'ព្រឹត្តិបត្រពិន្ទុប្រចាំឆ្នាំ'
        : `ព្រឹត្តិបត្រពិន្ទុ${periodObj.labelKm}`;

  return (
    <div className="space-y-4">
      {/* Utility Toolbar */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-slate-900 px-4 py-3 text-slate-100 shadow-md">
        <div className="text-xs sm:text-sm font-semibold">
          {reportPeriodHeading} — {student.khmerName} (A4 Official Print Layout)
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setIsEditMode((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition-all ${
              isEditMode
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'bg-slate-700 text-slate-100 hover:bg-slate-600'
            }`}
          >
            <Pencil className="h-3.5 w-3.5" />
            <span>{isEditMode ? 'Edit Mode: ON' : 'Edit Mode: OFF'}</span>
          </button>

          <button
            type="button"
            onClick={() => photoInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-700 px-3.5 py-2 text-xs font-bold text-slate-100 hover:bg-slate-600 transition-all"
          >
            <ImageIcon className="h-3.5 w-3.5" />
            <span>{locale === 'km' ? 'ប្តូររូបថត ៤x៦' : 'Change Photo'}</span>
          </button>

          {isEditMode && (
            <button
              type="button"
              onClick={handleResetStudentOverride}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-800 border border-slate-600 px-3 py-2 text-xs font-bold text-slate-200 hover:bg-slate-700 transition-all"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{locale === 'km' ? 'ទិន្នន័យដើម' : 'Reset'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleSaveChanges}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-700 transition-all"
          >
            <Save className="h-3.5 w-3.5" />
            <span>{locale === 'km' ? 'រក្សាទុកសៀវភៅតាមដាន' : 'Save'}</span>
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-blue-700 transition-all"
          >
            <Printer className="h-3.5 w-3.5" />
            <span>{locale === 'km' ? 'បោះពុម្ព / Save PDF' : 'Print / Save PDF'}</span>
          </button>
        </div>
      </div>

      <input
        ref={photoInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handlePhotoUpload}
      />

      {/* A4 Sheet Wrapper */}
      <div className="followup-page-wrapper">
        <div className={`followup-a4-sheet ${isEditMode ? 'followup-edit-mode' : ''}`}>
          {/* 1. TOP NATIONAL MOTTO (non-header tag so @media print never hides it) */}
          <div className="followup-national-motto">
            <div
              className="followup-kingdom followup-moul"
              contentEditable={isEditMode}
              suppressContentEditableWarning
              onBlur={(e) => updatePref('kingdomTitle', e.currentTarget.textContent || '')}
            >
              {schoolPrefs.kingdomTitle}
            </div>
            <div
              className="followup-motto followup-moul"
              contentEditable={isEditMode}
              suppressContentEditableWarning
              onBlur={(e) => updatePref('mottoTitle', e.currentTarget.textContent || '')}
            >
              {schoolPrefs.mottoTitle}
            </div>
          </div>

          {/* 2. MINISTRY / SCHOOL INFO & 4x6 STUDENT PHOTO */}
          <div className="followup-header-middle">
            <div className="followup-ministry-block">
              <div
                contentEditable={isEditMode}
                suppressContentEditableWarning
                onBlur={(e) => updatePref('ministryLine1', e.currentTarget.textContent || '')}
              >
                {schoolPrefs.ministryLine1}
              </div>
              <div
                contentEditable={isEditMode}
                suppressContentEditableWarning
                onBlur={(e) => updatePref('ministryLine2', e.currentTarget.textContent || '')}
              >
                {schoolPrefs.ministryLine2}
              </div>
              <div
                contentEditable={isEditMode}
                suppressContentEditableWarning
                onBlur={(e) => updatePref('schoolNameLine', e.currentTarget.textContent || '')}
              >
                {schoolPrefs.schoolNameLine}
              </div>
            </div>

            <div
              className="followup-photo-box"
              title="ចុចដើម្បីប្តូររូបថត ៤x៦"
              onClick={() => photoInputRef.current?.click()}
            >
              {photoSrc ? (
                <img src={photoSrc} alt={student.khmerName} />
              ) : (
                <span className="followup-photo-placeholder">រូបថត ៤x៦</span>
              )}
              <div className="followup-photo-hint no-print">ប្តូររូបថត (Upload)</div>
            </div>
          </div>

          {/* 3. CENTER REPORT TITLE */}
          <div className="followup-report-title">
            <div className="followup-main-title">{reportPeriodHeading}</div>
            <div className="followup-sub-title">{className}</div>
            <div
              className="followup-sub-title"
              contentEditable={isEditMode}
              suppressContentEditableWarning
              onBlur={(e) => updatePref('academicYearLine', e.currentTarget.textContent || '')}
            >
              {academicYear ? `ឆ្នាំសិក្សា ${academicYear}` : schoolPrefs.academicYearLine}
            </div>
          </div>

          {/* 4. STUDENT METADATA ROW */}
          <div className="followup-info-row">
            <div>
              <span>គោត្តនាម - នាម ៖</span>&nbsp;&nbsp;<strong>{student.khmerName}</strong>
            </div>
            <div>
              <span>ភេទ</span>&nbsp;&nbsp;<strong>{genderText}</strong>
            </div>
            <div>
              <span>
                ចំនួនសិស្សក្នុងថ្នាក់ {toKhmerNum(totalStudentsInClass)}នាក់ ស្រី {toKhmerNum(femaleStudentsInClass)}នាក់
              </span>
            </div>
          </div>

          {/* 5. SECTION ក. ACADEMIC RESULTS TABLE */}
          <table className="followup-table">
            <thead>
              <tr>
                <th colSpan={9} className="followup-section-banner">ក. លទ្ធផលនៃការសិក្សា</th>
              </tr>
              <tr>
                <th className="col-no">ល-រ</th>
                <th className="col-subject" style={{ textAlign: 'center', paddingLeft: '4px' }}>មុខវិជ្ជា</th>
                <th className="col-max">ពិន្ទុអតិបរមា</th>
                <th className="col-score">ពិន្ទុប្រឡងបាន</th>
                <th className="col-rank" style={{ color: '#18181b' }}>ចំណាត់ថ្នាក់</th>
                <th className="col-grade">និទ្ទេស</th>
                <th className="col-remark">មូលវិចារ</th>
                <th className="col-result">លទ្ធផល</th>
                <th className="col-other">ផ្សេងៗ</th>
              </tr>
            </thead>
            <tbody>
              {subjectRows.map((row) => (
                <tr key={row.subjectId}>
                  <td className="col-no">{toKhmerNum(row.index)}</td>
                  <td className="col-subject">{row.name}</td>
                  <td className="col-max">{row.maxScore}</td>
                  <td className="col-score">
                    {row.score !== null ? row.score.toFixed(1).replace(/\.0$/, '') : '—'}
                  </td>
                  <td className="col-rank">{row.rank ?? '—'}</td>
                  <td className="col-grade">{row.grade || '—'}</td>
                  <td className="col-remark">{row.remark || '—'}</td>
                  <td className="col-result">{row.result || '—'}</td>
                  <td
                    className="col-other"
                    contentEditable={isEditMode}
                    suppressContentEditableWarning
                    onBlur={(e) => {
                      const val = e.currentTarget.textContent || '';
                      updateOverride({
                        subjectNotes: {
                          ...(studentOverride.subjectNotes || {}),
                          [String(row.subjectId)]: val
                        }
                      });
                    }}
                  >
                    {studentOverride.subjectNotes?.[String(row.subjectId)] || ''}
                  </td>
                </tr>
              ))}
              <tr className="followup-row-summary">
                <td className="col-no">{toKhmerNum(subjectRows.length + 1)}</td>
                <td className="col-subject">ពិន្ទុសរុប</td>
                <td className="col-max">{summaryStats.totalMax}</td>
                <td className="col-score">
                  {summaryStats.scoredCount > 0 ? summaryStats.totalScore.toFixed(1).replace(/\.0$/, '') : '—'}
                </td>
                <td className="col-rank" />
                <td className="col-grade" />
                <td className="col-remark" />
                <td className="col-result" />
                <td className="col-other" />
              </tr>
              <tr className="followup-row-summary">
                <td className="col-no">{toKhmerNum(subjectRows.length + 2)}</td>
                <td className="col-subject">មធ្យមភាគ</td>
                <td className="col-max">100.00</td>
                <td className="col-score">
                  {summaryStats.scoredCount > 0 ? summaryStats.avgPct.toFixed(2) : '—'}
                </td>
                <td className="col-rank">{summaryStats.classRank ?? '—'}</td>
                <td className="col-grade">{summaryStats.avgGrade?.mention || '—'}</td>
                <td className="col-remark">
                  {summaryStats.scoredCount > 0 ? getRemarkKhmer(summaryStats.avgPct) : '—'}
                </td>
                <td className="col-result">
                  {summaryStats.scoredCount > 0 ? (summaryStats.avgPct >= 50 ? 'ជាប់' : 'ធ្លាក់') : '—'}
                </td>
                <td className="col-other" />
              </tr>
            </tbody>
          </table>

          {/* 6. SECTION ខ. MONTHLY / PERIOD ABSENCE TABLE */}
          <table className="followup-absence-table">
            <thead>
              <tr>
                <th colSpan={3} className="followup-section-banner">ខ. ចំនួនអវត្តមានក្នុងខែ</th>
              </tr>
              <tr>
                <th style={{ width: '28%' }}>អវត្តមាន</th>
                <th style={{ width: '36%' }}>{periodObj.labelKm}</th>
                <th style={{ width: '36%' }}>សរុបអវត្តមាន</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>មានច្បាប់</td>
                <td
                  contentEditable={isEditMode}
                  suppressContentEditableWarning
                  onBlur={(e) => updateOverride({ periodExcusedText: e.currentTarget.textContent || '' })}
                >
                  {studentOverride.periodExcusedText ?? `${padTwoDigits(attendanceStats.periodExcused)} ដង`}
                </td>
                <td
                  contentEditable={isEditMode}
                  suppressContentEditableWarning
                  onBlur={(e) => updateOverride({ totalExcusedText: e.currentTarget.textContent || '' })}
                >
                  {studentOverride.totalExcusedText ?? `${padTwoDigits(attendanceStats.totalExcused)} ដង`}
                </td>
              </tr>
              <tr>
                <td>អត់ច្បាប់</td>
                <td
                  contentEditable={isEditMode}
                  suppressContentEditableWarning
                  onBlur={(e) => updateOverride({ periodAbsentText: e.currentTarget.textContent || '' })}
                >
                  {studentOverride.periodAbsentText ?? `${padTwoDigits(attendanceStats.periodAbsent)} ដង`}
                </td>
                <td
                  contentEditable={isEditMode}
                  suppressContentEditableWarning
                  onBlur={(e) => updateOverride({ totalAbsentText: e.currentTarget.textContent || '' })}
                >
                  {studentOverride.totalAbsentText ?? `${padTwoDigits(attendanceStats.totalAbsent)} ដង`}
                </td>
              </tr>
            </tbody>
          </table>

          {/* 7. SECTION គ. REMARKS */}
          <div className="followup-remarks-section">
            <div className="followup-remarks-heading">គ. មូលវិចារ</div>
            <ul className="followup-remarks-list">
              <li
                contentEditable={isEditMode}
                suppressContentEditableWarning
                onBlur={(e) => updateOverride({ remarksBullet1: e.currentTarget.textContent || '' })}
              >
                {studentOverride.remarksBullet1 ??
                  `- បានប្រឡងជាប់ចំនួន ${summaryStats.passedCount} មុខវិជ្ជា`}
              </li>
              <li
                contentEditable={isEditMode}
                suppressContentEditableWarning
                onBlur={(e) => updateOverride({ remarksBullet2: e.currentTarget.textContent || '' })}
              >
                {studentOverride.remarksBullet2 ?? `- ${defaultRemark2}`}
              </li>
            </ul>
          </div>

          {/* 8. SIGNATURES SECTION */}
          <div className="followup-signatures-grid">
            <div className="followup-sig-col">
              <div className="followup-sig-bold">បានឃើញ និងឯកភាព</div>
              <div
                contentEditable={isEditMode}
                suppressContentEditableWarning
                onBlur={(e) => updatePref('lunarDateLine', e.currentTarget.textContent || '')}
              >
                {schoolPrefs.lunarDateLine}
              </div>
              <div
                contentEditable={isEditMode}
                suppressContentEditableWarning
                onBlur={(e) => updatePref('solarDateLine', e.currentTarget.textContent || '')}
              >
                {schoolPrefs.solarDateLine}
              </div>
              <div
                className="followup-sig-role"
                contentEditable={isEditMode}
                suppressContentEditableWarning
                onBlur={(e) => updatePref('principalTitle', e.currentTarget.textContent || '')}
              >
                {schoolPrefs.principalTitle}
              </div>

              <div className="followup-sig-space" />

              <div
                className="followup-principal-name"
                contentEditable={isEditMode}
                suppressContentEditableWarning
                onBlur={(e) => updatePref('principalName', e.currentTarget.textContent || '')}
              >
                {schoolPrefs.principalName}
              </div>
            </div>

            <div className="followup-sig-col right-col">
              <div
                contentEditable={isEditMode}
                suppressContentEditableWarning
                onBlur={(e) => updatePref('lunarDateLine', e.currentTarget.textContent || '')}
              >
                {schoolPrefs.lunarDateLine}
              </div>
              <div
                contentEditable={isEditMode}
                suppressContentEditableWarning
                onBlur={(e) => updatePref('solarDateLine', e.currentTarget.textContent || '')}
              >
                {schoolPrefs.solarDateLine}
              </div>
              <div className="followup-sig-role">អ្នកធ្វើតារាង</div>

              <div className="followup-sig-space" />

              <div
                className="followup-teacher-name"
                contentEditable={isEditMode}
                suppressContentEditableWarning
                onBlur={(e) => updateOverride({ teacherName: e.currentTarget.textContent || '' })}
              >
                {studentOverride.teacherName ?? schoolClass?.homeroomTeacherName ?? 'គ្រូបន្ទុកថ្នាក់'}
              </div>
            </div>
          </div>

          {/* 9. BOTTOM LEGAL FOOTNOTE */}
          <div
            className="followup-legal-footnote"
            contentEditable={isEditMode}
            suppressContentEditableWarning
            onBlur={(e) => updatePref('legalFootnote', e.currentTarget.textContent || '')}
          >
            {schoolPrefs.legalFootnote}
          </div>
        </div>
      </div>

      <style jsx>{`
        .followup-page-wrapper {
          width: 100%;
          overflow-x: auto;
          padding: 8px 4px 28px;
          display: flex;
          justify-content: center;
        }
        .followup-a4-sheet {
          width: 210mm;
          min-height: 297mm;
          background-color: #fcfbf7;
          background-image:
            radial-gradient(rgba(180, 165, 140, 0.08) 1px, transparent 0),
            linear-gradient(to bottom, rgba(255, 255, 255, 0.5), rgba(242, 238, 228, 0.4));
          background-size: 20px 20px, 100% 100%;
          box-shadow: 0 12px 35px rgba(0, 0, 0, 0.16), 0 0 1px rgba(0, 0, 0, 0.25);
          padding: 11mm 13mm 10mm 13mm;
          position: relative;
          flex-shrink: 0;
          color: #18181b;
          font-family: var(--font-serif-kh), var(--font-khmer), serif;
        }
        .followup-edit-mode [contenteditable='true'] {
          outline: 1.5px dashed #3b82f6;
          background-color: rgba(59, 130, 246, 0.06);
          border-radius: 2px;
          padding: 0 2px;
        }
        .followup-moul {
          font-family: var(--font-moul), 'Moul', serif;
          font-weight: 400;
        }
        .followup-national-motto {
          text-align: center;
          color: #2b2623;
          line-height: 1.65;
          margin-bottom: 2px;
        }
        .followup-kingdom {
          font-size: 13.5px;
          letter-spacing: 0.2px;
        }
        .followup-motto {
          font-size: 12.5px;
        }
        .followup-header-middle {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          position: relative;
          margin-top: -4px;
        }
        .followup-ministry-block {
          font-family: var(--font-moul), 'Moul', serif;
          font-size: 10.5px;
          line-height: 1.85;
          color: #1f1d1b;
          padding-top: 2px;
        }
        .followup-photo-box {
          width: 30mm;
          height: 40mm;
          border: 1px solid #333333;
          background-color: #ffffff;
          overflow: hidden;
          position: relative;
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
        }
        .followup-photo-box img {
          width: 100%;
          height: 100%;
          object-fit: cover;
          display: block;
        }
        .followup-photo-placeholder {
          font-size: 10.5px;
          color: #52525b;
          text-align: center;
          user-select: none;
        }
        .followup-photo-hint {
          position: absolute;
          bottom: 0;
          left: 0;
          right: 0;
          background: rgba(15, 23, 42, 0.72);
          color: #ffffff;
          font-size: 9px;
          text-align: center;
          padding: 2px 0;
          opacity: 0;
          transition: opacity 0.2s;
        }
        .followup-photo-box:hover .followup-photo-hint {
          opacity: 1;
        }
        .followup-report-title {
          text-align: center;
          margin-top: -30px;
          margin-bottom: 6px;
          color: #8b3a2b;
          line-height: 1.65;
        }
        .followup-main-title {
          font-family: var(--font-moul), 'Moul', serif;
          font-size: 13px;
        }
        .followup-sub-title {
          font-weight: 700;
          font-size: 12px;
        }
        .followup-info-row {
          display: flex;
          justify-content: space-between;
          align-items: baseline;
          font-size: 11.5px;
          margin-bottom: 5px;
          padding: 0 2px;
        }
        .followup-info-row strong {
          font-weight: 700;
          font-size: 12px;
        }
        .followup-table {
          width: 100%;
          border-collapse: collapse;
          font-size: 11.2px;
          line-height: 1.35;
        }
        .followup-table th,
        .followup-table td {
          border: 1px solid #27272a;
          padding: 3.2px 5px;
          vertical-align: middle;
        }
        .followup-section-banner {
          font-weight: 700;
          font-size: 11.5px;
          text-align: center;
          background-color: rgba(0, 0, 0, 0.015);
          padding: 4px 6px !important;
        }
        .followup-table thead th {
          font-weight: 700;
          text-align: center;
          background-color: rgba(0, 0, 0, 0.02);
          padding: 4px 4px;
          font-size: 11px;
        }
        .col-no {
          width: 6%;
          text-align: center;
        }
        .col-subject {
          width: 22%;
          text-align: left;
          padding-left: 8px !important;
        }
        .col-max {
          width: 12%;
          text-align: center;
        }
        .col-score {
          width: 13%;
          text-align: center;
        }
        .col-rank {
          width: 11%;
          text-align: center;
          color: #b91c1c;
          font-weight: 600;
        }
        .col-grade {
          width: 9%;
          text-align: center;
        }
        .col-remark {
          width: 10%;
          text-align: center;
        }
        .col-result {
          width: 9%;
          text-align: center;
        }
        .col-other {
          width: 8%;
          text-align: center;
        }
        .followup-row-summary td {
          font-weight: 700;
        }
        .followup-row-summary .col-subject {
          text-align: center;
          padding-left: 4px !important;
        }
        .followup-absence-table {
          width: 100%;
          border-collapse: collapse;
          font-size: 11.2px;
          margin-top: -1px;
        }
        .followup-absence-table th,
        .followup-absence-table td {
          border: 1px solid #27272a;
          padding: 3.5px 6px;
          text-align: center;
        }
        .followup-absence-table th {
          font-weight: 700;
          background-color: rgba(0, 0, 0, 0.02);
        }
        .followup-remarks-section {
          margin-top: 6px;
          font-size: 11.2px;
          line-height: 1.55;
        }
        .followup-remarks-heading {
          text-align: center;
          font-weight: 700;
          font-size: 11.5px;
          margin-bottom: 2px;
        }
        .followup-remarks-list {
          padding-left: 33%;
          margin: 0;
          list-style: none;
        }
        .followup-signatures-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 12px;
          margin-top: 6px;
          font-size: 10.8px;
          line-height: 1.55;
          position: relative;
        }
        .followup-sig-col {
          text-align: center;
          position: relative;
        }
        .followup-sig-col.right-col {
          margin-top: -4px;
        }
        .followup-sig-bold {
          font-weight: 700;
          font-size: 11.2px;
        }
        .followup-sig-role {
          font-weight: 700;
          font-size: 11.5px;
          margin-top: 1px;
        }
        .followup-sig-space {
          height: 52px;
        }
        .followup-principal-name {
          font-weight: 700;
          font-size: 11.5px;
          color: #a83228;
          margin-top: -2px;
          padding-left: 24px;
        }
        .followup-teacher-name {
          font-weight: 700;
          font-size: 11.5px;
          color: #18181b;
          margin-top: -2px;
          padding-left: 16px;
        }
        .followup-legal-footnote {
          margin-top: 10px;
          padding-top: 4px;
          border-top: 0.75px solid #71717a;
          font-size: 8.1px;
          font-style: italic;
          line-height: 1.48;
          text-align: justify;
          color: #27272a;
        }
        @media print {
          @page {
            size: A4 portrait;
            margin: 0;
          }
          .followup-page-wrapper {
            padding: 0 !important;
            overflow: visible !important;
          }
          .followup-a4-sheet {
            width: 210mm;
            height: 297mm;
            min-height: 297mm;
            box-shadow: none !important;
            background: #ffffff !important;
            padding: 10mm 12mm 9mm 12mm;
            margin: 0;
          }
          .followup-edit-mode [contenteditable='true'] {
            outline: none !important;
            background: none !important;
          }
        }
      `}</style>
    </div>
  );
}
