/**
 * payments / refunds — money history separate from bookings.
 * Amounts are INTEGER minor units (Toman); currency = IRR.
 */
import type pg from 'pg';
import { pool } from '../db.js';
import { demoSandboxAllowed } from './demoSandbox.js';

type Queryable = pg.Pool | pg.PoolClient;

/**
 * Demo / fake succeeded payments are allowed only when BOTH:
 * - PAYMENT_MODE=demo (explicit)
 * - NODE_ENV is not production
 *
 * Any other combination must fail closed — never invent a paid ledger row.
 */
export function demoPaymentsAllowed(): boolean {
  return demoSandboxAllowed();
}

/** Thrown when recordDemoPayment (or equivalent) is invoked outside the demo gate. */
export class DemoPaymentForbiddenError extends Error {
  readonly code = 'DEMO_PAYMENT_FORBIDDEN';
  constructor(message = 'Demo payments are disabled outside PAYMENT_MODE=demo in non-production') {
    super(message);
    this.name = 'DemoPaymentForbiddenError';
  }
}

/**
 * Hard gate for any path that would write a fake succeeded payment.
 * Call before charge-now / demo fallback; recordDemoPayment also asserts this.
 */
export function assertDemoPaymentsAllowed(): void {
  if (!demoPaymentsAllowed()) {
    throw new DemoPaymentForbiddenError(
      `recordDemoPayment blocked: PAYMENT_MODE=${JSON.stringify(process.env.PAYMENT_MODE ?? '')} NODE_ENV=${JSON.stringify(process.env.NODE_ENV ?? '')}`,
    );
  }
}

export type PaymentRow = {
  id: number;
  booking_id: number;
  provider: string;
  provider_payment_id: string | null;
  amount: number;
  currency: string;
  status: string;
  captured_at: string | null;
  failed_at: string | null;
  created_at: string;
};

export type RefundRow = {
  id: number;
  payment_id: number;
  booking_id: number;
  provider_refund_id: string | null;
  amount: number;
  currency: string;
  status: string;
  created_at: string;
};

export async function getSucceededPayment(
  bookingId: number,
  client: Queryable = pool,
): Promise<PaymentRow | null> {
  const row = await client.query(
    `SELECT * FROM stays.payments
     WHERE booking_id = $1 AND status = 'succeeded'
     ORDER BY captured_at DESC NULLS LAST, id DESC
     LIMIT 1`,
    [bookingId],
  );
  return (row.rows[0] as PaymentRow) ?? null;
}

export async function getBookingPaidAt(
  bookingId: number,
  client: Queryable = pool,
): Promise<string | null> {
  const p = await getSucceededPayment(bookingId, client);
  return p?.captured_at ?? null;
}

export async function sumSucceededRefunds(
  bookingId: number,
  client: Queryable = pool,
): Promise<number> {
  const row = await client.query<{ s: string }>(
    `SELECT COALESCE(SUM(amount), 0)::text AS s FROM stays.refunds
     WHERE booking_id = $1 AND status = 'succeeded'`,
    [bookingId],
  );
  return Number(row.rows[0]?.s ?? 0);
}

export async function findPaymentByProviderId(
  providerPaymentId: string,
  client: Queryable = pool,
): Promise<PaymentRow | null> {
  const row = await client.query(
    `SELECT * FROM stays.payments WHERE provider_payment_id = $1 LIMIT 1`,
    [providerPaymentId],
  );
  return (row.rows[0] as PaymentRow) ?? null;
}

export async function findRefundByProviderId(
  providerRefundId: string,
  client: Queryable = pool,
): Promise<RefundRow | null> {
  const row = await client.query(
    `SELECT * FROM stays.refunds WHERE provider_refund_id = $1 LIMIT 1`,
    [providerRefundId],
  );
  return (row.rows[0] as RefundRow) ?? null;
}

