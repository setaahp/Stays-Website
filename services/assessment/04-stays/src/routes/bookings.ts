import { Router } from 'express';
import { randomBytes } from 'node:crypto';
import { pool } from '../db.js';
import { requireAuth } from '../middleware/auth.js';
import {
  paymentIpLimiter,
  paymentUserLimiter,
} from '../middleware/rateLimits.js';
import {
  asIsoDate,
  calcRefundAmount,
  cancelTierIfCancelledNow,
  cancellationDeadlineDate,
  freeCancellationBeforeDate,
  nightsBetween,
} from '../lib/bookingHelpers.js';
import { isOfferingGuestBookable } from '../lib/demoSandbox.js';
import { getInventoryHoldStatuses, getPlatformBookingSettings } from '../lib/platformBookingSettings.js';
import { resolveListingStayRules, validateStayRules } from '../lib/stayRules.js';
import {
  approveBooking,
  BookingValidationError,
  createStayBooking,
  emitHostBookingRequestNotification,
  handleHostResponse,
  hasUnavailableDates,
  rejectBooking,
} from '../lib/bookingService.js';
import { buildBookingProcessView } from '../lib/bookingProgress.js';
import {
  demoPaymentsAllowed,
  DemoPaymentForbiddenError,
  getBookingPaidAt,
  recordDemoPayment,
} from '../lib/bookingPayments.js';
import { isReviewableStayStatus } from '../lib/reviewPolicy.js';
import {
  checkOutDateTimeReached,
  DEFAULT_CHECK_IN_TIME,
  DEFAULT_CHECK_OUT_TIME,
  listingDateTime,
  normalizeClockTime,
} from '../lib/staySchedule.js';
import { isServiceAvailable, serviceAreaMessage } from '../lib/serviceArea.js';
import { checkGuestMayBook, checkGuestEmailVerifiedForBooking } from '../lib/guestVerification.js';
import { checkHostMayAcceptBookings, HOST_PAYOUT_READY_SQL_H } from '../lib/hostPayout.js';
import {
  applySessionBookingDiscounts,
  parsePricingDiscountsJson,
} from '../lib/pricingDiscounts.js';
import {
  hasSoftLockConflict,
  releaseSoftLock,
  SOFT_LOCK_MINUTES,
  upsertSoftLock,
} from '../lib/bookingLocks.js';
import {
  bookingFromRow,
  onBookingCreated,
  onBookingUpdated,
} from '../lib/processHooks.js';
import {
  BookingEngineError,
  cancelBooking,
  checkIn as engineCheckIn,
  checkOut as engineCheckOut,
  complete as engineComplete,
  guestPay,
  isPgInventoryConflict,
  previewTripChange,
  requestTripChange,
} from '../bookingEngine/actions.js';
import { bookingTimeline, currentState, resolveMode } from '../bookingEngine/machine.js';
const router = Router();

function mapBookingError(err: unknown, res: import('express').Response): boolean {
  if (err instanceof DemoPaymentForbiddenError) {
    res.status(403).json({ ok: false, error: err.message, code: err.code });
    return true;
  }
  if (isPgInventoryConflict(err)) {
    res.status(409).json({ ok: false, error: 'Dates not available', code: 'DATE_CONFLICT' });
    return true;
  }
  if (err instanceof BookingValidationError || err instanceof BookingEngineError) {
    const code = err.code;
    const status =
      code === 'NOT_FOUND' ? 404
      : code === 'FORBIDDEN' ||
          code === 'GUEST_NOT_VERIFIED' ||
          code === 'GUEST_EMAIL_NOT_VERIFIED' ||
          code === 'HOST_SHABA_NOT_REGISTERED' ||
          code === 'HOST_SHABA_PENDING' ||
          code === 'HOST_SHABA_REJECTED'
        ? 403
      : code === 'UNAUTHORIZED' ? 401
      : code === 'DATE_CONFLICT' ? 409
      : code === 'STRIPE_NOT_CONFIGURED' || code === 'ZARINPAL_NOT_CONFIGURED' ? 503
      : code === 'STRIPE_REFUND_FAILED' || code === 'ZARINPAL_REQUEST_FAILED' ? 502
      : code === 'AMOUNT_MISMATCH' ||
          code === 'CURRENCY_MISMATCH' ||
          code === 'PAYMENT_INTENT_INVALID' ||
          code === 'ZARINPAL_VERIFY_FAILED' ||
          code === 'ZARINPAL_PAYMENT_FAILED'
        ? 409
      : code === 'ZARINPAL_INVALID_CALLBACK' ||
          code === 'INVALID_DATES' ||
          code === 'VALIDATION' ||
          code === 'INVALID_INPUT'
        ? 422
      : 422;
    res.status(status).json({ ok: false, error: err.message, code });
    return true;
  }
  if (err instanceof Error && err.message === 'Database Update Failed') {
    res.status(500).json({ ok: false, error: 'Database Update Failed' });
    return true;
  }
  return false;
}

