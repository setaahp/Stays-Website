import { Router } from 'express';
import { pool } from '../db.js';
import { requireAuth } from '../middleware/auth.js';
import { bookingFromRow, onHostReviewReply, onReviewSubmitted } from '../lib/processHooks.js';
import {
  GUEST_REVIEW_CATEGORIES,
  LISTING_REVIEW_CATEGORIES,
  editableUntil,
  getReviewPolicy,
  isCompletedStayStatus,
  isWithinEditWindow,
  mapModerationAction,
  moderateReviewComment,
  parseCategoryRatings,
} from '../lib/reviewPolicy.js';

const router = Router();

function clampRating(n: unknown): number | null {
  const v = Number(n);
  if (!Number.isFinite(v) || v < 1 || v > 5) return null;
  return Math.round(v);
}

router.get('/mine/host', requireAuth, async (req, res) => {
  const rows = await pool.query(
    `SELECT r.id, r.listing_id, r.rating, r.rating_host, r.categories, r.comment, r.host_reply,
            r.moderation_status, r.moderation_reason, r.created_at, r.updated_at, r.booking_id,
            l.title AS listing_title, u.full_name AS reviewer_name
     FROM stays.reviews r
     JOIN stays.listings l ON l.id = r.listing_id
     JOIN stays.users u ON u.id = r.reviewer_id
     WHERE l.host_id = $1
     ORDER BY r.created_at DESC
     LIMIT 100`,
    [req.authUser!.id],
  );
  return res.json({ ok: true, data: rows.rows });
});

router.get('/mine/guest', requireAuth, async (req, res) => {
  const rows = await pool.query(
    `SELECT g.id, g.booking_id, g.listing_id, g.rating, g.categories, g.comment,
            g.moderation_status, g.created_at, g.updated_at,
            l.title AS listing_title, h.full_name AS host_name
     FROM stays.guest_reviews g
     JOIN stays.listings l ON l.id = g.listing_id
     JOIN stays.users h ON h.id = g.host_id
     WHERE g.guest_id = $1 AND g.moderation_status = 'published'
     ORDER BY g.created_at DESC
     LIMIT 50`,
    [req.authUser!.id],
  );
  return res.json({ ok: true, data: rows.rows });
});

/** Host reviews guest after completed stay — registered before /:id routes. */
router.post('/guest', requireAuth, async (req, res) => {
  const { booking_id, rating, comment, categories } = req.body as {
    booking_id?: number;
    rating?: number;
    comment?: string;
    categories?: Record<string, number>;
  };
  const overall = clampRating(rating);
  if (!booking_id || overall == null) {
    return res.status(400).json({ ok: false, error: 'booking_id and rating (1-5) required' });
  }

  const cats = parseCategoryRatings(categories, GUEST_REVIEW_CATEGORIES);
  if (categories != null && cats == null) {
    return res.status(400).json({
      ok: false,
      error: `categories must include all of: ${GUEST_REVIEW_CATEGORIES.join(', ')} (1-5)`,
    });
  }

  const policy = await getReviewPolicy();
  const booking = await pool.query(
    `SELECT b.*, l.host_id FROM stays.bookings b
     JOIN stays.listings l ON l.id = b.listing_id
     WHERE b.id = $1 AND l.host_id = $2`,
    [booking_id, req.authUser!.id],
  );
  const b = booking.rows[0];
  if (!b) return res.status(404).json({ ok: false, error: 'Booking not found' });
  if (String(b.booking_kind ?? '') === 'service') {
    return res.status(400).json({ ok: false, error: 'Service bookings cannot be reviewed' });
  }
  if (policy.require_completed && !isCompletedStayStatus(b.status)) {
    return res.status(400).json({
      ok: false,
      error: 'Can only review after completed stay',
      code: 'NOT_COMPLETED',
    });
  }

  const mod = policy.auto_moderate
    ? moderateReviewComment(comment ?? '')
    : { status: 'published' as const, reason: null, body: (comment ?? '').trim() };

  try {
    const row = await pool.query(
      `INSERT INTO stays.guest_reviews (
         booking_id, listing_id, host_id, guest_id, rating, categories, comment,
         moderation_status, moderation_reason
       ) VALUES ($1,$2,$3,$4,$5,$6::jsonb,$7,$8,$9)
       RETURNING *`,
      [
        booking_id,
        b.listing_id,
        req.authUser!.id,
        b.guest_id,
        overall,
        JSON.stringify(cats ?? {}),
        mod.body,
        mod.status,
        mod.reason,
      ],
    );
    const created = row.rows[0];
    return res.status(201).json({
      ok: true,
      data: {
        ...created,
        editable_until: editableUntil(created.created_at, policy.edit_window_hours).toISOString(),
      },
    });
  } catch (e: unknown) {
    if ((e as { code?: string }).code === '23505') {
      return res.status(409).json({ ok: false, error: 'Already reviewed guest', code: 'ALREADY_REVIEWED' });
    }
    throw e;
  }
});

