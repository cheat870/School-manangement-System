export const GRADE_PERIODS = [
  { id: 'sem1', groupKm: 'ប្រចាំឆមាស', labelKm: 'ប្រឡងឆមាសទី១', labelEn: 'Semester 1' },
  { id: 'sem2', groupKm: 'ប្រចាំឆមាស', labelKm: 'ប្រឡងឆមាសទី២', labelEn: 'Semester 2' },
  { id: 'annual', groupKm: 'ប្រចាំឆ្នាំ', labelKm: 'តារាងប្រចាំឆ្នាំសិក្សា', labelEn: 'Annual Summary' },
  { id: 'month-11', groupKm: 'ប្រចាំខែ', labelKm: 'ប្រចាំខែ វិច្ឆិកា', labelEn: 'November' },
  { id: 'month-12', groupKm: 'ប្រចាំខែ', labelKm: 'ប្រចាំខែ ធ្នូ', labelEn: 'December' },
  { id: 'month-01', groupKm: 'ប្រចាំខែ', labelKm: 'ប្រចាំខែ មករា', labelEn: 'January' },
  { id: 'month-02', groupKm: 'ប្រចាំខែ', labelKm: 'ប្រចាំខែ កុម្ភៈ', labelEn: 'February' },
  { id: 'month-03', groupKm: 'ប្រចាំខែ', labelKm: 'ប្រចាំខែ មីនា', labelEn: 'March' },
  { id: 'month-04', groupKm: 'ប្រចាំខែ', labelKm: 'ប្រចាំខែ មេសា', labelEn: 'April' },
  { id: 'month-05', groupKm: 'ប្រចាំខែ', labelKm: 'ប្រចាំខែ ឧសភា', labelEn: 'May' },
  { id: 'month-06', groupKm: 'ប្រចាំខែ', labelKm: 'ប្រចាំខែ មិថុនា', labelEn: 'June' },
  { id: 'month-07', groupKm: 'ប្រចាំខែ', labelKm: 'ប្រចាំខែ កក្កដា', labelEn: 'July' }
] as const;

export function calculateHighSchoolGrade(percentage: number): {
  mention: string;
  mentionKhmer: string;
  mentionEnglish: string;
  color: string;
} {
  if (percentage >= 90) return { mention: 'A', mentionKhmer: 'ល្អប្រសើរ (Excellent)', mentionEnglish: 'Grade A - Excellent', color: 'bg-emerald-50 text-emerald-700 border-emerald-200' };
  if (percentage >= 80) return { mention: 'B', mentionKhmer: 'ល្អណាស់ (Very Good)', mentionEnglish: 'Grade B - Very Good', color: 'bg-teal-50 text-teal-700 border-teal-200' };
  if (percentage >= 70) return { mention: 'C', mentionKhmer: 'ល្អ (Good)', mentionEnglish: 'Grade C - Good', color: 'bg-blue-50 text-blue-700 border-blue-200' };
  if (percentage >= 60) return { mention: 'D', mentionKhmer: 'ល្អបង្គួរ (Fairly Good)', mentionEnglish: 'Grade D - Fairly Good', color: 'bg-indigo-50 text-indigo-700 border-indigo-200' };
  if (percentage >= 50) return { mention: 'E', mentionKhmer: 'មធ្យម (Average / Pass)', mentionEnglish: 'Grade E - Average (Pass)', color: 'bg-amber-50 text-amber-700 border-amber-200' };
  return { mention: 'F', mentionKhmer: 'ធ្លាក់ (Fail)', mentionEnglish: 'Grade F - Fail', color: 'bg-red-50 text-red-700 border-red-200' };
}

export function isSubjectApplicable(
  className?: string,
  gradeLevel?: string,
  subjectCode?: string
): boolean {
  if (!subjectCode) return false;
  const code = subjectCode.trim().toUpperCase();
  const label = `${className || ''} ${gradeLevel || ''}`.toLowerCase();

  const isUpperSecondary =
    label.includes('10') ||
    label.includes('11') ||
    label.includes('12') ||
    label.includes('១០') ||
    label.includes('១១') ||
    label.includes('១២');

  const isLowerSecondary =
    label.includes('7') ||
    label.includes('8') ||
    label.includes('9') ||
    label.includes('៧') ||
    label.includes('៨') ||
    label.includes('៩');

  if (code.endsWith('09') && isUpperSecondary) return false;
  if (code.endsWith('12') && code !== 'PE712' && code !== 'ICT12' && isLowerSecondary) return false;

  const isSocial = label.includes('soc') || label.includes('សង្គម');
  const isScience =
    label.includes('sci') ||
    label.includes('វិទ្យាសាស្ត្រ') ||
    (isUpperSecondary && !isSocial && (label.includes('11') || label.includes('12') || label.includes('១១') || label.includes('១២')));

  if (isScience) {
    if (code === 'GEO12' || code === 'CIV12' || code === 'ES12') return false;
  } else if (isSocial) {
    if (code === 'PHYS12' || code === 'CHEM12' || code === 'BIO12') return false;
  }

  return true;
}
