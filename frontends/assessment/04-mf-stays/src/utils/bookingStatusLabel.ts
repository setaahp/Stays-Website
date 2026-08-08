type StatusDict = Record<string, string>;

export function bookingStatusLabel(status: string, dict?: StatusDict): string {
  if (dict?.[status]) return dict[status];
  const fallback: StatusDict = {
    draft: 'پیش‌نویس',
    request_submitted: 'درخواست ثبت شد',
    waiting_for_host_approval: 'در انتظار تأیید میزبان',
    waiting_for_payment: 'در انتظار پرداخت',
    confirmed: 'تأیید و قطعی',
    checked_in: 'ورود انجام شد',
    checked_out: 'خروج انجام شد',
    completed: 'تکمیل شد',
    cancelled_by_guest: 'لغو توسط مهمان',
    cancelled_by_host: 'لغو توسط میزبان',
    declined_by_host: 'رد توسط میزبان',
    expired_approval: 'انقضای مهلت تأیید',
    expired_payment: 'انقضای مهلت پرداخت',
    refunded: 'بازپرداخت شد',
  };
  return fallback[status] ?? status;
}

export function bookingStatusTone(
  status: string,
): 'pending' | 'ok' | 'bad' | 'neutral' | 'payment' {
  const s = status.toLowerCase();
  if (s === 'waiting_for_host_approval' || s === 'request_submitted' || s === 'draft') {
    return 'pending';
  }
  if (s === 'waiting_for_payment') return 'payment';
  if (['confirmed', 'checked_in', 'checked_out', 'completed'].includes(s)) {
    return 'ok';
  }
  if (
    [
      'declined_by_host',
      'cancelled_by_guest',
      'cancelled_by_host',
      'expired_approval',
      'expired_payment',
      'refunded',
    ].includes(s)
  ) {
    return 'bad';
  }
  return 'neutral';
}

export function isPendingHostDecision(status: string): boolean {
  return ['waiting_for_host_approval', 'request_submitted'].includes(status.toLowerCase());
}

export function isCancellableStatus(status: string): boolean {
  return [
    'waiting_for_host_approval',
    'request_submitted',
    'waiting_for_payment',
    'confirmed',
    'checked_in',
  ].includes(status.toLowerCase());
}

export function isTerminalBookingStatus(status: string): boolean {
  return [
    'completed',
    'cancelled_by_guest',
    'cancelled_by_host',
    'declined_by_host',
    'expired_approval',
    'expired_payment',
    'refunded',
  ].includes(status.toLowerCase());
}

export function canCheckOutBooking(status: string): boolean {
  return status.toLowerCase() === 'checked_in';
}

/** True once local calendar date is on/after checkout day (YYYY-MM-DD). */
export function checkoutDatePassed(checkOut: string | null | undefined): boolean {
  if (!checkOut) return false;
  return String(checkOut).slice(0, 10) <= new Date().toISOString().slice(0, 10);
}

/**
 * Reviews open once the stay is auto-completed (after check-out datetime).
 */
export function canLeaveReview(
  status: string,
  bookingKind?: string | null,
  _checkOut?: string | null,
): boolean {
  if (bookingKind === 'service') return false;
  return status.toLowerCase() === 'completed';
}

export function isDecidedHostStatus(status: string): boolean {
  return [
    'waiting_for_payment',
    'confirmed',
    'checked_in',
    'checked_out',
    'completed',
    'declined_by_host',
    'cancelled_by_guest',
    'cancelled_by_host',
    'expired_approval',
    'expired_payment',
    'refunded',
  ].includes(status.toLowerCase());
}
