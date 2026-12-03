'use client';

import React, { useMemo, useRef, useState } from 'react';
import { api } from '@/lib/api';
import { BulkStudentImportItem, SchoolClass } from '@/lib/types';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  SlidersHorizontal,
  Trash2,
  Upload,
  Wand2,
  X
} from 'lucide-react';

interface StudentExcelImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  classes: SchoolClass[];
  locale: 'km' | 'en';
  onImported: (summary: string) => void;
}

interface SheetMergeRange {
  s: { r: number; c: number };
  e: { r: number; c: number };
}

interface ParsedSheetGrid {
  name: string;
  grid: unknown[][];
  merges: SheetMergeRange[];
}

type FieldMappingKey =
  | 'khmerName'
  | 'khmerNameExtra'
  | 'englishName'
  | 'admissionNumber'
  | 'gender'
  | 'dateOfBirth'
  | 'className'
  | 'phone'
  | 'email'
  | 'address'
  | 'guardianName'
  | 'guardianPhone';

type ColumnMap = Record<FieldMappingKey, number | null>;

interface ParsedStudentPreview extends BulkStudentImportItem {
  rowNum: number;
  resolvedClassName?: string;
  valid: boolean;
  issue?: string;
}

const KHMER_DIGITS: Record<string, string> = {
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

const EMPTY_COLUMN_MAP: ColumnMap = {
  khmerName: null,
  khmerNameExtra: null,
  englishName: null,
  admissionNumber: null,
  gender: null,
  dateOfBirth: null,
  className: null,
  phone: null,
  email: null,
  address: null,
  guardianName: null,
  guardianPhone: null
};

const HEADER_SCORE_KEYWORDS = [
  'khmername',
  'studentnamekhmer',
  'englishname',
  'admission',
  'cardnumber',
  'cardno',
  'គោត្តនាម',
  'ឈ្មោះ',
  'នាម',
  'អត្តលេខ',
  'ភេទ',
  'gender',
  'sex',
  'ថ្ងៃកំណើត',
  'dob',
  'ថ្នាក់',
  'class',
  'ទូរស័ព្ទ',
  'phone',
  'student',
  'fullname',
  'name'
];

function normalizeText(value: unknown): string {
  if (value === null || value === undefined) return '';
  return String(value).trim();
}

function normalizeHeaderKey(header: string): string {
  return header
    .toLowerCase()
    .replace(/[\s_*()\-:/\\.,]+/g, '')
    .trim();
}

function normalizeClassLabel(raw?: string): string {
  if (!raw) return '';
  return raw
    .trim()
    .replace(/[០-៩]/g, (d) => KHMER_DIGITS[d] || d)
    .toLowerCase();
}

function colIndexToLetter(idx: number): string {
  let n = idx + 1;
  let result = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    result = String.fromCharCode(65 + rem) + result;
    n = Math.floor((n - 1) / 26);
  }
  return result;
}

function parseGenderValue(raw: unknown): 'Male' | 'Female' {
  const s = normalizeText(raw).toLowerCase();
  if (s === 'ស្រី' || s === 'ស' || s === 'f' || s === 'female' || s.includes('ស្រី') || s.includes('female')) {
    return 'Female';
  }
  return 'Male';
}

function parseExcelDate(raw: unknown): string | null {
  if (raw === null || raw === undefined || raw === '') return null;
  if (typeof raw === 'number' && raw > 1000) {
    const utcMs = Math.round((raw - 25569) * 86400 * 1000);
    const serialDate = new Date(utcMs);
    if (!Number.isNaN(serialDate.getTime())) {
      return serialDate.toISOString().split('T')[0];
    }
  }
  if (raw instanceof Date && !Number.isNaN(raw.getTime())) {
    return raw.toISOString().split('T')[0];
  }
  const str = normalizeText(raw).replace(/[០-៩]/g, (d) => KHMER_DIGITS[d] || d);
  const d = new Date(str);
  if (!Number.isNaN(d.getTime())) {
    return d.toISOString().split('T')[0];
  }
  return null;
}

