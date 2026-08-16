import { Router } from 'express';
import { pool } from '../db.js';
import { requireAuth } from '../middleware/auth.js';
import { bookingFromRow, onHostReviewReply, onReviewSubmitted } from '../lib/processHooks.js';
import {
  GUEST_REVIEW_CATEGORIES,
  LISTING_REVIEW_CATEGORIES,
  averageFromCategories,
  editableUntil,
  getReviewPolicy,
  isReviewableStayStatus,
  isWithinEditWindow,
  mapModerationAction,
  moderateReviewComment,
  parseCategoryRatings,
  validatePublicComment,
} from '../lib/reviewPolicy.js';
import { notifyGuestHostReviewReply } from '../lib/notificationService.js';
import {
  recalculateListingRatings,
  tryRevealForBooking,
} from '../lib/reviewService.js';
import { checkOutDateTimeReached } from '../lib/staySchedule.js';

const router = Router();

async function loadStayForReview(bookingId: number, opts: { guestId?: number; hostId?: number }) {
  const params: unknown[] = [bookingId];
  let where = 'b.id = $1';
  if (opts.guestId != null) {
    params.push(opts.guestId);
    where += ` AND b.guest_id = $${params.length}`;
  }
  if (opts.hostId != null) {
    params.push(opts.hostId);
    where += ` AND l.host_id = $${params.length}`;
  }
  const booking = await pool.query(
    `SELECT b.*, l.host_id, l.check_out_time FROM stays.bookings b
     JOIN stays.listings l ON l.id = b.listing_id
     WHERE ${where}`,
    params,
  );
  return booking.rows[0] as Record<string, unknown> | undefined;
}

/** Ensure booking is completed once past listing check-out datetime; return false if too early. */
async function ensureCompletedAfterCheckout(b: Record<string, unknown>): Promise<boolean> {
  if (!checkOutDateTimeReached(String(b.check_out), b.check_out_time)) return false;
  if (String(b.status).toLowerCase() !== 'completed') {
    await pool.query(`UPDATE stays.bookings SET status = 'completed' WHERE id = $1`, [b.id]);
    b.status = 'completed';
  }
  return true;
}

function clampRating(n: unknown): number | null {
  const v = Number(n);
  if (!Number.isFinite(v) || v < 1 || v > 5) return null;
  return Math.round(v);
}

function mapHostFacingReview(r: Record<string, unknown>, revealed: boolean) {
  if (revealed) return r;
  return {
    id: r.id,
    listing_id: r.listing_id,
    booking_id: r.booking_id,
    listing_title: r.listing_title,
    created_at: r.created_at,
    revealed_at: null,
    pending_reveal: true,
    moderation_status: r.moderation_status,
  };
}

router.get('/mine/host', requireAuth, async (req, res) => {
  const rows = await pool.query(
    `SELECT r.id, r.listing_id, r.rating, r.rating_host, r.categories, r.comment, r.host_reply,
            r.private_feedback, r.moderation_status, r.moderation_reason, r.created_at, r.updated_at,
            r.booking_id, r.revealed_at,
            l.title AS listing_title, u.full_name AS reviewer_name
     FROM stays.reviews r
     JOIN stays.listings l ON l.id = r.listing_id
     JOIN stays.users u ON u.id = r.reviewer_id
     WHERE l.host_id = $1
     ORDER BY r.created_at DESC
     LIMIT 100`,
    [req.authUser!.id],
  );
  return res.json({
    ok: true,
    data: rows.rows.map((r) => mapHostFacingReview(r, Boolean(r.revealed_at))),
  });
});

