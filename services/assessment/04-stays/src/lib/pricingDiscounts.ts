/**
 * Per-listing stay discounts (weekly / monthly / early bird / last minute).
 * Null listing values inherit platform booking_rules defaults.
 */

import type { PlatformBookingSettings } from './platformBookingSettings.js';

export type PricingDiscounts = {
  weekly_pct: number;
  monthly_pct: number;
  early_bird_days: number;
  early_bird_pct: number;
  last_minute_days: number;
  last_minute_pct: number;
};

export type DiscountKind = 'weekly' | 'monthly' | 'early_bird' | 'last_minute';

export type AppliedDiscount = {
  kind: DiscountKind;
  pct: number;
};

export type DiscountedStayQuote = {
  nights: number;
  grossSubtotal: number;
  discountAmount: number;
  subtotal: number;
  cleaningFee: number;
  serviceFee: number;
  occupancyTax: number;
  total: number;
  applied: AppliedDiscount[];
};

const DEFAULT_DISCOUNTS: PricingDiscounts = {
  weekly_pct: 0,
  monthly_pct: 0,
  early_bird_days: 0,
  early_bird_pct: 0,
  last_minute_days: 0,
  last_minute_pct: 0,
};

function clampPct(n: number): number {
  if (!Number.isFinite(n) || n <= 0) return 0;
  return Math.min(100, Math.floor(n));
}

function asPct(v: unknown, fallback: number): number {
  if (v == null || v === '') return fallback;
  return clampPct(Number(v));
}

function asDays(v: unknown, fallback: number): number {
  if (v == null || v === '') return fallback;
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : fallback;
}

function todayIso(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function daysUntil(iso: string, today = todayIso()): number {
  const a = new Date(`${today}T12:00:00`);
  const b = new Date(`${iso}T12:00:00`);
  return Math.round((b.getTime() - a.getTime()) / (1000 * 60 * 60 * 24));
}

export function resolveListingPricingDiscounts(
  listingDiscounts: Partial<PricingDiscounts> | null | undefined,
  platform: Pick<
    PlatformBookingSettings,
    | 'weekly_discount_pct'
    | 'monthly_discount_pct'
    | 'early_bird_days'
    | 'early_bird_pct'
    | 'last_minute_days'
    | 'last_minute_pct'
  >,
): PricingDiscounts {
  const l = listingDiscounts ?? {};
  return {
    weekly_pct:
      l.weekly_pct != null ? clampPct(Number(l.weekly_pct)) : platform.weekly_discount_pct,
    monthly_pct:
      l.monthly_pct != null ? clampPct(Number(l.monthly_pct)) : platform.monthly_discount_pct,
    early_bird_days:
      l.early_bird_days != null ? asDays(l.early_bird_days, 0) : platform.early_bird_days,
    early_bird_pct:
      l.early_bird_pct != null ? clampPct(Number(l.early_bird_pct)) : platform.early_bird_pct,
    last_minute_days:
      l.last_minute_days != null ? asDays(l.last_minute_days, 0) : platform.last_minute_days,
    last_minute_pct:
      l.last_minute_pct != null ? clampPct(Number(l.last_minute_pct)) : platform.last_minute_pct,
  };
}

export function parsePricingDiscountsJson(raw: unknown): Partial<PricingDiscounts> | null {
  if (raw == null) return null;
  if (typeof raw !== 'object' || Array.isArray(raw)) return null;
  const o = raw as Record<string, unknown>;
  const out: Partial<PricingDiscounts> = {};
  if ('weekly_pct' in o) out.weekly_pct = asPct(o.weekly_pct, 0);
  if ('monthly_pct' in o) out.monthly_pct = asPct(o.monthly_pct, 0);
  if ('early_bird_days' in o) out.early_bird_days = asDays(o.early_bird_days, 0);
  if ('early_bird_pct' in o) out.early_bird_pct = asPct(o.early_bird_pct, 0);
  if ('last_minute_days' in o) out.last_minute_days = asDays(o.last_minute_days, 0);
  if ('last_minute_pct' in o) out.last_minute_pct = asPct(o.last_minute_pct, 0);
  return out;
}

/** Length + timing discounts; both may stack (length then timing). */
export function applyStayDiscounts(input: {
  nights: number;
  checkIn: string;
  grossSubtotal: number;
  cleaningFee: number;
  discounts: PricingDiscounts;
  serviceFeeRate?: number;
  /** Location occupancy tax rate (0–1). Default 0. */
  occupancyTaxRate?: number;
  now?: Date;
}): DiscountedStayQuote {
  const rate = input.serviceFeeRate ?? 0.14;
  const applied: AppliedDiscount[] = [];
  let subtotal = input.grossSubtotal;

  let lengthPct = 0;
  let lengthKind: DiscountKind | null = null;
  if (input.nights >= 28 && input.discounts.monthly_pct > 0) {
    lengthPct = input.discounts.monthly_pct;
    lengthKind = 'monthly';
  } else if (input.nights >= 7 && input.discounts.weekly_pct > 0) {
    lengthPct = input.discounts.weekly_pct;
    lengthKind = 'weekly';
  }
  if (lengthKind && lengthPct > 0) {
    applied.push({ kind: lengthKind, pct: lengthPct });
    subtotal = Math.round(subtotal * (1 - lengthPct / 100));
  }

  const lead = daysUntil(input.checkIn, todayIso(input.now));
  let timingPct = 0;
  let timingKind: DiscountKind | null = null;
  if (
    input.discounts.early_bird_days > 0 &&
    lead >= input.discounts.early_bird_days &&
    input.discounts.early_bird_pct > 0
  ) {
    timingPct = input.discounts.early_bird_pct;
    timingKind = 'early_bird';
  } else if (
    input.discounts.last_minute_days > 0 &&
    lead >= 0 &&
    lead <= input.discounts.last_minute_days &&
    input.discounts.last_minute_pct > 0
  ) {
    timingPct = input.discounts.last_minute_pct;
    timingKind = 'last_minute';
  }
  if (timingKind && timingPct > 0) {
    applied.push({ kind: timingKind, pct: timingPct });
    subtotal = Math.round(subtotal * (1 - timingPct / 100));
  }

  const discountAmount = Math.max(0, input.grossSubtotal - subtotal);
  const cleaningFee = input.cleaningFee;
  const serviceFee = Math.round(subtotal * rate);
  const taxRate = input.occupancyTaxRate ?? 0;
  const occupancyTax = taxRate > 0 ? Math.round(subtotal * taxRate) : 0;
  return {
    nights: input.nights,
    grossSubtotal: input.grossSubtotal,
    discountAmount,
    subtotal,
    cleaningFee,
    serviceFee,
    occupancyTax,
    total: subtotal + cleaningFee + serviceFee + occupancyTax,
    applied,
  };
}

export { DEFAULT_DISCOUNTS };
