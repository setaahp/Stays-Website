const PERMIT_STATUS_FA: Record<string, string> = {
  IN_PROGRESS: 'در جریان',
  ISSUED: 'مجوز صادر شد',
  REJECTED: 'رد شده',
  NO_PERMIT_REQUIRED: 'بدون نیاز به مجوز',
  DRAFT: 'پیش‌نویس',
  COMPLETED: 'پایان‌یافته',
};

const CASE_STATUS_FA: Record<string, string> = {
  draft: 'پیش‌نویس',
  in_progress: 'در جریان',
  submitted: 'ارسال‌شده',
  approved: 'تایید شده',
  rejected: 'رد شده',
};

export function internshipPermitStatusFa(status: string): string {
  const key = String(status || '').trim();
  return PERMIT_STATUS_FA[key] || PERMIT_STATUS_FA[key.toUpperCase()] || key || '—';
}

export function internshipCaseStatusFa(status: string): string {
  return CASE_STATUS_FA[String(status || '').trim()] || String(status || '—');
}

export function internshipPeriodLocationFa(
  periodType: unknown,
  locationScope: unknown,
  courseRoute?: unknown,
): string {
  const pt = String(periodType || '').trim();
  const ls = String(locationScope || '').trim();
  const ptFa = pt === 'summer' ? 'تابستان' : pt === 'during_year' ? 'ضمن سال' : pt || '';
  const lsFa =
    ls === 'inside_school' ? 'داخل هنرستان' : ls === 'outside_school' ? 'خارج هنرستان' : ls || '';
  if (ptFa || lsFa) {
    if (!ptFa) return lsFa;
    if (!lsFa) return ptFa;
    return `${ptFa} · ${lsFa}`;
  }
  const cr = String(courseRoute || '').trim();
  if (cr === 'full') return 'مسیر کامل';
  if (cr === 'direct') return 'ثبت مستقیم';
  return cr || '—';
}