function enrichBookingSchedule(b: Record<string, unknown>) {
  const checkInTime = normalizeClockTime(b.check_in_time, DEFAULT_CHECK_IN_TIME);
  const checkOutTime = normalizeClockTime(b.check_out_time, DEFAULT_CHECK_OUT_TIME);
  const checkInAt = listingDateTime(String(b.check_in), checkInTime, DEFAULT_CHECK_IN_TIME);
  const checkOutAt = listingDateTime(String(b.check_out), checkOutTime, DEFAULT_CHECK_OUT_TIME);
  return {
    ...b,
    check_in_time: checkInTime,
    check_out_time: checkOutTime,
    access_instructions: String(b.access_instructions ?? ''),
    check_in_at: checkInAt.toISOString(),
    check_out_at: checkOutAt.toISOString(),
  };
}

async function hasBookingConflict(
  listingId: number,
  checkIn: string,
  checkOut: string,
  excludeBookingId?: number,
  preparationDays = 0,
): Promise<boolean> {
  const holdStatuses = await getInventoryHoldStatuses();
  const prep = Math.max(0, Math.floor(Number(preparationDays) || 0));
  const params: unknown[] = [listingId, checkIn, checkOut, holdStatuses, prep];
  // Same prep buffer as createStayBooking: prior stay's check_out + prep overlaps requested check_in.
  let sql = `SELECT 1 FROM stays.bookings
     WHERE listing_id = $1 AND status = ANY($4::text[])
       AND check_in < $3::date
       AND (check_out + ($5::int * INTERVAL '1 day')) > $2::date`;
  if (excludeBookingId) {
    sql += ' AND id <> $6';
    params.push(excludeBookingId);
  }
  sql += ' LIMIT 1';
  const conflict = await pool.query(sql, params);
  return conflict.rowCount! > 0;
}

async function hasDateConflict(
  listingId: number,
  checkIn: string,
  checkOut: string,
  excludeBookingId?: number,
  excludeLockGuestId?: number,
  preparationDays = 0,
): Promise<boolean> {
  if (await hasBookingConflict(listingId, checkIn, checkOut, excludeBookingId, preparationDays)) {
    return true;
  }
  return hasSoftLockConflict(listingId, checkIn, checkOut, excludeLockGuestId);
}

import { releaseSessionSpot } from '../lib/sessionSpots.js';
router.post('/soft-lock', requireAuth, async (req, res) => {
  const body = req.body as { listing_id?: number; check_in?: string; check_out?: string };
  const { listing_id, check_in, check_out } = body;
  if (!listing_id || !check_in || !check_out) {
    return res.status(400).json({ ok: false, error: 'listing_id, check_in, check_out required' });
  }
  if (nightsBetween(check_in, check_out) < 1) {
    return res.status(400).json({ ok: false, error: 'check_out must be after check_in', code: 'INVALID_DATES' });
  }

  const listing = await pool.query(
    `SELECT id, minimum_stay, maximum_stay, advance_notice_days, allow_same_day_booking,
            booking_window_days, preparation_time_days
     FROM stays.listings WHERE id = $1 AND listing_status = 'published' AND is_active = true`,
    [listing_id],
  );
  if (!listing.rows[0]) {
    return res.status(404).json({ ok: false, error: 'Listing not found' });
  }

  const platform = await getPlatformBookingSettings();
  const stayRules = resolveListingStayRules(listing.rows[0], platform);
  const stayErr = validateStayRules(check_in, check_out, stayRules);
  if (stayErr) {
    return res.status(400).json({ ok: false, error: stayErr.message, code: stayErr.code });
  }

  if (await hasBookingConflict(listing_id, check_in, check_out, undefined, stayRules.preparation_time_days)) {
    return res.status(409).json({ ok: false, error: 'Dates not available', code: 'DATE_CONFLICT' });
  }

  try {
    const lock = await upsertSoftLock(listing_id, req.authUser!.id, check_in, check_out);
    return res.json({
      ok: true,
      data: {
        id: lock.id,
        expires_at: lock.expires_at,
        minutes: SOFT_LOCK_MINUTES,
      },
    });
  } catch (err: unknown) {
    if (err instanceof Error && err.message === 'LOCK_CONFLICT') {
      return res.status(409).json({
        ok: false,
        error: 'Someone else is booking these dates — try different dates',
      });
    }
    throw err;
  }
});

router.delete('/soft-lock/:id', requireAuth, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isFinite(id)) {
    return res.status(400).json({ ok: false, error: 'Invalid lock id' });
  }
  await releaseSoftLock(id, req.authUser!.id);
  return res.json({ ok: true });
});

