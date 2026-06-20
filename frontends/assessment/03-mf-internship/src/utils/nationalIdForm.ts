const FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';

export function iranNationalIdDigitsOnly(raw: unknown): string {
  if (raw == null) return '';
  const s = String(raw).trim();
  let digits = '';
  for (const c of s) {
    const i = FA_DIGITS.indexOf(c);
    if (i >= 0) {
      digits += String(i);
      continue;
    }
    if (c >= '0' && c <= '9') digits += c;
  }
  return digits;
}
