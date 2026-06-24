import { Router } from 'express';
import { randomBytes } from 'node:crypto';
import { pool } from '../db.js';
import { requireAuth } from '../middleware/auth.js';
import {
  ACTIVE_BOOKING_STATUSES,
  calcRefundAmount,
  nightsBetween,
} from '../lib/bookingHelpers.js';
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
import { isServiceAvailable, serviceAreaMessage } from '../lib/serviceArea.js';
import {
  hasSoftLockConflict,
  releaseGuestListingLocks,
  releaseSoftLock,
  SOFT_LOCK_MINUTES,
  upsertSoftLock,
} from '../lib/bookingLocks.js';
import {
  bookingFromRow,
  onBookingCancelled,
  onBookingCreated,
  onBookingUpdated,
} from '../lib/processHooks.js';
const router = Router();

function mapBookingError(err: unknown, res: import('express').Response): boolean {
  if (err instanceof BookingValidationError) {
    const status =
      err.code === 'NOT_FOUND' ? 404
      : err.code === 'FORBIDDEN' ? 403
      : err.code === 'DATE_CONFLICT' ? 409
      : err.code === 'SELF_BOOK' || err.code === 'INVALID_DATES' || err.code === 'TOO_MANY_GUESTS' || err.code === 'NOT_PENDING' ? 400
      : 400;
    res.status(status).json({ ok: false, error: err.message });
    return true;
  }
  if (err instanceof Error && err.message === 'Database Update Failed') {
    res.status(500).json({ ok: false, error: 'Database Update Failed' });
    return true;
  }
  return false;
}

async function hasBookingConflict(  listingId: number,
  checkIn: string,
  checkOut: string,
  excludeBookingId?: number,
): Promise<boolean> {
  const params: unknown[] = [listingId, checkIn, checkOut, ACTIVE_BOOKING_STATUSES];
  let sql = `SELECT 1 FROM stays.bookings
     WHERE listing_id = $1 AND status = ANY($4::text[])
       AND check_in < $3::date AND check_out > $2::date`;
  if (excludeBookingId) {
    sql += ' AND id <> $5';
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
): Promise<boolean> {
  if (await hasBookingConflict(listingId, checkIn, checkOut, excludeBookingId)) return true;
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
    return res.status(400).json({ ok: false, error: 'check_out must be after check_in' });
  }

  const listing = await pool.query(
    `SELECT id FROM stays.listings WHERE id = $1 AND listing_status = 'published' AND is_active = true`,
    [listing_id],
  );
  if (!listing.rows[0]) {
    return res.status(404).json({ ok: false, error: 'Listing not found' });
  }

  if (await hasBookingConflict(listing_id, check_in, check_out)) {
    return res.status(409).json({ ok: false, error: 'Dates not available' });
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
        g.full_name AS guest_name, g.email AS guest_email,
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
        h.full_name AS host_name,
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
  return res.json({ ok: true, data: rows.rows });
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
  const guestCount = Math.max(1, guests ?? 1);

  if (offering === 'experience' || body.booking_kind === 'experience') {
    if (l.host_id === req.authUser!.id) {
      return res.status(400).json({ ok: false, error: 'Cannot book your own listing' });
    }    if (!session_id) {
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
    const subtotal = perPerson * guestCount;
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
      const row = await client.query(
        `INSERT INTO stays.bookings (
        listing_id, guest_id, check_in, check_out, guests, nights,
        nightly_price, cleaning_fee, service_fee, total_price, status, host_response_status, message_to_host,
        session_id, booking_kind, qr_token
      ) VALUES ($1,$2,$3,$4,$5,1,$6,0,$7,$8,'confirmed','accepted',$9,$10,'experience',$11)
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
          message_to_host ?? '',
          session_id,
          qrToken,
        ],
      );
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

    const sess = await pool.query(
      `SELECT * FROM stays.listing_sessions WHERE id = $1 AND listing_id = $2 AND status = 'open' FOR UPDATE`,
      [session_id, listing_id],
    );
    const s = sess.rows[0];
    if (!s) return res.status(404).json({ ok: false, error: 'Time slot not available' });
    if (Number(s.spots_booked) >= Number(s.capacity)) {
      return res.status(409).json({ ok: false, error: 'This time slot is already booked' });
    }

    const serviceTypes = Array.isArray(l.service_types) ? l.service_types : [];
    const pkg = serviceTypes.find(
      (t: { id?: string }) => String(t.id) === String(service_type),
    ) as { price?: number } | undefined;
    const basePrice = pkg?.price != null ? Number(pkg.price) : l.price_per_night;
    const serviceFee = Math.round(basePrice * 0.12);
    const total = basePrice + serviceFee;
    const startDate = new Date(s.starts_at).toISOString().slice(0, 10);
    const endDate = new Date(s.ends_at);
    endDate.setDate(endDate.getDate() + 1);

    const row = await pool.query(
      `INSERT INTO stays.bookings (
        listing_id, guest_id, check_in, check_out, guests, nights,
        nightly_price, cleaning_fee, service_fee, total_price, status, host_response_status, message_to_host,
        session_id, booking_kind, service_address, service_type
      ) VALUES ($1,$2,$3,$4,$5,1,$6,0,$7,$8,'pending','pending',$9,$10,'service',$11,$12)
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
    await pool.query(
      `UPDATE stays.listing_sessions SET spots_booked = spots_booked + 1, status = CASE WHEN spots_booked + 1 >= capacity THEN 'full' ELSE status END WHERE id = $1`,
      [session_id],
    );
    void onBookingCreated(
      bookingFromRow(row.rows[0]),
      'service',
      req.authUser!.id,
    ).catch((err) => console.warn('[stays] booking process sync:', err));
    void emitHostBookingRequestNotification(row.rows[0]!.id).catch(() => {});
    return res.status(201).json({ ok: true, data: row.rows[0] });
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
    });
    return res.status(201).json({ ok: true, data: row });
  } catch (err) {
    if (mapBookingError(err, res)) return;
    throw err;
  }
});

