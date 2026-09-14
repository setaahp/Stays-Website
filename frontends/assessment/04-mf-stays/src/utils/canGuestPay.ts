import { isOfferingGuestBookable } from '../config/launchScope';

/** Guest may pay only in WaitingForPayment (after host approval / instant book hold). */

const AWAITING_HOST = new Set([
  'pending',
  'pending_approval',
  'waiting_for_host_approval',
  'request_submitted',
  'draft',
]);

const PAYABLE = new Set(['waiting_for_payment']);

export function isAwaitingHostApproval(status: string): boolean {
  return AWAITING_HOST.has(status.toLowerCase());
}

/**
 * Payment is allowed only in FSM state WaitingForPayment.
 * Never infer from calendar colors. Instant-book create enters WaitingForPayment.
 */
export function canGuestPayBooking(b: {
  status: string;
  host_response_status?: string | null;
  booking_kind?: string | null;
  offering_type?: string | null;
  paid_at?: string | null;
}): boolean {
  const kind = b.booking_kind ?? b.offering_type ?? 'home';
  if (!isOfferingGuestBookable(kind)) return false;
  if (kind === 'experience') return false;
  if (b.paid_at) return false;
  const s = b.status.toLowerCase();
  if (isAwaitingHostApproval(s)) return false;
  if (PAYABLE.has(s)) return true;
  // Legacy: unpaid confirmed after host accept
  if (s === 'confirmed') {
    const hostResp = (b.host_response_status ?? 'accepted').toLowerCase();
    return hostResp === 'accepted';
  }
  return false;
}
