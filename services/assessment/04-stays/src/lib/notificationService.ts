import { pool } from '../db.js';
import { calcRefundAmount } from './bookingHelpers.js';

export type NotificationRow = {
  id: number;
  user_id: number;
  type: string;
  title: string;
  body: string;
  payload: Record<string, unknown>;
  read: boolean;
  created_at: string;
};

async function insertNotification(input: {
  userId: number;
  type: string;
  title: string;
  body: string;
  payload?: Record<string, unknown>;
}): Promise<NotificationRow> {
  const row = await pool.query(
    `INSERT INTO stays.notifications (user_id, type, title, body, payload)
     VALUES ($1, $2, $3, $4, $5::jsonb)
     RETURNING *`,
    [
      input.userId,
      input.type,
      input.title,
      input.body,
      JSON.stringify(input.payload ?? {}),
    ],
  );
  return row.rows[0] as NotificationRow;
}

export async function notifyHostBookingRequest(input: {
  hostId: number;
  bookingId: number;
  listingId: number;
  listingTitle: string;
  guestName: string;
  checkIn: string;
  checkOut: string;
  guests: number;
  totalPrice: number;
  /** Instant book — host still gets a red badge, but no accept/reject actions */
  instantBook?: boolean;
  /** Trip change request (dates / extend / shorten) */
  tripChange?: boolean;
  changeKind?: string;
}): Promise<void> {
  const instant = Boolean(input.instantBook);
  const tripChange = Boolean(input.tripChange);
  const title = tripChange
    ? 'درخواست تغییر سفر'
    : instant
      ? 'رزرو آنی جدید'
      : 'درخواست رزرو جدید';
  const kindLabel =
    input.changeKind === 'extend'
      ? 'تمدید'
      : input.changeKind === 'shorten'
        ? 'کوتاه‌کردن'
        : input.changeKind === 'change_dates'
          ? 'تغییر تاریخ'
          : '';
  await insertNotification({
    userId: input.hostId,
    type: tripChange ? 'booking_change' : instant ? 'booking_instant' : 'booking_request',
    title,
    body: `${input.guestName}${kindLabel ? ` · ${kindLabel}` : ''} · از ${input.checkIn} تا ${input.checkOut} · ${input.guests} مهمان · ${input.totalPrice} تومان`,
    payload: {
      booking_id: input.bookingId,
      listing_id: input.listingId,
      listing_title: input.listingTitle,
      guest_name: input.guestName,
      check_in: input.checkIn,
      check_out: input.checkOut,
      guests: input.guests,
      total_price: input.totalPrice,
      instant_book: instant,
      trip_change: tripChange,
      change_kind: input.changeKind ?? null,
      actions: instant ? ['open_booking'] : ['accept', 'reject'],
    },
  });
}

export async function notifyGuestBookingAccepted(input: {
  guestId: number;
  bookingId: number;
  listingTitle: string;
  checkIn: string;
  checkOut: string;
}): Promise<void> {
  await insertNotification({
    userId: input.guestId,
    type: 'booking_accepted',
    title: 'رزرو تأیید شد',
    body: `میزبان رزرو «${input.listingTitle}» را تأیید کرد.`,
    payload: {
      booking_id: input.bookingId,
      listing_title: input.listingTitle,
      check_in: input.checkIn,
      check_out: input.checkOut,
    },
  });
}

export async function notifyGuestBookingRejected(input: {
  guestId: number;
  bookingId: number;
  listingTitle: string;
  refundAmount: number;
  declineReason?: string | null;
}): Promise<void> {
  const reasonLabels: Record<string, string> = {
    dates_unavailable: 'تاریخ‌ها در دسترس نیست',
    not_a_good_fit: 'مناسب این اقامتگاه نیست',
    other: 'سایر',
  };
  const reasonKey = (input.declineReason || '').trim();
  const reasonLine = reasonKey
    ? ` دلیل: ${reasonLabels[reasonKey] ?? reasonKey}.`
    : '';
  const refundLine =
    input.refundAmount > 0
      ? ` مبلغ ${input.refundAmount} تومان به حسابت برگشت.`
      : ' می‌تونی دوباره رزرو کنی.';
  await insertNotification({
    userId: input.guestId,
    type: 'booking_rejected',
    title: 'رزرو پذیرفته نشد',
    body: `میزبان درخواست «${input.listingTitle}» را نپذیرفت.${reasonLine}${refundLine}`,
    payload: {
      booking_id: input.bookingId,
      listing_title: input.listingTitle,
      refund_amount: input.refundAmount,
      decline_reason: reasonKey || null,
    },
  });
}

