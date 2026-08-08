/**
 * Messaging helpers — system messages, rate limits, read receipts, typing, reminders.
 */

import { pool } from '../db.js';

export type SystemCode =
  | 'booking_confirmed'
  | 'booking_request'
  | 'checkout_reminder'
  | 'review_reminder'
  | 'preapproval_offer';

const SYSTEM_BODY: Record<SystemCode, string> = {
  booking_confirmed: 'Booking confirmed',
  booking_request: 'Booking request sent',
  checkout_reminder: 'Check-in is tomorrow — get ready for your stay',
  review_reminder: 'How was your stay? Leave a review',
  preapproval_offer: 'Host sent a special pre-approved offer',
};

const RATE_LIMIT_PER_MIN = 20;
const rateBuckets = new Map<number, number[]>();

/** Sliding window: max ~20 messages/minute per user. */
export function assertMessageRateLimit(
  userId: number,
): { ok: true } | { ok: false; retryAfterSec: number } {
  const now = Date.now();
  const windowMs = 60_000;
  const prev = (rateBuckets.get(userId) ?? []).filter((t) => now - t < windowMs);
  if (prev.length >= RATE_LIMIT_PER_MIN) {
    const oldest = prev[0]!;
    const retryAfterSec = Math.max(1, Math.ceil((windowMs - (now - oldest)) / 1000));
    rateBuckets.set(userId, prev);
    return { ok: false, retryAfterSec };
  }
  prev.push(now);
  rateBuckets.set(userId, prev);
  return { ok: true };
}

export async function insertSystemMessage(input: {
  listingId: number;
  hostId: number;
  guestId: number;
  code: SystemCode;
  body?: string;
}): Promise<number | null> {
  const body = input.body ?? SYSTEM_BODY[input.code];
  // Avoid duplicate identical system messages within 2 minutes for same pair+code
  const dup = await pool.query(
    `SELECT id FROM stays.messages
     WHERE listing_id = $1 AND message_kind = 'system' AND system_code = $2
       AND (
         (sender_id = $3 AND recipient_id = $4) OR (sender_id = $4 AND recipient_id = $3)
       )
       AND created_at > NOW() - INTERVAL '2 minutes'
     LIMIT 1`,
    [input.listingId, input.code, input.hostId, input.guestId],
  );
  if ((dup.rowCount ?? 0) > 0) return Number(dup.rows[0]!.id);

  const row = await pool.query(
    `INSERT INTO stays.messages (
       listing_id, sender_id, recipient_id, body, moderated, booking_confirmed,
       message_kind, system_code
     ) VALUES ($1,$2,$3,$4,true,true,'system',$5)
     RETURNING id`,
    [input.listingId, input.hostId, input.guestId, body, input.code],
  );
  return Number(row.rows[0]?.id ?? 0) || null;
}

export async function insertUserMessage(input: {
  listingId: number;
  senderId: number;
  recipientId: number;
  body: string;
  bookingConfirmed?: boolean;
  attachmentUrl?: string | null;
}): Promise<Record<string, unknown>> {
  const row = await pool.query(
    `INSERT INTO stays.messages (
       listing_id, sender_id, recipient_id, body, moderated, booking_confirmed,
       message_kind, attachment_url
     ) VALUES ($1,$2,$3,$4,true,$5,'user',$6)
     RETURNING *`,
    [
      input.listingId,
      input.senderId,
      input.recipientId,
      input.body,
      Boolean(input.bookingConfirmed),
      input.attachmentUrl ?? null,
    ],
  );
  return row.rows[0]!;
}

/** Auto-open thread on booking request / instant confirm. */
export async function openBookingMessageThread(input: {
  listingId: number;
  hostId: number;
  guestId: number;
  messageToHost?: string;
  confirmed: boolean;
}): Promise<void> {
  if (input.confirmed) {
    await insertSystemMessage({
      listingId: input.listingId,
      hostId: input.hostId,
      guestId: input.guestId,
      code: 'booking_confirmed',
    });
  } else {
    await insertSystemMessage({
      listingId: input.listingId,
      hostId: input.hostId,
      guestId: input.guestId,
      code: 'booking_request',
    });
  }
  const note = input.messageToHost?.trim();
  if (note) {
    await insertUserMessage({
      listingId: input.listingId,
      senderId: input.guestId,
      recipientId: input.hostId,
      body: note,
      bookingConfirmed: input.confirmed,
    });
  }
}

