/**
 * Booking service facade — stay lifecycle runs through bookingEngine FSM.
 */
import { pool } from '../db.js';
import { nightsBetween } from './bookingHelpers.js';
import { hasSoftLockConflict } from './bookingLocks.js';
import { getInventoryHoldStatuses } from './platformBookingSettings.js';
import {
  BookingEngineError,
  createStayBooking as engineCreateStayBooking,
  hostApprove,
  hostDecline,
  type ListingForBooking as EngineListing,
} from '../bookingEngine/actions.js';
import {
  notifyGuestPaymentConfirmed,
  notifyHostBookingRequest,
  notifyHostPaymentReceived,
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

function mapEngineError(err: unknown): never {
  if (err instanceof BookingEngineError) {
    const code = (
      ['SELF_BOOK', 'DATE_CONFLICT', 'INVALID_DATES', 'TOO_MANY_GUESTS', 'NOT_FOUND', 'FORBIDDEN'].includes(
        err.code,
      )
        ? err.code
        : err.code === 'TERMINAL_STATE' || err.code === 'INVALID_TRANSITION' || err.code === 'PAYMENT_NOT_ALLOWED'
          ? 'NOT_PENDING'
          : 'NOT_PENDING'
    ) as BookingValidationError['code'];
    throw new BookingValidationError(err.message, code);
  }
  throw err;
}

export async function hasBookingDateConflict(
  listingId: number,
  checkIn: string,
  checkOut: string,
  excludeBookingId?: number,
): Promise<boolean> {
  const holdStatuses = await getInventoryHoldStatuses();
  const params: unknown[] = [listingId, checkIn, checkOut, holdStatuses];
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
    `SELECT b.*, l.host_id, l.title AS listing_title, l.instant_book, g.full_name AS guest_name
     FROM stays.bookings b
     JOIN stays.listings l ON l.id = b.listing_id
     JOIN stays.users g ON g.id = b.guest_id
     WHERE b.id = $1`,
    [bookingId],
  );
  const b = row.rows[0];
  if (!b) return;
  const status = String(b.status ?? '').toLowerCase();
  const instantBook =
    Boolean(b.instant_book) ||
    status === 'waiting_for_payment' ||
    (status === 'confirmed' && String(b.host_response_status ?? '').toLowerCase() === 'accepted');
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
    instantBook,
  });
}

export async function emitPaymentNotifications(bookingId: number): Promise<void> {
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
  const listingTitle = String(b.listing_title);
  const totalPrice = Number(b.total_price);
  await Promise.all([
    notifyHostPaymentReceived({
      hostId: Number(b.host_id),
      bookingId: Number(b.id),
      listingId: Number(b.listing_id),
      listingTitle,
      guestName: String(b.guest_name || 'مهمان'),
      totalPrice,
    }),
    notifyGuestPaymentConfirmed({
      guestId: Number(b.guest_id),
      bookingId: Number(b.id),
      listingTitle,
      totalPrice,
    }),
  ]);
}

export async function createStayBooking(input: {
  listing: ListingForBooking;
  guestId: number;
  checkIn: string;
  checkOut: string;
  guests: number;
  messageToHost?: string;
  checkout?: boolean;
  bookingSource?: string;
}): Promise<StayBookingRow> {
  try {
    assertNotSelfBook(input.listing.host_id, input.guestId);
    const nights = nightsBetween(input.checkIn, input.checkOut);
    if (nights < 1) {
      throw new BookingValidationError('check_out must be after check_in', 'INVALID_DATES');
    }
    return await engineCreateStayBooking({
      listing: input.listing as EngineListing,
      guestId: input.guestId,
      checkIn: input.checkIn,
      checkOut: input.checkOut,
      guests: input.guests,
      messageToHost: input.messageToHost,
      checkout: input.checkout,
      bookingSource: input.bookingSource,
    });
  } catch (err) {
    mapEngineError(err);
  }
}

export async function handleHostResponse(
  bookingId: number,
  hostId: number,
  decision: HostResponseDecision,
  opts?: { reason?: string; note?: string },
): Promise<StayBookingRow> {
  try {
    if (decision === 'accept') return await hostApprove(bookingId, hostId);
    return await hostDecline(bookingId, hostId, opts);
  } catch (err) {
    mapEngineError(err);
  }
}

export async function approveBooking(bookingId: number, hostId: number): Promise<StayBookingRow> {
  return handleHostResponse(bookingId, hostId, 'accept');
}

export async function rejectBooking(
  bookingId: number,
  hostId: number,
  opts?: { reason?: string; note?: string },
): Promise<StayBookingRow> {
  return handleHostResponse(bookingId, hostId, 'reject', opts);
}

export async function getBookingStatus(bookingId: number): Promise<string | null> {
  const row = await pool.query<{ status: string }>(
    'SELECT status FROM stays.bookings WHERE id = $1',
    [bookingId],
  );
  return row.rows[0]?.status ?? null;
}
