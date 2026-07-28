/**
 * Booking finite-state machine — canonical states.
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

/** Map legacy statuses → FSM states (read-path compatibility). */
export function normalizeState(raw: string): BookingState {
  const s = String(raw ?? '').toLowerCase().trim();
  switch (s) {
    case 'draft':
      return BookingState.Draft;
    case 'request_submitted':
      return BookingState.RequestSubmitted;
    case 'waiting_for_host_approval':
    case 'pending':
    case 'pending_approval':
      return BookingState.WaitingForHostApproval;
    case 'waiting_for_payment':
      return BookingState.WaitingForPayment;
    case 'confirmed':
      // Legacy: "confirmed" meant host-accepted unpaid OR paid+reserved.
      // Callers that need precision should pass payment flags; default Confirmed.
      return BookingState.Confirmed;
    case 'paid':
      return BookingState.Confirmed;
    case 'checked_in':
    case 'in_stay':
      return BookingState.CheckedIn;
    case 'checked_out':
      return BookingState.CheckedOut;
    case 'completed':
      return BookingState.Completed;
    case 'cancelled_by_guest':
      return BookingState.CancelledByGuest;
    case 'cancelled_by_host':
      return BookingState.CancelledByHost;
    case 'cancelled':
      return BookingState.CancelledByGuest;
    case 'declined_by_host':
    case 'rejected':
      return BookingState.DeclinedByHost;
    case 'expired_approval':
      return BookingState.ExpiredApproval;
    case 'expired_payment':
      return BookingState.ExpiredPayment;
    case 'refunded':
      return BookingState.Refunded;
    default:
      return BookingState.WaitingForHostApproval;
  }
}

/** Legacy "confirmed" that was unpaid (host accepted) → WaitingForPayment. */
export function normalizeStateWithFlags(
  raw: string,
  flags?: { hostResponse?: string | null; paidAt?: string | null },
): BookingState {
  const s = String(raw ?? '').toLowerCase();
  if (s === 'confirmed' && flags?.hostResponse === 'accepted' && !flags.paidAt) {
    return BookingState.WaitingForPayment;
  }
  if (s === 'paid') return BookingState.Confirmed;
  return normalizeState(raw);
}

export type BookingMode = 'instant_book' | 'request_to_book';

export type BookingEvent =
  | 'SUBMIT_REQUEST'
  | 'INSTANT_PAY'
  | 'HOST_APPROVE'
  | 'HOST_DECLINE'
  | 'GUEST_PAY'
  | 'CHECK_IN'
  | 'CHECK_OUT'
  | 'COMPLETE'
  | 'CANCEL_BY_GUEST'
  | 'CANCEL_BY_HOST'
  | 'EXPIRE_APPROVAL'
  | 'EXPIRE_PAYMENT'
  | 'REFUND';

export const STATE_LABELS_FA: Record<BookingState, string> = {
  [BookingState.Draft]: 'پیش‌نویس',
  [BookingState.RequestSubmitted]: 'درخواست ثبت شد',
  [BookingState.WaitingForHostApproval]: 'در انتظار تأیید میزبان',
  [BookingState.WaitingForPayment]: 'در انتظار پرداخت',
  [BookingState.Confirmed]: 'تأیید و قطعی',
  [BookingState.CheckedIn]: 'ورود انجام شد',
  [BookingState.CheckedOut]: 'خروج انجام شد',
  [BookingState.Completed]: 'تکمیل شد',
  [BookingState.CancelledByGuest]: 'لغو توسط مهمان',
  [BookingState.CancelledByHost]: 'لغو توسط میزبان',
  [BookingState.DeclinedByHost]: 'رد توسط میزبان',
  [BookingState.ExpiredApproval]: 'انقضای مهلت تأیید',
  [BookingState.ExpiredPayment]: 'انقضای مهلت پرداخت',
  [BookingState.Refunded]: 'بازپرداخت شد',
};
