import {
  bookingFlowForKind,
  bookingNodeForStatus,
  instanceStatusForBooking,
  listingPublishFlow,
  messagingThreadSubject,
  STAYS_FLOWS,
} from './flowCatalog.js';
import { notifyProcessInstance, registerProcessInstance } from './processInstanceService.js';

export type BookingRow = {
  id: number;
  listing_id: number;
  guest_id: number;
  status: string;
  booking_kind?: string | null;
  check_in?: string;
  check_out?: string;
  total_price?: number;
  message_to_host?: string;
  refund_amount?: number;
};

export function bookingFromRow(row: Record<string, unknown>): BookingRow {
  return {
    id: Number(row.id),
    listing_id: Number(row.listing_id),
    guest_id: Number(row.guest_id),
    status: String(row.status),
    booking_kind: row.booking_kind != null ? String(row.booking_kind) : null,
    check_in: row.check_in != null ? String(row.check_in) : undefined,
    check_out: row.check_out != null ? String(row.check_out) : undefined,
    total_price: row.total_price != null ? Number(row.total_price) : undefined,
    message_to_host: row.message_to_host != null ? String(row.message_to_host) : undefined,
    refund_amount: row.refund_amount != null ? Number(row.refund_amount) : undefined,
  };
}

function bookingSubjectId(bookingId: number): string {
  return String(bookingId);
}

function bookingContext(booking: BookingRow, offeringType?: string) {
  return {
    bookingId: booking.id,
    listingId: booking.listing_id,
    guestId: booking.guest_id,
    status: booking.status,
    offeringType: offeringType ?? booking.booking_kind ?? 'home',
    mfPages: ['/stays/trips', '/stays/host/reservations'],
  };
}

export async function onBookingCreated(
  booking: BookingRow,
  offeringType: string,
  actorUserId: number,
  instantBook = false,
): Promise<void> {
  const flow = bookingFlowForKind(booking.booking_kind, offeringType);
  const node = bookingNodeForStatus(flow, booking.status, instantBook);
  await registerProcessInstance({
    flow,
    subjectType: 'stays.booking',
    subjectId: bookingSubjectId(booking.id),
    currentNode: node,
    instanceStatus: instanceStatusForBooking(booking.status),
    runtimeContext: bookingContext(booking, offeringType),
    formData: {
      check_in: booking.check_in,
      check_out: booking.check_out,
      message_to_host: booking.message_to_host,
    },
    event: {
      action: 'BOOKING_CREATED',
      toNode: node,
      actorUserId,
      actorRole: 'GUEST',
    },
  });
}

export function onBookingUpdated(
  booking: BookingRow,
  offeringType: string,
  action: string,
  actorUserId: number,
  actorRole: 'GUEST' | 'HOST' | 'SYSTEM',
  fromNode?: string,
): void {
  const flow = bookingFlowForKind(booking.booking_kind, offeringType);
  const toNode = bookingNodeForStatus(flow, booking.status);
  notifyProcessInstance({
    flow,
    subjectType: 'stays.booking',
    subjectId: bookingSubjectId(booking.id),
    currentNode: toNode,
    instanceStatus: instanceStatusForBooking(booking.status),
    runtimeContext: bookingContext(booking, offeringType),
    event: { action, fromNode, toNode, actorUserId, actorRole },
  });
}

export function onBookingCancelled(
  booking: BookingRow,
  offeringType: string,
  actorUserId: number,
  actorRole: 'GUEST' | 'HOST',
  reason?: string,
): void {
  const lifecycle = bookingFlowForKind(booking.booking_kind, offeringType);
  onBookingUpdated(booking, offeringType, 'BOOKING_CANCELLED', actorUserId, actorRole);

  const endNode = (booking.refund_amount ?? 0) > 0 ? 'end_refunded' : 'end_cancelled';
  notifyProcessInstance({
    flow: STAYS_FLOWS.BOOKING_CANCELLATION,
    subjectType: 'stays.booking.cancellation',
    subjectId: bookingSubjectId(booking.id),
    currentNode: endNode,
    instanceStatus: 'COMPLETED',
    runtimeContext: {
      ...bookingContext(booking, offeringType),
      parentFlowKey: lifecycle.key,
      reason: reason ?? '',
      cancelledBy: actorRole,
      notifyCounterpart: true,
    },
    event: {
      action: 'CANCELLATION_COMPLETED',
      fromNode: 'cancel_request',
      toNode: endNode,
      actorUserId,
      actorRole,
    },
  });
}

export function onGuestMessage(
  listingId: number,
  guestId: number,
  hostId: number,
  body: string,
): void {
  const subjectId = messagingThreadSubject(listingId, guestId);
  notifyProcessInstance({
    flow: STAYS_FLOWS.MESSAGING,
    subjectType: 'stays.messaging.thread',
    subjectId,
    currentNode: 'moderation_scan',
    instanceStatus: 'ACTIVE',
    runtimeContext: {
      listingId,
      guestId,
      hostId,
      mfPages: [`/stays/listing/${listingId}`],
    },
    formData: { body },
    event: {
      action: 'GUEST_MESSAGE',
      fromNode: 'guest_message',
      toNode: 'moderation_scan',
      actorUserId: guestId,
      actorRole: 'GUEST',
    },
  });
}

