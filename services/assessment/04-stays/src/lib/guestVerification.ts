import type { PoolClient, QueryResultRow } from 'pg';
import { pool } from '../db.js';

export type GuestVerification = {
  email_verified: boolean;
  email_verified_at: string | null;
  phone_verified: boolean;
  identity_verified: boolean;
};

export function isGuestEmailVerified(v: {
  email_verified?: boolean | null;
  email_verified_at?: string | null;
}): boolean {
  if (v.email_verified_at) return true;
  return Boolean(v.email_verified);
}

export function isGuestContactVerified(v: GuestVerification): boolean {
  return isGuestEmailVerified(v) && Boolean(v.phone_verified);
}

export async function loadGuestVerification(
  guestId: number,
  client?: PoolClient,
): Promise<GuestVerification> {
  const db = client ?? pool;
  const row = await db.query(
    `SELECT email_verified, email_verified_at, phone_verified, identity_verified FROM stays.users WHERE id = $1`,
    [guestId],
  );
  const u = row.rows[0] as QueryResultRow | undefined;
  return {
    email_verified: Boolean(u?.email_verified),
    email_verified_at: (u?.email_verified_at as string | null | undefined) ?? null,
    phone_verified: Boolean(u?.phone_verified),
    identity_verified: Boolean(u?.identity_verified),
  };
}

export type GuestEmailGate =
  | { ok: true }
  | { ok: false; message: string; code: 'GUEST_EMAIL_NOT_VERIFIED' };

/**
 * Global email-verify booking gate. Default ON (unset → true).
 * Local demo may set REQUIRE_EMAIL_VERIFIED_FOR_BOOKING=false.
 * Production boot fatals if this is false (see productionEnv.ts).
 */
export function isEmailVerifiedRequiredForBooking(): boolean {
  const raw = String(process.env.REQUIRE_EMAIL_VERIFIED_FOR_BOOKING ?? '')
    .trim()
    .toLowerCase();
  if (!raw) return true;
  if (raw === '0' || raw === 'false' || raw === 'no' || raw === 'off') return false;
  return true;
}

/** Global booking gate — every guest must verify email before any booking. */
export async function checkGuestEmailVerifiedForBooking(
  guestId: number,
  client?: PoolClient,
): Promise<GuestEmailGate> {
  if (!isEmailVerifiedRequiredForBooking()) return { ok: true };
  const v = await loadGuestVerification(guestId, client);
  if (isGuestEmailVerified(v)) return { ok: true };
  return {
    ok: false,
    message: 'Please verify your email before booking',
    code: 'GUEST_EMAIL_NOT_VERIFIED',
  };
}

export type GuestBookGate =
  | { ok: true }
  | { ok: false; message: string; code: 'GUEST_NOT_VERIFIED' };

/** Listing-level require_verified_guest → guest must have verified email + phone. */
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
