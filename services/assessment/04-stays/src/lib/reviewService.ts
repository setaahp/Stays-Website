/**
 * Review lifecycle — eligibility, double-blind reveal, listing aggregates.
 */

import { pool } from '../db.js';
import { LISTING_REVIEW_CATEGORIES } from './reviewPolicy.js';

const REVEAL_DAYS = 14;

export function toDateKey(value: string | Date): string {
  if (value instanceof Date) {
    return value.toISOString().slice(0, 10);
  }
  const s = String(value);
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  const parsed = new Date(s);
  if (!Number.isNaN(parsed.getTime())) return parsed.toISOString().slice(0, 10);
  return s.slice(0, 10);
}

export function checkoutDatePassed(checkOut: string | Date, now = new Date()): boolean {
  const d = toDateKey(checkOut);
  const today = now.toISOString().slice(0, 10);
  return d <= today;
}

export function revealDeadlinePassed(checkOut: string | Date, now = new Date()): boolean {
  const d = new Date(`${toDateKey(checkOut)}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return false;
  const deadline = new Date(d.getTime() + REVEAL_DAYS * 24 * 60 * 60 * 1000);
  return now.getTime() >= deadline.getTime();
}

/** Recalculate denormalized listing rating fields from revealed published reviews. */
export async function recalculateListingRatings(listingId: number): Promise<void> {
  // Single UPDATE reads aggregates in the same statement (no SELECT-then-UPDATE race).
  await pool.query(
    `UPDATE stays.listings AS l
     SET
       avg_rating = sub.avg_rating,
       review_count = sub.review_count,
       category_averages = sub.category_averages,
       updated_at = NOW()
     FROM (
       SELECT
         COALESCE(ROUND(AVG(r.rating)::numeric, 2), 0) AS avg_rating,
         COUNT(r.id)::int AS review_count,
         COALESCE(
           (
             SELECT jsonb_object_agg(cat.key, cat.avg_v)
             FROM (
               SELECT
                 e.key,
                 ROUND(AVG((e.value)::numeric), 1) AS avg_v
               FROM stays.reviews r2
               CROSS JOIN LATERAL jsonb_each_text(r2.categories) AS e(key, value)
               WHERE r2.listing_id = $1
                 AND r2.moderation_status = 'published'
                 AND r2.revealed_at IS NOT NULL
                 AND r2.categories IS NOT NULL
                 AND e.key = ANY($2::text[])
                 AND (e.value)::numeric BETWEEN 1 AND 5
               GROUP BY e.key
             ) cat
           ),
           '{}'::jsonb
         ) AS category_averages
       FROM stays.reviews r
       WHERE r.listing_id = $1
         AND r.moderation_status = 'published'
         AND r.revealed_at IS NOT NULL
     ) sub
     WHERE l.id = $1`,
    [listingId, [...LISTING_REVIEW_CATEGORIES]],
  );
}

/**
 * Double-blind: reveal when both sides submitted OR 14 days after checkout.
 * Returns whether anything was revealed.
 */
export async function tryRevealForBooking(bookingId: number): Promise<boolean> {
  const booking = await pool.query(
    `SELECT b.id, b.check_out, b.listing_id, b.guest_id, l.host_id, l.title AS listing_title
     FROM stays.bookings b
     JOIN stays.listings l ON l.id = b.listing_id
     WHERE b.id = $1`,
    [bookingId],
  );
  const b = booking.rows[0];
  if (!b) return false;

  const listingReview = await pool.query(
    `SELECT id, revealed_at FROM stays.reviews WHERE booking_id = $1`,
    [bookingId],
  );
  const guestReview = await pool.query(
    `SELECT id, revealed_at FROM stays.guest_reviews WHERE booking_id = $1`,
    [bookingId],
  );
  const lr = listingReview.rows[0];
  const gr = guestReview.rows[0];
  if (!lr && !gr) return false;

  const bothSubmitted = Boolean(lr) && Boolean(gr);
  const deadline = revealDeadlinePassed(b.check_out);
  if (!bothSubmitted && !deadline) return false;

  let changed = false;
  if (lr && !lr.revealed_at) {
    await pool.query(`UPDATE stays.reviews SET revealed_at = NOW(), updated_at = NOW() WHERE id = $1`, [
      lr.id,
    ]);
    changed = true;
  }
  if (gr && !gr.revealed_at) {
    await pool.query(
      `UPDATE stays.guest_reviews SET revealed_at = NOW(), updated_at = NOW() WHERE id = $1`,
      [gr.id],
    );
    changed = true;
  }

  if (changed) {
    await recalculateListingRatings(Number(b.listing_id));
  }
  return changed;
}

/** Cron: unilaterally reveal reviews 14+ days after checkout. */
export async function processReviewReveals(): Promise<number> {
  const rows = await pool.query(
    `SELECT DISTINCT b.id
     FROM stays.bookings b
     WHERE b.status = 'completed'
       AND b.check_out::date <= (CURRENT_DATE - INTERVAL '14 days')
       AND (
         EXISTS (SELECT 1 FROM stays.reviews r WHERE r.booking_id = b.id AND r.revealed_at IS NULL)
         OR EXISTS (SELECT 1 FROM stays.guest_reviews g WHERE g.booking_id = b.id AND g.revealed_at IS NULL)
       )
     LIMIT 100`,
  );
  let n = 0;
  for (const row of rows.rows) {
    if (await tryRevealForBooking(Number(row.id))) n += 1;
  }
  return n;
}

export async function notifyLeaveReview(input: {
  guestId: number;
  hostId: number;
  bookingId: number;
  listingId: number;
  listingTitle: string;
}): Promise<void> {
  // Avoid duplicate leave_review prompts for the same booking + user.
  const existing = await pool.query(
    `SELECT 1 FROM stays.notifications
     WHERE type = 'leave_review'
       AND payload->>'booking_id' = $1
     LIMIT 1`,
    [String(input.bookingId)],
  );
  if ((existing.rowCount ?? 0) > 0) return;

  await pool.query(
    `INSERT INTO stays.notifications (user_id, type, title, body, payload)
     VALUES ($1, 'leave_review', $2, $3, $4::jsonb)`,
    [
      input.guestId,
      'Leave a review',
      `How was your stay at «${input.listingTitle}»? Your review helps other guests.`,
      JSON.stringify({
        booking_id: input.bookingId,
        listing_id: input.listingId,
        listing_title: input.listingTitle,
        audience: 'guest',
        actions: ['leave_review', 'open_booking'],
      }),
    ],
  );
  await pool.query(
    `INSERT INTO stays.notifications (user_id, type, title, body, payload)
     VALUES ($1, 'leave_review', $2, $3, $4::jsonb)`,
    [
      input.hostId,
      'Review your guest',
      `Share private feedback about your guest for «${input.listingTitle}».`,
      JSON.stringify({
        booking_id: input.bookingId,
        listing_id: input.listingId,
        listing_title: input.listingTitle,
        audience: 'host',
        actions: ['leave_review', 'open_booking'],
      }),
    ],
  );
}

/**
 * After check-out datetime: prompt guest + host to review.
 * Status transitions (confirmed → checked_in → completed) are handled by processStayLifecycleSweep.
 */
export async function processStayCompletionForReviews(): Promise<{ completed: number; notified: number }> {
  const rows = await pool.query(
    `SELECT b.id, b.guest_id, b.listing_id, b.status, l.host_id, l.title AS listing_title
     FROM stays.bookings b
     JOIN stays.listings l ON l.id = b.listing_id
     WHERE COALESCE(b.booking_kind, 'stay') <> 'service'
       AND b.status = 'completed'
       AND EXISTS (
         SELECT 1 FROM stays.payments p
         WHERE p.booking_id = b.id AND p.status = 'succeeded'
       )
       AND ((b.check_out + COALESCE(l.check_out_time, TIME '11:00')) AT TIME ZONE 'Asia/Tehran')
             <= CURRENT_TIMESTAMP
     LIMIT 80`,
  );

  let completed = 0;
  let notified = 0;
  for (const b of rows.rows) {
    try {
      const before = await pool.query(
        `SELECT COUNT(*)::int AS n FROM stays.notifications
         WHERE type = 'leave_review' AND payload->>'booking_id' = $1`,
        [String(b.id)],
      );
      await notifyLeaveReview({
        guestId: Number(b.guest_id),
        hostId: Number(b.host_id),
        bookingId: Number(b.id),
        listingId: Number(b.listing_id),
        listingTitle: String(b.listing_title ?? ''),
      });
      const after = await pool.query(
        `SELECT COUNT(*)::int AS n FROM stays.notifications
         WHERE type = 'leave_review' AND payload->>'booking_id' = $1`,
        [String(b.id)],
      );
      if (Number(after.rows[0]?.n ?? 0) > Number(before.rows[0]?.n ?? 0)) notified += 1;
    } catch (err) {
      console.warn('[reviews] leave-review notify failed:', err);
    }
  }
  return { completed, notified };
}