router.get('/mine/guest', requireAuth, async (req, res) => {
  const rows = await pool.query(
    `SELECT g.id, g.booking_id, g.listing_id, g.rating, g.categories, g.comment,
            g.moderation_status, g.created_at, g.updated_at, g.revealed_at,
            l.title AS listing_title, h.full_name AS host_name
     FROM stays.guest_reviews g
     JOIN stays.listings l ON l.id = g.listing_id
     JOIN stays.users h ON h.id = g.host_id
     WHERE g.guest_id = $1
       AND g.moderation_status = 'published'
       AND g.revealed_at IS NOT NULL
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
  if (cats == null) {
    return res.status(400).json({
      ok: false,
      error: `categories must include all of: ${GUEST_REVIEW_CATEGORIES.join(', ')} (1-5)`,
    });
  }

  const policy = await getReviewPolicy();
  const b = await loadStayForReview(booking_id, { hostId: req.authUser!.id });
  if (!b) return res.status(404).json({ ok: false, error: 'Booking not found' });
  if (String(b.booking_kind ?? '') === 'service') {
    return res.status(400).json({ ok: false, error: 'Service bookings cannot be reviewed' });
  }
  if (!(await ensureCompletedAfterCheckout(b))) {
    return res.status(400).json({
      ok: false,
      error: 'Can only review after check-out time has passed',
      code: 'CHECKOUT_NOT_PASSED',
    });
  }
  if (policy.require_completed && !isReviewableStayStatus(b.status)) {
    return res.status(400).json({
      ok: false,
      error: 'Can only review after the stay is completed',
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
        JSON.stringify(cats),
        mod.body,
        mod.status,
        mod.reason,
      ],
    );
    const created = row.rows[0];
    const revealed = await tryRevealForBooking(booking_id);
    return res.status(201).json({
      ok: true,
      data: {
        ...created,
        revealed: revealed || Boolean(created.revealed_at),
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
  if (r.revealed_at) {
    await recalculateListingRatings(Number(r.listing_id));
  }
  return res.json({ ok: true, data: updated.rows[0] });
});

/** Guest creates listing review — completed stays only. */
router.post('/', requireAuth, async (req, res) => {
  const { booking_id, rating, rating_host, comment, categories, private_feedback } = req.body as {
    booking_id?: number;
    rating?: number;
    rating_host?: number;
    comment?: string;
    categories?: Record<string, number>;
    private_feedback?: string;
  };
  const cats = parseCategoryRatings(categories, LISTING_REVIEW_CATEGORIES);
  if (cats == null) {
    return res.status(400).json({
      ok: false,
      error: `categories must include all of: ${LISTING_REVIEW_CATEGORIES.join(', ')} (1-5)`,
    });
  }

  const suggested = averageFromCategories(cats);
  const overall = clampRating(rating ?? suggested);
  if (!booking_id || overall == null) {
    return res.status(400).json({ ok: false, error: 'booking_id and rating (1-5) required' });
  }

  const publicText = validatePublicComment(comment ?? '');
  if (!publicText.ok) {
    return res.status(400).json({ ok: false, error: publicText.error, code: 'COMMENT_TOO_SHORT' });
  }

  const policy = await getReviewPolicy();
  const b = await loadStayForReview(booking_id, { guestId: req.authUser!.id });
  if (!b) return res.status(404).json({ ok: false, error: 'Booking not found' });
  if (String(b.booking_kind ?? b.offering_type ?? '') === 'service') {
    return res.status(400).json({ ok: false, error: 'Service bookings cannot be reviewed' });
  }
  if (!(await ensureCompletedAfterCheckout(b))) {
    return res.status(400).json({
      ok: false,
      error: 'Can only review after check-out time has passed',
      code: 'CHECKOUT_NOT_PASSED',
    });
  }
  if (policy.require_completed && !isReviewableStayStatus(b.status)) {
    return res.status(400).json({
      ok: false,
      error: 'Can only review after the stay is completed',
      code: 'NOT_COMPLETED',
    });
  }

  const mod = policy.auto_moderate
    ? moderateReviewComment(publicText.body)
    : { status: 'published' as const, reason: null, body: publicText.body };

  const privateBody = (private_feedback ?? '').trim().slice(0, 2000);

  try {
    const row = await pool.query(
      `INSERT INTO stays.reviews (
         listing_id, booking_id, reviewer_id, rating, rating_host, comment, categories,
         private_feedback, moderation_status, moderation_reason, updated_at
       ) VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb,$8,$9,$10,NOW())
       RETURNING *`,
      [
        b.listing_id,
        booking_id,
        req.authUser!.id,
        overall,
        clampRating(rating_host) ?? overall,
        mod.body,
        JSON.stringify(cats),
        privateBody,
        mod.status,
        mod.reason,
      ],
    );
    onReviewSubmitted(bookingFromRow(b), row.rows[0]!.id, req.authUser!.id, overall);
    const created = row.rows[0];
    const revealed = await tryRevealForBooking(booking_id);
    return res.status(201).json({
      ok: true,
      data: {
        ...created,
        // Never echo private feedback to other party via this payload for guest (they wrote it)
        revealed: revealed || Boolean(created.revealed_at),
        pending_reveal: !(revealed || created.revealed_at),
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

  const { rating, rating_host, comment, categories, private_feedback } = req.body as {
    rating?: number;
    rating_host?: number;
    comment?: string;
    categories?: Record<string, number>;
    private_feedback?: string;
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

  let nextComment = comment !== undefined ? comment : r.comment;
  if (comment !== undefined) {
    const publicText = validatePublicComment(comment);
    if (!publicText.ok) {
      return res.status(400).json({ ok: false, error: publicText.error, code: 'COMMENT_TOO_SHORT' });
    }
    nextComment = publicText.body;
  }

  const mod = policy.auto_moderate
    ? moderateReviewComment(String(nextComment ?? ''))
    : {
        status: r.moderation_status as 'published',
        reason: r.moderation_reason,
        body: String(nextComment ?? ''),
      };

  const privateBody =
    private_feedback !== undefined
      ? String(private_feedback).trim().slice(0, 2000)
      : r.private_feedback;

  const updated = await pool.query(
    `UPDATE stays.reviews SET
       rating = $2,
       rating_host = COALESCE($3, rating_host),
       comment = $4,
       categories = $5::jsonb,
       private_feedback = $6,
       moderation_status = $7,
       moderation_reason = $8,
       updated_at = NOW()
     WHERE id = $1
     RETURNING *`,
    [
      reviewId,
      overall,
      rating_host != null ? clampRating(rating_host) : null,
      mod.body,
      JSON.stringify(cats ?? {}),
      privateBody,
      mod.status,
      mod.reason,
    ],
  );
  if (r.revealed_at) {
    await recalculateListingRatings(Number(r.listing_id));
  }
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
    `SELECT r.*, l.host_id, l.title AS listing_title FROM stays.reviews r
     JOIN stays.listings l ON l.id = r.listing_id
     WHERE r.id = $1`,
    [reviewId],
  );
  const r = row.rows[0];
  if (!r) return res.status(404).json({ ok: false, error: 'Not found' });
  if (r.host_id !== req.authUser!.id) {
    return res.status(403).json({ ok: false, error: 'Forbidden' });
  }
  if (!r.revealed_at) {
    return res.status(400).json({
      ok: false,
      error: 'Review is not revealed yet',
      code: 'NOT_REVEALED',
    });
  }
  if (String(r.host_reply ?? '').trim()) {
    return res.status(400).json({
      ok: false,
      error: 'Host can reply only once',
      code: 'REPLY_EXISTS',
    });
  }
  const replyText = public_reply.trim();
  const updated = await pool.query(
    `UPDATE stays.reviews SET host_reply = $2, updated_at = NOW() WHERE id = $1 RETURNING *`,
    [reviewId, replyText],
  );
  onHostReviewReply(reviewId, req.authUser!.id);

  const guestId = Number(r.reviewer_id);
  if (guestId && guestId !== req.authUser!.id) {
    void notifyGuestHostReviewReply({
      guestId,
      reviewId,
      listingId: Number(r.listing_id),
      bookingId: r.booking_id != null ? Number(r.booking_id) : null,
      listingTitle: String(r.listing_title ?? ''),
      replyPreview: replyText,
    }).catch((err) => console.warn('[reviews] host-reply notify:', err));
  }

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
  if (r.revealed_at) {
    await recalculateListingRatings(Number(r.listing_id));
  }
  return res.json({ ok: true, data: updated.rows[0] });
});

export default router;
