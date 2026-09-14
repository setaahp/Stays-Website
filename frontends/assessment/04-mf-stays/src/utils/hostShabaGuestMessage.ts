import type { Listing } from '../api/client';

export type HostShabaGuestMessages = {
  hostShabaNotRegistered: string;
  hostShabaPending: string;
  hostShabaRejected: string;
};

type HostShabaListing = Pick<Listing, 'host_payouts_ready' | 'host_shaba_verification_status'>;

/** Guest-facing block message when host SHABA is not verified for booking. */
export function hostShabaGuestBlockMessage(
  listing: HostShabaListing,
  m: HostShabaGuestMessages,
): string | null {
  if (listing.host_payouts_ready !== false) return null;
  const status = listing.host_shaba_verification_status ?? 'not_submitted';
  if (status === 'pending') return m.hostShabaPending;
  if (status === 'rejected') return m.hostShabaRejected;
  return m.hostShabaNotRegistered;
}

export function hostShabaGuestBlockHint(
  status: string | null | undefined,
  m: { hostShabaNotRegisteredHint: string; hostShabaPendingHint: string; hostShabaRejectedHint: string },
): string {
  if (status === 'pending') return m.hostShabaPendingHint;
  if (status === 'rejected') return m.hostShabaRejectedHint;
  return m.hostShabaNotRegisteredHint;
}