router.get('/mine', requireAuth, async (req, res) => {
  const as = typeof req.query.as === 'string' ? req.query.as : 'guest';
  let sql: string;
  let params: unknown[];
  if (as === 'host') {
    sql = `
      SELECT b.*, l.title AS listing_title, l.city, l.photos, l.cancellation_policy, l.offering_type,
        l.check_in_time, l.check_out_time, l.access_instructions,
        g.full_name AS guest_name, g.email AS guest_email, g.avatar_url AS guest_avatar_url,
        ls.starts_at AS session_starts_at, ls.label AS session_label
      FROM stays.bookings b
      JOIN stays.listings l ON l.id = b.listing_id
      JOIN stays.users g ON g.id = b.guest_id
      LEFT JOIN stays.listing_sessions ls ON ls.id = b.session_id
      WHERE l.host_id = $1
      ORDER BY b.check_in DESC`;
    params = [req.authUser!.id];
  } else {
    sql = `
      SELECT b.*, l.title AS listing_title, l.city, l.photos, l.cancellation_policy, l.offering_type,
        l.check_in_time, l.check_out_time, l.access_instructions,
        h.full_name AS host_name,
        ${HOST_PAYOUT_READY_SQL_H} AS host_payouts_ready,
        COALESCE(h.shaba_verification_status, 'not_submitted') AS host_shaba_verification_status,
        ls.starts_at AS session_starts_at, ls.label AS session_label
      FROM stays.bookings b
      JOIN stays.listings l ON l.id = b.listing_id
      JOIN stays.users h ON h.id = l.host_id
      LEFT JOIN stays.listing_sessions ls ON ls.id = b.session_id
      WHERE b.guest_id = $1
      ORDER BY b.check_in DESC`;
    params = [req.authUser!.id];
  }
  const rows = await pool.query(sql, params);
  return res.json({
    ok: true,
    data: rows.rows.map((b) => enrichBookingSchedule(b)),
  });
});

router.get('/:id', requireAuth, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isFinite(id)) {
    return res.status(400).json({ ok: false, error: 'Invalid booking id' });
  }
  const row = await pool.query(
    `SELECT b.*, l.title AS listing_title, l.city, l.photos, l.cancellation_policy, l.offering_type, l.host_id,
      l.check_in_time, l.check_out_time, l.access_instructions,
      g.full_name AS guest_name, g.email AS guest_email,
      h.full_name AS host_name,
      ${HOST_PAYOUT_READY_SQL_H} AS host_payouts_ready,
      COALESCE(h.shaba_verification_status, 'not_submitted') AS host_shaba_verification_status,
      ls.starts_at AS session_starts_at, ls.label AS session_label
     FROM stays.bookings b
     JOIN stays.listings l ON l.id = b.listing_id
     JOIN stays.users g ON g.id = b.guest_id
     JOIN stays.users h ON h.id = l.host_id
     LEFT JOIN stays.listing_sessions ls ON ls.id = b.session_id
     WHERE b.id = $1`,
    [id],
  );
  const b = row.rows[0];
  if (!b) return res.status(404).json({ ok: false, error: 'Not found' });
  const uid = req.authUser!.id;
  if (b.guest_id !== uid && b.host_id !== uid) {
    return res.status(403).json({ ok: false, error: 'Forbidden' });
  }
  return res.json({ ok: true, data: enrichBookingSchedule(b) });
});