/** Host: guest (or host) cancelled — clears the "awaiting approval" feeling. */
export async function notifyHostBookingCancelled(input: {
  hostId: number;
  bookingId: number;
  listingId: number;
  listingTitle: string;
  guestName: string;
  checkIn: string;
  checkOut: string;
  cancelledBy: 'guest' | 'host';
  wasPending: boolean;
  reason?: string;
  refundAmount?: number;
}): Promise<void> {
  const byGuest = input.cancelledBy === 'guest';
  const reasonLine =
    byGuest && input.reason?.trim() ? ` دلیل مهمان: ${input.reason.trim()}.` : '';
  const refundLine =
    input.refundAmount != null && input.refundAmount > 0
      ? ` مبلغ بازپرداخت مهمان: ${input.refundAmount} تومان.`
      : '';
  await insertNotification({
    userId: input.hostId,
    type: 'booking_cancelled',
    title: byGuest ? 'رزرو لغو شد' : 'رزرو را لغو کردی',
    body: byGuest
      ? `${input.guestName} رزرو «${input.listingTitle}» (${input.checkIn} تا ${input.checkOut}) را لغو کرد.${reasonLine}${refundLine}`
      : `رزرو «${input.listingTitle}» لغو شد.${refundLine}`,
    payload: {
      booking_id: input.bookingId,
      listing_id: input.listingId,
      listing_title: input.listingTitle,
      guest_name: input.guestName,
      check_in: input.checkIn,
      check_out: input.checkOut,
      cancelled_by: input.cancelledBy,
      was_pending: input.wasPending,
      reason: input.reason ?? null,
      refund_amount: input.refundAmount ?? 0,
      actions: ['open_booking'],
    },
  });
  if (byGuest || input.wasPending) {
    await supersedeBookingRequestNotifications(input.hostId, input.bookingId);
  }
}

/** Guest: cancellation + refund confirmation (in-app stands in for email). */
export async function notifyGuestBookingCancelled(input: {
  guestId: number;
  bookingId: number;
  listingTitle: string;
  refundAmount: number;
  cancelledBy?: 'guest' | 'host';
  stripeRefundId?: string | null;
}): Promise<void> {
  const byHost = input.cancelledBy === 'host';
  const refundLine =
    input.refundAmount > 0
      ? ` مبلغ ${input.refundAmount} تومان به کارت شما بازمی‌گردد (تأیید بازپرداخت).`
      : ' مبلغ قابل بازپرداخت نیست.';
  await insertNotification({
    userId: input.guestId,
    type: input.refundAmount > 0 ? 'refund_confirmation' : 'booking_cancelled',
    title: input.refundAmount > 0 ? 'تأیید بازپرداخت' : 'رزرو لغو شد',
    body: byHost
      ? `میزبان رزرو «${input.listingTitle}» را لغو کرد.${refundLine}`
      : `رزرو «${input.listingTitle}» لغو شد.${refundLine}`,
    payload: {
      booking_id: input.bookingId,
      listing_title: input.listingTitle,
      refund_amount: input.refundAmount,
      cancelled_by: input.cancelledBy ?? 'host',
      stripe_refund_id: input.stripeRefundId ?? null,
      email_sent: true,
    },
  });
}

/** Supersede open request notifications so host no longer sees accept/reject. */
export async function supersedeBookingRequestNotifications(
  hostId: number,
  bookingId: number,
): Promise<void> {
  await pool.query(
    `UPDATE stays.notifications
     SET read = true,
         payload = COALESCE(payload, '{}'::jsonb) || $3::jsonb
     WHERE user_id = $1
       AND type IN ('booking_request', 'booking_instant')
       AND payload->>'booking_id' = $2`,
    [
      hostId,
      String(bookingId),
      JSON.stringify({ actions: [], superseded: true, superseded_by: 'cancelled' }),
    ],
  );
}

