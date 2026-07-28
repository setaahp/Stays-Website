import {
  BookingState,
  STATE_LABELS_FA,
  isTerminalState,
  normalizeState,
} from './states.js';

export type TimelineStepKey =
  | 'request_submitted'
  | 'waiting_for_host'
  | 'approved'
  | 'payment_completed'
  | 'confirmed'
  | 'checked_in'
  | 'checked_out'
  | 'completed'
  | 'cancelled_by_guest'
  | 'cancelled_by_host'
  | 'declined_by_host'
  | 'expired_approval'
  | 'expired_payment'
  | 'refunded';

export type TimelineStepStatus = 'done' | 'current' | 'failed' | 'upcoming';

export type TimelineStep = {
  key: TimelineStepKey;
  label: string;
  status: TimelineStepStatus;
};

const LABELS: Record<TimelineStepKey, string> = {
  request_submitted: 'ثبت درخواست',
  waiting_for_host: 'در انتظار میزبان',
  approved: 'تأیید میزبان',
  payment_completed: 'پرداخت انجام شد',
  confirmed: 'رزرو قطعی',
  checked_in: 'ورود',
  checked_out: 'خروج',
  completed: 'تکمیل',
  cancelled_by_guest: 'لغو توسط مهمان',
  cancelled_by_host: 'لغو توسط میزبان',
  declined_by_host: 'رد توسط میزبان',
  expired_approval: 'انقضای مهلت تأیید',
  expired_payment: 'انقضای مهلت پرداخت',
  refunded: 'بازپرداخت',
};

const REQUEST_PATH: TimelineStepKey[] = [
  'request_submitted',
  'waiting_for_host',
  'approved',
  'payment_completed',
  'confirmed',
  'checked_in',
  'checked_out',
  'completed',
];

const INSTANT_PATH: TimelineStepKey[] = [
  'payment_completed',
  'confirmed',
  'checked_in',
  'checked_out',
  'completed',
];

function failedTerminalKey(state: BookingState): TimelineStepKey | null {
  switch (state) {
    case BookingState.CancelledByGuest:
      return 'cancelled_by_guest';
    case BookingState.CancelledByHost:
      return 'cancelled_by_host';
    case BookingState.DeclinedByHost:
      return 'declined_by_host';
    case BookingState.ExpiredApproval:
      return 'expired_approval';
    case BookingState.ExpiredPayment:
      return 'expired_payment';
    case BookingState.Refunded:
      return 'refunded';
    default:
      return null;
  }
}

/** How far along the happy path this state has progressed (last done index). */
function lastDoneIndex(state: BookingState, instant: boolean): number {
  if (instant) {
    switch (state) {
      case BookingState.Draft:
        return -1;
      case BookingState.WaitingForPayment:
        return -1; // payment current
      case BookingState.Confirmed:
        return INSTANT_PATH.indexOf('confirmed');
      case BookingState.CheckedIn:
        return INSTANT_PATH.indexOf('checked_in');
      case BookingState.CheckedOut:
        return INSTANT_PATH.indexOf('checked_out');
      case BookingState.Completed:
        return INSTANT_PATH.length - 1;
      default:
        return -1;
    }
  }

  switch (state) {
    case BookingState.Draft:
      return -1;
    case BookingState.RequestSubmitted:
      return REQUEST_PATH.indexOf('request_submitted');
    case BookingState.WaitingForHostApproval:
      return REQUEST_PATH.indexOf('waiting_for_host');
    case BookingState.WaitingForPayment:
      return REQUEST_PATH.indexOf('approved');
    case BookingState.Confirmed:
      return REQUEST_PATH.indexOf('confirmed');
    case BookingState.CheckedIn:
      return REQUEST_PATH.indexOf('checked_in');
    case BookingState.CheckedOut:
      return REQUEST_PATH.indexOf('checked_out');
    case BookingState.Completed:
      return REQUEST_PATH.length - 1;
    default:
      return -1;
  }
}

/**
 * Steps completed before a terminal failure (hide everything after the result).
 */
function prefixBeforeFailure(
  state: BookingState,
  failKey: TimelineStepKey,
  instant: boolean,
): TimelineStepKey[] {
  if (failKey === 'cancelled_by_guest' || failKey === 'cancelled_by_host') {
    return [];
  }
  if (instant) {
    if (failKey === 'expired_payment') {
      return [];
    }
    if (failKey === 'refunded') {
      return ['payment_completed', 'confirmed'];
    }
    return [];
  }

  switch (failKey) {
    case 'declined_by_host':
    case 'expired_approval':
      return ['request_submitted', 'waiting_for_host'];
    case 'expired_payment':
      return ['request_submitted', 'waiting_for_host', 'approved'];
    case 'refunded':
      return ['request_submitted', 'waiting_for_host', 'approved', 'payment_completed', 'confirmed'];
    default:
      return [];
  }
}

/**
 * Dynamic booking timeline from FSM state.
 * After a terminal failure: show journey prefix + result, hide remaining happy-path steps.
 */
export function buildTimeline(opts: {
  state: string;
  mode: 'instant_book' | 'request_to_book';
}): TimelineStep[] {
  const state = normalizeState(opts.state);
  const instant = opts.mode === 'instant_book';
  const path = instant ? INSTANT_PATH : REQUEST_PATH;
  const failKey = failedTerminalKey(state);

  if (failKey) {
    const prefix = prefixBeforeFailure(state, failKey, instant);
    return [
      ...prefix.map((key) => ({ key, label: LABELS[key], status: 'done' as const })),
      { key: failKey, label: LABELS[failKey], status: 'failed' },
    ];
  }

  if (state === BookingState.Completed) {
    return path.map((key) => ({ key, label: LABELS[key], status: 'done' as const }));
  }

  const doneIdx = lastDoneIndex(state, instant);
  const currentKey: TimelineStepKey | null =
    state === BookingState.WaitingForPayment
      ? 'payment_completed'
      : state === BookingState.Draft && instant
        ? 'payment_completed'
        : doneIdx >= 0 && !isTerminalState(state)
          ? path[doneIdx]!
          : path[0] ?? null;

  return path.map((key, i) => {
    let status: TimelineStepStatus = 'upcoming';
    if (state === BookingState.WaitingForPayment && key === 'payment_completed') {
      status = 'current';
    } else if (state === BookingState.WaitingForPayment && i <= path.indexOf('approved')) {
      status = 'done';
    } else if (doneIdx >= 0 && i < doneIdx) {
      status = 'done';
    } else if (doneIdx >= 0 && i === doneIdx && key === currentKey) {
      status = 'current';
    } else if (doneIdx >= 0 && i === doneIdx) {
      status = 'current';
    } else if (doneIdx < 0 && i === 0) {
      status = 'current';
    }
    return { key, label: LABELS[key], status };
  });
}

export function stateLabelFa(state: string): string {
  return STATE_LABELS_FA[normalizeState(state)] ?? state;
}
