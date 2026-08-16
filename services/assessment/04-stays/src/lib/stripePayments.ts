import type Stripe from 'stripe';
import { getStripe, stripeConfigured } from './stripe.js';

/** Platform fee on destination charges — prefer booking.service_fee, else 12%. */
export function stripeApplicationFee(totalPrice: number, serviceFee: number): number {
  const total = Math.max(0, Math.floor(totalPrice));
  if (total <= 1) return 0;
  const fromService = Math.max(0, Math.floor(serviceFee));
  const fee = fromService > 0 ? fromService : Math.round(total * 0.12);
  return Math.min(fee, total - 1);
}

export function stripeChargeCurrency(): string {
  return (process.env.STRIPE_CURRENCY || 'usd').trim().toLowerCase() || 'usd';
}

export type CreateBookingPaymentIntentInput = {
  bookingId: number;
  guestId: number;
  hostId: number;
  amount: number;
  serviceFee: number;
  destinationAccountId: string;
  /** manual = authorize now, capture on host accept (request-to-book). */
  captureMethod: 'automatic' | 'manual';
};

export async function createBookingPaymentIntent(
  input: CreateBookingPaymentIntentInput,
): Promise<Stripe.PaymentIntent> {
  if (!stripeConfigured()) {
    throw new Error('STRIPE_SECRET_KEY is not configured');
  }
  const stripe = getStripe();
  const amount = Math.max(1, Math.floor(input.amount));
  const applicationFee = stripeApplicationFee(amount, input.serviceFee);

  return stripe.paymentIntents.create({
    amount,
    currency: stripeChargeCurrency(),
    capture_method: input.captureMethod,
    transfer_data: {
      destination: input.destinationAccountId,
    },
    ...(applicationFee > 0 ? { application_fee_amount: applicationFee } : {}),
    metadata: {
      booking_id: String(input.bookingId),
      stays_guest_id: String(input.guestId),
      stays_host_id: String(input.hostId),
    },
    automatic_payment_methods: { enabled: true },
  });
}

export async function captureBookingPaymentIntent(
  paymentIntentId: string,
): Promise<Stripe.PaymentIntent> {
  const stripe = getStripe();
  return stripe.paymentIntents.capture(paymentIntentId);
}

export async function cancelBookingPaymentIntent(
  paymentIntentId: string,
): Promise<Stripe.PaymentIntent | null> {
  if (!stripeConfigured()) return null;
  const stripe = getStripe();
  const pi = await stripe.paymentIntents.retrieve(paymentIntentId);
  if (
    pi.status === 'requires_payment_method' ||
    pi.status === 'requires_confirmation' ||
    pi.status === 'requires_action' ||
    pi.status === 'requires_capture'
  ) {
    return stripe.paymentIntents.cancel(paymentIntentId);
  }
  return pi;
}

export async function retrieveBookingPaymentIntent(
  paymentIntentId: string,
): Promise<Stripe.PaymentIntent> {
  return getStripe().paymentIntents.retrieve(paymentIntentId);
}

export type PaymentIntentBookingExpectation = {
  bookingId: number;
  /** Server-side order total (same integer units passed to PaymentIntents.create). */
  expectedAmount: number;
  /** Defaults to stripeChargeCurrency(). */
  expectedCurrency?: string;
};

/** Pure checks used by assertPaymentIntentMatchesBooking (unit-testable). */
export function paymentIntentMatchesExpectation(
  pi: {
    amount: number;
    currency: string;
    status: string;
    metadata?: Stripe.Metadata | null;
  },
  expectation: PaymentIntentBookingExpectation,
): { ok: true } | { ok: false; code: string; message: string } {
  const expectedAmount = Math.max(1, Math.floor(Number(expectation.expectedAmount)));
  const expectedCurrency = (
    expectation.expectedCurrency ?? stripeChargeCurrency()
  )
    .trim()
    .toLowerCase();
  const actualCurrency = String(pi.currency ?? '')
    .trim()
    .toLowerCase();

  if (pi.amount !== expectedAmount) {
    return {
      ok: false,
      code: 'AMOUNT_MISMATCH',
      message: `PaymentIntent amount mismatch: pi=${pi.amount} expected=${expectedAmount} booking=${expectation.bookingId}`,
    };
  }
  if (actualCurrency !== expectedCurrency) {
    return {
      ok: false,
      code: 'CURRENCY_MISMATCH',
      message: `PaymentIntent currency mismatch: pi=${actualCurrency} expected=${expectedCurrency} booking=${expectation.bookingId}`,
    };
  }

  const metaBooking = pi.metadata?.booking_id;
  if (
    metaBooking != null &&
    String(metaBooking).trim() !== '' &&
    Number(metaBooking) !== expectation.bookingId
  ) {
    return {
      ok: false,
      code: 'PAYMENT_INTENT_INVALID',
      message: `PaymentIntent booking_id metadata mismatch: pi=${metaBooking} expected=${expectation.bookingId}`,
    };
  }

  if (pi.status !== 'succeeded') {
    return {
      ok: false,
      code: 'PAYMENT_INTENT_INVALID',
      message: `PaymentIntent not succeeded (status=${pi.status}) booking=${expectation.bookingId}`,
    };
  }

  return { ok: true };
}

/**
 * Re-fetch PaymentIntent from Stripe and assert amount/currency match the booking.
 * Never trust webhook/client payload amounts — only the live PI + server booking total.
 */
export async function assertPaymentIntentMatchesBooking(
  paymentIntentId: string,
  expectation: PaymentIntentBookingExpectation,
): Promise<Stripe.PaymentIntent> {
  if (!stripeConfigured()) {
    throw new Error('STRIPE_SECRET_KEY is not configured');
  }
  const pi = await retrieveBookingPaymentIntent(paymentIntentId);
  const match = paymentIntentMatchesExpectation(pi, expectation);
  if (!match.ok) {
    const err = new Error(match.message);
    (err as Error & { code: string }).code = match.code;
    throw err;
  }
  return pi;
}

export type CreateBookingRefundInput = {
  paymentIntentId: string;
  amount: number;
  bookingId: number;
};

/** Partial/full refund against a succeeded PaymentIntent (Connect destination charge). */
export async function createBookingRefund(
  input: CreateBookingRefundInput,
): Promise<Stripe.Refund> {
  if (!stripeConfigured()) {
    throw new Error('STRIPE_SECRET_KEY is not configured');
  }
  const amount = Math.max(1, Math.floor(input.amount));
  return getStripe().refunds.create({
    payment_intent: input.paymentIntentId,
    amount,
    reason: 'requested_by_customer',
    metadata: {
      booking_id: String(input.bookingId),
    },
  });
}
