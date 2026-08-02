import { pool } from '../db.js';

const LOCK_MINUTES = 15;

export async function cleanupExpiredLocks(): Promise<void> {
  await pool.query(`DELETE FROM stays.booking_locks WHERE expires_at <= NOW()`);
}

function datesOverlap(
  aIn: string,
  aOut: string,
  bIn: string,
  bOut: string,
): boolean {
  return aIn < bOut && aOut > bIn;
}

export async function hasSoftLockConflict(
  listingId: number,
  checkIn: string,
  checkOut: string,
  excludeGuestId?: number,
): Promise<boolean> {
  await cleanupExpiredLocks();
  const params: unknown[] = [listingId, checkIn, checkOut];
  let sql = `
    SELECT 1 FROM stays.booking_locks
    WHERE listing_id = $1
      AND expires_at > NOW()
      AND check_in < $3::date AND check_out > $2::date`;
  if (excludeGuestId) {
    sql += ' AND guest_id <> $4';
    params.push(excludeGuestId);
  }
  sql += ' LIMIT 1';
  const row = await pool.query(sql, params);
  return row.rowCount! > 0;
}

export type SoftLockRow = {
  id: number;
  listing_id: number;
  guest_id: number;
  check_in: string;
  check_out: string;
  expires_at: string;
};

export async function upsertSoftLock(
  listingId: number,
  guestId: number,
  checkIn: string,
  checkOut: string,
): Promise<SoftLockRow> {
  await cleanupExpiredLocks();

  if (await hasSoftLockConflict(listingId, checkIn, checkOut, guestId)) {
    throw new Error('LOCK_CONFLICT');
  }

  const existing = await pool.query<SoftLockRow>(
    `SELECT id, listing_id, guest_id, check_in, check_out, expires_at
     FROM stays.booking_locks
     WHERE listing_id = $1 AND guest_id = $2
       AND expires_at > NOW()
     ORDER BY created_at DESC LIMIT 1`,
    [listingId, guestId],
  );

  const expiresAt = new Date(Date.now() + LOCK_MINUTES * 60 * 1000).toISOString();

  if (existing.rows[0]) {
    const row = await pool.query<SoftLockRow>(
      `UPDATE stays.booking_locks SET
         check_in = $2, check_out = $3, expires_at = $4::timestamptz
       WHERE id = $1
       RETURNING id, listing_id, guest_id, check_in, check_out, expires_at`,
      [existing.rows[0].id, checkIn, checkOut, expiresAt],
    );
    return row.rows[0]!;
  }

  const row = await pool.query<SoftLockRow>(
    `INSERT INTO stays.booking_locks (listing_id, guest_id, check_in, check_out, expires_at)
     VALUES ($1, $2, $3, $4, $5::timestamptz)
     RETURNING id, listing_id, guest_id, check_in, check_out, expires_at`,
    [listingId, guestId, checkIn, checkOut, expiresAt],
  );
  return row.rows[0]!;
}

export async function releaseSoftLock(lockId: number, guestId: number): Promise<void> {
  await pool.query(
    `DELETE FROM stays.booking_locks WHERE id = $1 AND guest_id = $2`,
    [lockId, guestId],
  );
}

export async function releaseGuestListingLocks(guestId: number, listingId: number): Promise<void> {
  await pool.query(
    `DELETE FROM stays.booking_locks WHERE guest_id = $1 AND listing_id = $2`,
    [guestId, listingId],
  );
}

/** Soft hold with a custom TTL (e.g. host pre-approve = 24h). */
export async function createTimedLock(
  listingId: number,
  guestId: number,
  checkIn: string,
  checkOut: string,
  ttlHours: number,
): Promise<SoftLockRow> {
  await cleanupExpiredLocks();
  if (await hasSoftLockConflict(listingId, checkIn, checkOut, guestId)) {
    throw new Error('LOCK_CONFLICT');
  }
  const hours = Math.max(1, Math.min(72, Math.floor(ttlHours)));
  const expiresAt = new Date(Date.now() + hours * 60 * 60 * 1000).toISOString();
  const row = await pool.query<SoftLockRow>(
    `INSERT INTO stays.booking_locks (listing_id, guest_id, check_in, check_out, expires_at)
     VALUES ($1, $2, $3, $4, $5::timestamptz)
     RETURNING id, listing_id, guest_id, check_in, check_out, expires_at`,
    [listingId, guestId, checkIn, checkOut, expiresAt],
  );
  return row.rows[0]!;
}

export async function getActiveLocksForListing(
  listingId: number,
  from: string,
  to: string,
): Promise<SoftLockRow[]> {
  await cleanupExpiredLocks();
  const rows = await pool.query<SoftLockRow>(
    `SELECT id, listing_id, guest_id, check_in, check_out, expires_at
     FROM stays.booking_locks
     WHERE listing_id = $1
       AND expires_at > NOW()
       AND check_in < $3::date AND check_out > $2::date`,
    [listingId, from, to],
  );
  return rows.rows;
}

export function lockOverlapsRange(lock: SoftLockRow, from: string, to: string): boolean {
  return datesOverlap(
    String(lock.check_in).slice(0, 10),
    String(lock.check_out).slice(0, 10),
    from,
    to,
  );
}

export const SOFT_LOCK_MINUTES = LOCK_MINUTES;
