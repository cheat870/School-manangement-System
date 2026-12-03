'use client';

import React, { useRef, useState } from 'react';
import { api } from '@/lib/api';
import { BulkStudentImportItem, SchoolClass } from '@/lib/types';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Trash2,
  Upload,
  X
} from 'lucide-react';

interface StudentExcelImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  classes: SchoolClass[];
  locale: 'km' | 'en';
  onImported: (summary: string) => void;
}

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

function normalizeText(value: unknown): string {
  if (value === null || value === undefined) return '';
  return String(value).trim();
}

function normalizeHeaderKey(header: string): string {
  return header
    .toLowerCase()
    .replace(/[\s_*()\-:/\\]+/g, '')
    .trim();
}

function normalizeClassLabel(raw?: string): string {
  if (!raw) return '';
  return raw
    .trim()
    .replace(/[០-៩]/g, (d) => KHMER_DIGITS[d] || d)
    .toLowerCase();
}

function parseGenderValue(raw: unknown): 'Male' | 'Female' {
  const s = normalizeText(raw).toLowerCase();
  if (s === 'ស្រី' || s === 'ស' || s === 'f' || s === 'female' || s.includes('ស្រី') || s.includes('female')) {
    return 'Female';
  }
  return 'Male';
}

function parseExcelDate(raw: unknown, XLSXModule: typeof import('xlsx')): string | null {
  if (raw === null || raw === undefined || raw === '') return null;
  if (typeof raw === 'number' && raw > 1000) {
    try {
      const parsed = XLSXModule.SSF.parse_date_code(raw);
      if (parsed && parsed.y && parsed.m && parsed.d) {
        const mm = String(parsed.m).padStart(2, '0');
        const dd = String(parsed.d).padStart(2, '0');
        return `${parsed.y}-${mm}-${dd}`;
      }
    } catch {}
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

function pickField(row: Record<string, unknown>, matchers: string[]): unknown {
  const entries = Object.entries(row);
  for (const matcher of matchers) {
    const hit = entries.find(([key]) => normalizeHeaderKey(key) === matcher);
    if (hit && hit[1] !== undefined && hit[1] !== '') return hit[1];
  }
  for (const matcher of matchers) {
    const hit = entries.find(([key]) => normalizeHeaderKey(key).includes(matcher));
    if (hit && hit[1] !== undefined && hit[1] !== '') return hit[1];
  }
  return undefined;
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
  const [rows, setRows] = useState<ParsedStudentPreview[]>([]);
  const [fileName, setFileName] = useState('');
  const [parsing, setParsing] = useState(false);
  const [importing, setImporting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  if (!isOpen) return null;

  const effectiveDefaultClassId = defaultClassId > 0 ? defaultClassId : (classes[0]?.id || 0);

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
      const firstSheetName = workbook.SheetNames[0];
      if (!firstSheetName) {
        setErrorMsg('មិនមានទិន្នន័យនៅក្នុងឯកសារ Excel ទេ។');
        setParsing(false);
        return;
      }

      const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(workbook.Sheets[firstSheetName], {
        defval: ''
      });

      if (rawRows.length === 0) {
        setErrorMsg('ឯកសារ Excel នេះទទេ មិនមានជួរទិន្នន័យសិស្សទេ។');
        setParsing(false);
        return;
      }

      const parsed: ParsedStudentPreview[] = rawRows.map((raw, idx) => {
        const khmerName = normalizeText(
          pickField(raw, [
            'khmername',
            'គោត្តនាមនិងនាមkhmername',
            'គោត្តនាមនិងនាម',
            'គោត្តនាមនាម',
            'ឈ្មោះសិស្ស',
            'ឈ្មោះខ្មែរ',
            'fullname',
            'studentname',
            'name'
          ])
        );
        const englishName = normalizeText(
          pickField(raw, ['englishname', 'ឈ្មោះឡាតាំង', 'ឈ្មោះអង់គ្លេស', 'latinname', 'english'])
        );
        const admissionNumber = normalizeText(
          pickField(raw, ['admissionnumber', 'admissionno', 'អត្តលេខសិស្ស', 'អត្តលេខ', 'studentid', 'id'])
        );
        const rawGender = pickField(raw, ['ភេទ', 'gender', 'sex']);
        const rawDob = pickField(raw, ['dateofbirth', 'dob', 'ថ្ងៃខែឆ្នាំកំណើត', 'ថ្ងៃកំណើត', 'birthdate']);
        const rawClassName = normalizeText(
          pickField(raw, ['classname', 'class', 'gradelevel', 'ថ្នាក់រៀន', 'ថ្នាក់', 'កម្រិតថ្នាក់'])
        );
        const phone = normalizeText(pickField(raw, ['ទូរស័ព្ទសិស្ស', 'លេខទូរស័ព្ទ', 'ទូរស័ព្ទ', 'phone', 'tel']));
        const email = normalizeText(pickField(raw, ['អ៊ីមែល', 'email']));
        const address = normalizeText(pickField(raw, ['អាសយដ្ឋាន', 'address']));
        const guardianName = normalizeText(
          pickField(raw, ['ឈ្មោះអាណាព្យាបាល', 'អាណាព្យាបាល', 'guardianname', 'guardian', 'parent'])
        );
        const guardianPhone = normalizeText(
          pickField(raw, ['ទូរស័ព្ទអាណាព្យាបាល', 'លេខទូរស័ព្ទអាណាព្យាបាល', 'guardianphone', 'parentphone'])
        );

        const matchedClass = matchClassFromExcel(rawClassName);
        const fallbackClass = classes.find((c) => c.id === effectiveDefaultClassId) || classes[0];

        return {
          rowNum: idx + 1,
          admissionNumber: admissionNumber || null,
          khmerName,
          englishName: englishName || null,
          gender: parseGenderValue(rawGender),
          dateOfBirth: parseExcelDate(rawDob, XLSX),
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
        };
      });

      setRows(parsed);
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? `មិនអាចអានឯកសារ Excel បានទេ: ${err.message}` : 'មិនអាចអានឯកសារ Excel បានទេ។'
      );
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
      setRows([]);
      setFileName('');
      onImported(msg);
      onClose();
    } else {
      setErrorMsg(res.error?.message || 'មិនអាចបញ្ចូលទិន្នន័យសិស្សពី Excel បានទេ។');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm overflow-y-auto">
      <div className="relative w-full max-w-4xl rounded-3xl bg-white p-6 shadow-2xl border border-slate-200 my-6 max-h-[92vh] overflow-y-auto">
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
                  ? 'គាំទ្រឯកសារ .xlsx, .xls និង .csv (ក្បាលតារាងខ្មែរ ឬអង់គ្លេស)'
                  : 'Supports .xlsx, .xls, and .csv with Khmer or English columns'}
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

        {errorMsg && (
          <div className="mt-3 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-bold text-rose-800">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Preview Rows */}
        {rows.length > 0 && (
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
                onClick={() => {
                  setRows([]);
                  setFileName('');
                }}
                className="text-xs font-semibold text-slate-500 hover:text-rose-600"
              >
                សម្អាតតារាង
              </button>
            </div>

            <div className="max-h-72 overflow-auto rounded-xl border border-slate-200">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 bg-slate-900 text-white font-bold">
                  <tr>
                    <th className="p-2.5 w-10 text-center">#</th>
                    <th className="p-2.5">អត្តលេខ</th>
                    <th className="p-2.5">ឈ្មោះខ្មែរ</th>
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
                          onClick={() => setRows((prev) => prev.filter((item) => item.rowNum !== r.rowNum))}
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
          </div>
        )}

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-100">
          <div className="text-[11px] text-slate-500 flex items-center gap-1.5">
            <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
            <span>ជួរដែលទុកអត្តលេខទទេ នឹងត្រូវបង្កើតលេខកូដ `SEC-2026-XXXX` ដោយស្វ័យប្រវត្តិ។</span>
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
