import type { Request, Response } from 'express';
import { pool } from '../db.js';
import { getStripe, stripeCapabilitiesActive, stripeConfigured } from '../lib/stripe.js';
import {
  confirmBookingFromPaymentIntent,
  confirmBookingRefundFromStripe,
} from '../bookingEngine/actions.js';
import { upsertPayoutFromTransfer } from '../lib/payouts.js';

/**
 * Stripe webhook — must receive raw body (mounted with express.raw before json parser).
 * - account.updated → stripe_onboarding_status = 'active'
 * - payment_intent.succeeded → booking confirmed + paid_at
 * - charge.refunded → stripe_refund_status + FSM refunded
 * - transfer.created → payouts ledger row (destination-charge auto-transfer)
 */
export async function stripeWebhookHandler(req: Request, res: Response): Promise<void> {
  if (!stripeConfigured()) {
    res.status(503).json({ ok: false, error: 'Stripe is not configured' });
    return;
  }

  const secret = process.env.STRIPE_WEBHOOK_SECRET?.trim();
  if (!secret) {
    res.status(503).json({ ok: false, error: 'STRIPE_WEBHOOK_SECRET is not configured' });
    return;
  }

  const signature = req.headers['stripe-signature'];
  if (!signature || typeof signature !== 'string') {
    res.status(400).json({ ok: false, error: 'Missing stripe-signature header' });
    return;
  }

  const stripe = getStripe();
  let event;
  try {
    event = stripe.webhooks.constructEvent(req.body, signature, secret);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Invalid signature';
    console.warn('[stripe webhook] signature verification failed:', message);
    res.status(400).json({ ok: false, error: `Webhook Error: ${message}` });
    return;
  }

  try {
    if (event.type === 'account.updated') {
      const account = event.data.object;
      if (stripeCapabilitiesActive(account)) {
        const updated = await pool.query(
          `UPDATE stays.users
           SET stripe_onboarding_status = 'active'
           WHERE stripe_account_id = $1
             AND COALESCE(stripe_onboarding_status, '') IS DISTINCT FROM 'active'
           RETURNING id`,
          [account.id],
        );
        if (updated.rowCount) {
          console.log(
            `[stripe webhook] account.updated → active user=${updated.rows[0].id} account=${account.id}`,
          );
        }
      }
    }

    if (event.type === 'payment_intent.succeeded') {
      const pi = event.data.object;
      try {
        const booking = await confirmBookingFromPaymentIntent(pi.id);
        console.log(
          `[stripe webhook] payment_intent.succeeded → booking=${booking.id} confirmed`,
        );
      } catch (err) {
        const code = err && typeof err === 'object' && 'code' in err ? String((err as { code: string }).code) : '';
        if (
          code === 'NOT_FOUND' ||
          code === 'AMOUNT_MISMATCH' ||
          code === 'CURRENCY_MISMATCH' ||
          code === 'PAYMENT_INTENT_INVALID'
        ) {
          console.error(
            `[stripe webhook] refusing to confirm PaymentIntent ${pi.id}: ${code}`,
            err instanceof Error ? err.message : err,
          );
        } else {
          throw err;
        }
      }
    }

    if (event.type === 'charge.refunded') {
      const charge = event.data.object;
      const piRaw = charge.payment_intent;
      const paymentIntentId =
        typeof piRaw === 'string' ? piRaw : piRaw && typeof piRaw === 'object' ? piRaw.id : null;
      const refunds = charge.refunds?.data ?? [];
      const latest = refunds[0];
      const refundId = latest?.id ?? null;
      const refundStatus = latest?.status ?? 'succeeded';

      try {
        const booking = await confirmBookingRefundFromStripe({
          refundId,
          paymentIntentId,
          refundStatus,
        });
        console.log(
          `[stripe webhook] charge.refunded → booking=${booking.id} refund=${refundId} status=${refundStatus}`,
        );
      } catch (err) {
        const code = err && typeof err === 'object' && 'code' in err ? String((err as { code: string }).code) : '';
        if (code === 'NOT_FOUND') {
          console.warn(
            `[stripe webhook] no booking for refund=${refundId} pi=${paymentIntentId}`,
          );
        } else {
          throw err;
        }
      }
    }

    if (event.type === 'transfer.created') {
      const transfer = event.data.object;
      const destRaw = transfer.destination;
      const destinationId =
        typeof destRaw === 'string' ? destRaw : destRaw && typeof destRaw === 'object' ? destRaw.id : null;
      if (!destinationId) {
        console.warn('[stripe webhook] transfer.created missing destination', transfer.id);
      } else {
        const hostRow = await pool.query(
          `SELECT id FROM stays.users WHERE stripe_account_id = $1`,
          [destinationId],
        );
        const host = hostRow.rows[0];
        if (!host) {
          console.warn(
            `[stripe webhook] transfer.created no host for account=${destinationId} transfer=${transfer.id}`,
          );
        } else {
          const meta = (transfer.metadata ?? {}) as Record<string, string>;
          const bookingIdMeta = meta.booking_id ? Number(meta.booking_id) : null;
          let paymentId: number | null = null;
          let bookingId: number | null =
            bookingIdMeta && Number.isFinite(bookingIdMeta) ? bookingIdMeta : null;
          const sourceTx = transfer.source_transaction;
          const chargeId =
            typeof sourceTx === 'string'
              ? sourceTx
              : sourceTx && typeof sourceTx === 'object'
                ? (sourceTx as { id?: string }).id
                : null;
          if (chargeId) {
            try {
              const charge = await stripe.charges.retrieve(chargeId);
              const piRaw = charge.payment_intent;
              const piId =
                typeof piRaw === 'string' ? piRaw : piRaw && typeof piRaw === 'object' ? piRaw.id : null;
              if (piId) {
                const pay = await pool.query(
                  `SELECT id, booking_id FROM stays.payments WHERE provider_payment_id = $1 LIMIT 1`,
                  [piId],
                );
                if (pay.rows[0]) {
                  paymentId = Number(pay.rows[0].id);
                  bookingId = bookingId ?? Number(pay.rows[0].booking_id);
                }
              }
            } catch (err) {
              console.warn('[stripe webhook] could not resolve payment for transfer', transfer.id, err);
            }
          }
          const payout = await upsertPayoutFromTransfer({
            hostId: Number(host.id),
            amount: Number(transfer.amount ?? 0),
            stripeTransferId: transfer.id,
            createdUnix: transfer.created,
            status: 'paid',
            bookingId,
            paymentId,
          });
          console.log(
            `[stripe webhook] transfer.created → payout=${payout?.id} host=${host.id} amount=${transfer.amount}`,
          );
        }
      }
    }
  } catch (err) {
    console.error('[stripe webhook] handler error:', err);
    res.status(500).json({ ok: false, error: 'Webhook handler failed' });
    return;
  }

  res.json({ received: true });
}