router.post('/', requireAuth, async (req, res) => {
  const body = req.body as {
    listing_id?: number;
    check_in?: string;
    check_out?: string;
    guests?: number;
    message_to_host?: string;
    session_id?: number;
    service_address?: string;
    service_type?: string;
    booking_kind?: string;
    booking_source?: string;
  };
  const { listing_id, guests, message_to_host, session_id, service_address, service_type } = body;
  if (!listing_id) {
    return res.status(400).json({ ok: false, error: 'listing_id required' });
  }

  const listing = await pool.query(
    `SELECT * FROM stays.listings WHERE id = $1 AND listing_status = 'published' AND is_active = true`,
    [listing_id],
  );
  const l = listing.rows[0];
  if (!l) return res.status(404).json({ ok: false, error: 'Listing not found' });

  const offering = (l.offering_type ?? 'home') as string;
  if (!isOfferingGuestBookable(offering)) {
    return res.status(403).json({
      ok: false,
      error: 'This offering type is not open for booking yet',
      code: 'OFFERING_NOT_BOOKABLE',
    });
  }
  const guestCount = Math.max(1, guests ?? 1);

  const emailGate = await checkGuestEmailVerifiedForBooking(req.authUser!.id);
  if (!emailGate.ok) {
    return res.status(403).json({ ok: false, error: emailGate.message, code: emailGate.code });
  }

  const guestGate = await checkGuestMayBook(l, req.authUser!.id);
  if (!guestGate.ok) {
    return res.status(403).json({ ok: false, error: guestGate.message, code: guestGate.code });
  }

  const hostGate = await checkHostMayAcceptBookings(Number(l.host_id));
  if (!hostGate.ok) {
    return res.status(403).json({ ok: false, error: hostGate.message, code: hostGate.code });
  }

  if (offering === 'experience' || body.booking_kind === 'experience') {
    if (l.host_id === req.authUser!.id) {
      return res.status(400).json({ ok: false, error: 'Cannot book your own listing' });
    }
    if (!session_id) {
      return res.status(400).json({ ok: false, error: 'session_id required for experience bookings' });
    }
    const sess = await pool.query(
      `SELECT * FROM stays.listing_sessions WHERE id = $1 AND listing_id = $2 AND status = 'open'`,
      [session_id, listing_id],
    );
    const s = sess.rows[0];
    if (!s) return res.status(404).json({ ok: false, error: 'Session not found' });
    const spotsLeft = Number(s.capacity) - Number(s.spots_booked);
    if (guestCount > spotsLeft) {
      return res.status(409).json({
        ok: false,
        error: `Not enough spots left (${spotsLeft} available)`,
      });
    }
    if (guestCount > l.max_guests) {
      return res.status(400).json({ ok: false, error: 'Too many guests for this experience' });
    }

    const startDate = new Date(s.starts_at).toISOString().slice(0, 10);
    const endDate = new Date(s.ends_at);
    endDate.setDate(endDate.getDate() + 1);
    const checkOut = endDate.toISOString().slice(0, 10);
    const perPerson = l.price_per_night;
    const grossSubtotal = perPerson * guestCount;
    const discounted = applySessionBookingDiscounts({
      grossSubtotal,
      guestCount,
      sessionStartIso: String(s.starts_at),
      listingCreatedAt: l.created_at,
      discounts: parsePricingDiscountsJson(l.pricing_discounts) ?? {},
    });
    const subtotal = discounted.subtotal;
    const serviceFee = Math.round(subtotal * 0.12);
    const total = subtotal + serviceFee;
    const qrToken = randomBytes(16).toString('hex');

    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const lockedSess = await client.query(
        `SELECT * FROM stays.listing_sessions WHERE id = $1 AND listing_id = $2 AND status = 'open' FOR UPDATE`,
        [session_id, listing_id],
      );
      const locked = lockedSess.rows[0];
      if (!locked) {
        await client.query('ROLLBACK');
        return res.status(409).json({ ok: false, error: 'Session not found or no longer open' });
      }
      const lockedSpotsLeft = Number(locked.capacity) - Number(locked.spots_booked);
      if (guestCount > lockedSpotsLeft) {
        await client.query('ROLLBACK');
        return res.status(409).json({
          ok: false,
          error: `Not enough spots left (${lockedSpotsLeft} available)`,
        });
      }
      // Demo-only free confirm. Otherwise reserve capacity as waiting_for_payment (real PSP).
      const experienceDemoCharge = demoPaymentsAllowed();
      const experienceStatus = experienceDemoCharge ? 'confirmed' : 'waiting_for_payment';
      const row = await client.query(
        `INSERT INTO stays.bookings (
        listing_id, guest_id, check_in, check_out, guests, nights,
        nightly_price, cleaning_fee, service_fee, total_price, status, message_to_host,
        session_id, booking_kind, qr_token, booking_mode
      ) VALUES ($1,$2,$3,$4,$5,1,$6,0,$7,$8,$9,$10,$11,'experience',$12,'instant_book')
      RETURNING *`,
        [
          listing_id,
          req.authUser!.id,
          startDate,
          checkOut,
          guestCount,
          perPerson,
          serviceFee,
          total,
          experienceStatus,
          message_to_host ?? '',
          session_id,
          qrToken,
        ],
      );
      if (experienceDemoCharge) {
        await recordDemoPayment({
          bookingId: Number(row.rows[0].id),
          amount: total,
          client,
        });
      }
      const newBooked = Number(locked.spots_booked) + guestCount;
      const newStatus = newBooked >= Number(locked.capacity) ? 'full' : 'open';
      await client.query(
        `UPDATE stays.listing_sessions SET spots_booked = $1, status = $2 WHERE id = $3`,
        [newBooked, newStatus, session_id],
      );
      await client.query('COMMIT');
      void onBookingCreated(
        bookingFromRow(row.rows[0]),
        'experience',
        req.authUser!.id,
      ).catch((err) => console.warn('[stays] booking process sync:', err));
      return res.status(201).json({ ok: true, data: row.rows[0] });
    } catch (err) {
      await client.query('ROLLBACK');
      if (isPgInventoryConflict(err)) {
        return res.status(409).json({
          ok: false,
          error: 'Not enough spots left (session conflict)',
          code: 'DATE_CONFLICT',
        });
      }
      throw err;
    } finally {
      client.release();
    }
  }

  if (offering === 'service' || body.booking_kind === 'service') {
    if (l.host_id === req.authUser!.id) {
      return res.status(400).json({ ok: false, error: 'Cannot book your own listing' });
    }
    if (!session_id || !service_address?.trim() || !service_type?.trim()) {
      return res.status(400).json({
        ok: false,
        error: 'session_id, service_address, and service_type required',
      });
    }
    if (!isServiceAvailable(l.service_area, service_address, l.city)) {
      return res.status(400).json({ ok: false, error: serviceAreaMessage() });
    }
    if (guestCount > l.max_guests) {
      return res.status(400).json({ ok: false, error: 'Too many guests for this service' });
    }

    const serviceTypes = Array.isArray(l.service_types) ? l.service_types : [];
    const pkg = serviceTypes.find(
      (t: { id?: string }) => String(t.id) === String(service_type),
    ) as { price?: number } | undefined;
    const basePrice = pkg?.price != null ? Number(pkg.price) : l.price_per_night;

    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const lockedSess = await client.query(
        `SELECT * FROM stays.listing_sessions WHERE id = $1 AND listing_id = $2 AND status = 'open' FOR UPDATE`,
        [session_id, listing_id],
      );
      const s = lockedSess.rows[0];
      if (!s) {
        await client.query('ROLLBACK');
        return res.status(404).json({ ok: false, error: 'Time slot not available' });
      }
      if (Number(s.spots_booked) >= Number(s.capacity)) {
        await client.query('ROLLBACK');
        return res.status(409).json({ ok: false, error: 'This time slot is already booked' });
      }

      const discounted = applySessionBookingDiscounts({
        grossSubtotal: basePrice,
        guestCount,
        sessionStartIso: String(s.starts_at),
        listingCreatedAt: l.created_at,
        discounts: parsePricingDiscountsJson(l.pricing_discounts) ?? {},
      });
      const subtotal = discounted.subtotal;
      const serviceFee = Math.round(subtotal * 0.12);
      const total = subtotal + serviceFee;

      const startDate = new Date(s.starts_at).toISOString().slice(0, 10);
      const endDate = new Date(s.ends_at);
      endDate.setDate(endDate.getDate() + 1);

      const row = await client.query(
        `INSERT INTO stays.bookings (
          listing_id, guest_id, check_in, check_out, guests, nights,
          nightly_price, cleaning_fee, service_fee, total_price, status, message_to_host,
          session_id, booking_kind, service_address, service_type, booking_mode
        ) VALUES ($1,$2,$3,$4,$5,1,$6,0,$7,$8,'waiting_for_host_approval',$9,$10,'service',$11,$12,'request_to_book')
        RETURNING *`,
        [
          listing_id,
          req.authUser!.id,
          startDate,
          endDate.toISOString().slice(0, 10),
          guestCount,
          basePrice,
          serviceFee,
          total,
          message_to_host ?? '',
          session_id,
          service_address.trim(),
          service_type,
        ],
      );
      await client.query(
        `UPDATE stays.listing_sessions
         SET spots_booked = spots_booked + 1,
             status = CASE WHEN spots_booked + 1 >= capacity THEN 'full' ELSE status END
         WHERE id = $1`,
        [session_id],
      );
      await client.query('COMMIT');
      void onBookingCreated(
        bookingFromRow(row.rows[0]),
        'service',
        req.authUser!.id,
      ).catch((err) => console.warn('[stays] booking process sync:', err));
      void emitHostBookingRequestNotification(row.rows[0]!.id).catch(() => {});
      return res.status(201).json({ ok: true, data: row.rows[0] });
    } catch (err) {
      await client.query('ROLLBACK');
      if (isPgInventoryConflict(err)) {
        return res.status(409).json({
          ok: false,
          error: 'This time slot is already booked',
          code: 'DATE_CONFLICT',
        });
      }
      throw err;
    } finally {
      client.release();
    }
  }

  const { check_in, check_out } = body;
  if (!check_in || !check_out) {
    return res.status(400).json({ ok: false, error: 'check_in, check_out required' });
  }

  try {
    const row = await createStayBooking({
      listing: {
        id: l.id,
        host_id: l.host_id,
        price_per_night: l.price_per_night,
        cleaning_fee: l.cleaning_fee,
        max_guests: l.max_guests,
        instant_book: Boolean(l.instant_book),
      },
      guestId: req.authUser!.id,
      checkIn: check_in,
      checkOut: check_out,
      guests: guestCount,
      messageToHost: message_to_host,
      bookingSource: body.booking_source,
    });
    return res.status(201).json({ ok: true, data: row });
  } catch (err) {
    if (mapBookingError(err, res)) return;
    throw err;
  }
});

