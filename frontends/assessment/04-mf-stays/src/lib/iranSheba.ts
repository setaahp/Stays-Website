/**
 * Client-side Iranian SHABA (IBAN) validation — mirrors services/assessment/04-stays hostPayout.ts
 */

const SHEBA_FORMAT = /^IR[0-9]{24}$/;

export function toLatinDigits(value: string): string {
  return value.replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)));
}

export function normalizeIranSheba(raw: string): string {
  const upper = toLatinDigits(raw).replace(/\s/g, '').toUpperCase();
  const digits = upper.startsWith('IR') ? upper.slice(2) : upper;
  const numeric = digits.replace(/\D/g, '').slice(0, 24);
  return `IR${numeric}`;
}

export function formatIranShebaInput(raw: string): string {
  return normalizeIranSheba(raw);
}

export function isIranShebaFormat(sheba: string): boolean {
  return SHEBA_FORMAT.test(sheba);
}

export function validateIranSheba(sheba: string): boolean {
  const normalized = normalizeIranSheba(sheba);
  if (!isIranShebaFormat(normalized)) return false;

  const rearranged = normalized.slice(4) + normalized.slice(0, 4);
  let numericString = '';
  for (const char of rearranged) {
    if (/[A-Z]/.test(char)) {
      numericString += (char.charCodeAt(0) - 55).toString();
    } else {
      numericString += char;
    }
  }

  let remainder = 0;
  for (const char of numericString) {
    remainder = (remainder * 10 + parseInt(char, 10)) % 97;
  }
  return remainder === 1;
}

export function maskIranSheba(sheba: string | null | undefined): string | null {
  if (!sheba || !isIranShebaFormat(sheba)) return null;
  return `${sheba.slice(0, 6)}****${sheba.slice(-4)}`;
}
