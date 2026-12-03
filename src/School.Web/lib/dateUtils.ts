const KHMER_WEEKDAYS = [
  'ថ្ងៃអាទិត្យ',
  'ថ្ងៃចន្ទ',
  'ថ្ងៃអង្គារ',
  'ថ្ងៃពុធ',
  'ថ្ងៃព្រហស្បតិ៍',
  'ថ្ងៃសុក្រ',
  'ថ្ងៃសៅរ៍'
] as const;

const EN_WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

/**
 * Returns the current calendar date (YYYY-MM-DD) in Cambodia time (Asia/Phnom_Penh, UTC+7),
 * preventing the UTC off-by-one-day bug from `new Date().toISOString().split('T')[0]` between 00:00 and 06:59 local time.
 */
export function getCambodiaDateString(date: Date = new Date()): string {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Phnom_Penh',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).formatToParts(date);
    const year = parts.find((p) => p.type === 'year')?.value;
    const month = parts.find((p) => p.type === 'month')?.value;
    const day = parts.find((p) => p.type === 'day')?.value;
    if (year && month && day) {
      return `${year}-${month}-${day}`;
    }
  } catch {
    // Fallback to device local calendar date if Intl timezone lookup fails
  }
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Formats an ISO YYYY-MM-DD date string into an unambiguous Gregorian DD/MM/YYYY label with weekday.
 */
export function formatGregorianDateLabel(isoDate: string, locale: 'km' | 'en' = 'km'): string {
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return isoDate;
  const [y, m, d] = parts;
  const utcDate = new Date(Date.UTC(y, m - 1, d));
  if (Number.isNaN(utcDate.getTime())) return isoDate;
  const dayIdx = utcDate.getUTCDay();
  const weekday = locale === 'km' ? KHMER_WEEKDAYS[dayIdx] : EN_WEEKDAYS[dayIdx];
  const ddmmyyyy = `${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}/${y}`;
  return `${weekday} ${ddmmyyyy}`;
}
