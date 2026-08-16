import type { StaysNotification } from '../api/client';

/** Host vs guest leave_review prompt (payload.audience, else English title). */
export function isHostLeaveReviewPrompt(n: StaysNotification): boolean {
  const audience = String(n.payload?.audience ?? '').toLowerCase();
  if (audience === 'host') return true;
  if (audience === 'guest') return false;
  // Do not match body text — guest copy contains "guests" and false-positives to host.
  return /Review your guest/i.test(n.title);
}

/** Rebuild Persian title/body for inbox (covers older English rows via payload). */
export function localizeNotification(n: StaysNotification): { title: string; body: string } {
  const p = n.payload ?? {};
  const listing = String(p.listing_title ?? '').trim() || 'اقامتگاه';
  const guest = String(p.guest_name ?? '').trim();
  const guests = Number(p.guests);
  const total = p.total_price != null ? Number(p.total_price) : NaN;
  const refund = p.refund_amount != null ? Number(p.refund_amount) : 0;

  switch (n.type) {
    case 'booking_request':
    case 'booking_instant': {
      if (p.superseded) {
        return {
          title: 'درخواست دیگر فعال نیست',
          body: `درخواست «${listing}» لغو یا بسته شده و نیازی به تأیید ندارد.`,
        };
      }
      const parts = [
        guest || null,
        Number.isFinite(guests) ? `${guests} مهمان` : null,
        Number.isFinite(total) ? `${total} تومان` : null,
      ].filter(Boolean);
      return {
        title: n.type === 'booking_instant' ? 'رزرو آنی جدید' : 'درخواست رزرو جدید',
        body: parts.length ? parts.join(' · ') : n.body || 'یک رزرو جدید داری.',
      };
    }
    case 'booking_accepted':
      return {
        title: 'رزرو تأیید شد',
        body: `میزبان رزرو «${listing}» را تأیید کرد.`,
      };
    case 'booking_rejected':
      return {
        title: 'رزرو پذیرفته نشد',
        body:
          `میزبان درخواست «${listing}» را نپذیرفت.` +
          (refund > 0 ? ` مبلغ ${refund} تومان به حسابت برگشت.` : ' می‌تونی دوباره رزرو کنی.'),
      };
    case 'booking_cancelled': {
      const by = String(p.cancelled_by ?? '');
      const checkIn = p.check_in != null ? String(p.check_in).slice(0, 10) : '';
      const checkOut = p.check_out != null ? String(p.check_out).slice(0, 10) : '';
      const refundLine =
        refund > 0 ? ` مبلغ بازپرداخت مهمان: ${refund.toLocaleString('fa-IR')} تومان.` : '';
      if (by === 'guest') {
        return {
          title: 'درخواست رزرو لغو شد',
          body:
            (guest
              ? `${guest} درخواست «${listing}»${checkIn && checkOut ? ` (${checkIn} تا ${checkOut})` : ''} را لغو کرد.`
              : `درخواست «${listing}» لغو شد.`) + refundLine,
        };
      }
      return {
        title: 'رزرو لغو شد',
        body: `رزرو «${listing}» لغو شد.` + (refund > 0 ? ` مبلغ ${refund.toLocaleString('fa-IR')} تومان بازمی‌گردد.` : ''),
      };
    }
    case 'message': {
      const sender = String(p.sender_name ?? '').trim() || 'کاربر';
      return {
        title: `پیام جدید از ${sender}`,
        body: n.body || `درباره «${listing}»`,
      };
    }
    case 'payment_received': {
      const guestName = guest || 'مهمان';
      const amount = Number.isFinite(total) ? `${total.toLocaleString('fa-IR')} تومان` : null;
      return {
        title: 'پرداخت دریافت شد',
        body: amount
          ? `${guestName} مبلغ ${amount} برای «${listing}» پرداخت کرد.`
          : n.body || `${guestName} پرداخت رزرو را انجام داد.`,
      };
    }
    case 'payment_confirmed': {
      const amount = Number.isFinite(total) ? `${total.toLocaleString('fa-IR')} تومان` : null;
      return {
        title: 'پرداخت تأیید شد',
        body: amount
          ? `پرداخت ${amount} برای «${listing}» انجام شد.`
          : n.body || `پرداخت رزرو «${listing}» انجام شد.`,
      };
    }
    case 'leave_review': {
      const isHostPrompt = isHostLeaveReviewPrompt(n);
      return {
        title: isHostPrompt ? 'نظر درباره مهمان' : 'ثبت نظر درباره اقامت',
        body: isHostPrompt
          ? `برای «${listing}» درباره مهمان نظر بده.`
          : `اقامت در «${listing}» چطور بود؟ نظرت به مهمان‌های دیگر کمک می‌کند.`,
      };
    }
    case 'review_host_reply':
      return {
        title: 'میزبان به نظرت پاسخ داد',
        body: n.body?.trim() || `میزبان زیر نظر تو برای «${listing}» پاسخ عمومی گذاشت.`,
      };
    default:
      break;
  }

  // Fallback: known English titles
  const titleMap: Record<string, string> = {
    'New stay request': 'درخواست رزرو جدید',
    'Reservation confirmed': 'رزرو تأیید شد',
    'Reservation declined': 'رزرو پذیرفته نشد',
  };
  return {
    title: titleMap[n.title] ?? (n.title || n.type),
    body: n.body,
  };
}
