import { staysApi, type User } from '../api/client';

/**
 * Demo hosts often browse listings while still authenticated as the host account.
 * Switch to the canonical guest demo user before booking when needed.
 */
export async function ensureGuestBooker(
  listingHostId: number,
  user: User,
  switchDemoRole: (role: 'guest' | 'host') => Promise<void>,
): Promise<{ ok: true } | { ok: false; error: string }> {
  if (listingHostId !== user.id) return { ok: true };

  try {
    await switchDemoRole('guest');
  } catch {
    return { ok: false, error: 'Could not switch to the guest demo account.' };
  }

  const me = await staysApi.me();
  if (listingHostId === me.user.id) {
    return {
      ok: false,
      error: 'You are the host of this listing. Choose another stay to book as a guest.',
    };
  }

  return { ok: true };
}