export function onHostMessageReply(
  listingId: number,
  guestId: number,
  hostId: number,
): void {
  const subjectId = messagingThreadSubject(listingId, guestId);
  notifyProcessInstance({
    flow: STAYS_FLOWS.MESSAGING,
    subjectType: 'stays.messaging.thread',
    subjectId,
    currentNode: 'host_reply',
    instanceStatus: 'ACTIVE',
    runtimeContext: { listingId, guestId, hostId },
    event: {
      action: 'HOST_REPLY',
      fromNode: 'moderation_scan',
      toNode: 'host_reply',
      actorUserId: hostId,
      actorRole: 'HOST',
    },
  });
}

export function onReviewSubmitted(
  booking: BookingRow,
  reviewId: number,
  guestId: number,
  rating: number,
): void {
  notifyProcessInstance({
    flow: STAYS_FLOWS.REVIEW,
    subjectType: 'stays.review',
    subjectId: String(reviewId),
    currentNode: 'publish_review',
    instanceStatus: 'ACTIVE',
    runtimeContext: {
      bookingId: booking.id,
      listingId: booking.listing_id,
      mfPages: ['/stays/trips'],
    },
    formData: { rating },
    event: {
      action: 'REVIEW_SUBMITTED',
      fromNode: 'guest_review',
      toNode: 'publish_review',
      actorUserId: guestId,
      actorRole: 'GUEST',
    },
  });
}

export function onHostReviewReply(reviewId: number, hostId: number): void {
  notifyProcessInstance({
    flow: STAYS_FLOWS.REVIEW,
    subjectType: 'stays.review',
    subjectId: String(reviewId),
    currentNode: 'end_reviewed',
    instanceStatus: 'COMPLETED',
    event: {
      action: 'HOST_REVIEW_REPLY',
      fromNode: 'host_reply',
      toNode: 'end_reviewed',
      actorUserId: hostId,
      actorRole: 'HOST',
    },
  });
}

export function onGuestDiscovery(
  userId: number,
  params: Record<string, string>,
  listingId?: number,
): void {
  const subjectId = listingId ? `user:${userId}:listing:${listingId}` : `user:${userId}:search`;
  const node = listingId ? 'listing_detail' : 'browse_results';
  notifyProcessInstance({
    flow: STAYS_FLOWS.GUEST_DISCOVERY,
    subjectType: 'stays.guest.discovery',
    subjectId,
    currentNode: node,
    instanceStatus: listingId ? 'COMPLETED' : 'ACTIVE',
    runtimeContext: { searchParams: params, listingId, mfPages: ['/stays/search', '/stays/'] },
    event: {
      action: listingId ? 'LISTING_VIEWED' : 'SEARCH',
      toNode: node,
      actorUserId: userId,
      actorRole: 'GUEST',
    },
  });
}

export function onProfileActivity(
  userId: number,
  action: 'VERIFY' | 'PROFILE_UPDATE' | 'ACTIVITY_VIEW',
  node: string,
): void {
  notifyProcessInstance({
    flow: STAYS_FLOWS.PROFILE_SECURITY,
    subjectType: 'stays.user.profile',
    subjectId: String(userId),
    currentNode: node,
    instanceStatus: 'ACTIVE',
    runtimeContext: { mfPages: ['/stays/profile', '/stays/login'] },
    event: {
      action,
      toNode: node,
      actorUserId: userId,
      actorRole: 'GUEST',
    },
  });
}

export function onHostSessionsManage(hostId: number): void {
  notifyProcessInstance({
    flow: STAYS_FLOWS.HOST_SESSIONS,
    subjectType: 'stays.host.sessions',
    subjectId: String(hostId),
    currentNode: 'session_manager',
    instanceStatus: 'ACTIVE',
    runtimeContext: { mfPages: ['/stays/host/sessions'] },
    event: {
      action: 'SESSIONS_VIEW',
      toNode: 'session_manager',
      actorUserId: hostId,
      actorRole: 'HOST',
    },
  });
}

export function onListingPublished(
  listingId: number,
  offeringType: string,
  hostId: number,
  workflowId: string,
): void {
  const flow = listingPublishFlow(offeringType);
  notifyProcessInstance({
    flow,
    subjectType: 'stays.listing',
    subjectId: String(listingId),
    currentNode: 'end_published',
    instanceStatus: 'COMPLETED',
    runtimeContext: {
      listingId,
      workflowId,
      offeringType,
      mfPages: ['/stays/host/listings', `/stays/listing/${listingId}`],
    },
    event: {
      action: 'LISTING_PUBLISHED',
      fromNode: 'moderation',
      toNode: 'end_published',
      actorUserId: hostId,
      actorRole: 'HOST',
    },
  });
}
