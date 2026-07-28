import {
  BookingState,
  alwaysLocksInventory,
  isPendingApprovalState,
  normalizeState,
} from './states.js';

/**
 * Night occupancy: checkIn <= night < checkOut.
 * Checkout day is never occupied / never blocked.
 */
export function occupiedNights(checkIn: string, checkOut: string): string[] {
  const nights: string[] = [];
  const cur = new Date(`${checkIn}T12:00:00Z`);
  const end = new Date(`${checkOut}T12:00:00Z`);
  while (cur < end) {
    nights.push(cur.toISOString().slice(0, 10));
    cur.setUTCDate(cur.getUTCDate() + 1);
  }
  return nights;
}

export type CalendarColor = 'none' | 'pending_approval' | 'waiting_payment' | 'confirmed';

export type LockDecision = {
  locksInventory: boolean;
  calendarColor: CalendarColor;
};

/**
 * Date locking + calendar color from FSM state only.
 * Never from payment status or inferred UI heuristics.
 */
export function lockDecision(
  stateRaw: string,
  lockPendingBookings: boolean,
): LockDecision {
  const state = normalizeState(stateRaw);

  if (state === BookingState.WaitingForPayment) {
    return { locksInventory: true, calendarColor: 'waiting_payment' };
  }

  if (alwaysLocksInventory(state)) {
    return { locksInventory: true, calendarColor: 'confirmed' };
  }

  if (isPendingApprovalState(state)) {
    return {
      locksInventory: lockPendingBookings,
      calendarColor: 'pending_approval',
    };
  }

  return { locksInventory: false, calendarColor: 'none' };
}

/** Statuses returned to calendar (including non-locking pending for yellow). */
export function inventoryRelevantStates(): string[] {
  return [
    BookingState.WaitingForHostApproval,
    BookingState.RequestSubmitted,
    BookingState.WaitingForPayment,
    BookingState.Confirmed,
    BookingState.CheckedIn,
    BookingState.CheckedOut,
    // legacy
    'pending',
    'pending_approval',
    'paid',
    'in_stay',
  ];
}

export function calendarStatusFromState(
  stateRaw: string,
): 'confirmed' | 'pending' | 'waiting_payment' | 'cancelled' {
  const d = lockDecision(stateRaw, false);
  if (d.calendarColor === 'confirmed') return 'confirmed';
  if (d.calendarColor === 'waiting_payment') return 'waiting_payment';
  if (d.calendarColor === 'pending_approval') return 'pending';
  return 'cancelled';
}
