/**
 * Platform + listing booking settings for the FSM engine.
 */

export type BookingEngineSettings = {
  /** Listing-level or platform default booking mode. */
  bookingMode: 'instant_book' | 'request_to_book';
  /** Host must respond within this many hours. */
  approvalTimeoutHours: number;
  /** Guest must pay within this many minutes after approval. */
  paymentTimeoutMinutes: number;
  lockPendingBookings: boolean;
  minimumStay: number;
  maximumStay: number | null;
  advanceNoticeDays: number;
  bookingWindowDays: number | null;
  allowSameDayBooking: boolean;
  cancellationPolicy: string;
};

export const DEFAULT_ENGINE_SETTINGS: BookingEngineSettings = {
  bookingMode: 'request_to_book',
  approvalTimeoutHours: 24,
  paymentTimeoutMinutes: 30,
  lockPendingBookings: false,
  minimumStay: 1,
  maximumStay: null,
  advanceNoticeDays: 0,
  bookingWindowDays: null,
  allowSameDayBooking: true,
  cancellationPolicy: 'moderate',
};

export function approvalDeadlineFrom(now = new Date(), hours = 24): Date {
  return new Date(now.getTime() + hours * 60 * 60 * 1000);
}

export function paymentDeadlineFrom(now = new Date(), minutes = 30): Date {
  return new Date(now.getTime() + minutes * 60 * 1000);
}
