/**
 * Booking engine actions — persistence + side effects around the pure FSM.
 * UI must never call SQL status updates directly; use these actions.
 */

import { pool } from '../db.js';
import {
  calcRefundAmount,
  cancelTierIfCancelledNow,
  freeCancellationBeforeDate,
  nightsBetween,
  trailingAvgNightly,
} from '../lib/bookingHelpers.js';
import { eachNightInRange, validateListingStayDates } from '../lib/availabilityCalendar.js';
import { isStayInstantBookable } from '../lib/instantBook.js';
import { getInventoryHoldStatuses, getPlatformBookingSettings } from '../lib/platformBookingSettings.js';
import { resolveListingStayRules, validateStayRules } from '../lib/stayRules.js';
import {
  applyStayDiscounts,
  parsePricingDiscountsJson,
  resolveListingPricingDiscounts,
} from '../lib/pricingDiscounts.js';
import { releaseGuestListingLocks } from '../lib/bookingLocks.js';
import {
  findActivePreapproval,
  markPreapprovalAccepted,
} from '../lib/preapprovalService.js';
import { normalizeBookingSource } from '../lib/hostAnalytics.js';
import { releaseSessionSpot } from '../lib/sessionSpots.js';
import { checkGuestMayBook, checkGuestEmailVerifiedForBooking } from '../lib/guestVerification.js';
import { checkHostMayAcceptBookings } from '../lib/hostPayout.js';
import {
  bookingFromRow,
  onBookingCancelled,
  onBookingCreated,
  onBookingUpdated,
} from '../lib/processHooks.js';
import {
  markBookingNotificationsRead,
  notifyGuestBookingAccepted,
  notifyGuestBookingCancelled,
  notifyGuestBookingRejected,
  notifyGuestPaymentConfirmed,
  notifyHostBookingCancelled,
  notifyHostBookingRequest,
  notifyHostPaymentReceived,
  notifyBookingApprovalExpired,
  notifyBookingPaymentExpired,
} from '../lib/notificationService.js';
import {
  notifyBookingConfirmedInThread,
  openBookingMessageThread,
} from '../lib/messageService.js';
import {
  assertPaymentIntentMatchesBooking,
  cancelBookingPaymentIntent,
  captureBookingPaymentIntent,
  createBookingPaymentIntent,
  createBookingRefund,
  retrieveBookingPaymentIntent,
} from '../lib/stripePayments.js';
import { stripeConfigured } from '../lib/stripe.js';
import { checkoutDatePassed, notifyLeaveReview } from '../lib/reviewService.js';
import {
  DEFAULT_CHECK_IN_TIME,
  DEFAULT_CHECK_OUT_TIME,
  sqlListingDateTime,
} from '../lib/staySchedule.js';
import {
  SQL_BOOKING_PAID_AT,
  SQL_BOOKING_PAYMENT_INTENT_ID,
  SQL_BOOKING_REFUND_AMOUNT,
  demoPaymentsAllowed,
  findPaymentByAuthority,
  findPaymentByProviderId,
  getBookingPaidAt,
  getSucceededPayment,
  markPaymentSucceeded,
  recordDemoPayment,
  recordRefund,
  sumSucceededRefunds,
  upsertPaymentIntent,
  upsertZarinpalPayment,
} from '../lib/bookingPayments.js';
import {
  zarinpalConfigured,
  zarinpalPaymentRequest,
  zarinpalPaymentVerify,
  zarinpalVerifySucceeded,
} from '../lib/zarinpal.js';
import {
  loadBlockedDates,
  loadInstantBookDates,
  loadPriceOverridesMap,
} from '../lib/listingCalendar.js';
import {
  BookingState,
  applyBookingEvent,
  approvalDeadlineFrom,
  currentState,
  paymentDeadlineFrom,
  type BookingMode,
} from './index.js';

/** Unique (23505) or exclusion/gist overlap (23P01) — map both to DATE_CONFLICT. */
export function isPgInventoryConflict(err: unknown): boolean {
  const code = (err as { code?: string })?.code;
  return code === '23505' || code === '23P01';
}

/** Attach money fields derived from stays.payments / stays.refunds (API compat). */
async function withMoneyFields(
  row: Record<string, unknown>,
  client: Parameters<typeof getBookingPaidAt>[1] = pool,
): Promise<Record<string, unknown>> {
  const id = Number(row.id);
  const [paid_at, refund_amount, piRow] = await Promise.all([
    getBookingPaidAt(id, client),
    sumSucceededRefunds(id, client),
    client.query<{ provider_payment_id: string | null }>(
      `SELECT provider_payment_id FROM stays.payments
       WHERE booking_id = $1 AND provider_payment_id IS NOT NULL
       ORDER BY id DESC LIMIT 1`,
      [id],
    ),
  ]);
  return {
    ...row,
    paid_at,
    refund_amount,
    payment_intent_id: piRow.rows[0]?.provider_payment_id ?? null,
  };
}

export class BookingEngineError extends Error {
  constructor(
    message: string,
    readonly code: string,
  ) {
    super(message);
    this.name = 'BookingEngineError';
  }
}

export type ListingForBooking = {
  id: number;
  host_id: number;
  price_per_night: number;
  cleaning_fee: number | null;
  max_guests: number;
  instant_book: boolean;
  blocked_dates?: string[];
  available_from?: string | null;
  cancellation_policy?: string;
};

const PENDING_STATUSES = [
  BookingState.RequestSubmitted,
  BookingState.WaitingForHostApproval,
  'pending',
  'pending_approval',
];

async function engineSettingsForListing(instantBook: boolean) {
  const platform = await getPlatformBookingSettings();
  return {
    bookingMode: (instantBook ? 'instant_book' : 'request_to_book') as BookingMode,
    approvalTimeoutHours: platform.approval_timeout_hours,
    paymentTimeoutMinutes: platform.payment_timeout_minutes,
    lockPendingBookings: platform.lock_pending_bookings,
    minimumStay: platform.minimum_stay,
    maximumStay: platform.maximum_stay,
    advanceNoticeDays: platform.advance_notice_days,
    bookingWindowDays: platform.booking_window_days,
    allowSameDayBooking: platform.allow_same_day_booking,
    cancellationPolicy: 'moderate',
  };
}

async function loadBooking(bookingId: number) {
  const row = await pool.query(
    `SELECT b.*, l.host_id, l.offering_type, l.title AS listing_title,
            l.cancellation_policy, l.instant_book,
            ${SQL_BOOKING_PAID_AT} AS paid_at,
            ${SQL_BOOKING_REFUND_AMOUNT} AS refund_amount,
            ${SQL_BOOKING_PAYMENT_INTENT_ID} AS payment_intent_id
     FROM stays.bookings b
     JOIN stays.listings l ON l.id = b.listing_id
     WHERE b.id = $1`,
    [bookingId],
  );
  return row.rows[0] ?? null;
}

function toRecord(b: Record<string, unknown>) {
  return {
    id: Number(b.id),
    status: String(b.status),
    // paid_at / refund_amount are derived from payments/refunds for FSM + API compat
    paid_at: b.paid_at != null ? String(b.paid_at) : null,
    instant_book: Boolean(b.instant_book),
    booking_mode: b.booking_mode != null ? String(b.booking_mode) : null,
    approval_deadline: b.approval_deadline != null ? String(b.approval_deadline) : null,
    payment_deadline: b.payment_deadline != null ? String(b.payment_deadline) : null,
    check_in: String(b.check_in).slice(0, 10),
    check_out: String(b.check_out).slice(0, 10),
    total_price: Number(b.total_price ?? 0),
    refund_amount: Number(b.refund_amount ?? 0),
  };
}