export async function upsertPaymentIntent(input: {
  bookingId: number;
  providerPaymentId: string;
  amount: number;
  status: 'requires_payment' | 'authorized' | 'succeeded' | 'cancelled' | 'failed';
  captureMethod?: string | null;
  client?: Queryable;
}): Promise<PaymentRow> {
  const client = input.client ?? pool;
  const amount = Math.max(1, Math.floor(input.amount));
  const existing = await findPaymentByProviderId(input.providerPaymentId, client);
  if (existing) {
    const updated = await client.query(
      `UPDATE stays.payments
       SET status = $2,
           amount = $3,
           updated_at = NOW(),
           captured_at = CASE WHEN $2 = 'succeeded' THEN COALESCE(captured_at, NOW()) ELSE captured_at END,
           raw_status = COALESCE($4, raw_status)
       WHERE id = $1
       RETURNING *`,
      [existing.id, input.status, amount, input.captureMethod ?? null],
    );
    return updated.rows[0] as PaymentRow;
  }
  const inserted = await client.query(
    `INSERT INTO stays.payments (
       booking_id, provider, provider_payment_id, amount, currency, status, raw_status,
       captured_at
     ) VALUES ($1, 'stripe', $2, $3, 'IRR', $4, $5,
       CASE WHEN $4 = 'succeeded' THEN NOW() ELSE NULL END
     )
     RETURNING *`,
    [input.bookingId, input.providerPaymentId, amount, input.status, input.captureMethod ?? null],
  );
  return inserted.rows[0] as PaymentRow;
}

/** Find open/succeeded ZarinPal payment by authority (stored in authority + provider_payment_id). */
export async function findPaymentByAuthority(
  authority: string,
  client: Queryable = pool,
): Promise<PaymentRow | null> {
  const auth = String(authority ?? '').trim();
  if (!auth) return null;
  const row = await client.query(
    `SELECT * FROM stays.payments
     WHERE provider = 'zarinpal'
       AND (authority = $1 OR provider_payment_id = $1)
     ORDER BY id DESC
     LIMIT 1`,
    [auth],
  );
  return (row.rows[0] as PaymentRow) ?? null;
}

/**
 * Upsert a ZarinPal payment row. Amount must be the server booking total.
 * authority is stored both in authority and provider_payment_id for lookup.
 */
export async function upsertZarinpalPayment(input: {
  bookingId: number;
  authority: string;
  amount: number;
  status: 'requires_payment' | 'authorized' | 'succeeded' | 'cancelled' | 'failed';
  refId?: string | null;
  cardPanMasked?: string | null;
  metadata?: Record<string, unknown>;
  client?: Queryable;
}): Promise<PaymentRow> {
  const client = input.client ?? pool;
  const amount = Math.max(1, Math.floor(input.amount));
  const authority = String(input.authority).trim();
  const existing = await findPaymentByAuthority(authority, client);
  if (existing) {
    const updated = await client.query(
      `UPDATE stays.payments
       SET status = $2,
           amount = $3,
           authority = $4,
           provider_payment_id = $4,
           ref_id = COALESCE($5, ref_id),
           card_pan_masked = COALESCE($6, card_pan_masked),
           metadata = COALESCE(metadata, '{}'::jsonb) || COALESCE($7::jsonb, '{}'::jsonb),
           updated_at = NOW(),
           captured_at = CASE WHEN $2 = 'succeeded' THEN COALESCE(captured_at, NOW()) ELSE captured_at END,
           failed_at = CASE WHEN $2 = 'failed' THEN COALESCE(failed_at, NOW()) ELSE failed_at END
       WHERE id = $1
       RETURNING *`,
      [
        existing.id,
        input.status,
        amount,
        authority,
        input.refId ?? null,
        input.cardPanMasked ?? null,
        JSON.stringify(input.metadata ?? {}),
      ],
    );
    return updated.rows[0] as PaymentRow;
  }
  const inserted = await client.query(
    `INSERT INTO stays.payments (
       booking_id, provider, provider_payment_id, authority, amount, currency, status,
       ref_id, card_pan_masked, metadata, purpose, captured_at
     ) VALUES (
       $1, 'zarinpal', $2, $2, $3, 'IRR', $4,
       $5, $6, COALESCE($7::jsonb, '{}'::jsonb), 'booking_payment',
       CASE WHEN $4 = 'succeeded' THEN NOW() ELSE NULL END
     )
     RETURNING *`,
    [
      input.bookingId,
      authority,
      amount,
      input.status,
      input.refId ?? null,
      input.cardPanMasked ?? null,
      JSON.stringify(input.metadata ?? {}),
    ],
  );
  return inserted.rows[0] as PaymentRow;
}

