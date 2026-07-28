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

export function calcRefundAmount(
  policy: string,
  totalPrice: number,
  checkIn: string,
  now = new Date(),
): number {
  const checkInMs = new Date(`${String(checkIn).slice(0, 10)}T12:00:00`).getTime();
  const hoursUntil = (checkInMs - now.getTime()) / (1000 * 60 * 60);
  const daysUntil = hoursUntil / 24;
  const p = (policy || 'moderate').toLowerCase();
  const total = Number(totalPrice) || 0;

  if (p === 'flexible') {
    // 100% if more than 24h before check-in, else 0%
    return hoursUntil > 24 ? total : 0;
  }
  if (p === 'strict') {
    // 50% if more than 7 days before, else 0%
    return daysUntil > 7 ? Math.round(total * 0.5) : 0;
  }
  // Moderate: 100% if >5 days, 50% within 5 days (before check-in), 0% after check-in
  if (daysUntil > 5) return total;
  if (daysUntil > 0) return Math.round(total * 0.5);
  return 0;
}

/** Last calendar day (inclusive) for free / full-refund cancellation per policy. */
export function freeCancellationBeforeDate(policy: string, checkIn: string): string | null {
  const p = (policy || 'moderate').toLowerCase();
  const ci = new Date(`${checkIn}T12:00:00`);
  if (Number.isNaN(ci.getTime())) return null;
  if (p === 'flexible') {
    ci.setDate(ci.getDate() - 1);
    return ci.toISOString().slice(0, 10);
  }
  if (p === 'moderate') {
    ci.setDate(ci.getDate() - 5);
    return ci.toISOString().slice(0, 10);
  }
  return null;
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
