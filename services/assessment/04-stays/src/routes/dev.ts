import { Router } from 'express';
import { pool } from '../db.js';
import { requireAuth } from '../middleware/auth.js';
import { BookingState } from '../bookingEngine/states.js';
import { bookingFromRow, onBookingUpdated } from '../lib/processHooks.js';
import { checkoutDatePassed, toDateKey } from '../lib/reviewService.js';

const router = Router();

function devOnly(_req: import('express').Request, res: import('express').Response, next: import('express').NextFunction) {
  if (process.env.NODE_ENV === 'production') {
    return res.status(404).json({ ok: false, error: 'Not found' });
  }
  next();
}

router.use(devOnly);

/**
 * TEST ONLY — local/dev utility. Never mounted in production.
 *
 * Forces a booking to FSM status `completed` without Stripe or the normal
 * check-in → check-out → complete path. Does NOT set payment_intent_id or refund fields.
 *
 * By default also sets paid_at when still null (fake timestamp for dev flows that
 * expect a paid booking). Opt out with ?set_paid_at=0. Response meta.test_paid_at
 * flags any synthetic paid_at — never from a Stripe webhook.
 *
 * Reviews require status=completed AND check_out <= today (see review_policy);
 * paid_at is NOT checked for review eligibility.
 */
router.post('/bookings/:id/force-complete', requireAuth, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isFinite(id) || id <= 0) {
    return res.status(400).json({ ok: false, error: 'Invalid booking id' });
  }

  const row = await pool.query(
    `SELECT b.*, l.host_id, l.offering_type
     FROM stays.bookings b
     JOIN stays.listings l ON l.id = b.listing_id
     WHERE b.id = $1`,
    [id],
  );
  const b = row.rows[0];
  if (!b) return res.status(404).json({ ok: false, error: 'Booking not found' });

  const uid = req.authUser!.id;
  if (Number(b.guest_id) !== uid && Number(b.host_id) !== uid) {
    return res.status(403).json({ ok: false, error: 'Forbidden' });
  }

  const previousStatus = String(b.status);
  const setPaidAt =
    req.query.set_paid_at !== '0' &&
    req.query.set_paid_at !== 'false' &&
    (req.body as { set_paid_at?: boolean } | undefined)?.set_paid_at !== false;
  const hadPaidAt = b.paid_at != null;

  const updated = await pool.query(
    setPaidAt && !hadPaidAt
      ? `UPDATE stays.bookings SET status = $2, paid_at = NOW() WHERE id = $1 RETURNING *`
      : `UPDATE stays.bookings SET status = $2 WHERE id = $1 RETURNING *`,
    [id, BookingState.Completed],
  );
  const booking = updated.rows[0]!;

  onBookingUpdated(
    bookingFromRow(booking),
    String(b.offering_type ?? 'home'),
    'BOOKING_COMPLETED',
    uid,
    Number(b.guest_id) === uid ? 'GUEST' : 'HOST',
    'dev_force_complete',
  );

  const checkOut = toDateKey(booking.check_out);
  const checkoutPassed = checkoutDatePassed(checkOut);

  return res.json({
    ok: true,
    data: booking,
    meta: {
      test_only: true,
      previous_status: previousStatus,
      /** No completed_at column — FSM uses status only. */
      completed_at: null,
      test_paid_at: setPaidAt
        ? {
            requested: true,
            applied: !hadPaidAt,
            preserved_existing: hadPaidAt,
            warning: hadPaidAt
              ? 'paid_at already set — left unchanged (not overwritten by dev endpoint).'
              : 'TEST ONLY — paid_at set by dev force-complete; not from Stripe payment_intent.succeeded.',
          }
        : { requested: false },
      checkout_passed: checkoutPassed,
      review_eligible: checkoutPassed && String(booking.booking_kind ?? '') !== 'service',
      note: checkoutPassed
        ? 'Booking forced to completed; reviews allowed if none exist yet.'
        : 'Status is completed, but check_out is still in the future — reviews stay blocked until checkout date passes.',
    },
  });
});

/**
 * TEST ONLY — backdate check_in / check_out on a booking for review eligibility testing.
 * Does not change status or payment fields.
 */
router.post('/bookings/:id/backdate-stay', requireAuth, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isFinite(id) || id <= 0) {
    return res.status(400).json({ ok: false, error: 'Invalid booking id' });
  }

  const { check_in, check_out } = req.body as { check_in?: string; check_out?: string };
  if (!check_in || !check_out) {
    return res.status(400).json({ ok: false, error: 'check_in and check_out required (YYYY-MM-DD)' });
  }
  if (check_out > new Date().toISOString().slice(0, 10)) {
    return res.status(400).json({
      ok: false,
      error: 'check_out must be on or before today for review eligibility',
    });
  }
  if (check_out <= check_in) {
    return res.status(400).json({ ok: false, error: 'check_out must be after check_in' });
  }

  const row = await pool.query(
    `SELECT b.*, l.host_id FROM stays.bookings b
     JOIN stays.listings l ON l.id = b.listing_id
     WHERE b.id = $1`,
    [id],
  );
  const b = row.rows[0];
  if (!b) return res.status(404).json({ ok: false, error: 'Booking not found' });

  const uid = req.authUser!.id;
  if (Number(b.guest_id) !== uid && Number(b.host_id) !== uid) {
    return res.status(403).json({ ok: false, error: 'Forbidden' });
  }

  const nights = Math.max(
    1,
    Math.round(
      (new Date(check_out).getTime() - new Date(check_in).getTime()) / (24 * 60 * 60 * 1000),
    ),
  );

  const updated = await pool.query(
    `UPDATE stays.bookings
     SET check_in = $2::date, check_out = $3::date, nights = $4
     WHERE id = $1 RETURNING *`,
    [id, check_in, check_out, nights],
  );
  const booking = updated.rows[0]!;
  const checkoutPassed = checkoutDatePassed(booking.check_out);

  return res.json({
    ok: true,
    data: booking,
    meta: {
      test_only: true,
      previous_check_in: toDateKey(b.check_in),
      previous_check_out: toDateKey(b.check_out),
      checkout_passed: checkoutPassed,
      review_eligible:
        checkoutPassed &&
        String(booking.status) === BookingState.Completed &&
        String(booking.booking_kind ?? '') !== 'service',
      warning: 'TEST ONLY — dates backdated for dev review testing.',
    },
  });
});

export default router;
