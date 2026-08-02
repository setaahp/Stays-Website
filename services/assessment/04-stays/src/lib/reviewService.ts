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
  const agg = await pool.query(
    `SELECT
       COALESCE(ROUND(AVG(r.rating)::numeric, 2), 0) AS avg_rating,
       COUNT(r.id)::int AS review_count
     FROM stays.reviews r
     WHERE r.listing_id = $1
       AND r.moderation_status = 'published'
       AND r.revealed_at IS NOT NULL`,
    [listingId],
  );
  const rows = await pool.query(
    `SELECT categories FROM stays.reviews
     WHERE listing_id = $1
       AND moderation_status = 'published'
       AND revealed_at IS NOT NULL
       AND categories IS NOT NULL`,
    [listingId],
  );

  const sums: Record<string, { total: number; n: number }> = {};
  for (const key of LISTING_REVIEW_CATEGORIES) {
    sums[key] = { total: 0, n: 0 };
  }
  for (const row of rows.rows) {
    const cats = row.categories && typeof row.categories === 'object' ? row.categories : {};
    for (const key of LISTING_REVIEW_CATEGORIES) {
      const v = Number((cats as Record<string, unknown>)[key]);
      if (Number.isFinite(v) && v >= 1 && v <= 5) {
        sums[key]!.total += v;
        sums[key]!.n += 1;
      }
    }
  }
  const category_averages: Record<string, number> = {};
  for (const key of LISTING_REVIEW_CATEGORIES) {
    const s = sums[key]!;
    if (s.n > 0) category_averages[key] = Math.round((s.total / s.n) * 10) / 10;
  }

  await pool.query(
    `UPDATE stays.listings SET
       avg_rating = $2,
       review_count = $3,
       category_averages = $4::jsonb,
       updated_at = NOW()
     WHERE id = $1`,
    [
      listingId,
      Number(agg.rows[0]?.avg_rating ?? 0),
      Number(agg.rows[0]?.review_count ?? 0),
      JSON.stringify(category_averages),
    ],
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
 * After check-out date: mark paid stays as completed and prompt guest + host to review.
 */
export async function processStayCompletionForReviews(): Promise<{ completed: number; notified: number }> {
  const rows = await pool.query(
    `SELECT b.id, b.guest_id, b.listing_id, b.status, l.host_id, l.title AS listing_title
     FROM stays.bookings b
     JOIN stays.listings l ON l.id = b.listing_id
     WHERE b.check_out::date <= CURRENT_DATE
       AND COALESCE(b.booking_kind, 'stay') <> 'service'
       AND b.status = ANY($1::text[])
       AND b.paid_at IS NOT NULL
     LIMIT 80`,
    [['confirmed', 'paid', 'checked_in', 'in_stay', 'checked_out', 'completed']],
  );

  let completed = 0;
  let notified = 0;
  for (const b of rows.rows) {
    const st = String(b.status).toLowerCase();
    if (st !== 'completed') {
      await pool.query(`UPDATE stays.bookings SET status = 'completed' WHERE id = $1`, [b.id]);
      completed += 1;
    }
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
