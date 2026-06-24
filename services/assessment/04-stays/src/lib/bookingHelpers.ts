/** Booking statuses aligned with flow_orchestrator stays.booking.lifecycle.v1 */
export const ACTIVE_BOOKING_STATUSES = [
  'pending',
  'pending_approval',
  'confirmed',
  'paid',
  'in_stay',
] as const;

export const BLOCKING_STATUSES = [...ACTIVE_BOOKING_STATUSES, 'completed'] as const;

export type HostResponseStatus = 'pending' | 'accepted' | 'rejected';

export function isAwaitingHostApproval(status: string): boolean {
  const s = status.toLowerCase();
  return s === 'pending' || s === 'pending_approval';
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
  const daysUntil = (new Date(checkIn).getTime() - now.getTime()) / (1000 * 60 * 60 * 24);
  const p = policy || 'moderate';
  if (p === 'flexible') {
    return daysUntil >= 1 ? totalPrice : 0;
  }
  if (p === 'strict') {
    return daysUntil >= 14 ? Math.round(totalPrice * 0.5) : 0;
  }
  // moderate
  return daysUntil >= 5 ? Math.round(totalPrice * 0.5) : 0;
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
