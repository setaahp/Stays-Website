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
}): Promise<void> {
  await insertNotification({
    userId: input.hostId,
    type: 'booking_request',
    title: 'New stay request',
    body: `${input.guestName} · ${input.checkIn} → ${input.checkOut} · ${input.guests} guest(s) · $${input.totalPrice}`,
    payload: {
      booking_id: input.bookingId,
      listing_id: input.listingId,
      listing_title: input.listingTitle,
      guest_name: input.guestName,
      check_in: input.checkIn,
      check_out: input.checkOut,
      guests: input.guests,
      total_price: input.totalPrice,
      actions: ['accept', 'reject'],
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
    title: 'Reservation confirmed',
    body: `Your stay at ${input.listingTitle} (${input.checkIn} → ${input.checkOut}) was approved by the host.`,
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
}): Promise<void> {
  const refundLine =
    input.refundAmount > 0
      ? ` A refund of $${input.refundAmount} was returned to your account.`
      : ' The dates are available again for a new booking.';
  await insertNotification({
    userId: input.guestId,
    type: 'booking_rejected',
    title: 'Reservation declined',
    body: `The host declined your request for ${input.listingTitle}.${refundLine}`,
    payload: {
      booking_id: input.bookingId,
      listing_title: input.listingTitle,
      refund_amount: input.refundAmount,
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

export function refundForRejectedBooking(
  status: string,
  totalPrice: number,
  cancellationPolicy: string,
  checkIn: string,
): number {
  if (status === 'paid') return totalPrice;
  if (status === 'pending_approval' || status === 'pending') return 0;
  return calcRefundAmount(cancellationPolicy, totalPrice, checkIn);
}
