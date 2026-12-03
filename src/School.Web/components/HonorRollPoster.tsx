'use client';

import React, { useEffect, useState } from 'react';
import { ClassSheetStudentRow, SchoolClass, Student } from '@/lib/types';
import { formatStudentCode } from '@/lib/studentUtils';
import { Printer, Settings2, Trophy, Eye, EyeOff, RefreshCw } from 'lucide-react';

export interface RankedHonorEntry {
  row: ClassSheetStudentRow;
  studentMeta?: Student;
  rank: number;
  total: number;
  totalMax: number;
  avg: number;
  mention: string;
}

interface HonorRollPosterProps {
  entries: RankedHonorEntry[];
  classes: SchoolClass[];
  selectedClassId: number;
  onSelectClassId: (classId: number) => void;
  currentClass?: SchoolClass;
  periodLabelKm: string;
  periodId: string;
  locale: 'km' | 'en';
}

const KHMER_NUMERALS: Record<number, string> = {
  1: '១',
  2: '២',
  3: '៣',
  4: '៤',
  5: '៥'
};

function toKhmerYear(year: number): string {
  const digits = ['០', '១', '២', '៣', '៤', '៥', '៦', '៧', '៨', '៩'];
  return String(year)
    .split('')
    .map(ch => digits[Number(ch)] ?? ch)
    .join('');
}

function getHonorTitleFromPeriod(periodId: string, periodLabelKm: string): string {
  if (periodId === 'sem1') return 'តារាងកិត្តិយសប្រចាំឆមាសទី ១';
  if (periodId === 'sem2') return 'តារាងកិត្តិយសប្រចាំឆមាសទី ២';
  if (periodId === 'annual') return 'តារាងកិត្តិយសប្រចាំឆ្នាំ';
  if (periodId.startsWith('month-')) {
    const cleaned = periodLabelKm.replace('ប្រចាំ', '').trim();
    return `តារាងកិត្តិយសប្រចាំ${cleaned}`;
  }
  return `តារាងកិត្តិយស${periodLabelKm}`;
}

function CornerOrnamentSvg({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 120" className={className} fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="kbachGold" x1="0" y1="0" x2="120" y2="120" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#b45309" />
          <stop offset="50%" stopColor="#eab308" />
          <stop offset="100%" stopColor="#92400e" />
        </linearGradient>
      </defs>
      <path
        d="M6 110 C6 45, 25 18, 110 6 C80 22, 56 34, 42 54 C30 70, 22 90, 6 110 Z"
        fill="url(#kbachGold)"
        opacity="0.92"
      />
      <path
        d="M12 88 C16 42, 42 18, 88 12 C62 28, 45 45, 28 74 Z"
        fill="#fef08a"
        opacity="0.7"
      />
      <path
        d="M8 62 C14 34, 34 14, 62 8 C42 20, 24 38, 8 62 Z"
        fill="#b45309"
        opacity="0.65"
      />
      <circle cx="24" cy="24" r="5" fill="#f59e0b" />
      <circle cx="46" cy="14" r="3" fill="#b45309" />
      <circle cx="14" cy="46" r="3" fill="#b45309" />
    </svg>
  );
}

function MoeysCrestSvg() {
  return (
    <svg viewBox="0 0 100 100" className="h-16 w-16 mx-auto" aria-label="MoEYS Crest">
      <defs>
        <linearGradient id="crestGold" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#f59e0b" />
          <stop offset="50%" stopColor="#fde047" />
          <stop offset="100%" stopColor="#b45309" />
        </linearGradient>
      </defs>
      {/* Rays */}
      <circle cx="50" cy="44" r="34" fill="#eff6ff" stroke="#1d4ed8" strokeWidth="2.5" />
      {Array.from({ length: 16 }).map((_, i) => {
        const angle = (i * 22.5 * Math.PI) / 180;
        const x1 = 50 + Math.cos(angle) * 20;
        const y1 = 44 + Math.sin(angle) * 20;
        const x2 = 50 + Math.cos(angle) * 32;
        const y2 = 44 + Math.sin(angle) * 32;
        return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#eab308" strokeWidth="1.6" />;
      })}
      {/* Lotus / Pedestal & Temple Spire */}
      <path d="M50 14 L56 32 L50 29 L44 32 Z" fill="url(#crestGold)" stroke="#92400e" strokeWidth="1" />
      <path d="M32 54 Q50 42 68 54 L64 62 L36 62 Z" fill="#1d4ed8" stroke="#facc15" strokeWidth="1.4" />
      <path d="M24 66 Q50 76 76 66 L72 74 Q50 84 28 74 Z" fill="url(#crestGold)" stroke="#78350f" strokeWidth="1" />
      <circle cx="50" cy="41" r="7" fill="#facc15" stroke="#b45309" strokeWidth="1.2" />
    </svg>
  );
}

