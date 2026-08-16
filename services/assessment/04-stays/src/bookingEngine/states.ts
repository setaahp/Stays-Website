/**
 * Booking finite-state machine — canonical states only.
 * Stored in stays.bookings.status (VARCHAR).
 */

export const BookingState = {
  Draft: 'draft',
  RequestSubmitted: 'request_submitted',
  WaitingForHostApproval: 'waiting_for_host_approval',
  WaitingForPayment: 'waiting_for_payment',
  Confirmed: 'confirmed',
  CheckedIn: 'checked_in',
  CheckedOut: 'checked_out',
  Completed: 'completed',
  CancelledByGuest: 'cancelled_by_guest',
  CancelledByHost: 'cancelled_by_host',
  DeclinedByHost: 'declined_by_host',
  ExpiredApproval: 'expired_approval',
  ExpiredPayment: 'expired_payment',
  Refunded: 'refunded',
} as const;

export type BookingState = (typeof BookingState)[keyof typeof BookingState];

export const TERMINAL_STATES: readonly BookingState[] = [
  BookingState.Completed,
  BookingState.CancelledByGuest,
  BookingState.CancelledByHost,
  BookingState.DeclinedByHost,
  BookingState.ExpiredApproval,
  BookingState.ExpiredPayment,
  BookingState.Refunded,
] as const;

export const ACTIVE_INVENTORY_STATES: readonly BookingState[] = [
  BookingState.WaitingForPayment,
  BookingState.Confirmed,
  BookingState.CheckedIn,
  BookingState.CheckedOut,
] as const;

/** Pending approval may lock inventory when platform.lock_pending_bookings is on. */
export const PENDING_APPROVAL_STATES: readonly BookingState[] = [
  BookingState.RequestSubmitted,
  BookingState.WaitingForHostApproval,
] as const;

export function isTerminalState(state: string): boolean {
  return (TERMINAL_STATES as readonly string[]).includes(normalizeState(state));
}

export function isPendingApprovalState(state: string): boolean {
  return (PENDING_APPROVAL_STATES as readonly string[]).includes(normalizeState(state));
}

export function alwaysLocksInventory(state: string): boolean {
  return (ACTIVE_INVENTORY_STATES as readonly string[]).includes(normalizeState(state));
}

/** Canonical FSM only — unknown values fall back to waiting_for_host_approval. */
export function normalizeState(raw: string): BookingState {
  const s = String(raw ?? '').toLowerCase().trim();
  const allowed = Object.values(BookingState) as string[];
  if (allowed.includes(s)) return s as BookingState;
  return BookingState.WaitingForHostApproval;
}

export function normalizeStateWithFlags(
  raw: string,
  flags?: { paidAt?: string | null },
): BookingState {
  const base = normalizeState(raw);
  // Unpaid confirmed should not occur after migration; if paidAt missing keep waiting_for_payment
  if (base === BookingState.Confirmed && flags && !flags.paidAt) {
    return BookingState.WaitingForPayment;
  }
  return base;
}

export type BookingMode = 'instant_book' | 'request_to_book';

export const STATE_LABELS_FA: Record<BookingState, string> = {
  draft: 'پیش‌نویس',
  request_submitted: 'ثبت درخواست',
  waiting_for_host_approval: 'در انتظار تأیید میزبان',
  waiting_for_payment: 'در انتظار پرداخت',
  confirmed: 'تأیید شده',
  checked_in: 'ورود',
  checked_out: 'خروج',
  completed: 'تکمیل شده',
  cancelled_by_guest: 'لغو توسط مهمان',
  cancelled_by_host: 'لغو توسط میزبان',
  declined_by_host: 'رد توسط میزبان',
  expired_approval: 'منقضی (تأیید)',
  expired_payment: 'منقضی (پرداخت)',
  refunded: 'بازپرداخت شده',
};

export type BookingEvent =
  | 'SUBMIT_REQUEST'
  | 'HOST_APPROVE'
  | 'HOST_DECLINE'
  | 'GUEST_PAY'
  | 'INSTANT_PAY'
  | 'CANCEL_BY_GUEST'
  | 'CANCEL_BY_HOST'
  | 'EXPIRE_APPROVAL'
  | 'EXPIRE_PAYMENT'
  | 'CHECK_IN'
  | 'CHECK_OUT'
  | 'COMPLETE'
  | 'REFUND';
