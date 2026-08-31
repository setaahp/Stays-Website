import type { Listing } from '../api/client';
import type { WizardFlowKind } from './wizardApiAdapter';

export type PricingDiscountsPayload = NonNullable<Listing['pricing_discounts']>;

const STAY_LAST_MINUTE_DAYS = 14;
const SESSION_EARLY_BIRD_DAYS = 14;
const LIMITED_TIME_DAYS = 90;

type StayDiscountItem = { id?: string; enabled?: boolean; percent?: number };

function clampPct(n: number): number {
  if (!Number.isFinite(n) || n <= 0) return 0;
  return Math.min(100, Math.floor(n));
}

function readJson<T>(session: Record<string, string>, key: string): T | null {
  try {
    const raw = session[key];
    if (raw == null || raw === '') return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function hasDiscountValues(d: PricingDiscountsPayload): boolean {
  return Object.values(d).some((v) => v != null && Number(v) > 0);
}

/** Map stay wizard `bh_discounts` → listings.pricing_discounts. */
export function mapStayWizardDiscounts(raw: unknown): PricingDiscountsPayload {
  const out: PricingDiscountsPayload = {};

  if (Array.isArray(raw)) {
    for (const item of raw as StayDiscountItem[]) {
      if (item.enabled === false) continue;
      const pct = clampPct(Number(item.percent));
      if (pct <= 0) continue;
      switch (item.id) {
        case 'weekly':
          out.weekly_pct = pct;
          break;
        case 'monthly':
          out.monthly_pct = pct;
          break;
        case 'last-minute':
          out.last_minute_days = STAY_LAST_MINUTE_DAYS;
          out.last_minute_pct = pct;
          break;
        // `new-listing` is wizard-only — not applied by pricing engine
        default:
          break;
      }
    }
    return out;
  }

  if (raw && typeof raw === 'object') {
    const m = raw as Record<string, number>;
    if (m.weekly != null) out.weekly_pct = clampPct(m.weekly);
    if (m.monthly != null) out.monthly_pct = clampPct(m.monthly);
    if (m['last-minute'] != null) {
      out.last_minute_days = STAY_LAST_MINUTE_DAYS;
      out.last_minute_pct = clampPct(m['last-minute']);
    }
  }

  return out;
}

/** Map service/experience wizard discounts → listings.pricing_discounts. */
export function mapSessionWizardDiscounts(raw: unknown): PricingDiscountsPayload {
  const out: PricingDiscountsPayload = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;

  const m = raw as Record<string, number>;
  if (m['early-bird'] != null) {
    out.early_bird_days = SESSION_EARLY_BIRD_DAYS;
    out.early_bird_pct = clampPct(m['early-bird']);
  }
  if (m['limited-time'] != null) {
    out.limited_time_days = LIMITED_TIME_DAYS;
    out.limited_time_pct = clampPct(m['limited-time']);
  }
  if (m['group-3'] != null) out.group_3_pct = clampPct(m['group-3']);
  if (m['group-5'] != null) out.group_5_pct = clampPct(m['group-5']);

  return out;
}

/** Read wizard sessionStorage discounts and map to API pricing_discounts. */
export function wizardDiscountsFromSession(
  flow: WizardFlowKind,
  session: Record<string, string>,
): PricingDiscountsPayload | null {
  const key =
    flow === 'stay' ? 'bh_discounts' : flow === 'service' ? 'svc_discounts' : 'exp_discounts';
  const raw = readJson<unknown>(session, key);
  if (raw == null) return null;

  const mapped =
    flow === 'stay' ? mapStayWizardDiscounts(raw) : mapSessionWizardDiscounts(raw);
  return hasDiscountValues(mapped) ? mapped : null;
}