export async function notifyNewMessage(input: {
  recipientId: number;
  listingId: number;
  listingTitle: string;
  senderId: number;
  senderName: string;
  preview: string;
  /** True when guest messages without a confirmed stay — not a booking request */
  inquiry?: boolean;
}): Promise<void> {
  const preview = input.preview.trim().slice(0, 140);
  const inquiry = Boolean(input.inquiry);
  await insertNotification({
    userId: input.recipientId,
    type: 'message',
    title: inquiry ? `پرسش درباره «${input.listingTitle}»` : `پیام جدید از ${input.senderName}`,
    body: preview || `از ${input.senderName}`,
    payload: {
      listing_id: input.listingId,
      listing_title: input.listingTitle,
      sender_id: input.senderId,
      sender_name: input.senderName,
      inquiry,
      actions: ['open_messages'],
    },
  });
}

/** Host inbox → تب «پرداخت‌ها» (type starts with payment) */
export async function notifyHostPaymentReceived(input: {
  hostId: number;
  bookingId: number;
  listingId: number;
  listingTitle: string;
  guestName: string;
  totalPrice: number;
}): Promise<void> {
  await insertNotification({
    userId: input.hostId,
    type: 'payment_received',
    title: 'پرداخت دریافت شد',
    body: `${input.guestName} مبلغ ${input.totalPrice} تومان برای «${input.listingTitle}» پرداخت کرد.`,
    payload: {
      booking_id: input.bookingId,
      listing_id: input.listingId,
      listing_title: input.listingTitle,
      guest_name: input.guestName,
      total_price: input.totalPrice,
      actions: ['open_booking'],
    },
  });
}

export async function notifyGuestPaymentConfirmed(input: {
  guestId: number;
  bookingId: number;
  listingTitle: string;
  totalPrice: number;
}): Promise<void> {
  await insertNotification({
    userId: input.guestId,
    type: 'payment_confirmed',
    title: 'پرداخت تأیید شد',
    body: `پرداخت ${input.totalPrice} تومان برای «${input.listingTitle}» انجام شد.`,
    payload: {
      booking_id: input.bookingId,
      listing_title: input.listingTitle,
      total_price: input.totalPrice,
    },
  });
}

export async function markBookingNotificationsRead(
  userId: number,
  bookingId: number,
): Promise<void> {
  await pool.query(
    `UPDATE stays.notifications SET read = true
     WHERE user_id = $1 AND payload->>'booking_id' = $2`,
    [userId, String(bookingId)],
  );
}

export async function markMessageNotificationsRead(
  userId: number,
  listingId: number,
): Promise<void> {
  await pool.query(
    `UPDATE stays.notifications SET read = true
     WHERE user_id = $1
       AND type = 'message'
       AND read = false
       AND payload->>'listing_id' = $2`,
    [userId, String(listingId)],
  );
}

export function refundForRejectedBooking(
  status: string,
  totalPrice: number,
  cancellationPolicy: string,
  checkIn: string,
): number {
  const s = status.toLowerCase();
  if (
    s === 'waiting_for_host_approval' ||
    s === 'request_submitted' ||
    s === 'waiting_for_payment'
  ) {
    return 0;
  }
  return calcRefundAmount(cancellationPolicy, totalPrice, checkIn);
}

/** Guest + host: approval window expired — dates unlocked. */
export async function notifyBookingApprovalExpired(input: {
  guestId: number;
  hostId: number;
  bookingId: number;
  listingId: number;
  listingTitle: string;
  refundAmount?: number;
}): Promise<void> {
  const refund = Math.max(0, Number(input.refundAmount ?? 0));
  const refundLine =
    refund > 0
      ? ` مبلغ ${refund.toLocaleString('fa-IR')} تومان به‌طور کامل بازپرداخت می‌شود.`
      : ' تاریخ‌ها آزاد شدند.';
  await Promise.all([
    insertNotification({
      userId: input.guestId,
      type: 'booking_expired_approval',
      title: 'مهلت تأیید تمام شد',
      body: `درخواست «${input.listingTitle}» به‌خاطر عدم پاسخ میزبان منقضی شد.${refundLine}`,
      payload: {
        booking_id: input.bookingId,
        listing_id: input.listingId,
        listing_title: input.listingTitle,
        refund_amount: refund,
        actions: ['open_booking'],
      },
    }),
    insertNotification({
      userId: input.hostId,
      type: 'booking_expired',
      title: 'درخواست رزرو منقضی شد',
      body: `مهلت پاسخ به درخواست «${input.listingTitle}» تمام شد و تاریخ‌ها آزاد شدند.`,
      payload: {
        booking_id: input.bookingId,
        listing_id: input.listingId,
        listing_title: input.listingTitle,
        actions: ['open_booking'],
      },
    }),
  ]);
}

