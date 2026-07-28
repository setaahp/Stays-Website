/**
 * Presentation currencies. Stored/API amounts stay Iranian Toman.
 * Rates are fixed demo FX for display only.
 */

export type CurrencyCode = 'irr' | 'usd' | 'eur';

/** Toman per 1 unit of foreign currency (demo presentation rates). */
export const TOMAN_PER_UNIT: Record<CurrencyCode, number> = {
  irr: 1,
  usd: 90_000,
  eur: 98_000,
};

const STORAGE_KEY = 'sabat_currency';

let runtimeCurrency: CurrencyCode = 'irr';
let runtimeLocale: 'fa' | 'en' = 'fa';

export function getCurrencyCode(): CurrencyCode {
  return runtimeCurrency;
}

export function setRuntimeCurrency(code: CurrencyCode) {
  runtimeCurrency = code;
}

export function setRuntimePriceLocale(code: 'fa' | 'en') {
  runtimeLocale = code;
}

export function readStoredCurrency(): CurrencyCode {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw === 'irr' || raw === 'usd' || raw === 'eur') return raw;
  } catch {
    /* ignore */
  }
  return 'irr';
}

export function persistCurrency(code: CurrencyCode) {
  try {
    localStorage.setItem(STORAGE_KEY, code);
  } catch {
    /* ignore */
  }
}

/** Convert stored toman → display units (presentation only). */
export function convertFromToman(amountToman: number, currency: CurrencyCode = runtimeCurrency): number {
  const n = Number(amountToman) || 0;
  if (currency === 'irr') return n;
  const rate = TOMAN_PER_UNIT[currency] || 1;
  return n / rate;
}

function numberLocale(): string {
  return runtimeLocale === 'fa' ? 'fa-IR' : 'en-US';
}

function formatForeign(amount: number, currency: 'usd' | 'eur'): string {
  const rounded = currency === 'usd' || currency === 'eur' ? Math.round(amount * 100) / 100 : amount;
  const n = rounded.toLocaleString(numberLocale(), {
    minimumFractionDigits: rounded % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  });
  return currency === 'usd' ? `$${n}` : `€${n}`;
}

/**
 * Format a toman amount for the current presentation currency.
 * Does not change stored values.
 */
export function formatMoney(amountToman: number, opts?: { suffix?: boolean }): string {
  const currency = runtimeCurrency;
  const converted = convertFromToman(amountToman, currency);
  if (currency === 'usd' || currency === 'eur') {
    return formatForeign(converted, currency);
  }
  const n = Math.round(converted).toLocaleString(numberLocale());
  if (opts?.suffix === false) return n;
  return runtimeLocale === 'en' ? `${n} Toman` : `${n} تومان`;
}

/** @deprecated Prefer formatMoney — kept for call sites; respects selected currency. */
export function formatToman(amount: number, opts?: { suffix?: boolean }): string {
  return formatMoney(amount, opts);
}