export async function createStayBooking(input: {
  listing: ListingForBooking;
  guestId: number;
  checkIn: string;
  checkOut: string;
  guests: number;
  messageToHost?: string;
  /** Checkout confirm: instant → confirmed+charged; request → authorize hold (pending host). */
  checkout?: boolean;
  bookingSource?: string;
}): Promise<Record<string, unknown>> {
  const {
    listing,
    guestId,
    checkIn,
    checkOut,
    guests,
    messageToHost,
    checkout = false,
    bookingSource,
  } = input;
  if (listing.host_id === guestId) {
    throw new BookingEngineError('Cannot book your own listing', 'SELF_BOOK');
  }
  const nights = nightsBetween(checkIn, checkOut);
  if (nights < 1) {
    throw new BookingEngineError('check_out must be after check_in', 'INVALID_DATES');
  }
  if (guests > listing.max_guests) {
    throw new BookingEngineError('Too many guests', 'TOO_MANY_GUESTS');
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const lockedListing = await client.query(
      `SELECT id, host_id, price_per_night, cleaning_fee, max_guests, instant_book,
              instant_book_selective, available_from, cancellation_policy,
              minimum_stay, maximum_stay, advance_notice_days, allow_same_day_booking, booking_window_days,
              preparation_time_days, pricing_discounts, require_verified_guest
       FROM stays.listings WHERE id = $1 AND listing_status = 'published' AND is_active = true
       FOR UPDATE`,
      [listing.id],
    );
    const locked = lockedListing.rows[0];
    if (!locked) throw new BookingEngineError('Listing not found', 'NOT_FOUND');

    const emailGate = await checkGuestEmailVerifiedForBooking(guestId, client);
    if (!emailGate.ok) throw new BookingEngineError(emailGate.message, emailGate.code);

    const lockedGate = await checkGuestMayBook(locked, guestId, client);
    if (!lockedGate.ok) throw new BookingEngineError(lockedGate.message, lockedGate.code);

    const hostGate = await checkHostMayAcceptBookings(Number(locked.host_id), client);
    if (!hostGate.ok) throw new BookingEngineError(hostGate.message, hostGate.code);

    const blockedDates = await loadBlockedDates(listing.id, client);
    const availableFrom =
      locked.available_from != null ? String(locked.available_from).slice(0, 10) : null;
    const calendarErr = validateListingStayDates(checkIn, checkOut, blockedDates, availableFrom);
    if (calendarErr) throw new BookingEngineError(calendarErr, 'DATE_CONFLICT');

    const listingInstant = Boolean(locked.instant_book);
    const globalRow = await client.query(
      `SELECT value FROM stays.platform_settings WHERE key = 'instant_book_global'`,
    );
    const globalEnabled = globalRow.rows[0]?.value?.enabled !== false;
    const instantBookDates = await loadInstantBookDates(listing.id, client);
    const instantBook = isStayInstantBookable(
      checkIn,
      checkOut,
      {
        instant_book: listingInstant,
        instant_book_selective: Boolean(locked.instant_book_selective),
        instant_book_dates: instantBookDates,
      },
      globalEnabled,
    );
    const platform = await getPlatformBookingSettings();
    const stayRules = resolveListingStayRules(locked, platform);
    const stayErr = validateStayRules(checkIn, checkOut, stayRules);
    if (stayErr) throw new BookingEngineError(stayErr.message, stayErr.code);

    await client.query(`DELETE FROM stays.booking_locks WHERE expires_at <= NOW()`);
    const foreignLock = await client.query(
      `SELECT 1 FROM stays.booking_locks
       WHERE listing_id = $1 AND expires_at > NOW()
         AND check_in < $3::date AND check_out > $2::date
         AND guest_id <> $4
       LIMIT 1`,
      [listing.id, checkIn, checkOut, guestId],
    );
    if ((foreignLock.rowCount ?? 0) > 0) {
      throw new BookingEngineError('Dates not available', 'DATE_CONFLICT');
    }

    const holdStatuses = await getInventoryHoldStatuses();
    const prep = stayRules.preparation_time_days;
    const conflict = await client.query(
      `SELECT 1 FROM stays.bookings
       WHERE listing_id = $1 AND status = ANY($4::text[])
         AND check_in < $3::date
         AND (check_out + ($5::int * INTERVAL '1 day')) > $2::date
       LIMIT 1`,
      [listing.id, checkIn, checkOut, holdStatuses, prep],
    );
    if ((conflict.rowCount ?? 0) > 0) {
      throw new BookingEngineError('Dates not available', 'DATE_CONFLICT');
    }

    const ownPending = await client.query(
      `SELECT 1 FROM stays.bookings
       WHERE listing_id = $1 AND guest_id = $2 AND status = ANY($5::text[])
         AND check_in < $4::date AND check_out > $3::date
       LIMIT 1`,
      [listing.id, guestId, checkIn, checkOut, PENDING_STATUSES],
    );
    if ((ownPending.rowCount ?? 0) > 0) {
      throw new BookingEngineError('Dates not available', 'DATE_CONFLICT');
    }

    const nightly = Number(locked.price_per_night);
    const cleaning = Number(locked.cleaning_fee ?? 0);
    const overrides = await loadPriceOverridesMap(listing.id, client);
    let grossSubtotal = 0;
    for (const night of eachNightInRange(checkIn, checkOut)) {
      const override = overrides[night];
      grossSubtotal += override != null && Number(override) > 0 ? Number(override) : nightly;
    }
    const discounts = resolveListingPricingDiscounts(
      parsePricingDiscountsJson(locked.pricing_discounts),
      platform,
    );
    const quote = applyStayDiscounts({
      nights,
      checkIn,
      grossSubtotal,
      cleaningFee: cleaning,
      discounts,
    });
    const serviceFee = quote.serviceFee;
    let total = quote.total;
    let nightlyOut = nightly;
    let cleaningOut = cleaning;
    let serviceFeeOut = serviceFee;

    const pre = await findActivePreapproval(Number(listing.id), guestId, checkIn, checkOut);
    if (pre) {
      total = Number(pre.offer_price);
      nightlyOut = Math.max(1, Math.round(total / Math.max(1, nights)));
      cleaningOut = 0;
      serviceFeeOut = 0;
    }

    const mode: BookingMode = instantBook ? 'instant_book' : 'request_to_book';
    /**
     * Checkout instant "charge now" only when demo payments are explicitly allowed.
     * Otherwise inventory goes to waiting_for_payment and a real PSP must confirm.
     */
    const chargeNow = Boolean(checkout && instantBook && demoPaymentsAllowed());
    /** Checkout request-to-book: authorize (demo hold) without capturing. */
    const authorizeHold = Boolean(checkout && !instantBook && demoPaymentsAllowed());
    const initialStatus = chargeNow
      ? BookingState.Confirmed
      : instantBook
        ? BookingState.WaitingForPayment
        : BookingState.WaitingForHostApproval;
    const approvalDeadline = instantBook || chargeNow
      ? null
      : approvalDeadlineFrom(new Date(), platform.approval_timeout_hours).toISOString();
    const paymentDeadline = chargeNow
      ? null
      : instantBook
        ? paymentDeadlineFrom(new Date(), platform.payment_timeout_minutes).toISOString()
        : null;

    const source = normalizeBookingSource(bookingSource);

    let created: Record<string, unknown>;
    try {
      const row = await client.query(
        `INSERT INTO stays.bookings (
          listing_id, guest_id, check_in, check_out, guests, nights,
          nightly_price, cleaning_fee, service_fee, total_price,
          status, message_to_host, booking_kind,
          booking_mode, approval_deadline, payment_deadline, booking_source
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,'stay',$13,$14,$15,$16)
        RETURNING *`,
        [
          listing.id,
          guestId,
          checkIn,
          checkOut,
          guests,
          nights,
          nightlyOut,
          cleaningOut,
          serviceFeeOut,
          total,
          initialStatus,
          messageToHost ?? '',
          mode,
          approvalDeadline,
          paymentDeadline,
          source,
        ],
      );
      created = row.rows[0]!;
    } catch (err) {
      if (isPgInventoryConflict(err)) {
        throw new BookingEngineError('Dates not available', 'DATE_CONFLICT');
      }
      throw err;
    }

    if (chargeNow) {
      await recordDemoPayment({
        bookingId: Number(created.id),
        amount: total,
        client,
      });
    }

    if (pre) {
      await markPreapprovalAccepted(Number(pre.id));
    }

    await client.query(
      `DELETE FROM stays.booking_locks WHERE guest_id = $1 AND listing_id = $2`,
      [guestId, listing.id],
    );
    await client.query('COMMIT');

    const bookingId = Number(created.id);

    void onBookingCreated(bookingFromRow(created), 'home', guestId, instantBook).catch((err) =>
      console.warn('[bookingEngine] process sync:', err),
    );

    const listingTitle = String(
      (await pool.query(`SELECT title FROM stays.listings WHERE id = $1`, [listing.id])).rows[0]
        ?.title ?? '',
    );
    const guestName = String(
      (await pool.query(`SELECT full_name FROM stays.users WHERE id = $1`, [guestId])).rows[0]
        ?.full_name ?? 'مهمان',
    );

    if (!instantBook) {
      void notifyHostBookingRequest({
        hostId: Number(locked.host_id),
        bookingId,
        listingId: Number(listing.id),
        listingTitle,
        guestName,
        checkIn,
        checkOut,
        guests,
        totalPrice: total,
        instantBook: false,
      }).catch(() => {});
    } else if (chargeNow) {
      void notifyHostPaymentReceived({
        hostId: Number(locked.host_id),
        bookingId,
        listingId: Number(listing.id),
        listingTitle,
        guestName,
        totalPrice: total,
      }).catch(() => {});
      void notifyGuestPaymentConfirmed({
        guestId,
        bookingId,
        listingTitle,
        totalPrice: total,
      }).catch(() => {});
    } else {
      void notifyHostBookingRequest({
        hostId: Number(locked.host_id),
        bookingId,
        listingId: Number(listing.id),
        listingTitle,
        guestName,
        checkIn,
        checkOut,
        guests,
        totalPrice: total,
        instantBook: true,
      }).catch(() => {});
    }

    // Auto-create host↔guest thread on booking request / instant confirm (not a browse "start chat").
    void openBookingMessageThread({
      listingId: Number(listing.id),
      hostId: Number(locked.host_id),
      guestId,
      messageToHost,
      confirmed: chargeNow,
    }).catch((err) => console.warn('[bookingEngine] message thread:', err));

    return {
      ...(await withMoneyFields(created)),
      payment_authorization: chargeNow ? 'captured' : authorizeHold ? 'authorized' : null,
      checkout_instant: chargeNow,
    };
  } catch (err) {
    await client.query('ROLLBACK');
    if (isPgInventoryConflict(err)) {
      throw new BookingEngineError('Dates not available', 'DATE_CONFLICT');
    }
    throw err;
  } finally {
    client.release();
  }
}

export type TripChangeKind = 'change_dates' | 'extend' | 'shorten';

function detectChangeKind(
  oldIn: string,
  oldOut: string,
  newIn: string,
  newOut: string,
): TripChangeKind {
  const oldN = nightsBetween(oldIn, oldOut);
  const newN = nightsBetween(newIn, newOut);
  if (newN > oldN) return 'extend';
  if (newN < oldN) return 'shorten';
  return 'change_dates';
}

function calcNightlyQuote(
  checkIn: string,
  checkOut: string,
  pricePerNight: number,
  cleaningFee: number,
  overrides: Record<string, number>,
  discounts: ReturnType<typeof resolveListingPricingDiscounts>,
  occupancyTaxRate = 0,
) {
  const nights = nightsBetween(checkIn, checkOut);
  let grossSubtotal = 0;
  for (const night of eachNightInRange(checkIn, checkOut)) {
    const override = overrides[night];
    grossSubtotal += override != null && Number(override) > 0 ? Number(override) : pricePerNight;
  }
  const quote = applyStayDiscounts({
    nights,
    checkIn,
    grossSubtotal,
    cleaningFee,
    discounts,
    occupancyTaxRate,
  });
  return {
    nights: quote.nights,
    subtotal: quote.subtotal,
    grossSubtotal: quote.grossSubtotal,
    discountAmount: quote.discountAmount,
    cleaningFee: quote.cleaningFee,
    serviceFee: quote.serviceFee,
    occupancyTax: quote.occupancyTax,
    total: quote.total,
    nightly: pricePerNight,
    applied: quote.applied,
  };
}

function occupancyTaxRateForListing(country: unknown, city: unknown): number {
  const c = String(country ?? '').toLowerCase();
  const cityStr = String(city ?? '').toLowerCase();
  // Demo: Tehran / major cities collect a small occupancy tax
  if (
    c.includes('iran') ||
    c.includes('ایران') ||
    cityStr.includes('tehran') ||
    cityStr.includes('تهران') ||
    cityStr.includes('isfahan') ||
    cityStr.includes('اصفهان')
  ) {
    return 0.05;
  }
  return 0;
}

async function loadStayQuoteContext(listingId: number, checkIn: string, checkOut: string) {
  const listing = await pool.query(
    `SELECT id, host_id, price_per_night, cleaning_fee, max_guests, instant_book,
            available_from, city, country, cancellation_policy,
            minimum_stay, maximum_stay, advance_notice_days, allow_same_day_booking, booking_window_days,
            pricing_discounts, title, listing_status, is_active
     FROM stays.listings WHERE id = $1`,
    [listingId],
  );
  const l = listing.rows[0];
  if (!l || String(l.listing_status) !== 'published' || l.is_active === false) {
    throw new BookingEngineError('Listing not found', 'NOT_FOUND');
  }
  const blockedDates = await loadBlockedDates(listingId);
  const availableFrom = l.available_from != null ? String(l.available_from).slice(0, 10) : null;
  const calendarErr = validateListingStayDates(checkIn, checkOut, blockedDates, availableFrom);
  if (calendarErr) throw new BookingEngineError(calendarErr, 'DATE_CONFLICT');

  const platform = await getPlatformBookingSettings();
  const stayErr = validateStayRules(checkIn, checkOut, resolveListingStayRules(l, platform));
  if (stayErr) throw new BookingEngineError(stayErr.message, stayErr.code);

  const overrides = await loadPriceOverridesMap(listingId);
  const discounts = resolveListingPricingDiscounts(
    parsePricingDiscountsJson(l.pricing_discounts),
    platform,
  );
  const quote = calcNightlyQuote(
    checkIn,
    checkOut,
    Number(l.price_per_night),
    Number(l.cleaning_fee ?? 0),
    overrides,
    discounts,
    occupancyTaxRateForListing(l.country, l.city),
  );
  return { listing: l, platform, quote, overrides };
}