/** Multi-step checkout confirm — revalidates price/availability under row lock. */
router.post('/checkout', requireAuth, paymentIpLimiter, paymentUserLimiter, async (req, res) => {
  const body = req.body as {
    listing_id?: number;
    check_in?: string;
    check_out?: string;
    guests?: number;
    message_to_host?: string;
    expected_total?: number;
    booking_source?: string;
  };
  const listing_id = Number(body.listing_id);
  const check_in = body.check_in;
  const check_out = body.check_out;
  const guestCount = Math.max(1, Number(body.guests) || 1);
  if (!listing_id || !check_in || !check_out) {
    return res.status(400).json({ ok: false, error: 'listing_id, check_in, check_out required' });
  }

  const listingRow = await pool.query(
    `SELECT id, host_id, price_per_night, cleaning_fee, max_guests, instant_book,
            listing_status, is_active, require_verified_guest, title
     FROM stays.listings WHERE id = $1`,
    [listing_id],
  );
  const l = listingRow.rows[0];
  if (!l || l.listing_status !== 'published' || !l.is_active) {
    return res.status(404).json({ ok: false, error: 'Listing not found' });
  }
  if (Number(l.host_id) === req.authUser!.id) {
    return res.status(400).json({ ok: false, error: 'Cannot book your own listing' });
  }

  const emailGate = await checkGuestEmailVerifiedForBooking(req.authUser!.id);
  if (!emailGate.ok) {
    return res.status(403).json({ ok: false, error: emailGate.message, code: emailGate.code });
  }

  const gate = await checkGuestMayBook(l, req.authUser!.id);
  if (!gate.ok) {
    return res.status(403).json({ ok: false, error: gate.message, code: gate.code });
  }

  const hostGate = await checkHostMayAcceptBookings(Number(l.host_id));
  if (!hostGate.ok) {
    return res.status(403).json({ ok: false, error: hostGate.message, code: hostGate.code });
  }

  try {
    const row = await createStayBooking({
      listing: {
        id: l.id,
        host_id: l.host_id,
        price_per_night: l.price_per_night,
        cleaning_fee: l.cleaning_fee,
        max_guests: l.max_guests,
        instant_book: Boolean(l.instant_book),
      },
      guestId: req.authUser!.id,
      checkIn: check_in,
      checkOut: check_out,
      guests: guestCount,
      messageToHost: body.message_to_host,
      checkout: true,
      bookingSource: body.booking_source,
    });

    const priceChanged =
      body.expected_total != null &&
      Number.isFinite(Number(body.expected_total)) &&
      Math.abs(Number(row.total_price) - Number(body.expected_total)) > 1;

    return res.status(201).json({
      ok: true,
      data: row,
      meta: {
        price_changed: priceChanged,
        payment_authorization: row.payment_authorization ?? null,
        instant_book: Boolean(row.checkout_instant) || String(row.status) === 'confirmed',
      },
    });
  } catch (err) {
    if (mapBookingError(err, res)) return;
    throw err;
  }
});

