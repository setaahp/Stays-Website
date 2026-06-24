import { Router } from 'express';
import { pool } from '../db.js';
import { requireAuth } from '../middleware/auth.js';
import { bookingFromRow, onHostReviewReply, onReviewSubmitted } from '../lib/processHooks.js';

const router = Router();

router.post('/', requireAuth, async (req, res) => {
  const { booking_id, rating, rating_host, comment } = req.body as {
    booking_id?: number;
    rating?: number;
    rating_host?: number;
    comment?: string;
  };
  if (!booking_id || !rating || rating < 1 || rating > 5) {
    return res.status(400).json({ ok: false, error: 'booking_id and rating (1-5) required' });
  }
  const booking = await pool.query(
    `SELECT b.*, l.host_id FROM stays.bookings b
     JOIN stays.listings l ON l.id = b.listing_id
     WHERE b.id = $1 AND b.guest_id = $2 AND b.status IN ('completed','paid','in_stay','confirmed')`,
    [booking_id, req.authUser!.id],
  );
  const b = booking.rows[0];
  if (!b) return res.status(404).json({ ok: false, error: 'Booking not found' });
  if (b.status !== 'completed' && new Date(b.check_out) > new Date()) {
    return res.status(400).json({ ok: false, error: 'Can only review after checkout' });
  }
  try {
    const row = await pool.query(
      `INSERT INTO stays.reviews (listing_id, booking_id, reviewer_id, rating, rating_host, comment)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
      [
        b.listing_id,
        booking_id,
        req.authUser!.id,
        rating,
        rating_host ?? rating,
        comment ?? '',
      ],
    );
    if (b.status !== 'completed') {
      await pool.query(`UPDATE stays.bookings SET status = 'completed' WHERE id = $1`, [booking_id]);
    }
    onReviewSubmitted(bookingFromRow(b), row.rows[0]!.id, req.authUser!.id, rating);
    return res.status(201).json({ ok: true, data: row.rows[0] });
  } catch (e: unknown) {
    if ((e as { code?: string }).code === '23505') {
      return res.status(409).json({ ok: false, error: 'Already reviewed' });
    }
    throw e;
  }
});

router.post('/:id/host-reply', requireAuth, async (req, res) => {
  const reviewId = Number(req.params.id);
  const { public_reply } = req.body as { public_reply?: string };
  if (!public_reply?.trim()) {
    return res.status(400).json({ ok: false, error: 'public_reply required' });
  }
  const row = await pool.query(
    `SELECT r.*, l.host_id FROM stays.reviews r
     JOIN stays.listings l ON l.id = r.listing_id
     WHERE r.id = $1`,
    [reviewId],
  );
  const r = row.rows[0];
  if (!r) return res.status(404).json({ ok: false, error: 'Not found' });
  if (r.host_id !== req.authUser!.id) {
    return res.status(403).json({ ok: false, error: 'Forbidden' });
  }
  const updated = await pool.query(
    `UPDATE stays.reviews SET host_reply = $2 WHERE id = $1 RETURNING *`,
    [reviewId, public_reply.trim()],
  );
  onHostReviewReply(reviewId, req.authUser!.id);
  return res.json({ ok: true, data: updated.rows[0] });
});

export default router;