/** Public stay quote for listing detail / checkout preview. */
export async function quoteStayListing(
  listingId: number,
  checkIn: string,
  checkOut: string,
  guests: number,
) {
  const { listing, quote, overrides } = await loadStayQuoteContext(listingId, checkIn, checkOut);
  const maxGuests = Number(listing.max_guests ?? 1);
  if (guests < 1 || guests > maxGuests) {
    throw new BookingEngineError(`Maximum ${maxGuests} guests`, 'INVALID_GUESTS');
  }
  const basePrice = Number(listing.price_per_night);
  const trailingAvg = trailingAvgNightly(basePrice, overrides, 60);
  const stayAvgNightly = quote.nights > 0 ? quote.grossSubtotal / quote.nights : basePrice;
  const policy = String(listing.cancellation_policy ?? 'moderate');
  const freeCancelBefore = freeCancellationBeforeDate(policy, checkIn);
  const cancelTierNow = cancelTierIfCancelledNow(policy, checkIn);

  return {
    nights: quote.nights,
    subtotal: quote.subtotal,
    gross_subtotal: quote.grossSubtotal,
    discount_amount: quote.discountAmount,
    cleaning_fee: quote.cleaningFee,
    service_fee: quote.serviceFee,
    occupancy_tax: quote.occupancyTax ?? 0,
    total: quote.total,
    nightly_avg: stayAvgNightly,
    trailing_60_day_avg: trailingAvg,
    show_price_promo: stayAvgNightly < trailingAvg * 0.98,
    cancellation_policy: policy,
    free_cancellation_before: freeCancelBefore,
    cancel_tier_now: cancelTierNow,
    applied_discounts: quote.applied,
  };
}

/** Quote a trip date change without creating a request. */
export async function previewTripChange(input: {
  bookingId: number;
  guestId: number;
  checkIn: string;
  checkOut: string;
}) {
  const { bookingId, guestId, checkIn, checkOut } = input;
  const row = await pool.query(
    `SELECT b.*, l.host_id FROM stays.bookings b
     JOIN stays.listings l ON l.id = b.listing_id WHERE b.id = $1`,
    [bookingId],
  );
  const original = row.rows[0];
  if (!original) throw new BookingEngineError('Not found', 'NOT_FOUND');
  if (Number(original.guest_id) !== guestId) throw new BookingEngineError('Forbidden', 'FORBIDDEN');
  if (original.amends_booking_id) {
    throw new BookingEngineError('Cannot change a change-request itself', 'INVALID_STATE');
  }
  const status = String(original.status).toLowerCase();
  if (
    ![
      'pending',
      'pending_approval',
      BookingState.RequestSubmitted,
      BookingState.WaitingForHostApproval,
      BookingState.WaitingForPayment,
    ].includes(status)
  ) {
    throw new BookingEngineError('Trip can only be changed before host/payment confirmation', 'INVALID_STATE');
  }
  if (String(original.booking_kind ?? 'stay') !== 'stay') {
    throw new BookingEngineError('Trip change is for stays only', 'INVALID_STATE');
  }

  const oldIn = String(original.check_in).slice(0, 10);
  const oldOut = String(original.check_out).slice(0, 10);
  if (oldIn === checkIn && oldOut === checkOut) {
    throw new BookingEngineError('Dates are unchanged', 'INVALID_DATES');
  }

  const { quote } = await loadStayQuoteContext(Number(original.listing_id), checkIn, checkOut);

  const holdStatuses = await getInventoryHoldStatuses();
  const conflict = await pool.query(
    `SELECT 1 FROM stays.bookings
     WHERE listing_id = $1 AND status = ANY($4::text[])
       AND check_in < $3::date AND check_out > $2::date
       AND id <> $5
       AND (amends_booking_id IS NULL OR amends_booking_id <> $5)
     LIMIT 1`,
    [original.listing_id, checkIn, checkOut, holdStatuses, bookingId],
  );
  if ((conflict.rowCount ?? 0) > 0) {
    throw new BookingEngineError('Dates not available', 'DATE_CONFLICT');
  }

  const changeKind = detectChangeKind(oldIn, oldOut, checkIn, checkOut);
  const previousTotal = Number(original.total_price);
  return {
    change_kind: changeKind,
    check_in: checkIn,
    check_out: checkOut,
    nights: quote.nights,
    previous_total: previousTotal,
    new_total: quote.total,
    price_delta: quote.total - previousTotal,
    nightly_price: quote.nightly,
    cleaning_fee: quote.cleaningFee,
    service_fee: quote.serviceFee,
  };
}

/** Guest requests date change / extend / shorten — reuses host approve/reject queue. */
export async function requestTripChange(input: {
  bookingId: number;
  guestId: number;
  checkIn: string;
  checkOut: string;
  message?: string;
}) {
  const preview = await previewTripChange(input);
  const { bookingId, guestId, checkIn, checkOut, message } = input;

  const originalRow = await pool.query(
    `SELECT b.*, l.host_id, l.title AS listing_title
     FROM stays.bookings b
     JOIN stays.listings l ON l.id = b.listing_id WHERE b.id = $1`,
    [bookingId],
  );
  const original = originalRow.rows[0]!;
  const { listing, platform, quote } = await loadStayQuoteContext(
    Number(original.listing_id),
    checkIn,
    checkOut,
  );

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // Supersede any pending change requests for this trip
    await client.query(
      `UPDATE stays.bookings
       SET status = $2,
           approval_deadline = NULL, payment_deadline = NULL
       WHERE amends_booking_id = $1 AND status = ANY($3::text[])`,
      [bookingId, BookingState.DeclinedByHost, PENDING_STATUSES],
    );

    const approvalDeadline = approvalDeadlineFrom(
      new Date(),
      platform.approval_timeout_hours,
    ).toISOString();

    const msg =
      message?.trim() ||
      `درخواست ${preview.change_kind === 'extend' ? 'تمدید' : preview.change_kind === 'shorten' ? 'کوتاه‌کردن' : 'تغییر تاریخ'} سفر`;

    const row = await client.query(
      `INSERT INTO stays.bookings (
        listing_id, guest_id, check_in, check_out, guests, nights,
        nightly_price, cleaning_fee, service_fee, total_price,
        status, message_to_host, booking_kind,
        booking_mode, approval_deadline, amends_booking_id, change_kind
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,'stay','request_to_book',$13,$14,$15)
      RETURNING *`,
      [
        original.listing_id,
        guestId,
        checkIn,
        checkOut,
        Number(original.guests),
        quote.nights,
        quote.nightly,
        quote.cleaningFee,
        quote.serviceFee,
        quote.total,
        BookingState.WaitingForHostApproval,
        msg,
        approvalDeadline,
        bookingId,
        preview.change_kind,
      ],
    );

    await client.query('COMMIT');
    const created = row.rows[0]!;

    void notifyHostBookingRequest({
      hostId: Number(listing.host_id),
      bookingId: Number(created.id),
      listingId: Number(original.listing_id),
      listingTitle: String(original.listing_title ?? listing.title ?? ''),
      guestName: String(
        (await pool.query(`SELECT full_name FROM stays.users WHERE id = $1`, [guestId])).rows[0]
          ?.full_name ?? 'مهمان',
      ),
      checkIn,
      checkOut,
      guests: Number(original.guests),
      totalPrice: quote.total,
      instantBook: false,
      tripChange: true,
      changeKind: preview.change_kind,
    }).catch(() => {});

    return { request: created, preview };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

export async function hostApprove(bookingId: number, hostId: number) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const row = await client.query(
      `SELECT b.*, l.host_id, l.offering_type, l.title AS listing_title, l.instant_book
       FROM stays.bookings b
       JOIN stays.listings l ON l.id = b.listing_id
       WHERE b.id = $1 FOR UPDATE`,
      [bookingId],
    );
    const b = row.rows[0];
    if (!b) throw new BookingEngineError('Not found', 'NOT_FOUND');
    if (Number(b.host_id) !== hostId) throw new BookingEngineError('Forbidden', 'FORBIDDEN');

    // Trip change request → apply new dates/price onto the original booking
    if (b.amends_booking_id != null) {
      const originalId = Number(b.amends_booking_id);
      const origRow = await client.query(
        `SELECT * FROM stays.bookings WHERE id = $1 FOR UPDATE`,
        [originalId],
      );
      const original = origRow.rows[0];
      if (!original) throw new BookingEngineError('Original booking not found', 'NOT_FOUND');
      if (!['confirmed', 'paid'].includes(String(original.status))) {
        throw new BookingEngineError('Original trip is no longer changeable', 'INVALID_STATE');
      }

      const hardHold = [
        BookingState.WaitingForPayment,
        BookingState.Confirmed,
        BookingState.CheckedIn,
        BookingState.CheckedOut,
        'paid',
        'in_stay',
        'confirmed',
      ];
      const hardConflict = await client.query(
        `SELECT 1 FROM stays.bookings
         WHERE listing_id = $1 AND status = ANY($4::text[])
           AND check_in < $3::date AND check_out > $2::date
           AND id <> $5 AND id <> $6
         LIMIT 1`,
        [b.listing_id, b.check_in, b.check_out, hardHold, bookingId, originalId],
      );
      if ((hardConflict.rowCount ?? 0) > 0) {
        await client.query(
          `UPDATE stays.bookings SET status = $2,
           approval_deadline = NULL, payment_deadline = NULL WHERE id = $1`,
          [bookingId, BookingState.DeclinedByHost],
        );
        await client.query('COMMIT');
        throw new BookingEngineError('Dates no longer available (race conflict)', 'DATE_CONFLICT');
      }

      let updatedOriginal;
      try {
        updatedOriginal = await client.query(
          `UPDATE stays.bookings SET
             check_in = $2, check_out = $3, nights = $4,
             nightly_price = $5, cleaning_fee = $6, service_fee = $7, total_price = $8
           WHERE id = $1 RETURNING *`,
          [
            originalId,
            b.check_in,
            b.check_out,
            b.nights,
            b.nightly_price,
            b.cleaning_fee,
            b.service_fee,
            b.total_price,
          ],
        );
      } catch (err) {
        if (isPgInventoryConflict(err)) {
          await client.query(
            `UPDATE stays.bookings SET status = $2,
             approval_deadline = NULL, payment_deadline = NULL WHERE id = $1`,
            [bookingId, BookingState.DeclinedByHost],
          );
          await client.query('COMMIT');
          throw new BookingEngineError('Dates no longer available (race conflict)', 'DATE_CONFLICT');
        }
        throw err;
      }

      await client.query(
        `UPDATE stays.bookings
         SET status = $2,
             approval_deadline = NULL, payment_deadline = NULL
         WHERE id = $1`,
        [bookingId, BookingState.Completed],
      );

      await client.query('COMMIT');
      const applied = updatedOriginal.rows[0]!;

      onBookingUpdated(
        bookingFromRow(applied),
        String(b.offering_type ?? 'home'),
        'HOST_ACCEPTED',
        hostId,
        'HOST',
        'host_review',
      );
      void notifyGuestBookingAccepted({
        guestId: Number(applied.guest_id),
        bookingId: originalId,
        listingTitle: String(b.listing_title),
        checkIn: String(applied.check_in).slice(0, 10),
        checkOut: String(applied.check_out).slice(0, 10),
      }).catch(() => {});
      void markBookingNotificationsRead(hostId, bookingId).catch(() => {});
      return applied;
    }

    const settings = await engineSettingsForListing(Boolean(b.instant_book));
    const applied = applyBookingEvent({
      booking: toRecord(b),
      event: 'HOST_APPROVE',
      actor: 'host',
      settings,
    });
    if (!applied.ok) {
      throw new BookingEngineError(applied.error, applied.code);
    }

    const hardHold = [
      BookingState.WaitingForPayment,
      BookingState.Confirmed,
      BookingState.CheckedIn,
      BookingState.CheckedOut,
      'paid',
      'in_stay',
      'confirmed',
    ];
    const hardConflict = await client.query(
      `SELECT 1 FROM stays.bookings
       WHERE listing_id = $1 AND status = ANY($4::text[])
         AND check_in < $3::date AND check_out > $2::date
         AND id <> $5
       LIMIT 1`,
      [b.listing_id, b.check_in, b.check_out, hardHold, bookingId],
    );
    if ((hardConflict.rowCount ?? 0) > 0) {
      const declined = applyBookingEvent({
        booking: toRecord(b),
        event: 'HOST_DECLINE',
        actor: 'system',
        settings,
      });
      if (declined.ok) {
        await client.query(
          `UPDATE stays.bookings SET status = $2,
           approval_deadline = NULL, payment_deadline = NULL WHERE id = $1`,
          [bookingId, BookingState.DeclinedByHost],
        );
      }
      await client.query('COMMIT');
      throw new BookingEngineError('Dates no longer available (race conflict)', 'DATE_CONFLICT');
    }

    let updated;
    try {
      updated = await client.query(
        `UPDATE stays.bookings
         SET status = $2,
             payment_deadline = $3::timestamptz,
             approval_deadline = NULL,
             host_responded_at = COALESCE(host_responded_at, NOW())
         WHERE id = $1 RETURNING *`,
        [
          bookingId,
          applied.patch.status,
          applied.patch.payment_deadline,
        ],
      );
    } catch (err) {
      if (isPgInventoryConflict(err)) {
        await client.query(
          `UPDATE stays.bookings SET status = $2,
           approval_deadline = NULL, payment_deadline = NULL WHERE id = $1`,
          [bookingId, BookingState.DeclinedByHost],
        );
        await client.query('COMMIT');
        throw new BookingEngineError('Dates no longer available (race conflict)', 'DATE_CONFLICT');
      }
      throw err;
    }

    const superseded = await client.query<{ id: number; guest_id: number }>(
      `UPDATE stays.bookings
       SET status = $6,
           approval_deadline = NULL, payment_deadline = NULL
       WHERE listing_id = $1 AND id <> $2
         AND status = ANY($5::text[])
         AND check_in < $4::date AND check_out > $3::date
       RETURNING id, guest_id`,
      [
        b.listing_id,
        bookingId,
        b.check_in,
        b.check_out,
        PENDING_STATUSES,
        BookingState.DeclinedByHost,
      ],
    );

    await client.query('COMMIT');
    const approved = updated.rows[0]!;

    onBookingUpdated(
      bookingFromRow(approved),
      String(b.offering_type ?? 'home'),
      'HOST_ACCEPTED',
      hostId,
      'HOST',
      'host_review',
    );

    void notifyGuestBookingAccepted({
      guestId: Number(approved.guest_id),
      bookingId,
      listingTitle: String(b.listing_title),
      checkIn: String(approved.check_in),
      checkOut: String(approved.check_out),
    }).catch(() => {});
    void markBookingNotificationsRead(hostId, bookingId).catch(() => {});

    for (const other of superseded.rows) {
      void notifyGuestBookingRejected({
        guestId: Number(other.guest_id),
        bookingId: Number(other.id),
        listingTitle: String(b.listing_title),
        refundAmount: 0,
      }).catch(() => {});
      void releaseGuestListingLocks(Number(other.guest_id), Number(b.listing_id)).catch(() => {});
    }

    // Request-to-book: capture authorized PaymentIntent after host accept.
    const piLookup = await pool.query<{ provider_payment_id: string | null }>(
      `SELECT provider_payment_id FROM stays.payments
       WHERE booking_id = $1 AND provider_payment_id IS NOT NULL
       ORDER BY id DESC LIMIT 1`,
      [bookingId],
    );
    const piId =
      piLookup.rows[0]?.provider_payment_id != null
        ? String(piLookup.rows[0].provider_payment_id)
        : '';
    if (piId && stripeConfigured()) {
      try {
        const pi = await retrieveBookingPaymentIntent(piId);
        if (pi.status === 'requires_capture') {
          await captureBookingPaymentIntent(piId);
        }
      } catch (err) {
        console.warn('[bookingEngine] PaymentIntent capture on host accept failed:', err);
      }
    }

    return await withMoneyFields(approved);
  } catch (err) {
    await client.query('ROLLBACK');
    if (isPgInventoryConflict(err)) {
      throw new BookingEngineError('Dates not available', 'DATE_CONFLICT');
    }
    throw err;
  } finally {
    client.release();
  }
}

