/** Normalize Iranian mobile to E.164-style digits: 989xxxxxxxxx (no +). */
export function normalizeIranPhone(raw: string): string | null {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return null;
  if (digits.startsWith('98') && digits.length === 12) return digits;
  if (digits.startsWith('0') && digits.length === 11) return `98${digits.slice(1)}`;
  if (digits.startsWith('9') && digits.length === 10) return `98${digits}`;
  return null;
}

/** Display/storage friendly: 09xxxxxxxxx */
export function formatIranPhoneLocal(normalized: string): string {
  if (normalized.startsWith('98') && normalized.length === 12) {
    return `0${normalized.slice(2)}`;
  }
  return normalized;
}

export function isValidIranMobile(raw: string): boolean {
  const n = normalizeIranPhone(raw);
  if (!n) return false;
  return /^989\d{9}$/.test(n);
}