router.post('/:id/race-check', requireAuth, async (req, res) => {
  const id = Number(req.params.id);
  const row = await pool.query(
    `SELECT b.*, l.host_id, l.preparation_time_days, l.minimum_stay, l.maximum_stay,
            l.advance_notice_days, l.allow_same_day_booking, l.booking_window_days
     FROM stays.bookings b
     JOIN stays.listings l ON l.id = b.listing_id WHERE b.id = $1`,
    [id],
  );
  const b = row.rows[0];
  if (!b) return res.status(404).json({ ok: false, error: 'Not found' });
  if (Number(b.host_id) !== req.authUser!.id) {
    return res.status(403).json({ ok: false, error: 'Forbidden' });
  }
  const platform = await getPlatformBookingSettings();
  const stayRules = resolveListingStayRules(b, platform);
  const stillAvailable = !(await hasDateConflict(
    b.listing_id,
    b.check_in,
    b.check_out,
    id,
    undefined,
    stayRules.preparation_time_days,
  ));
  return res.json({ ok: true, stillAvailable });
});

router.post('/:id/respond', requireAuth, async (req, res) => {
  const id = Number(req.params.id);
  const body = req.body as { decision?: string; reason?: string; note?: string };
  const decision = body.decision;
  if (decision !== 'accept' && decision !== 'reject') {
    return res.status(400).json({ ok: false, error: 'decision must be accept or reject' });
  }
  try {
    const updated = await handleHostResponse(id, req.authUser!.id, decision, {
      reason: body.reason,
      note: body.note,
    });
    return res.json({ ok: true, data: updated });
  } catch (err) {
    if (mapBookingError(err, res)) return;
    throw err;
  }
});

router.post('/:id/change-preview', requireAuth, async (req, res) => {
  const id = Number(req.params.id);
  const body = req.body as { check_in?: string; check_out?: string };
  if (!body.check_in || !body.check_out) {
    return res.status(400).json({ ok: false, error: 'check_in, check_out required' });
  }
  try {
    const data = await previewTripChange({
      bookingId: id,
      guestId: req.authUser!.id,
      checkIn: body.check_in,
      checkOut: body.check_out,
    });
    return res.json({ ok: true, data });
  } catch (err) {
    if (mapBookingError(err, res)) return;
    throw err;
  }
});

router.post('/:id/change-request', requireAuth, async (req, res) => {
  const id = Number(req.params.id);
  const body = req.body as { check_in?: string; check_out?: string; message?: string };
  if (!body.check_in || !body.check_out) {
    return res.status(400).json({ ok: false, error: 'check_in, check_out required' });
  }
  try {
    const result = await requestTripChange({
      bookingId: id,
      guestId: req.authUser!.id,
      checkIn: body.check_in,
      checkOut: body.check_out,
      message: body.message,
    });
    return res.status(201).json({ ok: true, data: result.request, preview: result.preview });
  } catch (err) {
    if (mapBookingError(err, res)) return;
    throw err;
  }
});