export async function hostDecline(
  bookingId: number,
  hostId: number,
  opts?: { reason?: string; note?: string },
) {
  const b = await loadBooking(bookingId);
  if (!b) throw new BookingEngineError('Not found', 'NOT_FOUND');
  if (Number(b.host_id) !== hostId) throw new BookingEngineError('Forbidden', 'FORBIDDEN');

  const allowed = new Set(['dates_unavailable', 'not_a_good_fit', 'other']);
  const reason = (opts?.reason || '').trim();
  if (!allowed.has(reason)) {
    throw new BookingEngineError('decline_reason required', 'DECLINE_REASON_REQUIRED');
  }
  const note = (opts?.note || '').trim().slice(0, 500);

  const settings = await engineSettingsForListing(Boolean(b.instant_book));
  const applied = applyBookingEvent({
    booking: toRecord(b),
    event: 'HOST_DECLINE',
    actor: 'host',
    settings,
  });
  if (!applied.ok) throw new BookingEngineError(applied.error, applied.code);

  const refundAmount = Number(b.total_price ?? 0);
  const updated = await pool.query(
    `UPDATE stays.bookings
     SET status = $2,
         decline_reason = $3, decline_note = $4,
         approval_deadline = NULL, payment_deadline = NULL,
         host_responded_at = COALESCE(host_responded_at, NOW())
     WHERE id = $1 RETURNING *`,
    [bookingId, BookingState.DeclinedByHost, reason, note || null],
  );
  const rejected = updated.rows[0]!;

  const succeededPay = await getSucceededPayment(bookingId);
  if (succeededPay && refundAmount > 0) {
    await recordRefund({
      bookingId,
      paymentId: succeededPay.id,
      amount: refundAmount,
      status: 'succeeded',
    });
  }

  onBookingUpdated(
    bookingFromRow(rejected),
    String(b.offering_type ?? 'home'),
    'HOST_REJECTED',
    hostId,
    'HOST',
    'host_review',
  );
  void notifyGuestBookingRejected({
    guestId: Number(rejected.guest_id),
    bookingId,
    listingTitle: String(b.listing_title),
    refundAmount,
    declineReason: reason,
  }).catch(() => {});
  void markBookingNotificationsRead(hostId, bookingId).catch(() => {});
  void releaseGuestListingLocks(Number(rejected.guest_id), Number(b.listing_id)).catch(() => {});

  const piId = b.payment_intent_id != null ? String(b.payment_intent_id) : '';
  if (piId) {
    void cancelBookingPaymentIntent(piId).catch((err) =>
      console.warn('[bookingEngine] cancel PaymentIntent on decline failed:', err),
    );
  }

  return await withMoneyFields(rejected);
}

/**
 * Local demo pay when Stripe is not configured:
 * records stays.payments + confirmed immediately (no PaymentIntent / webhook).
 * Never used when STRIPE_SECRET_KEY is set.
 */
async function guestPayDemoFallback(bookingId: number, guestId: number, b: Record<string, unknown>) {
  const state = currentState(toRecord(b));
  const instant =
    Boolean(b.instant_book) || String(b.booking_mode || '') === 'instant_book';

  const awaitingHost =
    state === BookingState.WaitingForHostApproval || state === BookingState.RequestSubmitted;
  const canInstantPay =
    instant && (state === BookingState.Draft || state === BookingState.WaitingForPayment);
  const canRequestPayAfterAccept = !instant && state === BookingState.WaitingForPayment;

  // Without Stripe there is no authorize-before-accept hold — guest must wait for host.
  if (!canInstantPay && !canRequestPayAfterAccept) {
    if (awaitingHost) {
      throw new BookingEngineError(
        'تا قبل از تأیید میزبان امکان پرداخت نیست',
        'AWAITING_HOST_APPROVAL',
      );
    }
    throw new BookingEngineError('Booking is not payable in this state', 'INVALID_STATE');
  }

  if (b.paid_at || (await getBookingPaidAt(bookingId))) {
    throw new BookingEngineError('Booking is already paid', 'ALREADY_PAID');
  }

  const event = canInstantPay && state === BookingState.Draft ? 'INSTANT_PAY' : 'GUEST_PAY';
  const settings = await engineSettingsForListing(instant);
  const applied = applyBookingEvent({
    booking: toRecord(b),
    event,
    actor: 'guest',
    settings,
  });
  if (!applied.ok) throw new BookingEngineError(applied.error, applied.code);

  console.warn(
    `[bookingEngine] DEMO PAYMENT FALLBACK booking=${bookingId} guest=${guestId} ` +
      `STRIPE_SECRET_KEY unset — recording demo payment + ${applied.to} (no Stripe call)`,
  );

  const client = await pool.connect();
  let paid: Record<string, unknown>;
  try {
    await client.query('BEGIN');
    const updated = await client.query(
      `UPDATE stays.bookings
       SET status = $2,
           payment_deadline = NULL,
           approval_deadline = NULL
       WHERE id = $1
       RETURNING *`,
      [bookingId, BookingState.Confirmed],
    );
    paid = updated.rows[0]!;
    await recordDemoPayment({
      bookingId,
      amount: Number(paid.total_price ?? b.total_price ?? 0),
      client,
    });
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }

  onBookingUpdated(
    bookingFromRow(paid),
    String(b.offering_type ?? 'home'),
    'BOOKING_PAID',
    guestId,
    'GUEST',
    'host_confirm',
  );

  const guestName = String(
    (await pool.query(`SELECT full_name FROM stays.users WHERE id = $1`, [guestId])).rows[0]
      ?.full_name ?? 'مهمان',
  );
  void notifyHostPaymentReceived({
    hostId: Number(b.host_id),
    bookingId: Number(paid.id),
    listingId: Number(b.listing_id),
    listingTitle: String(b.listing_title ?? ''),
    guestName,
    totalPrice: Number(paid.total_price),
  }).catch(() => {});
  void notifyGuestPaymentConfirmed({
    guestId,
    bookingId: Number(paid.id),
    listingTitle: String(b.listing_title ?? ''),
    totalPrice: Number(paid.total_price),
  }).catch(() => {});
  void notifyBookingConfirmedInThread({
    listingId: Number(b.listing_id),
    hostId: Number(b.host_id),
    guestId,
  }).catch((err) => console.warn('[bookingEngine] confirmed message:', err));

  return {
    ...(await withMoneyFields(paid)),
    demo_payment: true,
    demo_mode: true,
  };
}