function detectHeaderRowRange(
  grid: unknown[][],
  merges: SheetMergeRange[] = [],
  overrideHeaderRowIdx?: number
): { headerRowIdx: number; startRowIdx: number } {
  const maxScan = Math.min(25, grid.length);
  let bestIdx = overrideHeaderRowIdx ?? -1;

  if (bestIdx < 0) {
    let bestScore = -1;
    for (let r = 0; r < maxScan; r++) {
      const row = grid[r] || [];
      const nonEmptyCount = row.filter((c) => normalizeText(c).length > 0).length;
      if (nonEmptyCount < 2) continue;

      let keywordHits = 0;
      for (const cell of row) {
        const normalized = normalizeHeaderKey(normalizeText(cell));
        if (!normalized) continue;
        if (HEADER_SCORE_KEYWORDS.some((kw) => normalized.includes(kw)) || normalized === 'no' || normalized === 'លរ') {
          keywordHits++;
        }
      }

      const score = keywordHits * 15 + (keywordHits > 0 ? nonEmptyCount : 0);
      if (score > bestScore && keywordHits > 0) {
        bestScore = score;
        bestIdx = r;
      }
    }
  } else {
    bestIdx = Math.max(0, Math.min(Math.max(0, grid.length - 1), bestIdx));
  }

  if (bestIdx < 0) {
    bestIdx = 0;
    // Fallback to first row that has at least 2 non-empty columns (skipping single-cell report titles)
    for (let r = 0; r < maxScan; r++) {
      const nonEmptyCount = (grid[r] || []).filter((c) => normalizeText(c).length > 0).length;
      if (nonEmptyCount >= 2) {
        bestIdx = r;
        break;
      }
    }
  }

  // If header cells are merged vertically (e.g. Row 7 merged down to Row 9), start reading after merged rows
  let maxMergedBottom = bestIdx;
  for (const m of merges) {
    if (m.s.r <= bestIdx && m.e.r >= bestIdx && m.e.r - m.s.r <= 6) {
      const headerCellText = normalizeText(grid[m.s.r]?.[m.s.c]);
      if (headerCellText) {
        maxMergedBottom = Math.max(maxMergedBottom, m.e.r);
      }
    }
  }

  return {
    headerRowIdx: bestIdx,
    startRowIdx: Math.min(Math.max(0, grid.length - 1), maxMergedBottom + 1)
  };
}

function matchColumnIndex(
  headerCells: unknown[],
  matchers: string[],
  usedCols: Set<number>
): number | null {
  const normalizedCells = headerCells.map((cell) => normalizeHeaderKey(normalizeText(cell)));

  for (const matcher of matchers) {
    const idx = normalizedCells.findIndex((h, i) => !usedCols.has(i) && h !== '' && h === matcher);
    if (idx !== -1) {
      usedCols.add(idx);
      return idx;
    }
  }

  for (const matcher of matchers) {
    if (matcher.length < 3) continue;
    const idx = normalizedCells.findIndex((h, i) => !usedCols.has(i) && h !== '' && h.includes(matcher));
    if (idx !== -1) {
      usedCols.add(idx);
      return idx;
    }
  }

  return null;
}