router.post('/:id/race-check', requireAuth, async (req, res) => {
  const id = Number(req.params.id);
  const row = await pool.query(
    `SELECT b.*, l.host_id FROM stays.bookings b
     JOIN stays.listings l ON l.id = b.listing_id WHERE b.id = $1`,
    [id],
  );
  const b = row.rows[0];
  if (!b) return res.status(404).json({ ok: false, error: 'Not found' });
  if (b.host_id !== req.authUser!.id) {
    return res.status(403).json({ ok: false, error: 'Forbidden' });
  }
  const stillAvailable = !(await hasDateConflict(b.listing_id, b.check_in, b.check_out, id));
  return res.json({ ok: true, stillAvailable });
});

router.post('/:id/respond', requireAuth, async (req, res) => {
  const id = Number(req.params.id);
  const decision = (req.body as { decision?: string }).decision;
  if (decision !== 'accept' && decision !== 'reject') {
    return res.status(400).json({ ok: false, error: 'decision must be accept or reject' });
  }
  try {
    const updated = await handleHostResponse(id, req.authUser!.id, decision);
    return res.json({ ok: true, data: updated });
  } catch (err) {
    if (mapBookingError(err, res)) return;
    throw err;
  }
});

router.get('/:id/process', requireAuth, async (req, res) => {
  const id = Number(req.params.id);
  const row = await pool.query(
    `SELECT b.id, b.status, b.host_response_status, b.guest_id, l.host_id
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
  return res.json({
    ok: true,
    data: buildBookingProcessView(
      Number(b.id),
      String(b.status),
      b.host_response_status != null ? String(b.host_response_status) : 'pending',
    ),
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
  try {
    const updated = await rejectBooking(id, req.authUser!.id);
    return res.json({ ok: true, data: updated });
  } catch (err) {
    if (mapBookingError(err, res)) return;
    throw err;
  }
});

router.post('/:id/pay', requireAuth, async (req, res) => {
  const id = Number(req.params.id);
  const row = await pool.query('SELECT * FROM stays.bookings WHERE id = $1 AND guest_id = $2', [
    id,
    req.authUser!.id,
  ]);
  const b = row.rows[0];
  if (!b) return res.status(404).json({ ok: false, error: 'Not found' });
  if (b.status !== 'confirmed') {
    return res.status(400).json({
      ok: false,
      error:
        b.status === 'pending_approval' || b.status === 'pending'
          ? 'Waiting for host approval before payment'
          : 'Cannot pay for this booking',
    });
  }
  const updated = await pool.query(
    `UPDATE stays.bookings SET status = 'paid' WHERE id = $1 RETURNING *`,
    [id],
  );
  const listing = await pool.query('SELECT offering_type FROM stays.listings WHERE id = $1', [
    updated.rows[0]!.listing_id,
  ]);
  onBookingUpdated(
    bookingFromRow(updated.rows[0]!),
    String(listing.rows[0]?.offering_type ?? 'home'),
    'BOOKING_PAID',
    req.authUser!.id,
    'GUEST',
    'host_confirm',
  );
  return res.json({ ok: true, data: updated.rows[0] });
});

router.post('/:id/check-in', requireAuth, async (req, res) => {
  const id = Number(req.params.id);
  const row = await pool.query(
    `SELECT b.*, l.host_id FROM stays.bookings b
     JOIN stays.listings l ON l.id = b.listing_id WHERE b.id = $1`,
    [id],
  );
  const b = row.rows[0];
  if (!b) return res.status(404).json({ ok: false, error: 'Not found' });
  const uid = req.authUser!.id;
  if (b.guest_id !== uid && b.host_id !== uid) {
    return res.status(403).json({ ok: false, error: 'Forbidden' });
  }
  if (b.status !== 'paid') {
    return res.status(400).json({ ok: false, error: 'Booking must be paid before check-in' });
  }
  const updated = await pool.query(
    `UPDATE stays.bookings SET status = 'in_stay'
     WHERE id = $1 AND status = 'paid' RETURNING *`,
    [id],
  );
  if (!updated.rows[0]) return res.status(400).json({ ok: false, error: 'Cannot check in' });
  const checkInListing = await pool.query('SELECT offering_type FROM stays.listings WHERE id = $1', [
    updated.rows[0].listing_id,
  ]);
  onBookingUpdated(
    bookingFromRow(updated.rows[0]),
    String(checkInListing.rows[0]?.offering_type ?? 'home'),
    'BOOKING_CHECK_IN',
    req.authUser!.id,
    b.guest_id === uid ? 'GUEST' : 'HOST',
    'payment',
  );
  return res.json({ ok: true, data: updated.rows[0] });
});

router.post('/:id/complete', requireAuth, async (req, res) => {
  const id = Number(req.params.id);
  const row = await pool.query(
    `SELECT b.*, l.host_id FROM stays.bookings b
     JOIN stays.listings l ON l.id = b.listing_id WHERE b.id = $1`,
    [id],
  );
  const b = row.rows[0];
  if (!b) return res.status(404).json({ ok: false, error: 'Not found' });
  const uid = req.authUser!.id;
  if (b.guest_id !== uid && b.host_id !== uid) {
    return res.status(403).json({ ok: false, error: 'Forbidden' });
  }
  const updated = await pool.query(
    `UPDATE stays.bookings SET status = 'completed'
     WHERE id = $1 AND status = 'in_stay' RETURNING *`,
    [id],
  );
  if (!updated.rows[0]) {
    return res.status(400).json({ ok: false, error: 'Booking must be in stay to complete' });
  }
  const listing = await pool.query('SELECT offering_type FROM stays.listings WHERE id = $1', [
    updated.rows[0].listing_id,
  ]);
  onBookingUpdated(
    bookingFromRow(updated.rows[0]),
    String(listing.rows[0]?.offering_type ?? 'home'),
    'BOOKING_COMPLETED',
    req.authUser!.id,
    b.guest_id === uid ? 'GUEST' : 'HOST',
    'in_stay',
  );
  return res.json({ ok: true, data: updated.rows[0] });
});

router.get('/:id/eligible-for-review', requireAuth, async (req, res) => {
  const id = Number(req.params.id);
  const row = await pool.query(
    `SELECT b.* FROM stays.bookings b WHERE b.id = $1 AND b.guest_id = $2`,
    [id, req.authUser!.id],
  );
  const b = row.rows[0];
  if (!b) return res.status(404).json({ ok: false, error: 'Not found' });
  const eligible =
    b.status === 'completed' || (b.status === 'paid' && new Date(b.check_out) < new Date());
  return res.json({ ok: true, eligible });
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
  const refund = calcRefundAmount(b.cancellation_policy, b.total_price, b.check_in);
  const needsAck = b.host_id === req.authUser!.id;
  return res.json({
    ok: true,
    refund_amount: refund,
    policy: b.cancellation_policy,
    needs_counterparty_ack: needsAck,
  });
});

router.post('/:id/cancel', requireAuth, async (req, res) => {
  const id = Number(req.params.id);
  const { reason, initiator_role } = req.body as { reason?: string; initiator_role?: string };
  const row = await pool.query(
    `SELECT b.*, l.host_id, l.cancellation_policy FROM stays.bookings b
     JOIN stays.listings l ON l.id = b.listing_id WHERE b.id = $1`,
    [id],
  );
  const b = row.rows[0];
  if (!b) return res.status(404).json({ ok: false, error: 'Not found' });
  const isGuest = b.guest_id === req.authUser!.id;
  const isHost = b.host_id === req.authUser!.id;
  if (!isGuest && !isHost) return res.status(403).json({ ok: false, error: 'Forbidden' });
  if (!['pending_approval', 'pending', 'confirmed', 'paid'].includes(b.status)) {
    return res.status(400).json({ ok: false, error: 'Cannot cancel this booking' });
  }
  const refund = calcRefundAmount(b.cancellation_policy, b.total_price, b.check_in);
  const status = refund > 0 ? 'refunded' : 'cancelled';
  const updated = await pool.query(
    `UPDATE stays.bookings SET status = $2, refund_amount = $3 WHERE id = $1 RETURNING *`,
    [id, status, refund],
  );
  if (['pending_approval', 'pending', 'confirmed', 'paid'].includes(b.status)) {
    await releaseSessionSpot(b);
  }
  const offeringType = (await pool.query('SELECT offering_type FROM stays.listings WHERE id = $1', [
    b.listing_id,
  ])).rows[0]?.offering_type ?? 'home';
  onBookingCancelled(
    bookingFromRow(updated.rows[0]!),
    String(offeringType),
    req.authUser!.id,
    isGuest ? 'GUEST' : 'HOST',
    reason,
  );
  return res.json({
    ok: true,
    data: updated.rows[0],
    reason: reason ?? '',
    initiator_role: initiator_role ?? (isGuest ? 'guest' : 'host'),
  });
});

export default router;
