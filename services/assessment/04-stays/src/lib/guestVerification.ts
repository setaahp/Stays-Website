import type { PoolClient, QueryResultRow } from 'pg';
import { pool } from '../db.js';

export type GuestVerification = {
  email_verified: boolean;
  phone_verified: boolean;
  identity_verified: boolean;
};

export function isGuestContactVerified(v: GuestVerification): boolean {
  return Boolean(v.email_verified) && Boolean(v.phone_verified);
}

export async function loadGuestVerification(
  guestId: number,
  client?: PoolClient,
): Promise<GuestVerification> {
  const db = client ?? pool;
  const row = await db.query(
    `SELECT email_verified, phone_verified, identity_verified FROM stays.users WHERE id = $1`,
    [guestId],
  );
  const u = row.rows[0] as QueryResultRow | undefined;
  return {
    email_verified: Boolean(u?.email_verified),
    phone_verified: Boolean(u?.phone_verified),
    identity_verified: Boolean(u?.identity_verified),
  };
}

export type GuestBookGate =
  | { ok: true }
  | { ok: false; message: string; code: 'GUEST_NOT_VERIFIED' };

/** Listing require_verified_guest → guest must have verified email + phone. */
export async function checkGuestMayBook(
  listing: { require_verified_guest?: unknown },
  guestId: number,
  client?: PoolClient,
): Promise<GuestBookGate> {
  if (!listing.require_verified_guest) return { ok: true };
  const v = await loadGuestVerification(guestId, client);
  if (isGuestContactVerified(v)) return { ok: true };
  return {
    ok: false,
    message: 'This host requires a verified email and phone before booking',
    code: 'GUEST_NOT_VERIFIED',
  };
}
