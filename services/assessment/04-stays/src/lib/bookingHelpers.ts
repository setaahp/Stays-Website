/**
 * Booking status helpers — thin facade over the bookingEngine FSM.
 * Prefer importing from ../bookingEngine for new code.
 */

import {
  ACTIVE_INVENTORY_STATES,
  BookingState,
  PENDING_APPROVAL_STATES,
  alwaysLocksInventory,
  isPendingApprovalState,
  isTerminalState,
  normalizeState,
} from '../bookingEngine/states.js';

/** @deprecated Use PENDING_APPROVAL_STATES + WaitingForPayment + Confirmed… */
export const ACTIVE_BOOKING_STATUSES = [
  ...PENDING_APPROVAL_STATES,
  BookingState.WaitingForPayment,
  BookingState.Confirmed,
  BookingState.CheckedIn,
  // legacy
  'pending',
  'pending_approval',
  'paid',
  'in_stay',
] as const;

/**
 * Statuses that exclusively hold calendar inventory (always).
 * Pending approval holds only when lock_pending_bookings is enabled
 * (see getInventoryHoldStatuses).
 */
export const INVENTORY_HOLD_STATUSES = [
  ...ACTIVE_INVENTORY_STATES,
  // legacy paid / in_stay / confirmed unpaid mapped at read time
  'paid',
  'in_stay',
] as const;

export const PENDING_REQUEST_STATUSES = [
  ...PENDING_APPROVAL_STATES,
  'pending',
  'pending_approval',
] as const;

export const BLOCKING_STATUSES = [...ACTIVE_BOOKING_STATUSES, BookingState.Completed, 'completed'] as const;

export type HostResponseStatus = 'pending' | 'accepted' | 'rejected';

export function isAwaitingHostApproval(status: string): boolean {
  return isPendingApprovalState(status);
}

export function isBookingTerminal(status: string): boolean {
  return isTerminalState(status);
}

export function locksInventoryAlways(status: string): boolean {
  return alwaysLocksInventory(status);
}

export function canonicalBookingState(status: string) {
  return normalizeState(status);
}

export function nightsBetween(checkIn: string, checkOut: string): number {
  const a = new Date(checkIn);
  const b = new Date(checkOut);
  return Math.round((b.getTime() - a.getTime()) / (1000 * 60 * 60 * 24));
}

/** Lead days before check-in for the policy cutoff (deadline = check_in − N). */
export const CANCELLATION_LEAD_DAYS: Record<string, number> = {
  flexible: 1,
  moderate: 5,
  strict: 7,
};

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

/**
 * Normalize pg DATE / ISO / YYYY-MM-DD to a calendar YYYY-MM-DD.
 * Never use String(date).slice(0, 10) — that yields "Mon Aug 10" for Date objects.
 */