router.get('/:id/process', requireAuth, async (req, res) => {
  const id = Number(req.params.id);
  const row = await pool.query(
    `SELECT b.*, l.host_id, l.instant_book
     FROM stays.bookings b
     JOIN stays.listings l ON l.id = b.listing_id
     WHERE b.id = $1`,
    [id],
  );
  const b = row.rows[0];
  if (!b) return res.status(404).json({ ok: false, error: 'Not found' });
  const uid = req.authUser!.id;
  if (b.guest_id !== uid && b.host_id !== uid) {
    return res.status(403).json({ ok: false, error: 'Forbidden' });
  }
  const paidAt = await getBookingPaidAt(Number(b.id));
  const record = {
    id: Number(b.id),
    status: String(b.status),
    paid_at: paidAt,
    instant_book: Boolean(b.instant_book),
    booking_mode: b.booking_mode != null ? String(b.booking_mode) : null,
    check_in: String(b.check_in).slice(0, 10),
    check_out: String(b.check_out).slice(0, 10),
  };
  const mode = resolveMode(record);
  const view = buildBookingProcessView(
    Number(b.id),
    String(b.status),
    mode,
    paidAt,
  );
  return res.json({
    ok: true,
    data: {
      ...view,
      fsm_state: currentState(record),
      booking_mode: mode,
      timeline: bookingTimeline(record),
      approval_deadline: b.approval_deadline ?? null,
      payment_deadline: b.payment_deadline ?? null,
    },
  });
});

router.post('/:id/approve', requireAuth, async (req, res) => {
  const id = Number(req.params.id);
  try {
    const updated = await approveBooking(id, req.authUser!.id);
    return res.json({ ok: true, data: updated });
  } catch (err) {
    if (mapBookingError(err, res)) return;
    throw err;
  }
});

router.post('/:id/reject', requireAuth, async (req, res) => {
  const id = Number(req.params.id);
  const body = req.body as { reason?: string; note?: string };
  try {
    const updated = await rejectBooking(id, req.authUser!.id, {
      reason: body.reason,
      note: body.note,
    });
    return res.json({ ok: true, data: updated });
  } catch (err) {
    if (mapBookingError(err, res)) return;
    throw err;
  }
});

router.post('/:id/pay', requireAuth, paymentIpLimiter, paymentUserLimiter, async (req, res) => {
  const id = Number(req.params.id);
  try {
    const updated = await guestPay(id, req.authUser!.id);
    return res.json({ ok: true, data: updated });
  } catch (err) {
    if (mapBookingError(err, res)) return;
    throw err;
  }
});

router.post('/:id/check-in', requireAuth, async (req, res) => {
  const id = Number(req.params.id);
  try {
    const updated = await engineCheckIn(id, req.authUser!.id);
    return res.json({ ok: true, data: updated });
  } catch (err) {
    if (mapBookingError(err, res)) return;
    throw err;
  }
});

router.post('/:id/check-out', requireAuth, async (req, res) => {
  const id = Number(req.params.id);
  try {
    const updated = await engineCheckOut(id, req.authUser!.id);
    return res.json({ ok: true, data: updated });
  } catch (err) {
    if (mapBookingError(err, res)) return;
    throw err;
  }
});

router.post('/:id/complete', requireAuth, async (req, res) => {
  const id = Number(req.params.id);
  try {
    const updated = await engineComplete(id, req.authUser!.id);
    return res.json({ ok: true, data: updated });
  } catch (err) {
    if (mapBookingError(err, res)) return;
    throw err;
  }
});