/**
 * Start ZarinPal checkout for a booking.
 * Amount is ALWAYS taken from stays.bookings.total_price (client amount ignored).
 */
export async function startZarinpalPaymentForBooking(bookingId: number, guestId: number) {
  if (!zarinpalConfigured()) {
    throw new BookingEngineError('ZarinPal is not configured', 'ZARINPAL_NOT_CONFIGURED');
  }
  const b = await loadBooking(bookingId);
  if (!b) throw new BookingEngineError('Not found', 'NOT_FOUND');
  if (Number(b.guest_id) !== guestId) throw new BookingEngineError('Forbidden', 'FORBIDDEN');

  const state = currentState(toRecord(b));
  const instant =
    Boolean(b.instant_book) || String(b.booking_mode || '') === 'instant_book';
  const awaitingHost =
    state === BookingState.WaitingForHostApproval || state === BookingState.RequestSubmitted;
  const canInstantPay =
    instant && (state === BookingState.Draft || state === BookingState.WaitingForPayment);
  const canRequestPayAfterAccept = !instant && state === BookingState.WaitingForPayment;

  if (!canInstantPay && !canRequestPayAfterAccept) {
    if (awaitingHost) {
      throw new BookingEngineError(
        'تا قبل از تأیید میزبان امکان پرداخت نیست',
        'AWAITING_HOST_APPROVAL',
      );
    }
    throw new BookingEngineError('Booking is not payable in this state', 'INVALID_STATE');
  }
  if (b.paid_at || (await getBookingPaidAt(bookingId))) {
    throw new BookingEngineError('Booking is already paid', 'ALREADY_PAID');
  }

  const serverAmount = Math.max(1, Math.floor(Number(b.total_price)));
  const listingTitle = String(b.listing_title ?? `booking-${bookingId}`);

  let requested;
  try {
    requested = await zarinpalPaymentRequest({
      amount: serverAmount,
      description: `Stays booking #${bookingId} — ${listingTitle}`.slice(0, 500),
      metadata: {
        booking_id: bookingId,
        guest_id: guestId,
      },
    });
  } catch (err) {
    throw new BookingEngineError(
      err instanceof Error ? err.message : 'ZarinPal request failed',
      'ZARINPAL_REQUEST_FAILED',
    );
  }

  await upsertZarinpalPayment({
    bookingId,
    authority: requested.authority,
    amount: serverAmount,
    status: 'requires_payment',
    metadata: { listing_title: listingTitle },
  });

  if (state === BookingState.Draft && instant) {
    const platform = await getPlatformBookingSettings();
    const paymentDeadline = paymentDeadlineFrom(
      new Date(),
      platform.payment_timeout_minutes,
    ).toISOString();
    await pool.query(
      `UPDATE stays.bookings
       SET status = $2,
           payment_deadline = COALESCE(payment_deadline, $3::timestamptz)
       WHERE id = $1`,
      [bookingId, BookingState.WaitingForPayment, paymentDeadline],
    );
  }

  const fresh = await loadBooking(bookingId);
  return {
    ...(await withMoneyFields((fresh ?? b) as Record<string, unknown>)),
    provider: 'zarinpal',
    authority: requested.authority,
    payment_url: requested.paymentUrl,
    amount: serverAmount,
    currency: 'IRR',
  };
}

/**
 * After ZarinPal redirect: verify with PSP using server-stored amount, then confirm.
 * Callback Status/Authority alone are NEVER enough to mark paid.
 */
export async function confirmBookingFromZarinpalCallback(input: {
  authority: string;
  /** Redirect Status query — used only to short-circuit NOKs; OK still requires Verify API. */
  callbackStatus?: string | null;
}) {
  const authority = String(input.authority ?? '').trim();
  if (!authority) {
    throw new BookingEngineError('Missing authority', 'ZARINPAL_INVALID_CALLBACK');
  }
  if (!zarinpalConfigured()) {
    throw new BookingEngineError('ZarinPal is not configured', 'ZARINPAL_NOT_CONFIGURED');
  }

  const callbackStatus = String(input.callbackStatus ?? '')
    .trim()
    .toUpperCase();

  const pay = await findPaymentByAuthority(authority);
  if (!pay) {
    throw new BookingEngineError('Payment not found for authority', 'NOT_FOUND');
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const locked = await client.query(
      `SELECT b.*, l.host_id, l.offering_type, l.title AS listing_title, l.instant_book,
              ${SQL_BOOKING_PAID_AT} AS paid_at
       FROM stays.bookings b
       JOIN stays.listings l ON l.id = b.listing_id
       WHERE b.id = $1
       FOR UPDATE OF b`,
      [pay.booking_id],
    );
    const b = locked.rows[0];
    if (!b) {
      await client.query('ROLLBACK');
      throw new BookingEngineError('Booking not found for PaymentIntent', 'NOT_FOUND');
    }

    if (b.paid_at && String(b.status) === BookingState.Confirmed) {
      await client.query('COMMIT');
      return await withMoneyFields(b);
    }

    // Server amount wins — never read amount from callback query params.
    const serverAmount = Math.max(1, Math.floor(Number(b.total_price)));
    if (Math.max(1, Math.floor(Number(pay.amount))) !== serverAmount) {
      await upsertZarinpalPayment({
        bookingId: Number(b.id),
        authority,
        amount: serverAmount,
        status: 'failed',
        metadata: {
          reason: 'payment_row_amount_mismatch_vs_booking',
          payment_amount: pay.amount,
          booking_total: serverAmount,
        },
        client,
      });
      await client.query('COMMIT');
      throw new BookingEngineError(
        `ZarinPal amount mismatch vs booking total (payment=${pay.amount} booking=${serverAmount})`,
        'AMOUNT_MISMATCH',
      );
    }

    if (callbackStatus && callbackStatus !== 'OK') {
      await upsertZarinpalPayment({
        bookingId: Number(b.id),
        authority,
        amount: serverAmount,
        status: 'failed',
        metadata: { callback_status: callbackStatus },
        client,
      });
      await client.query('COMMIT');
      throw new BookingEngineError(
        `ZarinPal callback Status=${callbackStatus}`,
        'ZARINPAL_PAYMENT_FAILED',
      );
    }

    // Hold row lock released before external Verify would be better for latency,
    // but we re-check after verify. Call Verify with SERVER amount only.
    await client.query('COMMIT');
  } catch (err) {
    try {
      await client.query('ROLLBACK');
    } catch {
      /* ignore */
    }
    throw err;
  } finally {
    client.release();
  }

  let verified;
  try {
    verified = await zarinpalPaymentVerify({
      amount: Math.max(1, Math.floor(Number((await loadBooking(pay.booking_id))?.total_price ?? pay.amount))),
      authority,
    });
  } catch (err) {
    await upsertZarinpalPayment({
      bookingId: pay.booking_id,
      authority,
      amount: Math.max(1, Math.floor(Number(pay.amount))),
      status: 'failed',
      metadata: { verify_error: err instanceof Error ? err.message : String(err) },
    });
    throw new BookingEngineError(
      err instanceof Error ? err.message : 'ZarinPal verify failed',
      'ZARINPAL_VERIFY_FAILED',
    );
  }

  if (!zarinpalVerifySucceeded(verified.code)) {
    await upsertZarinpalPayment({
      bookingId: pay.booking_id,
      authority,
      amount: Math.max(1, Math.floor(Number(pay.amount))),
      status: 'failed',
      metadata: { verify_code: verified.code, verify: verified.raw },
    });
    throw new BookingEngineError(
      `ZarinPal verify rejected code=${verified.code}`,
      'ZARINPAL_VERIFY_FAILED',
    );
  }

  // Re-lock and confirm only after successful Verify API response.
  const client2 = await pool.connect();
  try {
    await client2.query('BEGIN');
    const locked = await client2.query(
      `SELECT b.*, l.host_id, l.offering_type, l.title AS listing_title, l.instant_book,
              ${SQL_BOOKING_PAID_AT} AS paid_at
       FROM stays.bookings b
       JOIN stays.listings l ON l.id = b.listing_id
       WHERE b.id = $1
       FOR UPDATE OF b`,
      [pay.booking_id],
    );
    const b = locked.rows[0];
    if (!b) {
      await client2.query('ROLLBACK');
      throw new BookingEngineError('Booking not found', 'NOT_FOUND');
    }

    const serverAmount = Math.max(1, Math.floor(Number(b.total_price)));
    await upsertZarinpalPayment({
      bookingId: Number(b.id),
      authority,
      amount: serverAmount,
      status: 'succeeded',
      refId: verified.refId,
      cardPanMasked: verified.cardPan,
      metadata: { verify_code: verified.code },
      client: client2,
    });

    if (b.paid_at && String(b.status) === BookingState.Confirmed) {
      await client2.query('COMMIT');
      return await withMoneyFields(b);
    }

    const state = currentState(toRecord(b));
    const payable =
      state === BookingState.WaitingForPayment ||
      state === BookingState.Draft ||
      state === BookingState.WaitingForHostApproval ||
      state === BookingState.RequestSubmitted ||
      String(b.status) === 'paid';
    if (!payable && String(b.status) !== BookingState.Confirmed) {
      await client2.query('ROLLBACK');
      throw new BookingEngineError(
        `Cannot confirm payment from state ${b.status}`,
        'INVALID_STATE',
      );
    }

    const updated = await client2.query(
      `UPDATE stays.bookings
       SET status = $2,
           payment_deadline = NULL,
           approval_deadline = NULL
       WHERE id = $1
       RETURNING *`,
      [b.id, BookingState.Confirmed],
    );
    await client2.query('COMMIT');
    const paid = updated.rows[0]!;

    onBookingUpdated(
      bookingFromRow(paid),
      String(b.offering_type ?? 'home'),
      'BOOKING_PAID',
      Number(b.guest_id),
      'GUEST',
      'host_confirm',
    );

    const guestName = String(
      (await pool.query(`SELECT full_name FROM stays.users WHERE id = $1`, [b.guest_id])).rows[0]
        ?.full_name ?? 'مهمان',
    );
    void notifyHostPaymentReceived({
      hostId: Number(b.host_id),
      bookingId: Number(paid.id),
      listingId: Number(b.listing_id),
      listingTitle: String(b.listing_title),
      guestName,
      totalPrice: Number(paid.total_price),
    }).catch(() => {});
    void notifyGuestPaymentConfirmed({
      guestId: Number(b.guest_id),
      bookingId: Number(paid.id),
      listingTitle: String(b.listing_title),
      totalPrice: Number(paid.total_price),
    }).catch(() => {});
    void notifyBookingConfirmedInThread({
      listingId: Number(b.listing_id),
      hostId: Number(b.host_id),
      guestId: Number(b.guest_id),
    }).catch((err) => console.warn('[bookingEngine] confirmed message:', err));

    return {
      ...(await withMoneyFields(paid)),
      provider: 'zarinpal',
      authority,
      ref_id: verified.refId,
    };
  } catch (err) {
    try {
      await client2.query('ROLLBACK');
    } catch {
      /* ignore */
    }
    throw err;
  } finally {
    client2.release();
  }
}

