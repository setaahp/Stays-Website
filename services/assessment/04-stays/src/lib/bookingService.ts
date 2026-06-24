import { pool } from '../db.js';
import {
  ACTIVE_BOOKING_STATUSES,
  isAwaitingHostApproval,
  nightsBetween,
} from './bookingHelpers.js';
import { hasSoftLockConflict } from './bookingLocks.js';
import { validateListingStayDates } from './availabilityCalendar.js';
import { releaseSessionSpot } from './sessionSpots.js';
import { bookingFromRow, onBookingCreated, onBookingUpdated } from './processHooks.js';
import {
  markBookingNotificationsRead,
  notifyGuestBookingAccepted,
  notifyGuestBookingRejected,
  notifyHostBookingRequest,
  refundForRejectedBooking,
} from './notificationService.js';

export type ListingForBooking = {
  id: number;
  host_id: number;
  price_per_night: number;
  cleaning_fee: number | null;
  max_guests: number;
  instant_book: boolean;
  blocked_dates?: string[];
  available_from?: string | null;
};

export type StayBookingRow = Record<string, unknown>;

export type HostResponseDecision = 'accept' | 'reject';

export class BookingValidationError extends Error {
  constructor(
    message: string,
    readonly code:
      | 'SELF_BOOK'
      | 'DATE_CONFLICT'
      | 'INVALID_DATES'
      | 'TOO_MANY_GUESTS'
      | 'NOT_FOUND'
      | 'NOT_PENDING'
      | 'FORBIDDEN',
  ) {
    super(message);
    this.name = 'BookingValidationError';
  }
}

export async function hasBookingDateConflict(
  listingId: number,
  checkIn: string,
  checkOut: string,
  excludeBookingId?: number,
): Promise<boolean> {
  const params: unknown[] = [listingId, checkIn, checkOut, [...ACTIVE_BOOKING_STATUSES]];
  let sql = `SELECT 1 FROM stays.bookings
     WHERE listing_id = $1 AND status = ANY($4::text[])
       AND check_in < $3::date AND check_out > $2::date`;
  if (excludeBookingId) {
    sql += ' AND id <> $5';
    params.push(excludeBookingId);
  }
  sql += ' LIMIT 1';
  const conflict = await pool.query(sql, params);
  return (conflict.rowCount ?? 0) > 0;
}

export async function hasUnavailableDates(
  listingId: number,
  checkIn: string,
  checkOut: string,
  excludeBookingId?: number,
  excludeLockGuestId?: number,
): Promise<boolean> {
  if (await hasBookingDateConflict(listingId, checkIn, checkOut, excludeBookingId)) return true;
  return hasSoftLockConflict(listingId, checkIn, checkOut, excludeLockGuestId);
}

export function assertNotSelfBook(hostId: number, guestId: number): void {
  if (hostId === guestId) {
    throw new BookingValidationError('Cannot book your own listing', 'SELF_BOOK');
  }
}

export async function emitHostBookingRequestNotification(bookingId: number): Promise<void> {
  const row = await pool.query(
    `SELECT b.*, l.host_id, l.title AS listing_title, g.full_name AS guest_name
     FROM stays.bookings b
     JOIN stays.listings l ON l.id = b.listing_id
     JOIN stays.users g ON g.id = b.guest_id
     WHERE b.id = $1`,
    [bookingId],
  );
  const b = row.rows[0];
  if (!b) return;
  await notifyHostBookingRequest({
    hostId: Number(b.host_id),
    bookingId: Number(b.id),
    listingId: Number(b.listing_id),
    listingTitle: String(b.listing_title),
    guestName: String(b.guest_name),
    checkIn: String(b.check_in),
    checkOut: String(b.check_out),
    guests: Number(b.guests),
    totalPrice: Number(b.total_price),
  });
}

