import type { User } from '../api/client';

/**
 * Global email-verify booking gate (mirrors backend REQUIRE_EMAIL_VERIFIED_FOR_BOOKING).
 * Unset → required. VITE_REQUIRE_EMAIL_VERIFIED_FOR_BOOKING=false skips the UI gate.
 */
export function isEmailVerifiedRequiredForBooking(): boolean {
  const raw = String(import.meta.env.VITE_REQUIRE_EMAIL_VERIFIED_FOR_BOOKING ?? '')
    .trim()
    .toLowerCase();
  if (!raw) return true;
  if (raw === '0' || raw === 'false' || raw === 'no' || raw === 'off') return false;
  return true;
}

/** Guest email is verified when timestamp or legacy boolean flag is set. */
export function isGuestEmailVerified(
  user: Pick<User, 'email_verified' | 'email_verified_at'> | null | undefined,
): boolean {
  if (!user) return false;
  if (user.email_verified_at) return true;
  return Boolean(user.email_verified);
}

/** True when the global email-verify booking gate should block this user. */
export function guestNeedsEmailVerifyForBooking(
  user: Pick<User, 'email_verified' | 'email_verified_at'> | null | undefined,
): boolean {
  if (!isEmailVerifiedRequiredForBooking()) return false;
  return Boolean(user && !isGuestEmailVerified(user));
}