/**
 * Guest pay entrypoint.
 *
 * - Stripe configured (`STRIPE_SECRET_KEY`): create/reuse PaymentIntent.
 * - Else ZarinPal configured (`ZARINPAL_MERCHANT_ID`): start request with server amount.
 * - Else demo fallback ONLY when PAYMENT_MODE=demo and NODE_ENV≠production.
 */
export async function guestPay(bookingId: number, guestId: number) {
  const b = await loadBooking(bookingId);
  if (!b) throw new BookingEngineError('Not found', 'NOT_FOUND');
  if (Number(b.guest_id) !== guestId) throw new BookingEngineError('Forbidden', 'FORBIDDEN');

  if (!stripeConfigured()) {
    if (zarinpalConfigured()) {
      return startZarinpalPaymentForBooking(bookingId, guestId);
    }
    if (!demoPaymentsAllowed()) {
      throw new BookingEngineError(
        'Payment provider is not configured (set STRIPE_SECRET_KEY, ZARINPAL_MERCHANT_ID, or PAYMENT_MODE=demo in non-production)',
        'STRIPE_NOT_CONFIGURED',
      );
    }
    return guestPayDemoFallback(bookingId, guestId, b as Record<string, unknown>);
  }

  const state = currentState(toRecord(b));
  const instant =
    Boolean(b.instant_book) || String(b.booking_mode || '') === 'instant_book';

  const awaitingHost =
    state === BookingState.WaitingForHostApproval || state === BookingState.RequestSubmitted;
  const canInstantPay =
    instant && (state === BookingState.Draft || state === BookingState.WaitingForPayment);
  const canRequestPayAfterAccept = !instant && state === BookingState.WaitingForPayment;
  const canRequestAuthorizeBeforeAccept = !instant && awaitingHost;

  if (!canInstantPay && !canRequestPayAfterAccept && !canRequestAuthorizeBeforeAccept) {
    if (awaitingHost && instant) {
      throw new BookingEngineError(
        'تا قبل از تأیید میزبان امکان پرداخت نیست',
        'AWAITING_HOST_APPROVAL',
      );
    }
    throw new BookingEngineError('Booking is not payable in this state', 'INVALID_STATE');
  }

  if (b.paid_at) {
    throw new BookingEngineError('Booking is already paid', 'ALREADY_PAID');
  }

  const hostRow = await pool.query(
    `SELECT stripe_account_id, stripe_onboarding_status FROM stays.users WHERE id = $1`,
    [b.host_id],
  );
  const host = hostRow.rows[0];
  const destination = host?.stripe_account_id != null ? String(host.stripe_account_id) : '';
  if (!destination) {
    throw new BookingEngineError(
      'Host has not connected a Stripe payout account',
      'HOST_STRIPE_REQUIRED',
    );
  }
  const onboardStatus = String(host?.stripe_onboarding_status || '').toLowerCase();
  if (onboardStatus !== 'active') {
    throw new BookingEngineError(
      'Host has not completed Stripe payout onboarding',
      'HOST_STRIPE_NOT_ACTIVE',
    );
  }

  const captureMethod: 'automatic' | 'manual' = canRequestAuthorizeBeforeAccept
    ? 'manual'
    : 'automatic';

  // Reuse an open PaymentIntent when possible (e.g. guest retries pay UI).
  const existingId = b.payment_intent_id != null ? String(b.payment_intent_id) : '';
  if (existingId) {
    try {
      const existing = await retrieveBookingPaymentIntent(existingId);
      const reusable =
        existing.status === 'requires_payment_method' ||
        existing.status === 'requires_confirmation' ||
        existing.status === 'requires_action' ||
        existing.status === 'requires_capture' ||
        existing.status === 'processing';
      if (reusable) {
        return {
          ...(await withMoneyFields(b as Record<string, unknown>)),
          client_secret: existing.client_secret,
          payment_intent_id: existing.id,
          capture_method: existing.capture_method,
          stripe_status: existing.status,
        };
      }
      if (existing.status === 'succeeded') {
        const confirmed = await confirmBookingFromPaymentIntent(existing.id);
        return {
          ...confirmed,
          client_secret: existing.client_secret,
          payment_intent_id: existing.id,
          capture_method: existing.capture_method,
          stripe_status: existing.status,
        };
      }
    } catch (err) {
      console.warn('[bookingEngine] retrieve existing PaymentIntent failed, creating new:', err);
    }
  }

  const pi = await createBookingPaymentIntent({
    bookingId,
    guestId,
    hostId: Number(b.host_id),
    amount: Number(b.total_price),
    serviceFee: Number(b.service_fee ?? 0),
    destinationAccountId: destination,
    captureMethod,
  });

  await upsertPaymentIntent({
    bookingId,
    providerPaymentId: pi.id,
    amount: Number(b.total_price),
    status: captureMethod === 'manual' ? 'authorized' : 'requires_payment',
    captureMethod,
  });

  // Instant draft → waiting_for_payment until webhook confirms (keeps FSM inventory lock).
  // Request authorize-before-accept → keep waiting_for_host_approval.
  let nextStatus: string | null = null;
  let paymentDeadline: string | null = null;
  if (state === BookingState.Draft && instant) {
    nextStatus = BookingState.WaitingForPayment;
    const platform = await getPlatformBookingSettings();
    paymentDeadline = paymentDeadlineFrom(
      new Date(),
      platform.payment_timeout_minutes,
    ).toISOString();
  }

  const updated = nextStatus
    ? await pool.query(
        `UPDATE stays.bookings
         SET status = $2,
             payment_deadline = COALESCE(payment_deadline, $3::timestamptz)
         WHERE id = $1 RETURNING *`,
        [bookingId, nextStatus, paymentDeadline],
      )
    : await pool.query(`SELECT * FROM stays.bookings WHERE id = $1`, [bookingId]);
  const row = updated.rows[0]!;

  return {
    ...(await withMoneyFields(row)),
    client_secret: pi.client_secret,
    payment_intent_id: pi.id,
    capture_method: pi.capture_method,
    stripe_status: pi.status,
  };
}

/**
 * Webhook / pay reuse: payment_intent.succeeded → confirmed + mark payment succeeded.
 * Always re-fetches the PaymentIntent from Stripe and compares amount/currency to
 * the server booking total before writing succeeded/confirmed.
 */
export async function confirmBookingFromPaymentIntent(paymentIntentId: string) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const locked = await client.query(
      `SELECT b.*, l.host_id, l.offering_type, l.title AS listing_title, l.instant_book,
              ${SQL_BOOKING_PAID_AT} AS paid_at
       FROM stays.bookings b
       JOIN stays.payments p ON p.booking_id = b.id AND p.provider_payment_id = $1
       JOIN stays.listings l ON l.id = b.listing_id
       FOR UPDATE OF b`,
      [paymentIntentId],
    );
    let b = locked.rows[0];
    if (!b) {
      // Payment row may lag PI create in rare races — resolve booking via find then lock
      const pay = await findPaymentByProviderId(paymentIntentId, client);
      if (pay) {
        const again = await client.query(
          `SELECT b.*, l.host_id, l.offering_type, l.title AS listing_title, l.instant_book,
                  ${SQL_BOOKING_PAID_AT} AS paid_at
           FROM stays.bookings b
           JOIN stays.listings l ON l.id = b.listing_id
           WHERE b.id = $1
           FOR UPDATE OF b`,
          [pay.booking_id],
        );
        b = again.rows[0];
      }
    }
    if (!b) {
      await client.query('ROLLBACK');
      throw new BookingEngineError('Booking not found for PaymentIntent', 'NOT_FOUND');
    }

    if (b.paid_at && String(b.status) === BookingState.Confirmed) {
      await markPaymentSucceeded(paymentIntentId, client);
      await client.query('COMMIT');
      return await withMoneyFields(b);
    }

    // Only advance when still in a payable / authorized state
    const state = currentState(toRecord(b));
    const payable =
      state === BookingState.WaitingForPayment ||
      state === BookingState.Draft ||
      state === BookingState.WaitingForHostApproval ||
      state === BookingState.RequestSubmitted ||
      String(b.status) === 'paid';
    if (!payable && String(b.status) !== BookingState.Confirmed) {
      await client.query('ROLLBACK');
      throw new BookingEngineError(
        `Cannot confirm payment from state ${b.status}`,
        'INVALID_STATE',
      );
    }

    // Fail closed: live Stripe PI must match server booking total (not client/webhook amounts).
    try {
      await assertPaymentIntentMatchesBooking(paymentIntentId, {
        bookingId: Number(b.id),
        expectedAmount: Number(b.total_price),
      });
    } catch (err) {
      await client.query('ROLLBACK');
      const rawCode =
        err && typeof err === 'object' && 'code' in err
          ? String((err as { code: string }).code)
          : 'PAYMENT_INTENT_INVALID';
      const code =
        rawCode === 'AMOUNT_MISMATCH' ||
        rawCode === 'CURRENCY_MISMATCH' ||
        rawCode === 'PAYMENT_INTENT_INVALID'
          ? rawCode
          : 'PAYMENT_INTENT_INVALID';
      throw new BookingEngineError(
        err instanceof Error ? err.message : 'PaymentIntent validation failed',
        code,
      );
    }

    await markPaymentSucceeded(paymentIntentId, client);
    // Ensure payment row exists even if upsert was skipped earlier — amount from booking only.
    const existingPay = await findPaymentByProviderId(paymentIntentId, client);
    if (!existingPay) {
      await upsertPaymentIntent({
        bookingId: Number(b.id),
        providerPaymentId: paymentIntentId,
        amount: Number(b.total_price),
        status: 'succeeded',
        client,
      });
    }

    const updated = await client.query(
      `UPDATE stays.bookings
       SET status = $2,
           payment_deadline = NULL,
           approval_deadline = NULL
       WHERE id = $1
       RETURNING *`,
      [b.id, BookingState.Confirmed],
    );
    await client.query('COMMIT');
    const paid = updated.rows[0]!;

    onBookingUpdated(
      bookingFromRow(paid),
      String(b.offering_type ?? 'home'),
      'BOOKING_PAID',
      Number(b.guest_id),
      'GUEST',
      'host_confirm',
    );

    const guestName = String(
      (await pool.query(`SELECT full_name FROM stays.users WHERE id = $1`, [b.guest_id])).rows[0]
        ?.full_name ?? 'مهمان',
    );
    void notifyHostPaymentReceived({
      hostId: Number(b.host_id),
      bookingId: Number(paid.id),
      listingId: Number(b.listing_id),
      listingTitle: String(b.listing_title),
      guestName,
      totalPrice: Number(paid.total_price),
    }).catch(() => {});
    void notifyGuestPaymentConfirmed({
      guestId: Number(b.guest_id),
      bookingId: Number(paid.id),
      listingTitle: String(b.listing_title),
      totalPrice: Number(paid.total_price),
    }).catch(() => {});
    void notifyBookingConfirmedInThread({
      listingId: Number(b.listing_id),
      hostId: Number(b.host_id),
      guestId: Number(b.guest_id),
    }).catch((err) => console.warn('[bookingEngine] confirmed message:', err));

    return await withMoneyFields(paid);
  } catch (err) {
    try {
      await client.query('ROLLBACK');
    } catch {
      /* ignore */
    }
    throw err;
  } finally {
    client.release();
  }
}

