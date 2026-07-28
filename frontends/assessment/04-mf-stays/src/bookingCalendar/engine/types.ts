/** Pure booking-calendar types — no UI. */

export type BookingStatus = 'confirmed' | 'pending' | 'waiting_payment' | 'cancelled';

/** One booking as the calendar engine sees it. */
export type CalendarBooking = {
  checkIn: string;
  checkOut: string;
  status: BookingStatus;
};

/** Soft hold from another guest selecting dates. */
export type CalendarHold = {
  checkIn: string;
  checkOut: string;
};

export type CalendarSettings = {
  /** When true, pending requests temporarily block occupied nights. */
  lockPendingBookings: boolean;
  minimumStay: number;
  maximumStay: number | null;
  /** Nights that must pass before earliest check-in (0 = today ok if same-day allowed). */
  advanceNoticeDays: number;
  allowSameDayBooking: boolean;
  /** Max days ahead guests may book; null = unlimited. */
  bookingWindowDays: number | null;
};

export const DEFAULT_CALENDAR_SETTINGS: CalendarSettings = {
  lockPendingBookings: false,
  minimumStay: 1,
  maximumStay: null,
  advanceNoticeDays: 0,
  allowSameDayBooking: true,
  bookingWindowDays: null,
};

/** Occupancy of a single night [checkIn, checkOut). */
export type NightOccupancy = 'confirmed' | 'pending' | 'waiting_payment' | 'hold' | 'blocked';

/** Visual / interaction status for a calendar day cell. */
export type DayStatus =
  | 'available'
  | 'today'
  | 'past'
  | 'blocked'
  | 'confirmed'
  | 'pending'
  | 'waiting_payment'
  | 'hold'
  | 'disabled'
  | 'outside';

export type RangeRole = 'start' | 'middle' | 'end' | null;

export type SelectionState = {
  checkIn: string;
  checkOut: string;
};

export type SelectResult = SelectionState & {
  completed: boolean;
  error?: string;
  errorCode?:
    | 'MIN_STAY'
    | 'MAX_STAY'
    | 'ADVANCE_NOTICE'
    | 'SAME_DAY_FORBIDDEN'
    | 'OUTSIDE_BOOKING_WINDOW'
    | 'INVALID_DATES'
    | 'DATE_CONFLICT'
    | 'CHECKIN_UNAVAILABLE';
  errorMeta?: { count?: number };
};

export type StayPricingInput = {
  checkIn: string;
  checkOut: string;
  pricePerNight: number;
  cleaningFee?: number;
  serviceFeeRate?: number;
  priceOverrides?: Record<string, number>;
  discounts?: Partial<import('./discounts').PricingDiscounts> | null;
};

export type StayPricing = {
  nights: number;
  grossSubtotal: number;
  discountAmount: number;
  subtotal: number;
  cleaningFee: number;
  serviceFee: number;
  occupancyTax: number;
  total: number;
  appliedDiscounts: import('./discounts').AppliedDiscount[];
};

/** Normalized availability payload for the engine. */
export type AvailabilityModel = {
  bookings: CalendarBooking[];
  holds: CalendarHold[];
  blockedDates: string[];
  availableFrom: string | null;
  settings: CalendarSettings;
  /** Own pending ranges — shown yellow, do not block re-select of own nights as checkout edge. */
  myPending: CalendarBooking[];
};
