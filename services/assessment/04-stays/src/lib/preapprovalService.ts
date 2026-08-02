/**
 * Host pre-approve for inquiry guests: discounted total + 24h date hold
 * without the guest having submitted a booking request.
 */

import { pool } from '../db.js';
import { createTimedLock, releaseGuestListingLocks } from './bookingLocks.js';
import { insertSystemMessage, insertUserMessage } from './messageService.js';
import { notifyGuestPreapprovalOffer } from './notificationService.js';
import { getInventoryHoldStatuses } from './platformBookingSettings.js';
import { nightsBetween } from './bookingHelpers.js';

export type PreapprovalRow = {
  id: number;
  listing_id: number;
  host_id: number;
  guest_id: number;
  check_in: string;
  check_out: string;
  guests: number;
  offer_price: number;
  message: string;
  status: string;
  expires_at: string;
  lock_id: number | null;
  created_at: string;
  listing_title?: string;
};

const HOLD_HOURS = 24;

export async function expirePreapprovals(): Promise<number> {
  const expired = await pool.query<{ id: number; listing_id: number; guest_id: number; lock_id: number | null }>(
    `UPDATE stays.preapprovals
     SET status = 'expired'
     WHERE status = 'active' AND expires_at < NOW()
     RETURNING id, listing_id, guest_id, lock_id`,
  );
  for (const row of expired.rows) {
    if (row.lock_id) {
      await pool.query(`DELETE FROM stays.booking_locks WHERE id = $1`, [row.lock_id]);
    } else {
      await releaseGuestListingLocks(Number(row.guest_id), Number(row.listing_id));
    }
  }
  return expired.rowCount ?? 0;
}

export async function findActivePreapproval(
  listingId: number,
  guestId: number,
  checkIn: string,
  checkOut: string,
): Promise<PreapprovalRow | null> {
  await expirePreapprovals();
  const row = await pool.query<PreapprovalRow>(
    `SELECT * FROM stays.preapprovals
     WHERE listing_id = $1 AND guest_id = $2 AND status = 'active'
       AND expires_at > NOW()
       AND check_in = $3::date AND check_out = $4::date
     ORDER BY created_at DESC LIMIT 1`,
    [listingId, guestId, checkIn, checkOut],
  );
  return row.rows[0] ?? null;
}

export async function markPreapprovalAccepted(id: number): Promise<void> {
  await pool.query(
    `UPDATE stays.preapprovals SET status = 'accepted' WHERE id = $1 AND status = 'active'`,
    [id],
  );
}

export async function getThreadPreapproval(
  listingId: number,
  guestId: number,
): Promise<PreapprovalRow | null> {
  await expirePreapprovals();
  const row = await pool.query<PreapprovalRow>(
    `SELECT p.*, l.title AS listing_title
     FROM stays.preapprovals p
     JOIN stays.listings l ON l.id = p.listing_id
     WHERE p.listing_id = $1 AND p.guest_id = $2 AND p.status = 'active'
       AND p.expires_at > NOW()
     ORDER BY p.created_at DESC LIMIT 1`,
    [listingId, guestId],
  );
  return row.rows[0] ?? null;
}

