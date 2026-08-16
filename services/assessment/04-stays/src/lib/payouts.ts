import { pool } from '../db.js';

export type PayoutRow = {
  id: number;
  host_id: number;
  amount: number;
  currency: string;
  stripe_transfer_id: string | null;
  status: string;
  scheduled_for: string | null;
  paid_at: string | null;
  created_at: string;
  booking_id: number | null;
  payment_id: number | null;
};

/**
 * Ledger upsert from Stripe transfer.created (destination charges auto-transfer).
 * Idempotent on stripe_transfer_id.
 */
export async function upsertPayoutFromTransfer(input: {
  hostId: number;
  amount: number;
  stripeTransferId: string;
  createdUnix?: number | null;
  status?: string;
  bookingId?: number | null;
  paymentId?: number | null;
}): Promise<PayoutRow | null> {
  const amount = Math.max(1, Math.floor(input.amount));
  const statusRaw = (input.status || 'paid').toLowerCase();
  const status = statusRaw === 'succeeded' ? 'paid' : statusRaw;
  const when =
    input.createdUnix != null ? new Date(input.createdUnix * 1000) : new Date();
  const paidAt = status === 'paid' ? when.toISOString() : null;

  const existing = await pool.query(
    `SELECT id FROM stays.payouts WHERE stripe_transfer_id = $1`,
    [input.stripeTransferId],
  );

  if (existing.rows[0]) {
    const updated = await pool.query(
      `UPDATE stays.payouts
       SET amount = $2,
           status = $3,
           paid_at = COALESCE(paid_at, $4::timestamptz),
           scheduled_for = COALESCE(scheduled_for, $5::timestamptz),
           booking_id = COALESCE(booking_id, $6),
           payment_id = COALESCE(payment_id, $7),
           currency = 'IRR'
       WHERE stripe_transfer_id = $1
       RETURNING *`,
      [
        input.stripeTransferId,
        amount,
        status,
        paidAt,
        when.toISOString(),
        input.bookingId ?? null,
        input.paymentId ?? null,
      ],
    );
    return (updated.rows[0] as PayoutRow) ?? null;
  }

  const inserted = await pool.query(
    `INSERT INTO stays.payouts (
       host_id, amount, currency, stripe_transfer_id, status, scheduled_for, paid_at,
       booking_id, payment_id
     ) VALUES ($1, $2, 'IRR', $3, $4, $5, $6, $7, $8)
     RETURNING *`,
    [
      input.hostId,
      amount,
      input.stripeTransferId,
      status,
      when.toISOString(),
      paidAt,
      input.bookingId ?? null,
      input.paymentId ?? null,
    ],
  );
  return (inserted.rows[0] as PayoutRow) ?? null;
}

export async function listHostPayouts(hostId: number): Promise<PayoutRow[]> {
  const rows = await pool.query(
    `SELECT id, host_id, amount, currency, stripe_transfer_id, status, scheduled_for, paid_at,
            created_at, booking_id, payment_id
     FROM stays.payouts
     WHERE host_id = $1
     ORDER BY COALESCE(paid_at, scheduled_for, created_at) DESC, id DESC`,
    [hostId],
  );
  return rows.rows as PayoutRow[];
}

function monthKey(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export async function getHostPayoutLedger(hostId: number) {
  const payouts = await listHostPayouts(hostId);
  const now = new Date();
  const thisMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

  const paid = payouts.filter((p) => p.status === 'paid' || p.status === 'succeeded');
  const pending = payouts.filter((p) => p.status === 'pending' || p.status === 'scheduled');

  const thisMonthPaid = paid.filter((p) => monthKey(p.paid_at || p.scheduled_for) === thisMonth);
  const thisMonthNet = thisMonthPaid.reduce((s, p) => s + Number(p.amount || 0), 0);
  const pendingTotal = pending.reduce((s, p) => s + Number(p.amount || 0), 0);
  const paidTotal = paid.reduce((s, p) => s + Number(p.amount || 0), 0);

  const chartKeys: string[] = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    chartKeys.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
  }
  const chart = chartKeys.map((key) => {
    const amount = paid
      .filter((p) => monthKey(p.paid_at || p.scheduled_for) === key)
      .reduce((s, p) => s + Number(p.amount || 0), 0);
    return { month: key, amount };
  });

  return {
    payouts,
    summary: {
      this_month_net: thisMonthNet,
      this_month_count: thisMonthPaid.length,
      paid_total: paidTotal,
      pending_total: pendingTotal,
      payout_count: payouts.length,
    },
    chart,
  };
}