function SunburstRankBadge({ rank }: { rank: number }) {
  const numeral = KHMER_NUMERALS[rank] || String(rank);
  const isFirst = rank === 1;
  return (
    <div className="relative flex items-center justify-center w-16 h-16 -mb-3 z-20 select-none">
      <svg viewBox="0 0 100 100" className="w-full h-full" aria-hidden="true">
        {Array.from({ length: 24 }).map((_, i) => {
          const angle = (i * 15 * Math.PI) / 180;
          const inner = 27;
          const outer = i % 2 === 0 ? 48 : 41;
          return (
            <line
              key={i}
              x1={50 + Math.cos(angle) * inner}
              y1={50 + Math.sin(angle) * inner}
              x2={50 + Math.cos(angle) * outer}
              y2={50 + Math.sin(angle) * outer}
              stroke="#eab308"
              strokeWidth={i % 2 === 0 ? '2.2' : '1.4'}
              strokeLinecap="round"
            />
          );
        })}
        <circle cx="50" cy="50" r="26" fill="#fffbeb" stroke="#d97706" strokeWidth="2.2" />
        <circle cx="50" cy="50" r="22" fill="#ffffff" stroke="#fde047" strokeWidth="1.4" />
      </svg>
      <span
        className={`absolute font-black leading-none ${
          isFirst ? 'text-2xl text-red-600' : 'text-xl text-blue-700'
        }`}
      >
        {numeral}
      </span>
    </div>
  );
}

function HonorStudentCard({
  entry,
  prefixFemale,
  showScores,
  large = false
}: {
  entry: RankedHonorEntry;
  prefixFemale: boolean;
  showScores: boolean;
  large?: boolean;
}) {
  const [imgError, setImgError] = useState(false);
  const isFemale = entry.studentMeta?.gender === 'Female';
  const rawName = entry.row.khmerName.trim();
  const hasPrefix = rawName.startsWith('ក.') || rawName.startsWith('កញ្ញា');
  const displayName = prefixFemale && isFemale && !hasPrefix ? `ក. ${rawName}` : rawName;
  const photoUrl = !imgError ? entry.studentMeta?.photoUrl : undefined;

  return (
    <div className="flex flex-col items-center">
      {/* Golden Sunburst Rank Number */}
      <SunburstRankBadge rank={entry.rank} />

      {/* Royal Blue Framed Portrait Card */}
      <div
        className={`relative rounded-xl bg-gradient-to-b from-sky-500 via-blue-600 to-blue-800 p-1.5 shadow-md border border-blue-900/40 ${
          large ? 'w-32 h-40' : 'w-28 h-36'
        }`}
      >
        <div className="w-full h-full rounded-lg overflow-hidden bg-gradient-to-b from-sky-400 to-blue-700 flex items-center justify-center relative">
          {photoUrl ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={photoUrl}
              alt={displayName}
              onError={() => setImgError(true)}
              className="w-full h-full object-cover object-top"
            />
          ) : (
            <div className="flex flex-col items-center justify-center text-white/95">
              <span className="text-3xl font-black drop-shadow">{rawName.charAt(0)}</span>
              <span className="text-[10px] font-mono opacity-80 mt-1">{formatStudentCode(entry.row.admissionNumber)}</span>
            </div>
          )}
        </div>
      </div>

      {/* Ornate Pointed Gold Scroll Nameplate */}
      <div className="relative -mt-2 z-10 flex items-center justify-center">
        <div className="flex items-center">
          {/* Left decorative gold wing */}
          <svg viewBox="0 0 22 36" className="w-4 h-9 -mr-0.5 shrink-0" aria-hidden="true">
            <path d="M22 2 L14 2 L0 18 L14 34 L22 34 Z" fill="#fef3c7" stroke="#b45309" strokeWidth="2" />
            <circle cx="11" cy="18" r="2.2" fill="#b45309" />
          </svg>
          <div className="min-w-[168px] max-w-[215px] px-3 py-1.5 bg-gradient-to-b from-amber-50 via-white to-amber-50 border-y-2 border-amber-700/80 shadow-sm text-center">
            <div className="text-sm font-black text-red-700 truncate" title={displayName}>
              {displayName}
            </div>
            {showScores && (
              <div className="text-[10px] font-bold text-slate-600 leading-tight mt-0.5">
                មធ្យម {entry.avg.toFixed(2)}% • និទ្ទេស {entry.mention}
              </div>
            )}
          </div>
          {/* Right decorative gold wing */}
          <svg viewBox="0 0 22 36" className="w-4 h-9 -ml-0.5 shrink-0" aria-hidden="true">
            <path d="M0 2 L8 2 L22 18 L8 34 L0 34 Z" fill="#fef3c7" stroke="#b45309" strokeWidth="2" />
            <circle cx="11" cy="18" r="2.2" fill="#b45309" />
          </svg>
        </div>
      </div>
    </div>
  );
}

