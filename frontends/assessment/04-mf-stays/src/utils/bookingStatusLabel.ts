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
    // legacy
    pending: 'در انتظار',
    pending_approval: 'در انتظار تأیید',
    paid: 'پرداخت‌شده',
    rejected: 'رد شده',
    cancelled: 'لغو شده',
    in_stay: 'در اقامت',
  };
  return fallback[status] ?? status;
}

export function bookingStatusTone(
  status: string,
): 'pending' | 'ok' | 'bad' | 'neutral' | 'payment' {
  const s = status.toLowerCase();
  if (
    s === 'pending' ||
    s === 'pending_approval' ||
    s === 'waiting_for_host_approval' ||
    s === 'request_submitted'
  ) {
    return 'pending';
  }
  if (s === 'waiting_for_payment') return 'payment';
  if (['confirmed', 'paid', 'in_stay', 'checked_in', 'checked_out', 'completed'].includes(s)) {
    return 'ok';
  }
  if (
    [
      'rejected',
      'declined_by_host',
      'cancelled',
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
  return [
    'pending',
    'pending_approval',
    'waiting_for_host_approval',
    'request_submitted',
  ].includes(status.toLowerCase());
}

export function isCancellableStatus(status: string): boolean {
  return [
    'pending',
    'pending_approval',
    'waiting_for_host_approval',
    'request_submitted',
    'waiting_for_payment',
    'confirmed',
    'paid',
    'checked_in',
  ].includes(status.toLowerCase());
}

export function isTerminalBookingStatus(status: string): boolean {
  return [
    'completed',
    'cancelled',
    'cancelled_by_guest',
    'cancelled_by_host',
    'rejected',
    'declined_by_host',
    'expired_approval',
    'expired_payment',
    'refunded',
  ].includes(status.toLowerCase());
}

/** Paid + reserved — guest/host may check in. */
export function canCheckInBooking(status: string): boolean {
  const s = status.toLowerCase();
  return s === 'confirmed' || s === 'paid';
}

export function canCheckOutBooking(status: string): boolean {
  const s = status.toLowerCase();
  return s === 'checked_in' || s === 'in_stay';
}

export function canCompleteStay(status: string): boolean {
  return status.toLowerCase() === 'checked_out';
}

/** Reviews only after the stay is fully completed (booking is otherwise read-only). */
export function canLeaveReview(status: string, bookingKind?: string | null): boolean {
  if (bookingKind === 'service') return false;
  return status.toLowerCase() === 'completed';
}

export function isDecidedHostStatus(status: string): boolean {
  return [
    'waiting_for_payment',
    'confirmed',
    'paid',
    'checked_in',
    'checked_out',
    'completed',
    'rejected',
    'declined_by_host',
    'cancelled',
    'cancelled_by_guest',
    'cancelled_by_host',
    'expired_approval',
    'expired_payment',
    'refunded',
  ].includes(status.toLowerCase());
}