export async function checkIn(bookingId: number, actorId: number) {
  const b = await loadBooking(bookingId);
  if (!b) throw new BookingEngineError('Not found', 'NOT_FOUND');
  // Host-only mutating action — guest callers must 403 even if they know the booking id.
  if (Number(b.host_id) !== actorId) {
    throw new BookingEngineError('Forbidden', 'FORBIDDEN');
  }
  const settings = await engineSettingsForListing(Boolean(b.instant_book));
  const applied = applyBookingEvent({
    booking: toRecord(b),
    event: 'CHECK_IN',
    actor: 'host',
    settings,
  });
  if (!applied.ok) throw new BookingEngineError(applied.error, applied.code);

  const updated = await pool.query(
    `UPDATE stays.bookings SET status = $2 WHERE id = $1 RETURNING *`,
    [bookingId, BookingState.CheckedIn],
  );
  onBookingUpdated(
    bookingFromRow(updated.rows[0]!),
    String(b.offering_type ?? 'home'),
    'BOOKING_CHECK_IN',
    actorId,
    'HOST',
    'payment',
  );
  // bookings table has no host_id — keep listing host on the response so FE host chrome stays correct.
  return { ...updated.rows[0]!, host_id: b.host_id, listing_title: b.listing_title };
}

export async function checkOut(bookingId: number, actorId: number) {
  const b = await loadBooking(bookingId);
  if (!b) throw new BookingEngineError('Not found', 'NOT_FOUND');
  if (Number(b.host_id) !== actorId) {
    throw new BookingEngineError('Forbidden', 'FORBIDDEN');
  }
  const settings = await engineSettingsForListing(Boolean(b.instant_book));
  const applied = applyBookingEvent({
    booking: toRecord(b),
    event: 'CHECK_OUT',
    actor: 'host',
    settings,
  });
  if (!applied.ok) throw new BookingEngineError(applied.error, applied.code);

  const updated = await pool.query(
    `UPDATE stays.bookings SET status = $2 WHERE id = $1 RETURNING *`,
    [bookingId, BookingState.CheckedOut],
  );
  onBookingUpdated(
    bookingFromRow(updated.rows[0]!),
    String(b.offering_type ?? 'home'),
    'BOOKING_CHECK_OUT',
    actorId,
    'HOST',
    'in_stay',
  );
  return { ...updated.rows[0]!, host_id: b.host_id, listing_title: b.listing_title };
}

export async function complete(bookingId: number, actorId: number) {
  const b = await loadBooking(bookingId);
  if (!b) throw new BookingEngineError('Not found', 'NOT_FOUND');
  if (Number(b.guest_id) !== actorId && Number(b.host_id) !== actorId) {
    throw new BookingEngineError('Forbidden', 'FORBIDDEN');
  }
  const settings = await engineSettingsForListing(Boolean(b.instant_book));
  let applied = applyBookingEvent({
    booking: toRecord(b),
    event: 'COMPLETE',
    actor: Number(b.guest_id) === actorId ? 'guest' : 'host',
    settings,
  });
  // Allow complete from CheckedIn by auto check-out then complete
  if (!applied.ok && currentState(toRecord(b)) === BookingState.CheckedIn) {
    await checkOut(bookingId, actorId);
    const again = await loadBooking(bookingId);
    applied = applyBookingEvent({
      booking: toRecord(again!),
      event: 'COMPLETE',
      actor: Number(b.guest_id) === actorId ? 'guest' : 'host',
      settings,
    });
  }
  if (!applied.ok) throw new BookingEngineError(applied.error, applied.code);

  const updated = await pool.query(
    `UPDATE stays.bookings SET status = $2 WHERE id = $1 RETURNING *`,
    [bookingId, BookingState.Completed],
  );
  onBookingUpdated(
    bookingFromRow(updated.rows[0]!),
    String(b.offering_type ?? 'home'),
    'BOOKING_COMPLETED',
    actorId,
    Number(b.guest_id) === actorId ? 'GUEST' : 'HOST',
    'in_stay',
  );

  const listingTitle = String(b.listing_title ?? '');
  if (checkoutDatePassed(String(b.check_out))) {
    void notifyLeaveReview({
      guestId: Number(b.guest_id),
      hostId: Number(b.host_id),
      bookingId,
      listingId: Number(b.listing_id),
      listingTitle,
    }).catch((err) => console.warn('[bookingEngine] leave-review notify:', err));
  }

  return { ...updated.rows[0]!, host_id: b.host_id, listing_title: b.listing_title };
}

export async function cancelBooking(
  bookingId: number,
  actorId: number,
  opts?: { reason?: string },
) {
  const b = await loadBooking(bookingId);
  if (!b) throw new BookingEngineError('Not found', 'NOT_FOUND');
  const isGuest = Number(b.guest_id) === actorId;
  const isHost = Number(b.host_id) === actorId;
  if (!isGuest && !isHost) throw new BookingEngineError('Forbidden', 'FORBIDDEN');

  const settings = await engineSettingsForListing(Boolean(b.instant_book));
  const event = isGuest ? 'CANCEL_BY_GUEST' : 'CANCEL_BY_HOST';
  const applied = applyBookingEvent({
    booking: toRecord(b),
    event,
    actor: isGuest ? 'guest' : 'host',
    settings,
  });
  if (!applied.ok) throw new BookingEngineError(applied.error, applied.code);

  let refund = 0;
  if (applied.applyRefundPolicy) {
    // Host-initiated cancel: guest always gets a full refund (same as decline / approval expire).
    // Guest-initiated cancel: apply listing cancellation policy tiers.
    refund = isHost
      ? Number(b.total_price) || 0
      : calcRefundAmount(
          String(b.cancellation_policy ?? 'moderate'),
          Number(b.total_price),
          b.check_in,
        );
  }
  // Spec: Booking.status = cancelled (FSM cancelled_by_*); refund tracked separately.
  const finalStatus = applied.to;

  const piId = b.payment_intent_id != null ? String(b.payment_intent_id) : '';
  let stripeRefundId: string | null = null;
  let stripeRefundStatus: string | null = null;

  if (refund > 0 && piId && stripeConfigured()) {
    try {
      const stripeRefund = await createBookingRefund({
        paymentIntentId: piId,
        amount: refund,
        bookingId,
      });
      stripeRefundId = stripeRefund.id;
      // Persist Stripe's reported status; FSM → refunded only on charge.refunded webhook.
      stripeRefundStatus = stripeRefund.status ?? 'pending';
      await recordRefund({
        bookingId,
        amount: refund,
        providerRefundId: stripeRefundId,
        status: stripeRefundStatus === 'succeeded' ? 'succeeded' : 'pending',
      });
    } catch (err) {
      console.error('[bookingEngine] Stripe refund create failed:', err);
      stripeRefundStatus = 'failed';
      throw new BookingEngineError(
        err instanceof Error ? err.message : 'Stripe refund failed',
        'STRIPE_REFUND_FAILED',
      );
    }
  } else if (piId && !b.paid_at && stripeConfigured()) {
    // Authorized but not captured — release the hold instead of refunding.
    void cancelBookingPaymentIntent(piId).catch((err) =>
      console.warn('[bookingEngine] cancel PaymentIntent on cancel failed:', err),
    );
  } else if (refund > 0 && b.paid_at) {
    await recordRefund({
      bookingId,
      amount: refund,
      status: 'succeeded',
    });
  }

  const updated = await pool.query(
    `UPDATE stays.bookings
     SET status = $2, cancelled_by = $3,
         approval_deadline = NULL, payment_deadline = NULL
     WHERE id = $1 RETURNING *`,
    [
      bookingId,
      finalStatus,
      isGuest ? 'guest' : 'host',
    ],
  );
  const cancelled = updated.rows[0]!;

  await releaseSessionSpot(b);
  await releaseGuestListingLocks(Number(b.guest_id), Number(b.listing_id));

  onBookingCancelled(
    bookingFromRow(await withMoneyFields(cancelled)),
    String(b.offering_type ?? 'home'),
    actorId,
    isGuest ? 'GUEST' : 'HOST',
    opts?.reason,
  );

  const wasPending =
    String(b.status) === BookingState.WaitingForHostApproval ||
    String(b.status) === BookingState.RequestSubmitted ||
    String(b.status) === 'pending' ||
    String(b.status) === 'pending_approval';

  const guestName = String(
    (await pool.query(`SELECT full_name FROM stays.users WHERE id = $1`, [b.guest_id])).rows[0]
      ?.full_name ?? 'مهمان',
  );

  // Always notify host; always send guest refund confirmation (in-app stands in for email).
  void notifyHostBookingCancelled({
    hostId: Number(b.host_id),
    bookingId,
    listingId: Number(b.listing_id),
    listingTitle: String(b.listing_title),
    guestName,
    checkIn: String(b.check_in),
    checkOut: String(b.check_out),
    cancelledBy: isGuest ? 'guest' : 'host',
    wasPending,
    reason: opts?.reason,
    refundAmount: refund,
  }).catch(() => {});

  void notifyGuestBookingCancelled({
    guestId: Number(b.guest_id),
    bookingId,
    listingTitle: String(b.listing_title),
    refundAmount: refund,
    cancelledBy: isGuest ? 'guest' : 'host',
    stripeRefundId,
  }).catch(() => {});

  return {
    ...(await withMoneyFields(cancelled)),
    stripe_refund: stripeRefundId
      ? {
          id: stripeRefundId,
          status: stripeRefundStatus,
          amount: refund,
          provider: 'stripe',
        }
      : null,
  };
}

/**
 * Webhook charge.refunded — mark refund succeeded and move cancelled bookings to refunded.
 * Does not assume success at cancel time.
 */
