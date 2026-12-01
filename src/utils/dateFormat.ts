import { PreferencesConfig } from '../types/resume';

const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function formatResumeDate(value: string | undefined, prefs: PreferencesConfig): string {
  if (!value) return '';
  if (value.toLowerCase() === 'present') {
    return prefs.presentLabel || 'Present';
  }
  const parts = value.split('-');
  if (parts.length < 2) return value;
  const year = parts[0];
  const monthIdx = parseInt(parts[1], 10) - 1;
  const monthNum = parts[1].padStart(2, '0');
  const sep = prefs.dateSeparator || '/';

  if (prefs.useMonthName && monthIdx >= 0 && monthIdx < 12) {
    const mName = SHORT_MONTHS[monthIdx];
    return prefs.dateFormat === 'y-m-d' ? `${year} ${mName}` : `${mName} ${year}`;
  }

  if (prefs.dateFormat === 'y-m-d') {
    return `${year} ${sep} ${monthNum}`;
  }
  return `${monthNum} ${sep} ${year}`;
}

export function formatDateRange(
  start: string | undefined,
  end: string | undefined,
  prefs: PreferencesConfig
): string {
  const s = formatResumeDate(start, prefs);
  const e = formatResumeDate(end, prefs);
  if (s && e) return `${s} – ${e}`;
  return s || e || '';
}
