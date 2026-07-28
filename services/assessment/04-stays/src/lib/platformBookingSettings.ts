import { pool } from '../db.js';
import { INVENTORY_HOLD_STATUSES, PENDING_REQUEST_STATUSES } from './bookingHelpers.js';
import { BookingState } from '../bookingEngine/states.js';

export type PlatformBookingSettings = {
  instant_book_global: boolean;
  host_approval_required_default: boolean;
  lock_pending_bookings: boolean;
  approval_timeout_hours: number;
  payment_timeout_minutes: number;
  minimum_stay: number;
  maximum_stay: number | null;
  advance_notice_days: number;
  allow_same_day_booking: boolean;
  booking_window_days: number | null;
  weekly_discount_pct: number;
  monthly_discount_pct: number;
  early_bird_days: number;
  early_bird_pct: number;
  last_minute_days: number;
  last_minute_pct: number;
  cancellation_policy_default: string;
};

const DEFAULTS: PlatformBookingSettings = {
  instant_book_global: true,
  host_approval_required_default: true,
  lock_pending_bookings: false,
  approval_timeout_hours: 24,
  payment_timeout_minutes: 30,
  minimum_stay: 1,
  maximum_stay: null,
  advance_notice_days: 0,
  allow_same_day_booking: true,
  booking_window_days: null,
  weekly_discount_pct: 0,
  monthly_discount_pct: 0,
  early_bird_days: 0,
  early_bird_pct: 0,
  last_minute_days: 0,
  last_minute_pct: 0,
  cancellation_policy_default: 'moderate',
};

function asBool(v: unknown, fallback: boolean): boolean {
  if (typeof v === 'boolean') return v;
  if (v && typeof v === 'object' && 'enabled' in (v as object)) {
    return Boolean((v as { enabled?: boolean }).enabled);
  }
  return fallback;
}

function asNum(v: unknown, fallback: number): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

export async function getPlatformBookingSettings(): Promise<PlatformBookingSettings> {
  const rows = await pool.query<{ key: string; value: Record<string, unknown> }>(
    `SELECT key, value FROM stays.platform_settings
     WHERE key = ANY($1::text[])`,
    [
      [
        'instant_book_global',
        'lock_pending_bookings',
        'booking_rules',
        'booking_engine',
      ],
    ],
  );
  const map = new Map(rows.rows.map((r) => [r.key, r.value ?? {}]));
  const instant = map.get('instant_book_global');
  const lockPending = map.get('lock_pending_bookings');
  const rules = map.get('booking_rules') ?? {};
  const engine = map.get('booking_engine') ?? {};

  return {
    instant_book_global: instant ? asBool(instant, DEFAULTS.instant_book_global) : DEFAULTS.instant_book_global,
    host_approval_required_default: asBool(
      engine.host_approval_required ?? rules.host_approval_required,
      DEFAULTS.host_approval_required_default,
    ),
    lock_pending_bookings: lockPending
      ? asBool(lockPending, DEFAULTS.lock_pending_bookings)
      : asBool(rules.lock_pending_bookings, DEFAULTS.lock_pending_bookings),
    approval_timeout_hours: asNum(
      engine.approval_timeout_hours ?? rules.approval_timeout_hours,
      DEFAULTS.approval_timeout_hours,
    ),
    payment_timeout_minutes: asNum(
      engine.payment_timeout_minutes ?? rules.payment_timeout_minutes,
      DEFAULTS.payment_timeout_minutes,
    ),
    minimum_stay: asNum(rules.minimum_stay, DEFAULTS.minimum_stay),
    maximum_stay:
      rules.maximum_stay == null || rules.maximum_stay === ''
        ? null
        : asNum(rules.maximum_stay, 0) || null,
    advance_notice_days: asNum(rules.advance_notice_days, DEFAULTS.advance_notice_days),
    allow_same_day_booking: asBool(
      rules.allow_same_day_booking ?? { enabled: DEFAULTS.allow_same_day_booking },
      DEFAULTS.allow_same_day_booking,
    ),
    booking_window_days:
      rules.booking_window_days == null || rules.booking_window_days === ''
        ? null
        : asNum(rules.booking_window_days, 0) || null,
    weekly_discount_pct: asNum(rules.weekly_discount_pct, DEFAULTS.weekly_discount_pct),
    monthly_discount_pct: asNum(rules.monthly_discount_pct, DEFAULTS.monthly_discount_pct),
    early_bird_days: asNum(rules.early_bird_days, DEFAULTS.early_bird_days),
    early_bird_pct: asNum(rules.early_bird_pct, DEFAULTS.early_bird_pct),
    last_minute_days: asNum(rules.last_minute_days, DEFAULTS.last_minute_days),
    last_minute_pct: asNum(rules.last_minute_pct, DEFAULTS.last_minute_pct),
    cancellation_policy_default: String(
      engine.cancellation_policy ?? rules.cancellation_policy ?? DEFAULTS.cancellation_policy_default,
    ),
  };
}

/** Statuses that exclusively hold nights for create/conflict checks. */
export async function getInventoryHoldStatuses(): Promise<string[]> {
  const settings = await getPlatformBookingSettings();
  const base = [
    ...INVENTORY_HOLD_STATUSES,
    BookingState.WaitingForPayment,
    BookingState.Confirmed,
    'confirmed', // legacy unpaid confirmed still holds until migrated
  ];
  if (settings.lock_pending_bookings) {
    return [...new Set([...PENDING_REQUEST_STATUSES, ...base])];
  }
  return [...new Set(base)];
}