router.patch('/guest/:id', requireAuth, async (req, res) => {
  const id = Number(req.params.id);
  const { rating, comment, categories } = req.body as {
    rating?: number;
    comment?: string;
    categories?: Record<string, number>;
  };
  const policy = await getReviewPolicy();
  const row = await pool.query(`SELECT * FROM stays.guest_reviews WHERE id = $1`, [id]);
  const r = row.rows[0];
  if (!r) return res.status(404).json({ ok: false, error: 'Not found' });
  if (Number(r.host_id) !== req.authUser!.id) {
    return res.status(403).json({ ok: false, error: 'Forbidden' });
  }
  if (!isWithinEditWindow(r.created_at, policy.edit_window_hours)) {
    return res.status(400).json({
      ok: false,
      error: 'Edit window has closed',
      code: 'EDIT_WINDOW_CLOSED',
    });
  }

  let cats = r.categories;
  if (categories !== undefined) {
    const parsed = parseCategoryRatings(categories, GUEST_REVIEW_CATEGORIES);
    if (parsed == null) return res.status(400).json({ ok: false, error: 'Invalid categories' });
    cats = parsed;
  }

  const overall = rating != null ? clampRating(rating) : Number(r.rating);
  if (overall == null) return res.status(400).json({ ok: false, error: 'Invalid rating' });

  const nextComment = comment !== undefined ? comment : r.comment;
  const mod = policy.auto_moderate
    ? moderateReviewComment(String(nextComment ?? ''))
    : {
        status: r.moderation_status as 'published',
        reason: r.moderation_reason,
        body: String(nextComment ?? ''),
      };

  const updated = await pool.query(
    `UPDATE stays.guest_reviews SET
       rating = $2,
       comment = $3,
       categories = $4::jsonb,
       moderation_status = $5,
       moderation_reason = $6,
       updated_at = NOW()
     WHERE id = $1 RETURNING *`,
    [id, overall, mod.body, JSON.stringify(cats ?? {}), mod.status, mod.reason],
  );
  return res.json({
    ok: true,
    data: {
      ...updated.rows[0],
      editable_until: editableUntil(r.created_at, policy.edit_window_hours).toISOString(),
    },
  });
});

