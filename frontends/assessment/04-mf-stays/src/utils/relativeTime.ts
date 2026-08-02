/** Relative time for review cards (fa / en). */
export function formatRelativeTime(iso: string, locale: 'fa' | 'en'): string {
  const then = new Date(iso).getTime();
  if (!Number.isFinite(then)) return '';
  const diffSec = Math.round((Date.now() - then) / 1000);
  const rtf = new Intl.RelativeTimeFormat(locale === 'fa' ? 'fa' : 'en', { numeric: 'auto' });

  const abs = Math.abs(diffSec);
  if (abs < 60) return rtf.format(-diffSec, 'second');
  const mins = Math.round(diffSec / 60);
  if (Math.abs(mins) < 60) return rtf.format(-mins, 'minute');
  const hours = Math.round(mins / 60);
  if (Math.abs(hours) < 48) return rtf.format(-hours, 'hour');
  const days = Math.round(hours / 24);
  if (Math.abs(days) < 14) return rtf.format(-days, 'day');
  const weeks = Math.round(days / 7);
  if (Math.abs(weeks) < 8) return rtf.format(-weeks, 'week');
  const months = Math.round(days / 30);
  if (Math.abs(months) < 18) return rtf.format(-months, 'month');
  const years = Math.round(days / 365);
  return rtf.format(-years, 'year');
}

const PERSIAN = /[\u0600-\u06FF]/;
const LATIN = /[A-Za-z]{3,}/;

/** Heuristic: comment language likely differs from UI locale. */
export function reviewNeedsTranslate(comment: string, locale: 'fa' | 'en'): boolean {
  const text = comment.trim();
  if (!text) return false;
  const hasFa = PERSIAN.test(text);
  const hasEn = LATIN.test(text);
  if (locale === 'fa') return hasEn && !hasFa;
  return hasFa && !hasEn;
}
