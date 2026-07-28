import {
  BookingState,
  isTerminalState,
  type BookingEvent,
  type BookingMode,
} from './states.js';

export type TransitionContext = {
  mode: BookingMode;
  /** True when guest has successfully paid (for cancel→refund path). */
  hasPaid: boolean;
  actor: 'guest' | 'host' | 'system' | 'admin';
};

export type TransitionResult =
  | { ok: true; next: BookingState; unlockDates: boolean; applyRefundPolicy: boolean }
  | { ok: false; error: string; code: string };

/**
 * Validated FSM transitions. Impossible transitions are rejected.
 * Never infer state from payment or calendar — only from current state + event.
 */
export function transition(
  current: BookingState,
  event: BookingEvent,
  ctx: TransitionContext,
): TransitionResult {
  if (isTerminalState(current) && ctx.actor !== 'admin') {
    return {
      ok: false,
      error: 'این رزرو در وضعیت نهایی است و قابل تغییر نیست.',
      code: 'TERMINAL_STATE',
    };
  }

  const fail = (error: string, code = 'INVALID_TRANSITION'): TransitionResult => ({
    ok: false,
    error,
    code,
  });

  const ok = (
    next: BookingState,
    opts?: { unlockDates?: boolean; applyRefundPolicy?: boolean },
  ): TransitionResult => ({
    ok: true,
    next,
    unlockDates: opts?.unlockDates ?? false,
    applyRefundPolicy: opts?.applyRefundPolicy ?? false,
  });

  switch (event) {
    case 'SUBMIT_REQUEST': {
      if (current !== BookingState.Draft) return fail('فقط از پیش‌نویس می‌توان درخواست ثبت کرد.');
      if (ctx.mode !== 'request_to_book') return fail('این آگهی حالت درخواست تأیید دارد.');
      return ok(BookingState.WaitingForHostApproval);
    }

    case 'INSTANT_PAY': {
      if (current === BookingState.Draft && ctx.mode === 'instant_book') {
        return ok(BookingState.Confirmed);
      }
      if (current === BookingState.WaitingForPayment) {
        return ok(BookingState.Confirmed);
      }
      return fail('پرداخت فوری در این وضعیت مجاز نیست.');
    }

    case 'HOST_APPROVE': {
      if (current !== BookingState.WaitingForHostApproval && current !== BookingState.RequestSubmitted) {
        return fail('فقط درخواست‌های در انتظار تأیید قابل پذیرش هستند.');
      }
      if (ctx.actor !== 'host' && ctx.actor !== 'admin') {
        return fail('فقط میزبان می‌تواند تأیید کند.', 'FORBIDDEN');
      }
      return ok(BookingState.WaitingForPayment);
    }

    case 'HOST_DECLINE': {
      if (current !== BookingState.WaitingForHostApproval && current !== BookingState.RequestSubmitted) {
        return fail('فقط درخواست‌های در انتظار تأیید قابل رد هستند.');
      }
      if (ctx.actor !== 'host' && ctx.actor !== 'admin' && ctx.actor !== 'system') {
        return fail('فقط میزبان می‌تواند رد کند.', 'FORBIDDEN');
      }
      return ok(BookingState.DeclinedByHost, { unlockDates: true });
    }

    case 'GUEST_PAY': {
      if (current !== BookingState.WaitingForPayment) {
        if (ctx.mode === 'instant_book' && current === BookingState.Draft) {
          return ok(BookingState.Confirmed);
        }
        return fail(
          'پرداخت فقط پس از تأیید میزبان و در وضعیت «در انتظار پرداخت» مجاز است.',
          'PAYMENT_NOT_ALLOWED',
        );
      }
      return ok(BookingState.Confirmed);
    }

    case 'CHECK_IN': {
      if (current !== BookingState.Confirmed) {
        return fail('ورود فقط برای رزروهای تأییدشده مجاز است.');
      }
      return ok(BookingState.CheckedIn);
    }

    case 'CHECK_OUT': {
      if (current !== BookingState.CheckedIn) {
        return fail('خروج فقط پس از ورود مجاز است.');
      }
      return ok(BookingState.CheckedOut);
    }

    case 'COMPLETE': {
      if (current !== BookingState.CheckedOut && current !== BookingState.CheckedIn) {
        return fail('تکمیل فقط پس از خروج (یا پایان اقامت) مجاز است.');
      }
      return ok(BookingState.Completed);
    }

    case 'CANCEL_BY_GUEST': {
      if (ctx.actor !== 'guest' && ctx.actor !== 'admin') {
        return fail('فقط مهمان می‌تواند این لغو را انجام دهد.', 'FORBIDDEN');
      }
      if (
        current === BookingState.WaitingForHostApproval ||
        current === BookingState.RequestSubmitted ||
        current === BookingState.Draft
      ) {
        return ok(BookingState.CancelledByGuest, { unlockDates: true });
      }
      if (current === BookingState.WaitingForPayment) {
        return ok(BookingState.CancelledByGuest, { unlockDates: true });
      }
      if (
        current === BookingState.Confirmed ||
        current === BookingState.CheckedIn
      ) {
        return ok(BookingState.CancelledByGuest, {
          unlockDates: true,
          applyRefundPolicy: ctx.hasPaid,
        });
      }
      return fail('لغو توسط مهمان در این وضعیت مجاز نیست.');
    }

    case 'CANCEL_BY_HOST': {
      if (ctx.actor !== 'host' && ctx.actor !== 'admin') {
        return fail('فقط میزبان می‌تواند این لغو را انجام دهد.', 'FORBIDDEN');
      }
      if (
        current === BookingState.WaitingForHostApproval ||
        current === BookingState.RequestSubmitted
      ) {
        // Prefer decline for pre-approval; allow cancel as decline alias
        return ok(BookingState.DeclinedByHost, { unlockDates: true });
      }
      if (
        current === BookingState.WaitingForPayment ||
        current === BookingState.Confirmed ||
        current === BookingState.CheckedIn
      ) {
        return ok(BookingState.CancelledByHost, {
          unlockDates: true,
          applyRefundPolicy: ctx.hasPaid || current === BookingState.Confirmed || current === BookingState.CheckedIn,
        });
      }
      return fail('لغو توسط میزبان در این وضعیت مجاز نیست.');
    }

    case 'EXPIRE_APPROVAL': {
      if (current !== BookingState.WaitingForHostApproval && current !== BookingState.RequestSubmitted) {
        return fail('انقضای تأیید فقط برای درخواست‌های در انتظار است.');
      }
      return ok(BookingState.ExpiredApproval, { unlockDates: true });
    }

    case 'EXPIRE_PAYMENT': {
      if (current !== BookingState.WaitingForPayment) {
        return fail('انقضای پرداخت فقط در وضعیت انتظار پرداخت است.');
      }
      return ok(BookingState.ExpiredPayment, { unlockDates: true });
    }

    case 'REFUND': {
      if (
        current !== BookingState.CancelledByGuest &&
        current !== BookingState.CancelledByHost &&
        current !== BookingState.Confirmed
      ) {
        return fail('بازپرداخت در این وضعیت مجاز نیست.');
      }
      return ok(BookingState.Refunded, { unlockDates: true });
    }

    default:
      return fail('رویداد ناشناخته.');
  }
}

export function canGuestPay(state: BookingState, mode: BookingMode): boolean {
  if (mode === 'instant_book') {
    return state === BookingState.Draft || state === BookingState.WaitingForPayment;
  }
  return state === BookingState.WaitingForPayment;
}

export function canHostDecide(state: BookingState): boolean {
  return (
    state === BookingState.WaitingForHostApproval ||
    state === BookingState.RequestSubmitted
  );
}