export async function createStayBooking(input: {
  listing: ListingForBooking;
  guestId: number;
  checkIn: string;
  checkOut: string;
  guests: number;
  messageToHost?: string;
}): Promise<StayBookingRow> {
  const { listing, guestId, checkIn, checkOut, guests, messageToHost } = input;

  assertNotSelfBook(listing.host_id, guestId);

  const nights = nightsBetween(checkIn, checkOut);
  if (nights < 1) {
    throw new BookingValidationError('check_out must be after check_in', 'INVALID_DATES');
  }
  if (guests > listing.max_guests) {
    throw new BookingValidationError('Too many guests', 'TOO_MANY_GUESTS');
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const lockedListing = await client.query<
      ListingForBooking & { blocked_dates: string[] | null; available_from: string | null }
    >(
      `SELECT id, host_id, price_per_night, cleaning_fee, max_guests, instant_book,
              blocked_dates, available_from
       FROM stays.listings WHERE id = $1 AND listing_status = 'published' AND is_active = true
       FOR UPDATE`,
      [listing.id],
    );
    const locked = lockedListing.rows[0];
    if (!locked) {
      throw new BookingValidationError('Listing not found', 'NOT_FOUND');
    }

    const blockedDates = Array.isArray(locked.blocked_dates) ? locked.blocked_dates.map(String) : [];
    const availableFrom = locked.available_from != null ? String(locked.available_from).slice(0, 10) : null;
    const calendarErr = validateListingStayDates(checkIn, checkOut, blockedDates, availableFrom);
    if (calendarErr) {
      throw new BookingValidationError(calendarErr, 'DATE_CONFLICT');
    }

    const instantBook = Boolean(locked.instant_book);

    await client.query(`DELETE FROM stays.booking_locks WHERE expires_at <= NOW()`);

    const foreignLock = await client.query(
      `SELECT 1 FROM stays.booking_locks
       WHERE listing_id = $1 AND expires_at > NOW()
         AND check_in < $3::date AND check_out > $2::date
         AND guest_id <> $4
       LIMIT 1`,
      [listing.id, checkIn, checkOut, guestId],
    );
    if ((foreignLock.rowCount ?? 0) > 0) {
      throw new BookingValidationError('Dates not available', 'DATE_CONFLICT');
    }

    const lockExpires = new Date(Date.now() + 15 * 60 * 1000).toISOString();
    await client.query(
      `DELETE FROM stays.booking_locks WHERE listing_id = $1 AND guest_id = $2`,
      [listing.id, guestId],
    );
    await client.query(
      `INSERT INTO stays.booking_locks (listing_id, guest_id, check_in, check_out, expires_at)
       VALUES ($1, $2, $3, $4, $5::timestamptz)`,
      [listing.id, guestId, checkIn, checkOut, lockExpires],
    );

    const conflictParams: unknown[] = [listing.id, checkIn, checkOut, [...ACTIVE_BOOKING_STATUSES]];
    const conflictSql = `SELECT 1 FROM stays.bookings
       WHERE listing_id = $1 AND status = ANY($4::text[])
         AND check_in < $3::date AND check_out > $2::date
       LIMIT 1`;
    const conflict = await client.query(conflictSql, conflictParams);
    if ((conflict.rowCount ?? 0) > 0) {
      throw new BookingValidationError('Dates not available', 'DATE_CONFLICT');
    }

    const nightly = listing.price_per_night;
    const cleaning = listing.cleaning_fee ?? 0;
    const subtotal = nightly * nights;
    const serviceFee = Math.round(subtotal * 0.12);
    const total = subtotal + cleaning + serviceFee;

    const initialStatus = instantBook ? 'confirmed' : 'pending_approval';
    const hostResponse = instantBook ? 'accepted' : 'pending';

    const row = await client.query(
      `INSERT INTO stays.bookings (
        listing_id, guest_id, check_in, check_out, guests, nights,
        nightly_price, cleaning_fee, service_fee, total_price,
        status, host_response_status, message_to_host, booking_kind
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,'stay')
      RETURNING *`,
      [
        listing.id,
        guestId,
        checkIn,
        checkOut,
        guests,
        nights,
        nightly,
        cleaning,
        serviceFee,
        total,
        initialStatus,
        hostResponse,
        messageToHost ?? '',
      ],
    );

    if (!row.rows[0]) {
      throw new Error('Database Update Failed');
    }

    await client.query(
      `DELETE FROM stays.booking_locks WHERE guest_id = $1 AND listing_id = $2`,
      [guestId, listing.id],
    );

    await client.query('COMMIT');
    const created = row.rows[0]!;
    const bookingId = Number(created.id);

    void onBookingCreated(bookingFromRow(created), 'home', guestId, instantBook).catch((err) =>
      console.warn('[stays] booking process sync:', err),
    );
    if (!instantBook) {
      void emitHostBookingRequestNotification(bookingId).catch((err) =>
        console.warn('[stays] host notification:', err),
      );
    }

    return created;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

export async function handleHostResponse(
  bookingId: number,
  hostId: number,
  decision: HostResponseDecision,
): Promise<StayBookingRow> {
  if (decision === 'accept') {
    return acceptBookingTx(bookingId, hostId);
  }
  return rejectBookingTx(bookingId, hostId);
}

async function acceptBookingTx(bookingId: number, hostId: number): Promise<StayBookingRow> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const row = await client.query(
      `SELECT b.*, l.host_id, l.offering_type, l.title AS listing_title
       FROM stays.bookings b
       JOIN stays.listings l ON l.id = b.listing_id
       WHERE b.id = $1 FOR UPDATE`,
      [bookingId],
    );
    const b = row.rows[0];
    if (!b) throw new BookingValidationError('Not found', 'NOT_FOUND');
    if (b.host_id !== hostId) throw new BookingValidationError('Forbidden', 'FORBIDDEN');
    if (!isAwaitingHostApproval(String(b.status))) {
      throw new BookingValidationError('Booking is not pending approval', 'NOT_PENDING');
    }

    const conflictParams: unknown[] = [
      b.listing_id,
      b.check_in,
      b.check_out,
      [...ACTIVE_BOOKING_STATUSES],
      bookingId,
    ];
    const conflict = await client.query(
      `SELECT 1 FROM stays.bookings
       WHERE listing_id = $1 AND status = ANY($4::text[])
         AND check_in < $3::date AND check_out > $2::date
         AND id <> $5
       LIMIT 1`,
      conflictParams,
    );
    if ((conflict.rowCount ?? 0) > 0) {
      await client.query(
        `UPDATE stays.bookings
         SET status = 'rejected', host_response_status = 'rejected'
         WHERE id = $1`,
        [bookingId],
      );
      const rejected = await client.query('SELECT * FROM stays.bookings WHERE id = $1', [bookingId]);
      await client.query('COMMIT');
      if (rejected.rows[0]) {
        onBookingUpdated(
          bookingFromRow(rejected.rows[0]),
          String(b.offering_type ?? 'home'),
          'BOOKING_RACE_REJECTED',
          hostId,
          'HOST',
          'host_review',
        );
      }
      throw new BookingValidationError('Dates no longer available (race conflict)', 'DATE_CONFLICT');
    }

    const updated = await client.query(
      `UPDATE stays.bookings
       SET status = 'confirmed', host_response_status = 'accepted'
       WHERE id = $1 RETURNING *`,
      [bookingId],
    );
    if (!updated.rows[0]) {
      throw new Error('Database Update Failed');
    }

    await client.query('COMMIT');
    const approved = updated.rows[0]!;

    onBookingUpdated(
      bookingFromRow(approved),
      String(b.offering_type ?? 'home'),
      'HOST_ACCEPTED',
      hostId,
      'HOST',
      'host_review',
    );

    void notifyGuestBookingAccepted({
      guestId: Number(approved.guest_id),
      bookingId,
      listingTitle: String(b.listing_title),
      checkIn: String(approved.check_in),
      checkOut: String(approved.check_out),
    }).catch((err) => console.warn('[stays] guest notification:', err));
    void markBookingNotificationsRead(hostId, bookingId).catch(() => {});

    return approved;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

async function rejectBookingTx(bookingId: number, hostId: number): Promise<StayBookingRow> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const row = await client.query(
      `SELECT b.*, l.host_id, l.offering_type, l.title AS listing_title, l.cancellation_policy
       FROM stays.bookings b
       JOIN stays.listings l ON l.id = b.listing_id
       WHERE b.id = $1 FOR UPDATE`,
      [bookingId],
    );
    const b = row.rows[0];
    if (!b) throw new BookingValidationError('Not found', 'NOT_FOUND');
    if (b.host_id !== hostId) throw new BookingValidationError('Forbidden', 'FORBIDDEN');
    if (!isAwaitingHostApproval(String(b.status))) {
      throw new BookingValidationError('Booking is not pending approval', 'NOT_PENDING');
    }

    const refund = refundForRejectedBooking(
      String(b.status),
      Number(b.total_price),
      String(b.cancellation_policy ?? 'moderate'),
      String(b.check_in),
    );
    const nextStatus = refund > 0 ? 'refunded' : 'rejected';

    const updated = await client.query(
      `UPDATE stays.bookings
       SET status = $2, host_response_status = 'rejected', refund_amount = $3
       WHERE id = $1 RETURNING *`,
      [bookingId, nextStatus, refund],
    );
    if (!updated.rows[0]) {
      throw new Error('Database Update Failed');
    }

    await client.query('COMMIT');
    const rejected = updated.rows[0]!;

    onBookingUpdated(
      bookingFromRow(rejected),
      String(b.offering_type ?? 'home'),
      'HOST_REJECTED',
      hostId,
      'HOST',
      'host_review',
    );

    void notifyGuestBookingRejected({
      guestId: Number(rejected.guest_id),
      bookingId,
      listingTitle: String(b.listing_title),
      refundAmount: refund,
    }).catch((err) => console.warn('[stays] guest notification:', err));
    void markBookingNotificationsRead(hostId, bookingId).catch(() => {});

    if (rejected.session_id) {
      await releaseSessionSpot({
        session_id: Number(rejected.session_id),
        guests: Number(rejected.guests),
        booking_kind: rejected.booking_kind != null ? String(rejected.booking_kind) : null,
      });
    }

    return rejected;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

export async function approveBooking(bookingId: number, hostId: number): Promise<StayBookingRow> {
  return handleHostResponse(bookingId, hostId, 'accept');
}

export async function rejectBooking(bookingId: number, hostId: number): Promise<StayBookingRow> {
  return handleHostResponse(bookingId, hostId, 'reject');
}

export async function getBookingStatus(bookingId: number): Promise<string | null> {
  const row = await pool.query<{ status: string }>(
    'SELECT status FROM stays.bookings WHERE id = $1',
    [bookingId],
  );
  return row.rows[0]?.status ?? null;
}
