import type { BookingProcess } from '../api/client';

const STEP_LABELS: Record<string, string> = {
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
  // legacy
  submitted: 'درخواست ثبت شد',
  host_approval: 'در انتظار تأیید میزبان',
  payment: 'پرداخت',
  in_stay: 'در اقامت',
};

/** Map booking process step labels to Persian (FSM timeline keys). */
export function localizeBookingProcessSteps(
  process: BookingProcess | null | undefined,
): BookingProcess['steps'] {
  if (!process?.steps?.length) return [];
  return process.steps.map((s) => ({
    ...s,
    label: STEP_LABELS[s.step] ?? s.label,
  }));
}