router.post('/guest/:id/moderate', requireAuth, async (req, res) => {
  const id = Number(req.params.id);
  const { action, reason } = req.body as { action?: string; reason?: string };
  const status = mapModerationAction(action ?? '');
  if (!status) {
    return res.status(400).json({ ok: false, error: 'action must be publish, hide, or flag' });
  }
  const row = await pool.query(
    `SELECT g.*, u.is_admin
     FROM stays.guest_reviews g
     JOIN stays.users u ON u.id = $2
     WHERE g.id = $1`,
    [id, req.authUser!.id],
  );
  const r = row.rows[0];
  if (!r) return res.status(404).json({ ok: false, error: 'Not found' });
  const isGuest = Number(r.guest_id) === req.authUser!.id;
  const isHost = Number(r.host_id) === req.authUser!.id;
  if (!isGuest && !isHost && !r.is_admin) {
    return res.status(403).json({ ok: false, error: 'Forbidden' });
  }
  const updated = await pool.query(
    `UPDATE stays.guest_reviews SET
       moderation_status = $2,
       moderation_reason = COALESCE($3, moderation_reason),
       updated_at = NOW()
     WHERE id = $1 RETURNING *`,
    [id, status, reason?.trim() || null],
  );
  return res.json({ ok: true, data: updated.rows[0] });
});

/** Guest creates listing review — completed stays only. */
router.post('/', requireAuth, async (req, res) => {
  const { booking_id, rating, rating_host, comment, categories } = req.body as {
    booking_id?: number;
    rating?: number;
    rating_host?: number;
    comment?: string;
    categories?: Record<string, number>;
  };
  const overall = clampRating(rating);
  if (!booking_id || overall == null) {
    return res.status(400).json({ ok: false, error: 'booking_id and rating (1-5) required' });
  }

  const cats = parseCategoryRatings(categories, LISTING_REVIEW_CATEGORIES);
  if (categories != null && cats == null) {
    return res.status(400).json({
      ok: false,
      error: `categories must include all of: ${LISTING_REVIEW_CATEGORIES.join(', ')} (1-5)`,
    });
  }

  const policy = await getReviewPolicy();
  const booking = await pool.query(
    `SELECT b.*, l.host_id FROM stays.bookings b
     JOIN stays.listings l ON l.id = b.listing_id
     WHERE b.id = $1 AND b.guest_id = $2`,
    [booking_id, req.authUser!.id],
  );
  const b = booking.rows[0];
  if (!b) return res.status(404).json({ ok: false, error: 'Booking not found' });
  if (String(b.booking_kind ?? b.offering_type ?? '') === 'service') {
    return res.status(400).json({ ok: false, error: 'Service bookings cannot be reviewed' });
  }
  if (policy.require_completed && !isCompletedStayStatus(b.status)) {
    return res.status(400).json({
      ok: false,
      error: 'Can only review after completed stay',
      code: 'NOT_COMPLETED',
    });
  }

  const mod = policy.auto_moderate
    ? moderateReviewComment(comment ?? '')
    : { status: 'published' as const, reason: null, body: (comment ?? '').trim() };

  try {
    const row = await pool.query(
      `INSERT INTO stays.reviews (
         listing_id, booking_id, reviewer_id, rating, rating_host, comment, categories,
         moderation_status, moderation_reason, updated_at
       ) VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb,$8,$9,NOW())
       RETURNING *`,
      [
        b.listing_id,
        booking_id,
        req.authUser!.id,
        overall,
        clampRating(rating_host) ?? overall,
        mod.body,
        JSON.stringify(cats ?? {}),
        mod.status,
        mod.reason,
      ],
    );
    onReviewSubmitted(bookingFromRow(b), row.rows[0]!.id, req.authUser!.id, overall);
    const created = row.rows[0];
    return res.status(201).json({
      ok: true,
      data: {
        ...created,
        editable_until: editableUntil(created.created_at, policy.edit_window_hours).toISOString(),
      },
    });
  } catch (e: unknown) {
    if ((e as { code?: string }).code === '23505') {
      return res.status(409).json({ ok: false, error: 'Already reviewed', code: 'ALREADY_REVIEWED' });
    }
    throw e;
  }
});

