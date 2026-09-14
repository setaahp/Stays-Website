import { Router } from 'express';
import { pool } from '../db.js';
import { requireAuth } from '../middleware/auth.js';
import { verifyUserLimiter } from '../middleware/rateLimits.js';
import { requireDemoSandbox } from '../middleware/requireDemoSandbox.js';
import { BookingState } from '../bookingEngine/states.js';
import { bookingFromRow, onBookingUpdated } from '../lib/processHooks.js';
import { checkoutDatePassed, toDateKey } from '../lib/reviewService.js';
import { getBookingPaidAt, recordDemoPayment, DemoPaymentForbiddenError } from '../lib/bookingPayments.js';

const router = Router();

/** Dev routes require PAYMENT_MODE=demo and non-production NODE_ENV. */
router.use(requireDemoSandbox);

/**
 * TEST ONLY — forces booking to FSM status `completed`.
 * Optionally records a demo payment row (not Stripe).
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
  const hadPaidAt = (await getBookingPaidAt(id)) != null;

  if (setPaidAt && !hadPaidAt) {
    try {
      await recordDemoPayment({
        bookingId: id,
        amount: Number(b.total_price) || 1,
      });
    } catch (err) {
      if (err instanceof DemoPaymentForbiddenError) {
        return res.status(500).json({
          ok: false,
          error: err.message,
          code: err.code,
          hint: 'Set PAYMENT_MODE=demo (and keep NODE_ENV non-production) for demo payment rows',
        });
      }
      throw err;
    }
  }

  const updated = await pool.query(
    `UPDATE stays.bookings SET status = $2 WHERE id = $1 RETURNING *`,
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
  const paidAt = await getBookingPaidAt(id);

  return res.json({
    ok: true,
    data: { ...booking, paid_at: paidAt },
    meta: {
      test_only: true,
      previous_status: previousStatus,
      completed_at: null,
      test_paid_at: setPaidAt
        ? {
            requested: true,
            applied: !hadPaidAt,
            preserved_existing: hadPaidAt,
            warning: hadPaidAt
              ? 'payment already succeeded — left unchanged.'
              : 'TEST ONLY — demo payment recorded by force-complete; not from Stripe.',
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

  const updated = await pool.query(
    `UPDATE stays.bookings SET check_in = $2::date, check_out = $3::date,
       nights = GREATEST(1, ($3::date - $2::date))
     WHERE id = $1 RETURNING *`,
    [id, check_in, check_out],
  );

  return res.json({
    ok: true,
    data: updated.rows[0],
    meta: { test_only: true },
  });
});

/** TEST ONLY — flips identity_verified for demo checkout / host trust UI. */
router.post('/verify-identity', requireAuth, verifyUserLimiter, async (req, res) => {
  const uid = req.authUser!.id;
  await pool.query(`UPDATE stays.users SET identity_verified = true WHERE id = $1`, [uid]);
  const me = await pool.query(
    `SELECT id, email, full_name, email_verified, phone_verified, identity_verified FROM stays.users WHERE id = $1`,
    [uid],
  );
  return res.json({
    ok: true,
    message: 'Demo identity verification applied',
    user: me.rows[0],
    meta: { test_only: true },
  });
});

export default router;
