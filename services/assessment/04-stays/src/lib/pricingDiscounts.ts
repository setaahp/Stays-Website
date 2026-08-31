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
  group_3_pct: number;
  group_5_pct: number;
  limited_time_days: number;
  limited_time_pct: number;
};

export type DiscountKind =
  | 'weekly'
  | 'monthly'
  | 'early_bird'
  | 'last_minute'
  | 'group_3'
  | 'group_5'
  | 'limited_time';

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
  group_3_pct: 0,
  group_5_pct: 0,
  limited_time_days: 0,
  limited_time_pct: 0,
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
    group_3_pct: l.group_3_pct != null ? clampPct(Number(l.group_3_pct)) : 0,
    group_5_pct: l.group_5_pct != null ? clampPct(Number(l.group_5_pct)) : 0,
    limited_time_days: l.limited_time_days != null ? asDays(l.limited_time_days, 0) : 0,
    limited_time_pct: l.limited_time_pct != null ? clampPct(Number(l.limited_time_pct)) : 0,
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
  if ('group_3_pct' in o) out.group_3_pct = asPct(o.group_3_pct, 0);
  if ('group_5_pct' in o) out.group_5_pct = asPct(o.group_5_pct, 0);
  if ('limited_time_days' in o) out.limited_time_days = asDays(o.limited_time_days, 0);
  if ('limited_time_pct' in o) out.limited_time_pct = asPct(o.limited_time_pct, 0);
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

function daysSince(iso: string, today = todayIso()): number {
  return -daysUntil(iso, today);
}

/** Group + timing discounts for experience/service session bookings. */
export function applySessionBookingDiscounts(input: {
  grossSubtotal: number;
  guestCount: number;
  sessionStartIso: string;
  listingCreatedAt?: string | Date | null;
  discounts: Partial<PricingDiscounts> | PricingDiscounts;
  now?: Date;
}): { subtotal: number; discountAmount: number; applied: AppliedDiscount[] } {
  const d = { ...DEFAULT_DISCOUNTS, ...input.discounts };
  const applied: AppliedDiscount[] = [];
  let subtotal = input.grossSubtotal;
  const guests = Math.max(1, input.guestCount);

  let groupPct = 0;
  let groupKind: DiscountKind | null = null;
  if (guests >= 5 && d.group_5_pct > 0) {
    groupPct = d.group_5_pct;
    groupKind = 'group_5';
  } else if (guests >= 3 && d.group_3_pct > 0) {
    groupPct = d.group_3_pct;
    groupKind = 'group_3';
  }
  if (groupKind && groupPct > 0) {
    applied.push({ kind: groupKind, pct: groupPct });
    subtotal = Math.round(subtotal * (1 - groupPct / 100));
  }

  const sessionDay = String(input.sessionStartIso).slice(0, 10);
  const lead = daysUntil(sessionDay, todayIso(input.now));
  if (d.early_bird_days > 0 && lead >= d.early_bird_days && d.early_bird_pct > 0) {
    applied.push({ kind: 'early_bird', pct: d.early_bird_pct });
    subtotal = Math.round(subtotal * (1 - d.early_bird_pct / 100));
  } else if (d.limited_time_pct > 0) {
    const createdDay =
      input.listingCreatedAt != null
        ? String(input.listingCreatedAt).slice(0, 10)
        : todayIso(input.now);
    const age = daysSince(createdDay, todayIso(input.now));
    const windowDays = d.limited_time_days > 0 ? d.limited_time_days : 90;
    if (age >= 0 && age <= windowDays) {
      applied.push({ kind: 'limited_time', pct: d.limited_time_pct });
      subtotal = Math.round(subtotal * (1 - d.limited_time_pct / 100));
    }
  }

  return {
    subtotal,
    discountAmount: Math.max(0, input.grossSubtotal - subtotal),
    applied,
  };
}

export { DEFAULT_DISCOUNTS };