export async function notifyBookingConfirmedInThread(input: {
  listingId: number;
  hostId: number;
  guestId: number;
}): Promise<void> {
  await insertSystemMessage({
    listingId: input.listingId,
    hostId: input.hostId,
    guestId: input.guestId,
    code: 'booking_confirmed',
  });
}

export async function markThreadRead(input: {
  listingId: number;
  readerId: number;
  peerId: number;
}): Promise<number> {
  const pref = await pool.query(
    `SELECT COALESCE(show_read_receipts, true) AS show_read_receipts FROM stays.users WHERE id = $1`,
    [input.readerId],
  );
  if (!pref.rows[0]?.show_read_receipts) return 0;

  const r = await pool.query(
    `UPDATE stays.messages
     SET read_at = NOW()
     WHERE listing_id = $1
       AND recipient_id = $2
       AND sender_id = $3
       AND message_kind = 'user'
       AND read_at IS NULL`,
    [input.listingId, input.readerId, input.peerId],
  );
  return r.rowCount ?? 0;
}

export async function setTyping(input: {
  listingId: number;
  userId: number;
  peerId: number;
}): Promise<void> {
  await pool.query(
    `INSERT INTO stays.message_typing (listing_id, user_id, peer_id, updated_at)
     VALUES ($1,$2,$3,NOW())
     ON CONFLICT (listing_id, user_id, peer_id)
     DO UPDATE SET updated_at = NOW()`,
    [input.listingId, input.userId, input.peerId],
  );
}

export async function getPeerTyping(input: {
  listingId: number;
  viewerId: number;
  peerId: number;
}): Promise<boolean> {
  const r = await pool.query(
    `SELECT 1 FROM stays.message_typing
     WHERE listing_id = $1 AND user_id = $2 AND peer_id = $3
       AND updated_at > NOW() - INTERVAL '4 seconds'
     LIMIT 1`,
    [input.listingId, input.peerId, input.viewerId],
  );
  return (r.rowCount ?? 0) > 0;
}

/** Checkout reminder ~24h before check-in; review reminder after checkout day. */
export async function processMessageReminders(): Promise<{ checkout: number; review: number }> {
  let checkout = 0;
  let review = 0;

  const checkoutRows = await pool.query(
    `SELECT b.id, b.listing_id, b.guest_id, l.host_id
     FROM stays.bookings b
     JOIN stays.listings l ON l.id = b.listing_id
     WHERE b.status IN ('confirmed')
       AND b.checkout_reminder_sent_at IS NULL
       AND b.check_in::date = (CURRENT_DATE + INTERVAL '1 day')::date
     LIMIT 50`,
  );
  for (const row of checkoutRows.rows) {
    await insertSystemMessage({
      listingId: Number(row.listing_id),
      hostId: Number(row.host_id),
      guestId: Number(row.guest_id),
      code: 'checkout_reminder',
    });
    await pool.query(
      `UPDATE stays.bookings SET checkout_reminder_sent_at = NOW() WHERE id = $1`,
      [row.id],
    );
    checkout += 1;
  }

  const reviewRows = await pool.query(
    `SELECT b.id, b.listing_id, b.guest_id, l.host_id
     FROM stays.bookings b
     JOIN stays.listings l ON l.id = b.listing_id
     WHERE b.status = ANY($1::text[])
       AND b.review_reminder_sent_at IS NULL
       AND b.check_out::date <= CURRENT_DATE
       AND b.check_out::date >= (CURRENT_DATE - INTERVAL '14 days')::date
       AND EXISTS (
         SELECT 1 FROM stays.payments p
         WHERE p.booking_id = b.id AND p.status = 'succeeded'
       )
       AND COALESCE(b.booking_kind, 'stay') <> 'service'
       AND NOT EXISTS (
         SELECT 1 FROM stays.reviews r WHERE r.booking_id = b.id
       )
     LIMIT 50`,
    [['completed', 'checked_out', 'checked_in', 'confirmed']],
  );
  for (const row of reviewRows.rows) {
    await insertSystemMessage({
      listingId: Number(row.listing_id),
      hostId: Number(row.host_id),
      guestId: Number(row.guest_id),
      code: 'review_reminder',
    });
    await pool.query(
      `UPDATE stays.bookings SET review_reminder_sent_at = NOW() WHERE id = $1`,
      [row.id],
    );
    review += 1;
  }

  return { checkout, review };
}

export function isValidAttachmentUrl(url: string | null | undefined): boolean {
  if (!url) return true;
  if (url.length > 700_000) return false;
  return (
    url.startsWith('data:image/') ||
    url.startsWith('https://') ||
    url.startsWith('http://') ||
    url.startsWith('/')
  );
}
