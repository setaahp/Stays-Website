export type FlowDef = { key: string; version: number };

export const STAYS_FLOWS = {
  HOST_BECOME: { key: 'stays.host.become.v1', version: 1 },
  LISTING_PUBLISH: { key: 'stays.listing.publish.v1', version: 2 },
  LISTING_EXPERIENCE: { key: 'stays.listing.experience.publish.v1', version: 1 },
  LISTING_SERVICE: { key: 'stays.listing.service.publish.v1', version: 1 },
  LISTING_EDIT: { key: 'stays.listing.edit.v1', version: 1 },
  GUEST_DISCOVERY: { key: 'stays.guest.discovery.v1', version: 1 },
  PROFILE_SECURITY: { key: 'stays.profile.security.v1', version: 1 },
  ACCOUNT_LANGUAGES: { key: 'stays.account.languages.v1', version: 1 },
  ACCOUNT_SETTINGS: { key: 'stays.account.settings.v1', version: 1 },
  NOTIFICATIONS: { key: 'stays.notifications.inbox.v1', version: 1 },
  WISHLIST: { key: 'stays.wishlist.lifecycle.v1', version: 1 },
  BOOKING_HOME: { key: 'stays.booking.lifecycle.v1', version: 4 },
  BOOKING_EXPERIENCE: { key: 'stays.booking.experience.lifecycle.v1', version: 1 },
  BOOKING_SERVICE: { key: 'stays.booking.service.lifecycle.v1', version: 1 },
  BOOKING_CANCELLATION: { key: 'stays.booking.cancellation.v1', version: 2 },
  MESSAGING: { key: 'stays.messaging.inquiry.v1', version: 1 },
  REVIEW: { key: 'stays.review.lifecycle.v1', version: 1 },
  HOST_SESSIONS: { key: 'stays.host.experience.sessions.v1', version: 1 },
  HOST_EARNINGS: { key: 'stays.host.earnings.v1', version: 1 },
  HOST_DASHBOARD: { key: 'stays.host.dashboard.v1', version: 1 },
  HOST_CALENDAR: { key: 'stays.host.calendar.manage.v1', version: 1 },
  HOST_TRUST: { key: 'stays.host.trust.v1', version: 1 },
  HOST_COHOST: { key: 'stays.host.cohost.v1', version: 1 },
  HOST_REFER: { key: 'stays.host.refer.v1', version: 1 },
  BOOKING_DETAIL: { key: 'stays.booking.detail.v1', version: 1 },
  LISTING_INSTANT_BOOK: { key: 'stays.listing.instant-book.v1', version: 1 },
  PLATFORM_INSTANT_BOOK: { key: 'stays.platform.instant-book.v1', version: 1 },
  WISHLIST_SHARE: { key: 'stays.wishlist.share.v1', version: 1 },
  HELP_CENTER: { key: 'stays.help.center.v1', version: 1 },
  GIFT_CARDS: { key: 'stays.gift.cards.v1', version: 1 },
  GUEST_TRIPS: { key: 'stays.guest.trips.v1', version: 1 },
  ZARINPAL_PAYMENT: { key: 'stays.payment.zarinpal.v1', version: 1 },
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
    if (
      s === 'confirmed' ||
      s === 'paid' ||
      s === 'in_stay' ||
      s === 'checked_in' ||
      s === 'checked_out' ||
      s === 'completed'
    ) {
      return 'end_confirmed';
    }
    if (
      s === 'cancelled' ||
      s === 'cancelled_by_guest' ||
      s === 'cancelled_by_host' ||
      s === 'refunded'
    ) {
      return 'end_capacity_denied';
    }
    return 'book_session';
  }

  if (flow.key === STAYS_FLOWS.BOOKING_SERVICE.key) {
    if (s === 'pending' || s === 'waiting_for_host_approval') return 'provider_review';
    if (
      s === 'confirmed' ||
      s === 'paid' ||
      s === 'in_stay' ||
      s === 'checked_in' ||
      s === 'completed'
    ) {
      return 'end_confirmed';
    }
    if (s === 'rejected' || s === 'declined_by_host') return 'end_rejected';
    if (s === 'cancelled' || s === 'cancelled_by_guest' || s === 'refunded') return 'end_area_denied';
    return 'guest_request';
  }

  // home / stay lifecycle FSM v4
  if (
    s === 'pending_approval' ||
    s === 'pending' ||
    s === 'waiting_for_host_approval' ||
    s === 'request_submitted'
  ) {
    return instantBook ? 'race_check' : 'host_decision';
  }
  if (s === 'waiting_for_payment') return 'payment_form';
  // Confirmed = paid + reserved (FSM). Legacy `paid` maps the same.
  if (s === 'confirmed' || s === 'paid') return 'checkin_form';
  if (s === 'checked_in' || s === 'in_stay') return 'checkout_form';
  if (s === 'checked_out') return 'complete_form';
  if (s === 'completed') return 'end_completed';
  if (s === 'rejected' || s === 'declined_by_host') return 'end_rejected';
  if (s === 'expired_approval') return 'end_expired_approval';
  if (s === 'expired_payment') return 'end_expired_payment';
  if (
    s === 'cancelled' ||
    s === 'cancelled_by_guest' ||
    s === 'cancelled_by_host' ||
    s === 'refunded'
  ) {
    return 'end_cancelled';
  }
  return 'guest_request';
}

export function instanceStatusForBooking(status: string): 'ACTIVE' | 'COMPLETED' | 'CANCELLED' {
  const s = status.toLowerCase();
  if (s === 'completed') return 'COMPLETED';
  if (
    [
      'rejected',
      'declined_by_host',
      'cancelled',
      'cancelled_by_guest',
      'cancelled_by_host',
      'expired_approval',
      'expired_payment',
      'refunded',
    ].includes(s)
  ) {
    return 'CANCELLED';
  }
  return 'ACTIVE';
}

export function messagingThreadSubject(listingId: number, guestId: number): string {
  return `listing:${listingId}:guest:${guestId}`;
}