function detectColumnMapping(headerCells: unknown[]): ColumnMap {
  const used = new Set<number>();

  const guardianPhone = matchColumnIndex(
    headerCells,
    ['ទូរស័ព្ទអាណាព្យាបាល', 'លេខទូរស័ព្ទអាណាព្យាបាល', 'guardianphone', 'parentphone'],
    used
  );
  const phone = matchColumnIndex(
    headerCells,
    ['ទូរស័ព្ទសិស្ស', 'លេខទូរស័ព្ទ', 'ទូរស័ព្ទ', 'phone', 'mobile', 'tel'],
    used
  );
  const guardianName = matchColumnIndex(
    headerCells,
    ['ឈ្មោះអាណាព្យាបាល', 'អាណាព្យាបាល', 'guardianname', 'guardian', 'parent'],
    used
  );
  const khmerName = matchColumnIndex(
    headerCells,
    [
      'studentnamekhmer',
      'khmerfullname',
      'fullnamekhmer',
      'namekhmer',
      'khmername',
      'គោត្តនាមនិងនាមkhmername',
      'គោត្តនាមនិងនាម',
      'គោត្តនាមនាម',
      'ឈ្មោះសិស្ស',
      'ឈ្មោះខ្មែរ',
      'ឈ្មោះពេញ',
      'fullname',
      'studentname',
      'ឈ្មោះ',
      'name',
      'គោត្តនាម',
      'នាមត្រកូល',
      'firstname',
      'surname'
    ],
    used
  );
  const khmerNameHeader = khmerName !== null ? normalizeHeaderKey(normalizeText(headerCells[khmerName])) : '';
  const isSplitFirstName =
    khmerNameHeader === 'គោត្តនាម' ||
    khmerNameHeader === 'នាមត្រកូល' ||
    khmerNameHeader === 'firstname' ||
    khmerNameHeader === 'surname';
  const khmerNameExtra = isSplitFirstName
    ? matchColumnIndex(headerCells, ['នាមខ្លួន', 'នាម', 'lastname', 'givenname', 'firstname'], used)
    : null;
  const englishName = matchColumnIndex(
    headerCells,
    [
      'englishname',
      'studentnameenglish',
      'englishfullname',
      'fullnameenglish',
      'nameenglish',
      'ឈ្មោះឡាតាំង',
      'ឈ្មោះអង់គ្លេស',
      'ឡាតាំង',
      'latinname',
      'studentname',
      'fullname',
      'name'
    ],
    used
  );
  const admissionNumber = matchColumnIndex(
    headerCells,
    [
      'admissionnumber',
      'admissionno',
      'អត្តលេខសិស្ស',
      'អត្តលេខ',
      'cardnumber',
      'cardno',
      'studentid',
      'studentcode',
      'studentno',
      'rollno',
      'code',
      'id'
    ],
    used
  );
  const gender = matchColumnIndex(headerCells, ['ភេទ', 'gender', 'sex'], used);
  const dateOfBirth = matchColumnIndex(
    headerCells,
    ['dateofbirth', 'dob', 'ថ្ងៃខែឆ្នាំកំណើត', 'ថ្ងៃកំណើត', 'birthdate', 'birthday'],
    used
  );
  const className = matchColumnIndex(
    headerCells,
    ['classname', 'class', 'gradelevel', 'ថ្នាក់រៀន', 'ថ្នាក់', 'កម្រិតថ្នាក់', 'group'],
    used
  );
  const email = matchColumnIndex(headerCells, ['អ៊ីមែល', 'email', 'mail'], used);
  const address = matchColumnIndex(headerCells, ['អាសយដ្ឋាន', 'address'], used);

  return {
    khmerName,
    khmerNameExtra,
    englishName,
    admissionNumber,
    gender,
    dateOfBirth,
    className,
    phone,
    email,
    address,
    guardianName,
    guardianPhone
  };
}