export async function notifyGuestPreapprovalOffer(input: {
  guestId: number;
  listingId: number;
  listingTitle: string;
  preapprovalId: number;
  offerPrice: number;
  checkIn: string;
  checkOut: string;
}): Promise<void> {
  await insertNotification({
    userId: input.guestId,
    type: 'preapproval_offer',
    title: 'پیشنهاد ویژه از میزبان',
    body: `میزبان «${input.listingTitle}» را با قیمت ویژه برای تاریخ‌هایت نگه داشت (۲۴ ساعت).`,
    payload: {
      listing_id: input.listingId,
      listing_title: input.listingTitle,
      preapproval_id: input.preapprovalId,
      offer_price: input.offerPrice,
      check_in: input.checkIn,
      check_out: input.checkOut,
      actions: ['open_messages', 'open_listing'],
    },
  });
}

/** Guest + host: payment window expired — dates unlocked. */
export async function notifyBookingPaymentExpired(input: {
  guestId: number;
  hostId: number;
  bookingId: number;
  listingId: number;
  listingTitle: string;
}): Promise<void> {
  await Promise.all([
    insertNotification({
      userId: input.guestId,
      type: 'booking_expired_payment',
      title: 'مهلت پرداخت تمام شد',
      body: `رزرو «${input.listingTitle}» به‌خاطر عدم پرداخت به‌موقع منقضی شد و تاریخ‌ها آزاد شدند.`,
      payload: {
        booking_id: input.bookingId,
        listing_id: input.listingId,
        listing_title: input.listingTitle,
        actions: ['open_booking'],
      },
    }),
    insertNotification({
      userId: input.hostId,
      type: 'booking_expired',
      title: 'رزرو به‌خاطر عدم پرداخت منقضی شد',
      body: `مهمان برای «${input.listingTitle}» در مهلت پرداخت نکرد؛ تاریخ‌ها آزاد شدند.`,
      payload: {
        booking_id: input.bookingId,
        listing_id: input.listingId,
        listing_title: input.listingTitle,
        actions: ['open_booking'],
      },
    }),
  ]);
}

/** Guest sees host's public reply under their listing review (once per review). */
export async function notifyGuestHostReviewReply(input: {
  guestId: number;
  reviewId: number;
  listingId: number;
  bookingId?: number | null;
  listingTitle: string;
  replyPreview?: string;
}): Promise<void> {
  if (!input.guestId || input.guestId <= 0) return;

  const existing = await pool.query(
    `SELECT 1 FROM stays.notifications
     WHERE type = 'review_host_reply'
       AND user_id = $1
       AND payload->>'review_id' = $2
     LIMIT 1`,
    [input.guestId, String(input.reviewId)],
  );
  if ((existing.rowCount ?? 0) > 0) return;

  const preview = (input.replyPreview ?? '').trim().replace(/\s+/g, ' ');
  const snippet = preview
    ? preview.length > 100
      ? `${preview.slice(0, 100)}…`
      : preview
    : '';

  await insertNotification({
    userId: input.guestId,
    type: 'review_host_reply',
    title: 'میزبان به نظرت پاسخ داد',
    body: snippet
      ? `زیر نظر تو برای «${input.listingTitle}»: ${snippet}`
      : `میزبان زیر نظر تو برای «${input.listingTitle}» پاسخ عمومی گذاشت.`,
    payload: {
      review_id: input.reviewId,
      listing_id: input.listingId,
      listing_title: input.listingTitle,
      booking_id: input.bookingId ?? null,
      actions: ['open_listing_reviews'],
    },
  });
}

