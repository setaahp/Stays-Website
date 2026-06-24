export type FlowDef = { key: string; version: number };

export const STAYS_FLOWS = {
  HOST_BECOME: { key: 'stays.host.become.v1', version: 1 },
  LISTING_PUBLISH: { key: 'stays.listing.publish.v1', version: 2 },
  LISTING_EXPERIENCE: { key: 'stays.listing.experience.publish.v1', version: 1 },
  LISTING_SERVICE: { key: 'stays.listing.service.publish.v1', version: 1 },
  GUEST_DISCOVERY: { key: 'stays.guest.discovery.v1', version: 1 },
  PROFILE_SECURITY: { key: 'stays.profile.security.v1', version: 1 },
  BOOKING_HOME: { key: 'stays.booking.lifecycle.v1', version: 2 },
  BOOKING_EXPERIENCE: { key: 'stays.booking.experience.lifecycle.v1', version: 1 },
  BOOKING_SERVICE: { key: 'stays.booking.service.lifecycle.v1', version: 1 },
  BOOKING_CANCELLATION: { key: 'stays.booking.cancellation.v1', version: 1 },
  MESSAGING: { key: 'stays.messaging.inquiry.v1', version: 1 },
  REVIEW: { key: 'stays.review.lifecycle.v1', version: 1 },
  HOST_SESSIONS: { key: 'stays.host.experience.sessions.v1', version: 1 },
} as const satisfies Record<string, FlowDef>;

export function listingPublishFlow(offeringType: string): FlowDef {
  if (offeringType === 'experience') return STAYS_FLOWS.LISTING_EXPERIENCE;
  if (offeringType === 'service') return STAYS_FLOWS.LISTING_SERVICE;
  return STAYS_FLOWS.LISTING_PUBLISH;
}

export function bookingFlowForKind(
  bookingKind?: string | null,
  offeringType?: string | null,
): FlowDef {
  const kind = bookingKind ?? 'stay';
  if (kind === 'experience' || offeringType === 'experience') return STAYS_FLOWS.BOOKING_EXPERIENCE;
  if (kind === 'service' || offeringType === 'service') return STAYS_FLOWS.BOOKING_SERVICE;
  return STAYS_FLOWS.BOOKING_HOME;
}

export function bookingNodeForStatus(
  flow: FlowDef,
  status: string,
  instantBook = false,
): string {
  const s = status.toLowerCase();

  if (flow.key === STAYS_FLOWS.BOOKING_EXPERIENCE.key) {
    if (s === 'confirmed' || s === 'paid' || s === 'in_stay' || s === 'completed') return 'end_confirmed';
    if (s === 'cancelled' || s === 'refunded') return 'end_capacity_denied';
    return 'book_session';
  }

  if (flow.key === STAYS_FLOWS.BOOKING_SERVICE.key) {
    if (s === 'pending') return 'provider_review';
    if (s === 'confirmed' || s === 'paid' || s === 'in_stay' || s === 'completed') return 'end_confirmed';
    if (s === 'rejected') return 'end_rejected';
    if (s === 'cancelled' || s === 'refunded') return 'end_area_denied';
    return 'guest_request';
  }

  // home / stay lifecycle v2
  if (s === 'pending_approval' || s === 'pending') return instantBook ? 'race_check' : 'host_review';
  if (s === 'confirmed') return 'host_confirm';
  if (s === 'paid') return 'payment';
  if (s === 'in_stay') return 'in_stay';
  if (s === 'completed') return 'end_completed';
  if (s === 'rejected') return 'end_rejected';
  if (s === 'cancelled' || s === 'refunded') return 'end_rejected';
  return 'guest_request';
}

export function instanceStatusForBooking(status: string): 'ACTIVE' | 'COMPLETED' | 'CANCELLED' {
  const s = status.toLowerCase();
  if (['completed', 'rejected', 'cancelled', 'refunded'].includes(s)) {
    return s === 'completed' ? 'COMPLETED' : 'CANCELLED';
  }
  return 'ACTIVE';
}

export function messagingThreadSubject(listingId: number, guestId: number): string {
  return `listing:${listingId}:guest:${guestId}`;
}