export default function StudentExcelImportModal({
  isOpen,
  onClose,
  classes,
  locale,
  onImported
}: StudentExcelImportModalProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [defaultClassId, setDefaultClassId] = useState<number>(classes[0]?.id || 0);
  const [sheets, setSheets] = useState<ParsedSheetGrid[]>([]);
  const [selectedSheetName, setSelectedSheetName] = useState('');
  const [headerRow, setHeaderRow] = useState(1);
  const [startRow, setStartRow] = useState(2);
  const [endRowInput, setEndRowInput] = useState('');
  const [columnMap, setColumnMap] = useState<ColumnMap>(EMPTY_COLUMN_MAP);
  const [removedRowNums, setRemovedRowNums] = useState<number[]>([]);
  const [showOptionalCols, setShowOptionalCols] = useState(false);

  const [fileName, setFileName] = useState('');
  const [parsing, setParsing] = useState(false);
  const [importing, setImporting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const effectiveDefaultClassId = defaultClassId > 0 ? defaultClassId : (classes[0]?.id || 0);
  const activeSheet = useMemo(
    () => sheets.find((s) => s.name === selectedSheetName) || sheets[0] || null,
    [sheets, selectedSheetName]
  );

  const columnOptions = useMemo(() => {
    if (!activeSheet) return [];
    const grid = activeSheet.grid;
    const hIdx = Math.max(0, Math.min(grid.length - 1, headerRow - 1));
    const sIdx = Math.max(0, startRow - 1);
    let maxCols = (grid[hIdx] || []).length;
    const scanLimit = Math.min(grid.length, Math.max(hIdx + 1, sIdx + 30));
    for (let r = 0; r < scanLimit; r++) {
      if ((grid[r] || []).length > maxCols) {
        maxCols = (grid[r] || []).length;
      }
    }

    const opts: { index: number; letter: string; headerLabel: string; sample: string }[] = [];
    for (let c = 0; c < maxCols; c++) {
      const headerLabel = normalizeText(grid[hIdx]?.[c]);
      let sample = '';
      for (let r = sIdx; r < Math.min(grid.length, sIdx + 10); r++) {
        const val = normalizeText(grid[r]?.[c]);
        if (val) {
          sample = val.length > 22 ? `${val.slice(0, 22)}...` : val;
          break;
        }
      }
      opts.push({
        index: c,
        letter: colIndexToLetter(c),
        headerLabel: headerLabel || (locale === 'km' ? 'គ្មានចំណងជើង' : 'No header'),
        sample
      });
    }
    return opts;
  }, [activeSheet, headerRow, startRow, locale]);

  const rows: ParsedStudentPreview[] = useMemo(() => {
    if (!activeSheet) return [];
    const grid = activeSheet.grid;
    const startIdx = Math.max(0, startRow - 1);
    const parsedEnd = endRowInput.trim() ? Number(endRowInput) : NaN;
    const endIdx =
      Number.isFinite(parsedEnd) && parsedEnd >= startRow
        ? Math.min(grid.length, Math.floor(parsedEnd))
        : grid.length;

    const matchClassFromExcel = (rawClass: string): SchoolClass | undefined => {
      const q = normalizeClassLabel(rawClass);
      if (!q) return undefined;
      return (
        classes.find((c) => normalizeClassLabel(c.name) === q || normalizeClassLabel(c.gradeLevel) === q) ||
        classes.find(
          (c) =>
            normalizeClassLabel(c.name).includes(q) ||
            q.includes(normalizeClassLabel(c.name)) ||
            normalizeClassLabel(c.gradeLevel).includes(q)
        )
      );
    };

    const readCell = (row: unknown[], colIdx: number | null) =>
      colIdx !== null && colIdx >= 0 && colIdx < row.length ? row[colIdx] : '';

    const removedSet = new Set(removedRowNums);
    const mappedCols = Object.values(columnMap).filter((v): v is number => v !== null);
    const fallbackClass = classes.find((c) => c.id === effectiveDefaultClassId) || classes[0];
    const previews: ParsedStudentPreview[] = [];

    for (let r = startIdx; r < endIdx; r++) {
      const excelRowNum = r + 1;
      if (removedSet.has(excelRowNum)) continue;

      const row = grid[r] || [];
      const rowHasContent =
        mappedCols.length > 0
          ? mappedCols.some((cIdx) => normalizeText(readCell(row, cIdx)).length > 0)
          : row.some((c) => normalizeText(c).length > 0);
      if (!rowHasContent) continue;

      const primaryName = normalizeText(readCell(row, columnMap.khmerName));
      const extraName = normalizeText(readCell(row, columnMap.khmerNameExtra));
      const englishName = normalizeText(readCell(row, columnMap.englishName));
      const combinedName = [primaryName, extraName].filter(Boolean).join(' ').trim();
      const khmerName = combinedName || englishName;

      const admissionNumber = normalizeText(readCell(row, columnMap.admissionNumber));
      const rawGender = readCell(row, columnMap.gender);
      const rawDob = readCell(row, columnMap.dateOfBirth);
      const rawClassName = normalizeText(readCell(row, columnMap.className));
      const phone = normalizeText(readCell(row, columnMap.phone));
      const email = normalizeText(readCell(row, columnMap.email));
      const address = normalizeText(readCell(row, columnMap.address));
      const guardianName = normalizeText(readCell(row, columnMap.guardianName));
      const guardianPhone = normalizeText(readCell(row, columnMap.guardianPhone));

      const matchedClass = matchClassFromExcel(rawClassName);

      previews.push({
        rowNum: excelRowNum,
        admissionNumber: admissionNumber || null,
        khmerName,
        englishName: englishName || null,
        gender: parseGenderValue(rawGender),
        dateOfBirth: parseExcelDate(rawDob),
        phone: phone || null,
        email: email || null,
        address: address || null,
        guardianName: guardianName || null,
        guardianPhone: guardianPhone || null,
        classId: matchedClass?.id ?? (fallbackClass?.id || null),
        className: rawClassName || null,
        resolvedClassName: matchedClass?.name || fallbackClass?.name || '—',
        valid: khmerName.length > 0,
        issue: khmerName.length === 0 ? 'ខ្វះឈ្មោះសិស្ស' : undefined
      });
    }

    return previews;
  }, [activeSheet, startRow, endRowInput, columnMap, removedRowNums, classes, effectiveDefaultClassId]);

  if (!isOpen) return null;

  const applySheetAutoDetection = (sheet: ParsedSheetGrid, overrideHeaderRow?: number) => {
    const { headerRowIdx, startRowIdx } = detectHeaderRowRange(
      sheet.grid,
      sheet.merges,
      overrideHeaderRow !== undefined ? overrideHeaderRow - 1 : undefined
    );
    setHeaderRow(headerRowIdx + 1);
    setStartRow(startRowIdx + 1);
    setEndRowInput('');
    setRemovedRowNums([]);
    setColumnMap(detectColumnMapping(sheet.grid[headerRowIdx] || []));
  };

  const resetUpload = () => {
    setSheets([]);
    setSelectedSheetName('');
    setFileName('');
    setColumnMap(EMPTY_COLUMN_MAP);
    setRemovedRowNums([]);
    setEndRowInput('');
    setErrorMsg('');
  };

  const handleDownloadTemplate = async () => {
    const XLSX = await import('xlsx');
    const sampleClass = classes[0]?.name || 'ថ្នាក់ទី 7';
    const secondClass = classes[1]?.name || sampleClass;
    const sampleData = [
      {
        'អត្តលេខ (AdmissionNo)': '',
        'គោត្តនាម និងនាម (KhmerName)*': 'សុខ សុវណ្ណា',
        'ឈ្មោះឡាតាំង (EnglishName)': 'SOK SOVANNA',
        'ភេទ (Gender)': 'ប្រុស',
        'ថ្ងៃកំណើត (DOB)': '2011-05-14',
        'ថ្នាក់រៀន (Class)': sampleClass,
        'ទូរស័ព្ទ (Phone)': '012345678',
        'អាសយដ្ឋាន (Address)': 'រាជធានីភ្នំពេញ',
        'អាណាព្យាបាល (Guardian)': 'សុខ ដារ៉ា',
        'ទូរស័ព្ទអាណាព្យាបាល (GuardianPhone)': '012999888'
      },
      {
        'អត្តលេខ (AdmissionNo)': '',
        'គោត្តនាម និងនាម (KhmerName)*': 'ចាន់ ស្រីនាង',
        'ឈ្មោះឡាតាំង (EnglishName)': 'CHAN SREYNEANG',
        'ភេទ (Gender)': 'ស្រី',
        'ថ្ងៃកំណើត (DOB)': '2010-08-22',
        'ថ្នាក់រៀន (Class)': secondClass,
        'ទូរស័ព្ទ (Phone)': '097112233',
        'អាសយដ្ឋាន (Address)': 'ខេត្តកណ្តាល',
        'អាណាព្យាបាល (Guardian)': 'ចាន់ សុផល',
        'ទូរស័ព្ទអាណាព្យាបាល (GuardianPhone)': '097445566'
      }
    ];

    const ws = XLSX.utils.json_to_sheet(sampleData);
    ws['!cols'] = [
      { wch: 22 },
      { wch: 28 },
      { wch: 24 },
      { wch: 14 },
      { wch: 16 },
      { wch: 18 },
      { wch: 16 },
      { wch: 24 },
      { wch: 22 },
      { wch: 24 }
    ];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Students');
    XLSX.writeFile(wb, 'student_import_template.xlsx');
  };

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg('');
    setParsing(true);
    setFileName(file.name);

    try {
      const XLSX = await import('xlsx');
      const buffer = await file.arrayBuffer();
      const workbook = XLSX.read(buffer, { type: 'array', cellDates: true });
      const parsedSheets: ParsedSheetGrid[] = workbook.SheetNames
        .map((name) => {
          const sheetObj = workbook.Sheets[name];
          return {
            name,
            grid: XLSX.utils.sheet_to_json<unknown[]>(sheetObj, {
              header: 1,
              defval: ''
            }),
            merges: (sheetObj['!merges'] as SheetMergeRange[] | undefined) || []
          };
        })
        .filter((s) => s.grid.length > 0);

      if (parsedSheets.length === 0) {
        setErrorMsg('មិនមានទិន្នន័យនៅក្នុងឯកសារ Excel ទេ។');
        setSheets([]);
        setParsing(false);
        return;
      }

      setSheets(parsedSheets);
      setSelectedSheetName(parsedSheets[0].name);
      applySheetAutoDetection(parsedSheets[0]);
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? `មិនអាចអានឯកសារ Excel បានទេ: ${err.message}` : 'មិនអាចអានឯកសារ Excel បានទេ។'
      );
      setSheets([]);
    } finally {
      setParsing(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const validRows = rows.filter((r) => r.valid);

  const handleImportSubmit = async () => {
    if (validRows.length === 0) {
      setErrorMsg('គ្មានទិន្នន័យសិស្សត្រឹមត្រូវសម្រាប់បញ្ចូលទេ។');
      return;
    }

    setImporting(true);
    setErrorMsg('');
    const res = await api.bulkCreateStudents({
      defaultClassId: effectiveDefaultClassId > 0 ? effectiveDefaultClassId : null,
      students: validRows.map((r) => ({
        admissionNumber: r.admissionNumber,
        khmerName: r.khmerName,
        englishName: r.englishName,
        dateOfBirth: r.dateOfBirth,
        gender: r.gender,
        phone: r.phone,
        email: r.email,
        address: r.address,
        guardianName: r.guardianName,
        guardianPhone: r.guardianPhone,
        classId: r.classId,
        className: r.className
      }))
    });
    setImporting(false);

    if (res.success) {
      const msg =
        res.data?.summaryMessage ||
        res.message ||
        `បានបញ្ចូលសិស្សចំនួន ${validRows.length} នាក់ដោយជោគជ័យ!`;
      resetUpload();
      onImported(msg);
      onClose();
    } else {
      setErrorMsg(res.error?.message || 'មិនអាចបញ្ចូលទិន្នន័យសិស្សពី Excel បានទេ។');
    }
  };

  const updateCol = (field: FieldMappingKey, rawValue: string) => {
    setColumnMap((prev) => ({
      ...prev,
      [field]: rawValue === '' ? null : Number(rawValue)
    }));
  };

  const renderColumnSelect = (
    label: string,
    field: FieldMappingKey,
    emptyLabel: string,
    required = false
  ) => {
    const val = columnMap[field];
    const missingRequired = required && val === null && columnMap.englishName === null;
    return (
      <div>
        <label className="block text-[10px] font-bold text-slate-600 mb-1 truncate" title={label}>
          {label} {required && <span className="text-rose-500">*</span>}
        </label>
        <select
          value={val === null ? '' : String(val)}
          onChange={(e) => updateCol(field, e.target.value)}
          className={`w-full rounded-lg border px-2 py-1.5 text-[11px] font-semibold focus:outline-none ${
            missingRequired
              ? 'border-rose-300 bg-rose-50/70 text-rose-800 focus:border-rose-500'
              : val !== null
                ? 'border-emerald-300 bg-emerald-50/40 text-slate-800 focus:border-blue-500'
                : 'border-slate-200 bg-white text-slate-500 focus:border-blue-500'
          }`}
        >
          <option value="">{emptyLabel}</option>
          {columnOptions.map((opt) => (
            <option key={opt.index} value={String(opt.index)}>
              Col {opt.letter} — {opt.headerLabel}
              {opt.sample ? ` (${opt.sample})` : ''}
            </option>
          ))}
        </select>
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm overflow-y-auto">
      <div className="relative w-full max-w-5xl rounded-3xl bg-white p-6 shadow-2xl border border-slate-200 my-6 max-h-[92vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
              <FileSpreadsheet className="h-6 w-6" />
            </div>
            <div>
              <h3 className="text-lg font-black text-slate-900">
                {locale === 'km' ? 'បញ្ចូលឈ្មោះសិស្សតាម File Excel (.xlsx / .csv)' : 'Import Students from Excel'}
              </h3>
              <p className="text-xs text-slate-500">
                {locale === 'km'
                  ? 'គាំទ្រឯកសារ .xlsx, .xls, .csv និងអាចកំណត់ Sheet, Row និង Column តាមចិត្ត'
                  : 'Supports .xlsx, .xls, .csv with customizable Sheet, Header Row, and Column mapping'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Upload & Template Controls */}
        <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-3 rounded-2xl bg-slate-50 p-4 border border-slate-200/80">
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">
              ១. ទាញយក File គំរូ (បើមិនទាន់មាន)
            </label>
            <button
              type="button"
              onClick={handleDownloadTemplate}
              className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-emerald-300 bg-white px-3 py-2 text-xs font-bold text-emerald-800 hover:bg-emerald-50 shadow-xs"
            >
              <Download className="h-4 w-4" />
              <span>ទាញយកគំរូ Excel (.xlsx)</span>
            </button>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">
              ២. ថ្នាក់លំនាំដើម (បើ Excel ទុកទទេ)
            </label>
            <select
              value={effectiveDefaultClassId}
              onChange={(e) => setDefaultClassId(Number(e.target.value))}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-800 focus:border-blue-500 focus:outline-none"
            >
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.gradeLevel})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">
              ៣. ជ្រើសរើស File Excel របស់អ្នក
            </label>
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={handleFileSelected}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={parsing}
              className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-3 py-2 text-xs font-bold text-white hover:bg-blue-700 shadow-sm disabled:opacity-50"
            >
              <Upload className="h-4 w-4" />
              <span>{parsing ? 'កំពុងអាន...' : fileName ? `ប្តូរ File (${fileName})` : 'ជ្រើស File Excel / CSV'}</span>
            </button>
          </div>
        </div>

        {/* Interactive Row & Column Mapping Controls */}
        {activeSheet && (
          <div className="mt-4 rounded-2xl border border-indigo-200/80 bg-indigo-50/40 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="h-4 w-4 text-indigo-600" />
                <span className="text-xs font-black text-indigo-950">
                  {locale === 'km'
                    ? '៤. កំណត់ជួរដេក (Row) និងផ្គូផ្គងជួរឈរ (Columns) ពី Excel'
                    : '4. Configure Excel Sheet, Rows & Columns'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => applySheetAutoDetection(activeSheet)}
                className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-white px-2.5 py-1 text-[11px] font-bold text-indigo-700 hover:bg-indigo-50"
              >
                <Wand2 className="h-3.5 w-3.5" />
                <span>{locale === 'km' ? 'ចាប់ Row & Column ស្វ័យប្រវត្តិ' : 'Auto-Detect'}</span>
              </button>
            </div>

            {/* Row Configuration */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
              <div>
                <label className="block text-[10px] font-bold text-slate-600 mb-1">Sheet Excel</label>
                <select
                  value={activeSheet.name}
                  onChange={(e) => {
                    const nextSheet = sheets.find((s) => s.name === e.target.value);
                    if (nextSheet) {
                      setSelectedSheetName(nextSheet.name);
                      applySheetAutoDetection(nextSheet);
                    }
                  }}
                  className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-800 focus:border-indigo-500 focus:outline-none"
                >
                  {sheets.map((s) => (
                    <option key={s.name} value={s.name}>
                      {s.name} ({s.grid.length} rows)
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-600 mb-1">
                  Row ក្បាលតារាង (Header Row)
                </label>
                <input
                  type="number"
                  min={1}
                  max={activeSheet.grid.length}
                  value={headerRow}
                  onChange={(e) => {
                    const nextHeader = Math.max(1, Math.min(activeSheet.grid.length, Number(e.target.value) || 1));
                    applySheetAutoDetection(activeSheet, nextHeader);
                  }}
                  className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-800 focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-600 mb-1">
                  ចាប់ផ្តើមទិន្នន័យពី Row ទី
                </label>
                <input
                  type="number"
                  min={1}
                  max={activeSheet.grid.length}
                  value={startRow}
                  onChange={(e) => {
                    const nextStart = Math.max(1, Math.min(activeSheet.grid.length, Number(e.target.value) || 1));
                    setStartRow(nextStart);
                  }}
                  className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-800 focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-600 mb-1">
                  ដល់ Row ទី (ទុកទទេ = ទាំងអស់)
                </label>
                <input
                  type="number"
                  min={startRow}
                  max={activeSheet.grid.length}
                  placeholder={`ចុងតារាង (${activeSheet.grid.length})`}
                  value={endRowInput}
                  onChange={(e) => setEndRowInput(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-800 focus:border-indigo-500 focus:outline-none"
                />
              </div>
            </div>

            {/* Column Mapping */}
            <div className="pt-2 border-t border-indigo-200/60">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {renderColumnSelect('ឈ្មោះសិស្ស (ខ្មែរ/ពេញ)', 'khmerName', '— ជ្រើស Column ឈ្មោះ —', true)}
                {renderColumnSelect('+ នាមខ្លួនបន្ថែម (បើបំបែក Col)', 'khmerNameExtra', 'គ្មាន (១ Column)')}
                {renderColumnSelect('អត្តលេខ (ID)', 'admissionNumber', 'ស្វ័យប្រវត្តិ 0001, 0002...')}
                {renderColumnSelect('ឈ្មោះឡាតាំង (English)', 'englishName', 'គ្មាន')}
                {renderColumnSelect('ភេទ (Gender)', 'gender', 'ប្រុស (លំនាំដើម)')}
                {renderColumnSelect('ថ្នាក់រៀន (Class)', 'className', 'ប្រើថ្នាក់លំនាំដើម')}
                {renderColumnSelect('ទូរស័ព្ទ (Phone)', 'phone', 'គ្មាន')}
                {renderColumnSelect('ថ្ងៃកំណើត (DOB)', 'dateOfBirth', 'គ្មាន')}
              </div>

              <div className="mt-2">
                <button
                  type="button"
                  onClick={() => setShowOptionalCols((prev) => !prev)}
                  className="text-[11px] font-bold text-indigo-700 hover:underline"
                >
                  {showOptionalCols
                    ? '▲ លាក់ Columns បន្ថែម (អាណាព្យាបាល / អាសយដ្ឋាន / Email)'
                    : '▼ បង្ហាញ Columns បន្ថែម (អាណាព្យាបាល / អាសយដ្ឋាន / Email)'}
                </button>
                {showOptionalCols && (
                  <div className="mt-2 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {renderColumnSelect('អាណាព្យាបាល (Guardian)', 'guardianName', 'គ្មាន')}
                    {renderColumnSelect('ទូរស័ព្ទអាណាព្យាបាល', 'guardianPhone', 'គ្មាន')}
                    {renderColumnSelect('អាសយដ្ឋាន (Address)', 'address', 'គ្មាន')}
                    {renderColumnSelect('អ៊ីមែល (Email)', 'email', 'គ្មាន')}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {errorMsg && (
          <div className="mt-3 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-bold text-rose-800">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Preview Rows */}
        {activeSheet && (
          <div className="mt-4 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-slate-700">
                ពិនិត្យទិន្នន័យមុនពេលបញ្ចូល៖{' '}
                <strong className="text-emerald-700">{validRows.length} នាក់ត្រឹមត្រូវ</strong>
                {rows.length - validRows.length > 0 && (
                  <span className="text-rose-600 ml-2">({rows.length - validRows.length} ជួរខ្វះឈ្មោះ)</span>
                )}
              </span>
              <button
                type="button"
                onClick={resetUpload}
                className="text-xs font-semibold text-slate-500 hover:text-rose-600"
              >
                សម្អាតតារាង
              </button>
            </div>

            {rows.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-xs text-slate-500">
                មិនមានជួរទិន្នន័យចន្លោះ Row {startRow} ដល់ {endRowInput || activeSheet.grid.length} ទេ។ សូមកែលេខ Row ចាប់ផ្តើមខាងលើ។
              </div>
            ) : (
              <div className="max-h-72 overflow-auto rounded-xl border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="sticky top-0 bg-slate-900 text-white font-bold">
                    <tr>
                      <th className="p-2.5 w-14 text-center">Row</th>
                      <th className="p-2.5">អត្តលេខ</th>
                      <th className="p-2.5">ឈ្មោះសិស្ស</th>
                      <th className="p-2.5">ឡាតាំង</th>
                      <th className="p-2.5">ភេទ</th>
                      <th className="p-2.5">ថ្នាក់រៀន</th>
                      <th className="p-2.5">ទូរស័ព្ទ</th>
                      <th className="p-2.5 text-center w-12">លុប</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {rows.map((r) => (
                      <tr key={r.rowNum} className={r.valid ? 'hover:bg-slate-50' : 'bg-rose-50/70'}>
                        <td className="p-2 text-center font-mono text-slate-400">{r.rowNum}</td>
                        <td className="p-2 font-mono text-[11px] text-blue-700">
                          {r.admissionNumber || <span className="text-slate-400 italic">ស្វ័យប្រវត្តិ</span>}
                        </td>
                        <td className="p-2 font-bold text-slate-900">
                          {r.valid ? r.khmerName : <span className="text-rose-600">⚠ {r.issue}</span>}
                        </td>
                        <td className="p-2 text-slate-500">{r.englishName || '—'}</td>
                        <td className="p-2">{r.gender === 'Female' ? 'ស្រី' : 'ប្រុស'}</td>
                        <td className="p-2 font-semibold text-slate-700">{r.resolvedClassName}</td>
                        <td className="p-2 font-mono text-[11px]">{r.phone || '—'}</td>
                        <td className="p-2 text-center">
                          <button
                            type="button"
                            onClick={() => setRemovedRowNums((prev) => [...prev, r.rowNum])}
                            className="rounded p-1 text-slate-400 hover:bg-rose-100 hover:text-rose-600"
                            title="ដកជួរនេះចេញ"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-100">
          <div className="text-[11px] text-slate-500 flex items-center gap-1.5">
            <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
            <span>ជួរដែលទុកអត្តលេខទទេ នឹងត្រូវបង្កើតលេខកូដ `0001, 0002...` ដោយស្វ័យប្រវត្តិ។</span>
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50"
            >
              បោះបង់
            </button>
            <button
              type="button"
              disabled={importing || validRows.length === 0}
              onClick={handleImportSubmit}
              className="rounded-xl bg-emerald-600 px-5 py-2 text-xs font-bold text-white shadow-md hover:bg-emerald-700 disabled:opacity-50 active:scale-95 transition-all"
            >
              {importing
                ? 'កំពុងបញ្ចូលទៅ Database...'
                : `បញ្ចូលសិស្សទាំងអស់ (${validRows.length} នាក់)`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