export async function createPreapproval(input: {
  hostId: number;
  listingId: number;
  guestId: number;
  checkIn: string;
  checkOut: string;
  guests: number;
  offerPrice: number;
  message?: string;
}): Promise<PreapprovalRow> {
  await expirePreapprovals();

  const listing = await pool.query(
    `SELECT id, host_id, title, price_per_night, is_active, listing_status
     FROM stays.listings WHERE id = $1`,
    [input.listingId],
  );
  const l = listing.rows[0];
  if (!l) throw Object.assign(new Error('Listing not found'), { code: 'NOT_FOUND' });
  if (Number(l.host_id) !== input.hostId) {
    throw Object.assign(new Error('Forbidden'), { code: 'FORBIDDEN' });
  }
  if (!l.is_active || l.listing_status !== 'published') {
    throw Object.assign(new Error('Listing not available'), { code: 'LISTING_INACTIVE' });
  }
  if (input.guestId === input.hostId) {
    throw Object.assign(new Error('Cannot pre-approve yourself'), { code: 'INVALID' });
  }
  if (!(input.checkIn < input.checkOut)) {
    throw Object.assign(new Error('Invalid dates'), { code: 'INVALID_DATES' });
  }
  const nights = nightsBetween(input.checkIn, input.checkOut);
  if (nights < 1) {
    throw Object.assign(new Error('Invalid dates'), { code: 'INVALID_DATES' });
  }
  const offer = Math.floor(Number(input.offerPrice));
  if (!Number.isFinite(offer) || offer < 1) {
    throw Object.assign(new Error('offer_price required'), { code: 'INVALID_PRICE' });
  }
  const guests = Math.max(1, Math.floor(input.guests || 1));

  const guest = await pool.query(`SELECT id, full_name FROM stays.users WHERE id = $1`, [input.guestId]);
  if (!guest.rows[0]) throw Object.assign(new Error('Guest not found'), { code: 'GUEST_NOT_FOUND' });

  const holdStatuses = await getInventoryHoldStatuses();
  const conflict = await pool.query(
    `SELECT 1 FROM stays.bookings
     WHERE listing_id = $1 AND status = ANY($4::text[])
       AND check_in < $3::date AND check_out > $2::date
     LIMIT 1`,
    [input.listingId, input.checkIn, input.checkOut, holdStatuses],
  );
  if ((conflict.rowCount ?? 0) > 0) {
    throw Object.assign(new Error('Dates not available'), { code: 'DATE_CONFLICT' });
  }

  // Cancel any previous active preapproval for this pair
  await pool.query(
    `UPDATE stays.preapprovals SET status = 'cancelled'
     WHERE listing_id = $1 AND guest_id = $2 AND status = 'active'`,
    [input.listingId, input.guestId],
  );

  let lock;
  try {
    lock = await createTimedLock(
      input.listingId,
      input.guestId,
      input.checkIn,
      input.checkOut,
      HOLD_HOURS,
    );
  } catch {
    throw Object.assign(new Error('Dates not available'), { code: 'DATE_CONFLICT' });
  }

  const expiresAt = lock.expires_at;
  const note = (input.message ?? '').trim().slice(0, 500);
  const row = await pool.query<PreapprovalRow>(
    `INSERT INTO stays.preapprovals (
       listing_id, host_id, guest_id, check_in, check_out, guests,
       offer_price, message, status, expires_at, lock_id
     ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'active',$9::timestamptz,$10)
     RETURNING *`,
    [
      input.listingId,
      input.hostId,
      input.guestId,
      input.checkIn,
      input.checkOut,
      guests,
      offer,
      note,
      expiresAt,
      lock.id,
    ],
  );
  const created = row.rows[0]!;

  const title = String(l.title);
  const offerLine = `Pre-approved offer: ${offer.toLocaleString('en-US')} for ${input.checkIn} → ${input.checkOut} (held 24h).`;
  void insertSystemMessage({
    listingId: input.listingId,
    hostId: input.hostId,
    guestId: input.guestId,
    code: 'preapproval_offer',
    body: offerLine,
  }).catch(() => {});
  if (note) {
    void insertUserMessage({
      listingId: input.listingId,
      senderId: input.hostId,
      recipientId: input.guestId,
      body: note,
      bookingConfirmed: false,
    }).catch(() => {});
  }
  void notifyGuestPreapprovalOffer({
    guestId: input.guestId,
    listingId: input.listingId,
    listingTitle: title,
    preapprovalId: created.id,
    offerPrice: offer,
    checkIn: input.checkIn,
    checkOut: input.checkOut,
  }).catch(() => {});

  return { ...created, listing_title: title };
}
