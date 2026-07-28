import { staysApi, type User } from '../api/client';
import { isContactVerified } from '../components/VerificationBadges';

/**
 * Soft gate before booking when host requires verified guests.
 * Backend still enforces GUEST_NOT_VERIFIED.
 * Pass the latest auth user (re-fetch after demo role switch if needed).
 */
export function ensureVerifiedGuest(
  requireVerified: boolean | undefined,
  user: User,
  messages: { required: string },
): { ok: true } | { ok: false; error: string } {
  if (!requireVerified) return { ok: true };
  if (isContactVerified(user)) return { ok: true };
  return { ok: false, error: messages.required };
}

/** Load current /me flags for verification gates. */
export async function currentVerifiedUser(fallback: User): Promise<User> {
  try {
    const me = await staysApi.me();
    return me.user;
  } catch {
    return fallback;
  }
}