router.patch('/:id', requireAuth, async (req, res) => {
  const reviewId = Number(req.params.id);
  if (!Number.isFinite(reviewId)) return res.status(404).json({ ok: false, error: 'Not found' });

  const { rating, rating_host, comment, categories } = req.body as {
    rating?: number;
    rating_host?: number;
    comment?: string;
    categories?: Record<string, number>;
  };

  const policy = await getReviewPolicy();
  const row = await pool.query(`SELECT * FROM stays.reviews WHERE id = $1`, [reviewId]);
  const r = row.rows[0];
  if (!r) return res.status(404).json({ ok: false, error: 'Not found' });
  if (Number(r.reviewer_id) !== req.authUser!.id) {
    return res.status(403).json({ ok: false, error: 'Forbidden' });
  }
  if (!isWithinEditWindow(r.created_at, policy.edit_window_hours)) {
    return res.status(400).json({
      ok: false,
      error: 'Edit window has closed',
      code: 'EDIT_WINDOW_CLOSED',
      editable_until: editableUntil(r.created_at, policy.edit_window_hours).toISOString(),
    });
  }

  let cats = r.categories;
  if (categories !== undefined) {
    const parsed = parseCategoryRatings(categories, LISTING_REVIEW_CATEGORIES);
    if (parsed == null) {
      return res.status(400).json({ ok: false, error: 'Invalid categories' });
    }
    cats = parsed;
  }

  const overall = rating != null ? clampRating(rating) : Number(r.rating);
  if (overall == null) return res.status(400).json({ ok: false, error: 'Invalid rating' });

  const nextComment = comment !== undefined ? comment : r.comment;
  const mod = policy.auto_moderate
    ? moderateReviewComment(String(nextComment ?? ''))
    : {
        status: r.moderation_status as 'published',
        reason: r.moderation_reason,
        body: String(nextComment ?? ''),
      };

  const updated = await pool.query(
    `UPDATE stays.reviews SET
       rating = $2,
       rating_host = COALESCE($3, rating_host),
       comment = $4,
       categories = $5::jsonb,
       moderation_status = $6,
       moderation_reason = $7,
       updated_at = NOW()
     WHERE id = $1
     RETURNING *`,
    [
      reviewId,
      overall,
      rating_host != null ? clampRating(rating_host) : null,
      mod.body,
      JSON.stringify(cats ?? {}),
      mod.status,
      mod.reason,
    ],
  );
  return res.json({
    ok: true,
    data: {
      ...updated.rows[0],
      editable_until: editableUntil(r.created_at, policy.edit_window_hours).toISOString(),
    },
  });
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
    `UPDATE stays.reviews SET host_reply = $2, updated_at = NOW() WHERE id = $1 RETURNING *`,
    [reviewId, public_reply.trim()],
  );
  onHostReviewReply(reviewId, req.authUser!.id);
  return res.json({ ok: true, data: updated.rows[0] });
});

router.post('/:id/moderate', requireAuth, async (req, res) => {
  const reviewId = Number(req.params.id);
  const { action, reason } = req.body as { action?: string; reason?: string };
  const status = mapModerationAction(action ?? '');
  if (!status) {
    return res.status(400).json({ ok: false, error: 'action must be publish, hide, or flag' });
  }

  const row = await pool.query(
    `SELECT r.*, l.host_id, u.is_admin
     FROM stays.reviews r
     JOIN stays.listings l ON l.id = r.listing_id
     JOIN stays.users u ON u.id = $2
     WHERE r.id = $1`,
    [reviewId, req.authUser!.id],
  );
  const r = row.rows[0];
  if (!r) return res.status(404).json({ ok: false, error: 'Not found' });
  const isHost = Number(r.host_id) === req.authUser!.id;
  const isAdmin = Boolean(r.is_admin);
  if (!isHost && !isAdmin) {
    return res.status(403).json({ ok: false, error: 'Forbidden' });
  }

  const updated = await pool.query(
    `UPDATE stays.reviews SET
       moderation_status = $2,
       moderation_reason = COALESCE($3, moderation_reason),
       updated_at = NOW()
     WHERE id = $1 RETURNING *`,
    [reviewId, status, reason?.trim() || null],
  );
  return res.json({ ok: true, data: updated.rows[0] });
});

export default router;
