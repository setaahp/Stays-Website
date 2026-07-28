/** Listing stay discounts — mirrors backend pricingDiscounts.ts */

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

export const DEFAULT_PRICING_DISCOUNTS: PricingDiscounts = {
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

function todayLocalIso(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function daysUntil(iso: string, today = todayLocalIso()): number {
  const a = new Date(`${today}T12:00:00`);
  const b = new Date(`${iso}T12:00:00`);
  return Math.round((b.getTime() - a.getTime()) / (1000 * 60 * 60 * 24));
}

export function mergePricingDiscounts(
  partial?: Partial<PricingDiscounts> | null,
): PricingDiscounts {
  return { ...DEFAULT_PRICING_DISCOUNTS, ...(partial ?? {}) };
}

export function applyStayDiscounts(input: {
  nights: number;
  checkIn: string;
  grossSubtotal: number;
  discounts?: Partial<PricingDiscounts> | null;
}): { discountAmount: number; subtotal: number; applied: AppliedDiscount[] } {
  const d = mergePricingDiscounts(input.discounts);
  const applied: AppliedDiscount[] = [];
  let subtotal = input.grossSubtotal;

  let lengthPct = 0;
  let lengthKind: DiscountKind | null = null;
  if (input.nights >= 28 && d.monthly_pct > 0) {
    lengthPct = clampPct(d.monthly_pct);
    lengthKind = 'monthly';
  } else if (input.nights >= 7 && d.weekly_pct > 0) {
    lengthPct = clampPct(d.weekly_pct);
    lengthKind = 'weekly';
  }
  if (lengthKind && lengthPct > 0) {
    applied.push({ kind: lengthKind, pct: lengthPct });
    subtotal = Math.round(subtotal * (1 - lengthPct / 100));
  }

  const lead = daysUntil(input.checkIn);
  let timingPct = 0;
  let timingKind: DiscountKind | null = null;
  if (d.early_bird_days > 0 && lead >= d.early_bird_days && d.early_bird_pct > 0) {
    timingPct = clampPct(d.early_bird_pct);
    timingKind = 'early_bird';
  } else if (
    d.last_minute_days > 0 &&
    lead >= 0 &&
    lead <= d.last_minute_days &&
    d.last_minute_pct > 0
  ) {
    timingPct = clampPct(d.last_minute_pct);
    timingKind = 'last_minute';
  }
  if (timingKind && timingPct > 0) {
    applied.push({ kind: timingKind, pct: timingPct });
    subtotal = Math.round(subtotal * (1 - timingPct / 100));
  }

  return {
    discountAmount: Math.max(0, input.grossSubtotal - subtotal),
    subtotal,
    applied,
  };
}