router.get('/:id/eligible-for-review', requireAuth, async (req, res) => {
  const id = Number(req.params.id);
  const policyRow = await pool.query(
    `SELECT value FROM stays.platform_settings WHERE key = 'review_policy'`,
  );
  const editHours =
    typeof policyRow.rows[0]?.value?.edit_window_hours === 'number'
      ? policyRow.rows[0].value.edit_window_hours
      : 48;

  const row = await pool.query(
    `SELECT b.*, l.host_id, l.check_out_time FROM stays.bookings b
     JOIN stays.listings l ON l.id = b.listing_id
     WHERE b.id = $1`,
    [id],
  );
  const b = row.rows[0];
  if (!b) return res.status(404).json({ ok: false, error: 'Not found' });

  const uid = req.authUser!.id;
  const isGuest = Number(b.guest_id) === uid;
  const isHost = Number(b.host_id) === uid;
  if (!isGuest && !isHost) {
    return res.status(403).json({ ok: false, error: 'Forbidden' });
  }

  let st = String(b.status).toLowerCase();
  const checkoutPassed = checkOutDateTimeReached(b.check_out, b.check_out_time);
  const kind = String(b.booking_kind ?? '');
  const serviceBlocked = kind === 'service';
  const paid = (await getBookingPaidAt(Number(b.id))) != null;

  // Lazy catch-up if the 60s sweep hasn't run yet: past checkout datetime → completed.
  if (
    paid &&
    !serviceBlocked &&
    checkoutPassed &&
    st !== 'completed' &&
    ['confirmed', 'checked_in', 'checked_out'].includes(st)
  ) {
    await pool.query(`UPDATE stays.bookings SET status = 'completed' WHERE id = $1`, [id]);
    st = 'completed';
  }

  const reviewable = isReviewableStayStatus(st);

  const guestReview = await pool.query(
    `SELECT id, created_at, moderation_status, revealed_at FROM stays.reviews WHERE booking_id = $1`,
    [id],
  );
  const hostReview = await pool.query(
    `SELECT id, created_at, moderation_status, revealed_at FROM stays.guest_reviews WHERE booking_id = $1`,
    [id],
  );

  const gr = guestReview.rows[0];
  const hr = hostReview.rows[0];
  const editMs = editHours * 60 * 60 * 1000;
  const guestEditable =
    gr != null && Date.now() <= new Date(gr.created_at).getTime() + editMs;
  const hostEditable =
    hr != null && Date.now() <= new Date(hr.created_at).getTime() + editMs;

  // Reviews open only once status is completed (auto after check-out datetime).
  const baseOk = reviewable && !serviceBlocked;

  return res.json({
    ok: true,
    eligible: isGuest && baseOk && !gr,
    host_eligible: isHost && baseOk && !hr,
    already_reviewed: Boolean(gr),
    host_already_reviewed: Boolean(hr),
    review_id: gr?.id ?? null,
    guest_review_id: hr?.id ?? null,
    editable: Boolean(isGuest && guestEditable),
    host_editable: Boolean(isHost && hostEditable),
    edit_window_hours: editHours,
    editable_until: gr
      ? new Date(new Date(gr.created_at).getTime() + editMs).toISOString()
      : null,
    host_editable_until: hr
      ? new Date(new Date(hr.created_at).getTime() + editMs).toISOString()
      : null,
    checkout_passed: checkoutPassed,
    revealed: Boolean(gr?.revealed_at || hr?.revealed_at),
    pending_reveal: Boolean((gr && !gr.revealed_at) || (hr && !hr.revealed_at)),
  });
});

router.post('/:id/cancel/preview', requireAuth, async (req, res) => {
  const id = Number(req.params.id);
  const row = await pool.query(
    `SELECT b.*, l.host_id, l.cancellation_policy FROM stays.bookings b
     JOIN stays.listings l ON l.id = b.listing_id WHERE b.id = $1`,
    [id],
  );
  const b = row.rows[0];
  if (!b) return res.status(404).json({ ok: false, error: 'Not found' });
  if (b.guest_id !== req.authUser!.id && b.host_id !== req.authUser!.id) {
    return res.status(403).json({ ok: false, error: 'Forbidden' });
  }
  const st = String(b.status).toLowerCase();
  const wasPending =
    st === 'waiting_for_host_approval' ||
    st === 'request_submitted' ||
    st === 'waiting_for_payment' ||
    st === 'draft';
  const total = Number(b.total_price) || 0;
  const policy = b.cancellation_policy || 'moderate';
  const isHostCancelling = Number(b.host_id) === req.authUser!.id;
  const paidAt = await getBookingPaidAt(Number(b.id));
  // Host cancel preview: full refund when policy refund would apply (paid / confirmed path).
  // Guest cancel preview: policy tiers. Pending unpaid → 0 either way.
  const refund =
    wasPending && !paidAt
      ? 0
      : isHostCancelling
        ? total
        : calcRefundAmount(policy, total, b.check_in);
  const needsAck = isHostCancelling && !wasPending;
  const refundPercent = total > 0 ? Math.round((refund / total) * 100) : 0;
  // Same calendar math as quoteStay (from THIS booking's check_in).
  // free_cancellation_before is null when that window is already before today.
  const cancellationDeadline = cancellationDeadlineDate(policy, b.check_in);
  const freeBefore = isHostCancelling ? null : freeCancellationBeforeDate(policy, b.check_in);
  const cancelTierNow = isHostCancelling
    ? refund >= total && total > 0
      ? 'full'
      : refund > 0
        ? 'partial'
        : 'none'
    : cancelTierIfCancelledNow(policy, b.check_in);
  return res.json({
    ok: true,
    refund_amount: refund,
    refund_percent: refundPercent,
    total_price: total,
    policy,
    check_in: asIsoDate(b.check_in) || null,
    cancellation_deadline: cancellationDeadline,
    free_cancellation_before: freeBefore,
    cancel_tier_now: cancelTierNow,
    needs_counterparty_ack: needsAck,
    was_pending: wasPending,
  });
});

router.post('/:id/cancel', requireAuth, async (req, res) => {
  const id = Number(req.params.id);
  const { reason, initiator_role } = req.body as { reason?: string; initiator_role?: string };
  try {
    const updated = await cancelBooking(id, req.authUser!.id, { reason }) as Record<string, unknown>;
    return res.json({
      ok: true,
      data: updated,
      reason: reason ?? '',
      initiator_role: initiator_role ?? (updated.cancelled_by != null ? String(updated.cancelled_by) : ''),
      stripe_refund: updated.stripe_refund ?? null,
    });
  } catch (err) {
    if (mapBookingError(err, res)) return;
    throw err;
  }
});

export default router;