export async function markPaymentSucceeded(
  providerPaymentId: string,
  client: Queryable = pool,
): Promise<PaymentRow | null> {
  const updated = await client.query(
    `UPDATE stays.payments
     SET status = 'succeeded',
         captured_at = COALESCE(captured_at, NOW()),
         updated_at = NOW()
     WHERE provider_payment_id = $1
     RETURNING *`,
    [providerPaymentId],
  );
  if (updated.rows[0]) return updated.rows[0] as PaymentRow;

  // Fallback: locate via booking if payment row missing (should not happen after pay path)
  return null;
}

/**
 * Demo / instant charge without a real PSP.
 * HARD GUARD: throws DemoPaymentForbiddenError unless PAYMENT_MODE=demo and not production.
 * Callers cannot bypass this by omitting a flag — the insert never runs when forbidden.
 */
export async function recordDemoPayment(input: {
  bookingId: number;
  amount: number;
  client?: Queryable;
}): Promise<PaymentRow> {
  assertDemoPaymentsAllowed();
  const client = input.client ?? pool;
  const existing = await getSucceededPayment(input.bookingId, client);
  if (existing) return existing;
  const inserted = await client.query(
    `INSERT INTO stays.payments (
       booking_id, provider, provider_payment_id, amount, currency, status, captured_at
     ) VALUES ($1, 'demo', NULL, $2, 'IRR', 'succeeded', NOW())
     RETURNING *`,
    [input.bookingId, Math.max(1, Math.floor(input.amount))],
  );
  return inserted.rows[0] as PaymentRow;
}

export async function recordRefund(input: {
  bookingId: number;
  paymentId?: number | null;
  amount: number;
  providerRefundId?: string | null;
  status: 'pending' | 'succeeded' | 'failed' | 'cancelled';
  client?: Queryable;
}): Promise<RefundRow> {
  const client = input.client ?? pool;
  let paymentId = input.paymentId ?? null;
  if (!paymentId) {
    const p = await getSucceededPayment(input.bookingId, client);
    if (!p) {
      // Only invent a payment row under the same demo gate — never in real payment mode.
      if (!demoPaymentsAllowed()) {
        throw new Error(
          `Cannot record refund for booking ${input.bookingId}: no succeeded payment row`,
        );
      }
      const created = await recordDemoPayment({
        bookingId: input.bookingId,
        amount: input.amount,
        client,
      });
      paymentId = created.id;
    } else {
      paymentId = p.id;
    }
  }
  if (input.providerRefundId) {
    const existing = await findRefundByProviderId(input.providerRefundId, client);
    if (existing) {
      const updated = await client.query(
        `UPDATE stays.refunds SET status = $2, amount = $3, updated_at = NOW()
         WHERE id = $1 RETURNING *`,
        [existing.id, input.status, Math.max(1, Math.floor(input.amount))],
      );
      return updated.rows[0] as RefundRow;
    }
  }
  const inserted = await client.query(
    `INSERT INTO stays.refunds (
       payment_id, booking_id, provider_refund_id, amount, currency, status
     ) VALUES ($1, $2, $3, $4, 'IRR', $5)
     RETURNING *`,
    [
      paymentId,
      input.bookingId,
      input.providerRefundId ?? null,
      Math.max(1, Math.floor(input.amount)),
      input.status,
    ],
  );
  return inserted.rows[0] as RefundRow;
}

/** SQL fragment: booking is paid when a succeeded payment exists. */
export const SQL_BOOKING_PAID_AT = `(
  SELECT p.captured_at FROM stays.payments p
  WHERE p.booking_id = b.id AND p.status = 'succeeded'
  ORDER BY p.captured_at DESC NULLS LAST, p.id DESC
  LIMIT 1
)`;

export const SQL_BOOKING_REFUND_AMOUNT = `(
  SELECT COALESCE(SUM(r.amount), 0) FROM stays.refunds r
  WHERE r.booking_id = b.id AND r.status = 'succeeded'
)`;

export const SQL_BOOKING_PAYMENT_INTENT_ID = `(
  SELECT p.provider_payment_id FROM stays.payments p
  WHERE p.booking_id = b.id AND p.provider_payment_id IS NOT NULL
  ORDER BY p.id DESC
  LIMIT 1
)`;
