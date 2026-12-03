/**
 * Strips legacy `SEC-YYYY-` prefixes (such as `SEC-2026-`) from student admission numbers for clean display.
 */
export function formatStudentCode(admissionNumber?: string | null): string {
  if (!admissionNumber) return '—';
  const cleaned = admissionNumber.replace(/^SEC-\d{4}-/i, '').trim();
  return cleaned || '—';
}