export function asIsoDate(value: string | Date): string {
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return '';
    // node-pg DATE → JS Date at UTC midnight for that calendar day
    return `${value.getUTCFullYear()}-${pad2(value.getUTCMonth() + 1)}-${pad2(value.getUTCDate())}`;
  }
  const s = String(value).trim();
  const m = s.match(/^(\d{4}-\d{2}-\d{2})/);
  if (m) return m[1];
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`;
}

/** Calendar-day arithmetic in UTC — avoids local/toISOString day shifts. */
export function addCalendarDays(isoDate: string, days: number): string {
  const base = asIsoDate(isoDate);
  const [y, m, d] = base.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() + days);
  return `${dt.getUTCFullYear()}-${pad2(dt.getUTCMonth() + 1)}-${pad2(dt.getUTCDate())}`;
}

function todayLocalIso(now = new Date()): string {
  return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
}

function policyLeadDays(policy: string): number {
  const p = (policy || 'moderate').toLowerCase();
  return CANCELLATION_LEAD_DAYS[p] ?? CANCELLATION_LEAD_DAYS.moderate;
}

/**
 * Cancellation cutoff for THIS booking: check_in − policy lead days.
 * Inclusive last day the higher refund tier still applies.
 */
export function cancellationDeadlineDate(
  policy: string,
  checkIn: string | Date,
): string | null {
  const ci = asIsoDate(checkIn);
  if (!ci) return null;
  return addCalendarDays(ci, -policyLeadDays(policy));
}

export type CancelTierNow = 'full' | 'partial' | 'none';

/** Refund percent (0 / 50 / 100) if cancelled at `now` — same rules as calcRefundAmount. */
export function calcRefundPercent(
  policy: string,
  checkIn: string | Date,
  now = new Date(),
): number {
  return calcRefundAmount(policy, 100, checkIn, now);
}

/** Current refund tier if cancelled at `now`. */
export function cancelTierIfCancelledNow(
  policy: string,
  checkIn: string | Date,
  now = new Date(),
): CancelTierNow {
  const pct = calcRefundPercent(policy, checkIn, now);
  if (pct >= 100) return 'full';
  if (pct > 0) return 'partial';
  return 'none';
}

/**
 * Refund by comparing cancellation day vs check_in against policy thresholds.
 * flexible: 100% on/before deadline, else 0%
 * moderate: 100% on/before deadline, 50% after until check-in, 0% on/after check-in
 * strict: 50% on/before deadline, else 0%
 */
export function calcRefundAmount(
  policy: string,
  totalPrice: number,
  checkIn: string | Date,
  now = new Date(),
): number {
  const checkInIso = asIsoDate(checkIn);
  const total = Number(totalPrice) || 0;
  if (!checkInIso || total <= 0) return 0;

  const today = todayLocalIso(now);
  if (today >= checkInIso) return 0;

  const deadline = cancellationDeadlineDate(policy, checkInIso);
  if (!deadline) return 0;

  const p = (policy || 'moderate').toLowerCase();
  if (p === 'flexible') {
    return today <= deadline ? total : 0;
  }
  if (p === 'strict') {
    return today <= deadline ? Math.round(total * 0.5) : 0;
  }
  // moderate
  if (today <= deadline) return total;
  return Math.round(total * 0.5);
}

/**
 * Free/full-refund cutoff date — only when that day is still today or later.
 * If deadline < today, free cancel is already closed for this trip; return null
 * so UI never advertises a past "free until" date.
 */
export function freeCancellationBeforeDate(
  policy: string,
  checkIn: string | Date,
  now = new Date(),
): string | null {
  const p = (policy || 'moderate').toLowerCase();
  if (p === 'strict') return null;
  const deadline = cancellationDeadlineDate(policy, checkIn);
  if (!deadline) return null;
  if (deadline < todayLocalIso(now)) return null;
  return deadline;
}

/** Trailing N-day average nightly rate from base price + overrides. */
export function trailingAvgNightly(
  basePrice: number,
  overrides: Record<string, number>,
  days = 60,
  fromDate = new Date(),
): number {
  let sum = 0;
  for (let i = 0; i < days; i++) {
    const d = new Date(fromDate);
    d.setDate(d.getDate() + i);
    const iso = d.toISOString().slice(0, 10);
    const nightly = overrides[iso] != null && Number(overrides[iso]) > 0 ? Number(overrides[iso]) : basePrice;
    sum += nightly;
  }
  return days > 0 ? sum / days : basePrice;
}

export function moderateMessage(body: string, bookingConfirmed: boolean): {
  ok: boolean;
  body: string;
  blockedReason?: string;
} {
  if (bookingConfirmed) return { ok: true, body };
  const patterns = [
    { re: /\b09\d{9}\b/, reason: 'phone number' },
    { re: /\b[\w.-]+@[\w.-]+\.\w+\b/i, reason: 'email address' },
    { re: /\b(?:street|st\.|avenue|ave\.|address|آدرس)\b/i, reason: 'street address' },
  ];
  for (const { re, reason } of patterns) {
    if (re.test(body)) {
      return { ok: false, body, blockedReason: `Contact info blocked before booking: ${reason}` };
    }
  }
  return { ok: true, body };
}