export async function confirmBookingRefundFromStripe(input: {
  refundId?: string | null;
  paymentIntentId?: string | null;
  refundStatus?: string | null;
}) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    let locked;
    if (input.refundId) {
      locked = await client.query(
        `SELECT b.*, l.offering_type, r.amount AS refund_row_amount
         FROM stays.bookings b
         JOIN stays.refunds r ON r.booking_id = b.id AND r.provider_refund_id = $1
         JOIN stays.listings l ON l.id = b.listing_id
         FOR UPDATE OF b`,
        [input.refundId],
      );
    }
    if ((!locked || !locked.rows[0]) && input.paymentIntentId) {
      locked = await client.query(
        `SELECT b.*, l.offering_type, r.amount AS refund_row_amount, r.provider_refund_id
         FROM stays.bookings b
         JOIN stays.payments p ON p.booking_id = b.id AND p.provider_payment_id = $1
         JOIN stays.refunds r ON r.booking_id = b.id AND r.payment_id = p.id
         JOIN stays.listings l ON l.id = b.listing_id
         WHERE r.id = (
           SELECT r2.id FROM stays.refunds r2
           JOIN stays.payments p2 ON p2.id = r2.payment_id
           WHERE r2.booking_id = b.id AND p2.provider_payment_id = $1
           ORDER BY r2.id DESC LIMIT 1
         )
         FOR UPDATE OF b`,
        [input.paymentIntentId],
      );
    }

    const b = locked?.rows[0];
    if (!b) {
      await client.query('ROLLBACK');
      throw new BookingEngineError('Booking not found for Stripe refund', 'NOT_FOUND');
    }

    const status = (input.refundStatus || 'succeeded').toLowerCase();
    const refundStatus =
      status === 'succeeded' || status === 'failed' || status === 'cancelled' || status === 'pending'
        ? (status as 'pending' | 'succeeded' | 'failed' | 'cancelled')
        : 'succeeded';

    const amount = Math.max(
      1,
      Number(b.refund_row_amount ?? b.total_price ?? 1),
    );
    const providerRefundId =
      input.refundId ??
      (b.provider_refund_id != null ? String(b.provider_refund_id) : null);

    await recordRefund({
      bookingId: Number(b.id),
      amount,
      providerRefundId,
      status: refundStatus,
      client,
    });

    const nextBookingStatus =
      String(b.status) === BookingState.CancelledByGuest ||
      String(b.status) === BookingState.CancelledByHost ||
      String(b.status) === BookingState.Confirmed
        ? BookingState.Refunded
        : String(b.status);

    const updated = await client.query(
      `UPDATE stays.bookings
       SET status = $2
       WHERE id = $1
       RETURNING *`,
      [b.id, nextBookingStatus],
    );
    await client.query('COMMIT');
    const row = updated.rows[0]!;

    if (nextBookingStatus === BookingState.Refunded && String(b.status) !== BookingState.Refunded) {
      onBookingUpdated(
        bookingFromRow(row),
        String(b.offering_type ?? 'home'),
        'BOOKING_REFUNDED',
        Number(b.guest_id),
        'SYSTEM',
        'host_confirm',
      );
    }

    return await withMoneyFields(row);
  } catch (err) {
    try {
      await client.query('ROLLBACK');
    } catch {
      /* ignore */
    }
    throw err;
  } finally {
    client.release();
  }
}

/** Expire approval / payment deadlines. Safe to call on an interval. */
export async function processBookingTimeouts(): Promise<{ approval: number; payment: number }> {
  const platform = await getPlatformBookingSettings();
  let approval = 0;
  let payment = 0;

  const expiredApproval = await pool.query(
    `SELECT b.id, b.guest_id, b.listing_id, l.host_id, l.title AS listing_title, l.instant_book,
            b.status, b.booking_mode, b.check_in, b.check_out, b.total_price,
            ${SQL_BOOKING_PAID_AT} AS paid_at,
            ${SQL_BOOKING_REFUND_AMOUNT} AS refund_amount
     FROM stays.bookings b
     JOIN stays.listings l ON l.id = b.listing_id
     WHERE b.approval_deadline IS NOT NULL AND b.approval_deadline < NOW()
       AND b.status = ANY($1::text[])`,
    [PENDING_STATUSES],
  );

  for (const b of expiredApproval.rows) {
    const settings = await engineSettingsForListing(Boolean(b.instant_book));
    const applied = applyBookingEvent({
      booking: toRecord(b),
      event: 'EXPIRE_APPROVAL',
      actor: 'system',
      settings,
    });
    if (!applied.ok) continue;
    const refundAmount = Number(b.total_price ?? 0);
    await pool.query(
      `UPDATE stays.bookings
       SET status = $2, approval_deadline = NULL, payment_deadline = NULL,
           decline_reason = 'auto_timeout'
       WHERE id = $1`,
      [b.id, BookingState.ExpiredApproval],
    );
    const succeededPay = await getSucceededPayment(Number(b.id));
    if (succeededPay && refundAmount > 0) {
      await recordRefund({
        bookingId: Number(b.id),
        paymentId: succeededPay.id,
        amount: refundAmount,
        status: 'succeeded',
      });
    }
    await releaseGuestListingLocks(Number(b.guest_id), Number(b.listing_id));
    void notifyBookingApprovalExpired({
      guestId: Number(b.guest_id),
      hostId: Number(b.host_id),
      bookingId: Number(b.id),
      listingId: Number(b.listing_id),
      listingTitle: String(b.listing_title),
      refundAmount,
    }).catch(() => {});
    approval += 1;
  }

  const expiredPayment = await pool.query(
    `SELECT b.id, b.guest_id, b.listing_id, l.host_id, l.title AS listing_title, l.instant_book,
            b.status, b.booking_mode, b.check_in, b.check_out,
            ${SQL_BOOKING_PAID_AT} AS paid_at
     FROM stays.bookings b
     JOIN stays.listings l ON l.id = b.listing_id
     WHERE b.payment_deadline IS NOT NULL AND b.payment_deadline < NOW()
       AND b.status = ANY($1::text[])`,
    [[BookingState.WaitingForPayment, 'confirmed']],
  );

  for (const b of expiredPayment.rows) {
    // Only expire unpaid waiting_for_payment (or legacy unpaid confirmed)
    const state = currentState(toRecord(b));
    if (state !== BookingState.WaitingForPayment && String(b.status) !== 'confirmed') continue;
    if (b.paid_at) continue;

    const settings = {
      ...platform,
      bookingMode: (Boolean(b.instant_book) ? 'instant_book' : 'request_to_book') as BookingMode,
      approvalTimeoutHours: platform.approval_timeout_hours,
      paymentTimeoutMinutes: platform.payment_timeout_minutes,
      lockPendingBookings: platform.lock_pending_bookings,
      minimumStay: platform.minimum_stay,
      maximumStay: platform.maximum_stay,
      advanceNoticeDays: platform.advance_notice_days,
      bookingWindowDays: platform.booking_window_days,
      allowSameDayBooking: platform.allow_same_day_booking,
      cancellationPolicy: 'moderate',
    };
    const applied = applyBookingEvent({
      booking: toRecord({ ...b, status: BookingState.WaitingForPayment }),
      event: 'EXPIRE_PAYMENT',
      actor: 'system',
      settings,
    });
    if (!applied.ok) continue;
    await pool.query(
      `UPDATE stays.bookings
       SET status = $2, approval_deadline = NULL, payment_deadline = NULL
       WHERE id = $1
         AND NOT EXISTS (
           SELECT 1 FROM stays.payments p
           WHERE p.booking_id = stays.bookings.id AND p.status = 'succeeded'
         )`,
      [b.id, BookingState.ExpiredPayment],
    );
    await releaseGuestListingLocks(Number(b.guest_id), Number(b.listing_id));
    void notifyBookingPaymentExpired({
      guestId: Number(b.guest_id),
      hostId: Number(b.host_id),
      bookingId: Number(b.id),
      listingId: Number(b.listing_id),
      listingTitle: String(b.listing_title),
    }).catch(() => {});
    payment += 1;
  }

  return { approval, payment };
}

/**
 * Time-based stay lifecycle: confirmed → checked_in at listing check_in_time,
 * checked_in → completed at listing check_out_time. Safe to call on an interval.
 */
export async function processStayLifecycleSweep(): Promise<{
  checkedIn: number;
  completed: number;
}> {
  let checkedIn = 0;
  let completed = 0;

  const checkInAt = sqlListingDateTime('b.check_in', 'l.check_in_time', DEFAULT_CHECK_IN_TIME);
  const dueCheckIn = await pool.query(
    `SELECT b.id, b.guest_id, b.listing_id, b.status, b.booking_mode,
            b.check_in, b.check_out, b.total_price,
            ${SQL_BOOKING_PAID_AT} AS paid_at,
            l.host_id, l.title AS listing_title, l.offering_type, l.instant_book
     FROM stays.bookings b
     JOIN stays.listings l ON l.id = b.listing_id
     WHERE COALESCE(b.booking_kind, 'stay') <> 'service'
       AND ${SQL_BOOKING_PAID_AT} IS NOT NULL
       AND b.status = ANY($1::text[])
       AND ${checkInAt} <= CURRENT_TIMESTAMP
     LIMIT 100`,
    [['confirmed', 'paid']],
  );

  for (const b of dueCheckIn.rows) {
    const settings = await engineSettingsForListing(Boolean(b.instant_book));
    const applied = applyBookingEvent({
      booking: toRecord(b),
      event: 'CHECK_IN',
      actor: 'system',
      settings,
    });
    if (!applied.ok) continue;
    const updated = await pool.query(
      `UPDATE stays.bookings SET status = $2 WHERE id = $1 RETURNING *`,
      [b.id, BookingState.CheckedIn],
    );
    onBookingUpdated(
      bookingFromRow(updated.rows[0]!),
      String(b.offering_type ?? 'home'),
      'BOOKING_CHECK_IN',
      Number(b.host_id),
      'SYSTEM',
      'payment',
    );
    checkedIn += 1;
  }

  const checkOutAt = sqlListingDateTime('b.check_out', 'l.check_out_time', DEFAULT_CHECK_OUT_TIME);
  const dueComplete = await pool.query(
    `SELECT b.id, b.guest_id, b.listing_id, b.status, b.booking_mode,
            b.check_in, b.check_out, b.total_price,
            ${SQL_BOOKING_PAID_AT} AS paid_at,
            l.host_id, l.title AS listing_title, l.offering_type, l.instant_book
     FROM stays.bookings b
     JOIN stays.listings l ON l.id = b.listing_id
     WHERE COALESCE(b.booking_kind, 'stay') <> 'service'
       AND ${SQL_BOOKING_PAID_AT} IS NOT NULL
       AND b.status = ANY($1::text[])
       AND ${checkOutAt} <= CURRENT_TIMESTAMP
     LIMIT 100`,
    [['checked_in', 'in_stay', 'checked_out']],
  );

  for (const b of dueComplete.rows) {
    const settings = await engineSettingsForListing(Boolean(b.instant_book));
    const record = toRecord(b);
    const st = currentState(record);

    if (st !== BookingState.CheckedIn && st !== BookingState.CheckedOut) {
      continue;
    }

    const applied = applyBookingEvent({
      booking: record,
      event: 'COMPLETE',
      actor: 'system',
      settings,
    });
    if (!applied.ok) continue;

    const updated = await pool.query(
      `UPDATE stays.bookings SET status = $2 WHERE id = $1 RETURNING *`,
      [b.id, BookingState.Completed],
    );
    onBookingUpdated(
      bookingFromRow(updated.rows[0]!),
      String(b.offering_type ?? 'home'),
      'BOOKING_COMPLETED',
      Number(b.host_id),
      'SYSTEM',
      'in_stay',
    );
    void notifyLeaveReview({
      guestId: Number(b.guest_id),
      hostId: Number(b.host_id),
      bookingId: Number(b.id),
      listingId: Number(b.listing_id),
      listingTitle: String(b.listing_title ?? ''),
    }).catch((err) => console.warn('[bookingEngine] leave-review notify:', err));
    completed += 1;
  }

  return { checkedIn, completed };
}