export default function HonorRollPoster({
  entries,
  classes,
  selectedClassId,
  onSelectClassId,
  currentClass,
  periodLabelKm,
  periodId,
  locale
}: HonorRollPosterProps) {
  const [showEditor, setShowEditor] = useState(false);
  const [prefixFemale, setPrefixFemale] = useState(true);
  const [showScores, setShowScores] = useState(false);

  const [schoolName, setSchoolName] = useState('អនុវិទ្យាល័យ និងវិទ្យាល័យចំណេះទូទៅ');
  const [academicYearOverride, setAcademicYearOverride] = useState<string | null>(null);
  const [lunarDate, setLunarDate] = useState('ថ្ងៃ........... ខែ.......... ឆ្នាំ....... ព.ស ២៥៦៩');
  const [locationDate, setLocationDate] = useState(
    `រាជធានីភ្នំពេញ, ថ្ងៃទី ${toKhmerYear(new Date().getDate())} ខែ..... ឆ្នាំ ${toKhmerYear(new Date().getFullYear())}`
  );
  const [principalName, setPrincipalName] = useState('........................................');
  const [teacherOverrides, setTeacherOverrides] = useState<Record<number, string>>({});

  useEffect(() => {
    if (typeof window === 'undefined') return;
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      try {
        const saved = localStorage.getItem('sms_honor_poster_settings');
        if (saved) {
          const parsed = JSON.parse(saved);
          if (parsed.schoolName) setSchoolName(parsed.schoolName);
          if (parsed.academicYear) setAcademicYearOverride(parsed.academicYear);
          if (parsed.lunarDate) setLunarDate(parsed.lunarDate);
          if (parsed.locationDate) setLocationDate(parsed.locationDate);
          if (parsed.principalName) setPrincipalName(parsed.principalName);
        }
      } catch {}
    });
    return () => {
      active = false;
    };
  }, []);

  const academicYear = academicYearOverride ?? currentClass?.academicYearName ?? '២០២៥ - ២០២៦';
  const teacherName =
    teacherOverrides[selectedClassId] ??
    currentClass?.homeroomTeacherName ??
    '........................................';

  const savePosterSettings = () => {
    if (typeof window === 'undefined') return;
    try {
      localStorage.setItem(
        'sms_honor_poster_settings',
        JSON.stringify({ schoolName, academicYear, lunarDate, locationDate, principalName })
      );
    } catch {}
  };

  const honorTitle = getHonorTitleFromPeriod(periodId, periodLabelKm);
  const classTitle = currentClass ? `ថ្នាក់ទី « ${currentClass.name} »` : 'គ្រប់ថ្នាក់ទាំងអស់';

  // Arrange pyramid layout cleanly: 1 top, 2 & 3 middle, 4 & 5 bottom (supports tie at rank 5)
  const rank1 = entries[0];
  const rank2 = entries[1];
  const rank3 = entries[2];
  const bottomEntries = entries.slice(3);

  return (
    <div className="space-y-4">
      {/* Control Toolbar (hidden when printing) */}
      <div className="rounded-2xl border border-amber-200 bg-white p-4 shadow-sm no-print space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
              <Trophy className="h-5 w-5" />
            </span>
            <div>
              <h3 className="text-sm font-black text-slate-900">
                {locale === 'km' ? 'ផ្ទាំងតារាងកិត្តិយសផ្លូវការ (លេខ ១ ដល់ លេខ ៥)' : 'Official Honor Roll Poster (Top 1–5)'}
              </h3>
              <p className="text-[11px] text-slate-500">
                {locale === 'km'
                  ? 'ទាញឈ្មោះ រូបភាព និងចំណាត់ថ្នាក់សិស្សពូកែដោយស្វ័យប្រវត្តិពីតារាងពិន្ទុ'
                  : 'Automatically pulls top ranked students, photos, and ranks from database scores'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={selectedClassId}
              onChange={(e) => onSelectClassId(Number(e.target.value))}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-800"
            >
              <option value={0}>គ្រប់ថ្នាក់ទាំងអស់ (All Classes)</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>{c.name} ({c.gradeLevel})</option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setShowScores(prev => !prev)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition-all ${
                showScores
                  ? 'border-blue-300 bg-blue-50 text-blue-800'
                  : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
              }`}
            >
              {showScores ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
              <span>{showScores ? 'លាក់មធ្យមភាគ' : 'បង្ហាញមធ្យមភាគ'}</span>
            </button>

            <button
              type="button"
              onClick={() => setPrefixFemale(prev => !prev)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition-all ${
                prefixFemale
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                  : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
              }`}
            >
              <span>{prefixFemale ? '✓ បន្ថែម "ក." មុខឈ្មោះស្រី' : 'មិនដាក់ "ក."'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowEditor(prev => !prev)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100"
            >
              <Settings2 className="h-3.5 w-3.5" />
              <span>កែឈ្មោះសាលា & ហត្ថលេខា</span>
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white shadow-md hover:bg-blue-700 active:scale-95 transition-all"
            >
              <Printer className="h-4 w-4" />
              <span>បោះពុម្ព / Save PDF</span>
            </button>
          </div>
        </div>

        {/* Collapsible Header/Footer Customization Panel */}
        {showEditor && (
          <div className="pt-3 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
            <div>
              <label className="block font-bold text-slate-600 mb-1">ឈ្មោះសាលារៀន</label>
              <input
                type="text"
                value={schoolName}
                onChange={(e) => setSchoolName(e.target.value)}
                onBlur={savePosterSettings}
                className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-slate-800 focus:border-blue-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-600 mb-1">ឆ្នាំសិក្សា</label>
              <input
                type="text"
                value={academicYear}
                onChange={(e) => setAcademicYearOverride(e.target.value)}
                onBlur={savePosterSettings}
                className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-slate-800 focus:border-blue-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-600 mb-1">ឈ្មោះនាយកសាលា</label>
              <input
                type="text"
                value={principalName}
                onChange={(e) => setPrincipalName(e.target.value)}
                onBlur={savePosterSettings}
                className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-slate-800 focus:border-blue-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-600 mb-1">កាលបរិច្ឆេទចន្ទគតិ</label>
              <input
                type="text"
                value={lunarDate}
                onChange={(e) => setLunarDate(e.target.value)}
                onBlur={savePosterSettings}
                className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-slate-800 focus:border-blue-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-600 mb-1">ទីកន្លែង និងថ្ងៃខែឆ្នាំសុរិយគតិ</label>
              <input
                type="text"
                value={locationDate}
                onChange={(e) => setLocationDate(e.target.value)}
                onBlur={savePosterSettings}
                className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-slate-800 focus:border-blue-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-600 mb-1">ឈ្មោះគ្រូបន្ទុកថ្នាក់</label>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={teacherName}
                  onChange={(e) => setTeacherOverrides(prev => ({ ...prev, [selectedClassId]: e.target.value }))}
                  className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-slate-800 focus:border-blue-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setTeacherOverrides(prev => {
                    const next = { ...prev };
                    delete next[selectedClassId];
                    return next;
                  })}
                  className="rounded-lg border border-slate-200 px-2 text-slate-500 hover:bg-slate-100"
                  title="ទាញឈ្មោះគ្រូបន្ទុកថ្នាក់ពីប្រព័ន្ធ"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* A4 Portrait Certificate Canvas */}
      <div className="flex justify-center overflow-x-auto pb-4">
        <div
          id="honor-roll-poster-printable"
          className="relative w-full max-w-[820px] min-h-[1060px] bg-gradient-to-b from-amber-50/35 via-white to-amber-50/35 p-8 sm:p-10 shadow-xl border-2 border-amber-500/60 print:shadow-none print:max-w-none print:w-full"
          style={{ printColorAdjust: 'exact', WebkitPrintColorAdjust: 'exact' }}
        >
          {/* Inner subtle double frame */}
          <div className="pointer-events-none absolute inset-3 border border-amber-400/50" />

          {/* Four Cambodian Ornate Kbach Golden Corners */}
          <CornerOrnamentSvg className="pointer-events-none absolute top-1 left-1 w-24 h-24" />
          <CornerOrnamentSvg className="pointer-events-none absolute top-1 right-1 w-24 h-24 -scale-x-100" />
          <CornerOrnamentSvg className="pointer-events-none absolute bottom-1 left-1 w-24 h-24 -scale-y-100" />
          <CornerOrnamentSvg className="pointer-events-none absolute bottom-1 right-1 w-24 h-24 -scale-x-100 -scale-y-100" />

          <div className="relative z-10 flex flex-col justify-between min-h-[970px]">
            {/* Top Ministry + Kingdom Header */}
            <div>
              <div className="grid grid-cols-2 gap-4 items-start">
                <div className="text-center max-w-[270px] mx-auto">
                  <MoeysCrestSvg />
                  <div className="mt-1 text-xs sm:text-sm font-extrabold text-blue-950">
                    ក្រសួងអប់រំ យុវជន និងកីឡា
                  </div>
                  <div className="text-xs sm:text-sm font-extrabold text-blue-950 mt-0.5">
                    {schoolName}
                  </div>
                </div>

                <div className="text-center max-w-[270px] mx-auto pt-2">
                  <div className="text-sm sm:text-base font-black text-blue-950">
                    ព្រះរាជាណាចក្រកម្ពុជា
                  </div>
                  <div className="text-xs sm:text-sm font-extrabold text-blue-950 mt-1">
                    ជាតិ សាសនា ព្រះមហាក្សត្រ
                  </div>
                  <div className="mt-1.5 flex items-center justify-center gap-2 text-blue-900">
                    <span className="h-[1.5px] w-10 bg-blue-900/70 rounded-full" />
                    <span className="text-xs font-bold">❖</span>
                    <span className="h-[1.5px] w-10 bg-blue-900/70 rounded-full" />
                  </div>
                </div>
              </div>

              {/* Poster Main Title */}
              <div className="mt-6 text-center">
                <h2 className="text-2xl sm:text-3xl font-black text-blue-800 tracking-wide drop-shadow-[0_1px_0_rgba(255,255,255,1)]">
                  {honorTitle}
                </h2>
                <p className="mt-2 text-sm sm:text-base font-black text-slate-900">
                  {classTitle} ឆ្នាំសិក្សា {academicYear}
                </p>
              </div>
            </div>

            {/* Podium Pyramid: Ranks 1 to 5 */}
            {entries.length === 0 ? (
              <div className="my-16 mx-auto max-w-md rounded-2xl border-2 border-dashed border-amber-300 bg-white/80 p-8 text-center">
                <Trophy className="h-10 w-10 text-amber-500 mx-auto mb-2" />
                <p className="text-sm font-bold text-slate-800">
                  មិនទាន់មានទិន្នន័យពិន្ទុសម្រាប់បង្ហាញតារាងកិត្តិយសទេ
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  សូមបញ្ចូលពិន្ទុសិស្សក្នុងផ្ទាំង «តារាងពិន្ទុ & ចំណាត់ថ្នាក់» រួចចុចរក្សាទុកជាមុនសិន។
                </p>
              </div>
            ) : (
              <div className="my-6 space-y-5">
                {/* Tier 1: Rank 1 Centered */}
                {rank1 && (
                  <div className="flex justify-center">
                    <HonorStudentCard
                      entry={rank1}
                      prefixFemale={prefixFemale}
                      showScores={showScores}
                      large
                    />
                  </div>
                )}

                {/* Tier 2: Rank 2 Left & Rank 3 Right */}
                {(rank2 || rank3) && (
                  <div className="flex flex-wrap items-start justify-between gap-6 px-2 sm:px-10">
                    <div className="flex-1 flex justify-center sm:justify-start">
                      {rank2 && (
                        <HonorStudentCard
                          entry={rank2}
                          prefixFemale={prefixFemale}
                          showScores={showScores}
                        />
                      )}
                    </div>
                    <div className="flex-1 flex justify-center sm:justify-end">
                      {rank3 && (
                        <HonorStudentCard
                          entry={rank3}
                          prefixFemale={prefixFemale}
                          showScores={showScores}
                        />
                      )}
                    </div>
                  </div>
                )}

                {/* Tier 3: Rank 4 & 5 (3-col raised center when tied at Rank 5 like MoEYS poster!) */}
                {bottomEntries.length >= 3 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-start pt-2">
                    <div className="flex justify-center sm:pt-10 order-2 sm:order-1">
                      <HonorStudentCard
                        entry={bottomEntries[1]}
                        prefixFemale={prefixFemale}
                        showScores={showScores}
                      />
                    </div>
                    <div className="flex justify-center order-1 sm:order-2">
                      <HonorStudentCard
                        entry={bottomEntries[0]}
                        prefixFemale={prefixFemale}
                        showScores={showScores}
                      />
                    </div>
                    <div className="flex justify-center sm:pt-10 order-3">
                      <HonorStudentCard
                        entry={bottomEntries[2]}
                        prefixFemale={prefixFemale}
                        showScores={showScores}
                      />
                    </div>
                  </div>
                ) : bottomEntries.length > 0 ? (
                  <div className="flex flex-wrap items-start justify-center gap-10 sm:gap-20 pt-2">
                    {bottomEntries.map((entry) => (
                      <HonorStudentCard
                        key={entry.row.studentId}
                        entry={entry}
                        prefixFemale={prefixFemale}
                        showScores={showScores}
                      />
                    ))}
                  </div>
                ) : null}
              </div>
            )}

            {/* Official Bottom Approvals */}
            <div className="pt-4 grid grid-cols-2 gap-6 items-end text-xs sm:text-sm text-slate-900">
              <div className="text-center">
                <div className="font-extrabold text-slate-900">បានឃើញ និងឯកភាព</div>
                <div className="font-black text-blue-950 mt-0.5">នាយកសាលា</div>
                <div className="mt-14 font-bold text-red-700">{principalName}</div>
              </div>

              <div className="text-center">
                <div className="text-[11px] sm:text-xs font-semibold text-slate-800">{lunarDate}</div>
                <div className="text-[11px] sm:text-xs font-semibold text-slate-800 mt-0.5">{locationDate}</div>
                <div className="font-black text-blue-950 mt-1">គ្រូបន្ទុកថ្នាក់</div>
                <div className="mt-12 font-bold text-red-700">{teacherName}</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
