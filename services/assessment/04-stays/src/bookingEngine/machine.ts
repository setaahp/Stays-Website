import {
  BookingState,
  isTerminalState,
  normalizeStateWithFlags,
  type BookingEvent,
  type BookingMode,
} from './states.js';
import { canGuestPay, canHostDecide, transition, type TransitionResult } from './transitions.js';
import { lockDecision } from './locks.js';
import { buildTimeline } from './timeline.js';
import {
  DEFAULT_ENGINE_SETTINGS,
  approvalDeadlineFrom,
  paymentDeadlineFrom,
  type BookingEngineSettings,
} from './settings.js';

export type BookingRecord = {
  id: number;
  status: string;
  host_response_status?: string | null;
  paid_at?: string | null;
  instant_book?: boolean | null;
  booking_mode?: string | null;
  approval_deadline?: string | null;
  payment_deadline?: string | null;
  check_in: string;
  check_out: string;
  total_price?: number;
  refund_amount?: number;
};

export type ApplyEventInput = {
  booking: BookingRecord;
  event: BookingEvent;
  actor: 'guest' | 'host' | 'system' | 'admin';
  settings?: Partial<BookingEngineSettings>;
};

export type ApplyEventSuccess = {
  ok: true;
  from: BookingState;
  to: BookingState;
  unlockDates: boolean;
  applyRefundPolicy: boolean;
  patch: Record<string, unknown>;
  timelineMode: BookingMode;
};

export type ApplyEventFailure = {
  ok: false;
  error: string;
  code: string;
};

export type ApplyEventResult = ApplyEventSuccess | ApplyEventFailure;

export function resolveMode(booking: BookingRecord, settings?: Partial<BookingEngineSettings>): BookingMode {
  if (booking.booking_mode === 'instant_book' || booking.instant_book === true) {
    return 'instant_book';
  }
  if (booking.booking_mode === 'request_to_book') return 'request_to_book';
  if (settings?.bookingMode) return settings.bookingMode;
  return booking.instant_book === false ? 'request_to_book' : DEFAULT_ENGINE_SETTINGS.bookingMode;
}

export function currentState(booking: BookingRecord): BookingState {
  return normalizeStateWithFlags(booking.status, {
    hostResponse: booking.host_response_status,
    paidAt: booking.paid_at,
  });
}

/**
 * Pure FSM apply — validates transition and returns DB patch + side-effect flags.
 * Persistence and notifications are the caller's responsibility.
 */
export function applyBookingEvent(input: ApplyEventInput): ApplyEventResult {
  const settings = { ...DEFAULT_ENGINE_SETTINGS, ...input.settings };
  const mode = resolveMode(input.booking, settings);
  const from = currentState(input.booking);

  if (isTerminalState(from) && input.actor !== 'admin') {
    return {
      ok: false,
      error: 'این رزرو در وضعیت نهایی است و فقط ادمین می‌تواند آن را تغییر دهد.',
      code: 'TERMINAL_STATE',
    };
  }

  const hasPaid = Boolean(input.booking.paid_at) || from === BookingState.Confirmed
    || from === BookingState.CheckedIn || from === BookingState.CheckedOut;

  const result: TransitionResult = transition(from, input.event, {
    mode,
    hasPaid,
    actor: input.actor,
  });

  if (!result.ok) {
    return { ok: false, error: result.error, code: result.code };
  }

  const patch: Record<string, unknown> = {
    status: result.next,
  };

  // Keep host_response_status in sync for legacy readers
  if (input.event === 'HOST_APPROVE') {
    patch.host_response_status = 'accepted';
    patch.payment_deadline = paymentDeadlineFrom(
      new Date(),
      settings.paymentTimeoutMinutes,
    ).toISOString();
    patch.approval_deadline = null;
  }
  if (input.event === 'HOST_DECLINE') {
    patch.host_response_status = 'rejected';
    patch.approval_deadline = null;
    patch.payment_deadline = null;
  }
  if (input.event === 'SUBMIT_REQUEST') {
    patch.host_response_status = 'pending';
    patch.approval_deadline = approvalDeadlineFrom(
      new Date(),
      settings.approvalTimeoutHours,
    ).toISOString();
  }
  if (input.event === 'GUEST_PAY' || input.event === 'INSTANT_PAY') {
    patch.paid_at = new Date().toISOString();
    patch.payment_deadline = null;
    patch.host_response_status = 'accepted';
  }
  if (
    input.event === 'CANCEL_BY_GUEST' ||
    input.event === 'CANCEL_BY_HOST' ||
    input.event === 'EXPIRE_APPROVAL' ||
    input.event === 'EXPIRE_PAYMENT'
  ) {
    patch.approval_deadline = null;
    patch.payment_deadline = null;
  }
  if (input.event === 'CANCEL_BY_GUEST') patch.cancelled_by = 'guest';
  if (input.event === 'CANCEL_BY_HOST') patch.cancelled_by = 'host';

  return {
    ok: true,
    from,
    to: result.next,
    unlockDates: result.unlockDates,
    applyRefundPolicy: result.applyRefundPolicy,
    patch,
    timelineMode: mode,
  };
}

export function bookingTimeline(booking: BookingRecord, settings?: Partial<BookingEngineSettings>) {
  return buildTimeline({
    state: currentState(booking),
    mode: resolveMode(booking, settings),
  });
}

export function bookingLock(booking: BookingRecord, lockPendingBookings: boolean) {
  return lockDecision(currentState(booking), lockPendingBookings);
}

export { canGuestPay, canHostDecide, isTerminalState, BookingState };
export type { BookingEvent };
