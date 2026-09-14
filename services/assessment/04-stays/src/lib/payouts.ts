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
  method?: string | null;
  shaba_number_snapshot?: string | null;
  bank_tracking_code?: string | null;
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
            created_at, booking_id, payment_id, method, shaba_number_snapshot, bank_tracking_code
     FROM stays.payouts
     WHERE host_id = $1
     ORDER BY COALESCE(paid_at, scheduled_for, created_at) DESC, id DESC`,
    [hostId],
  );
  return rows.rows as PayoutRow[];
}

/** Paid bookings without a settled payout row — manual SHABA settlement v1. */
const SQL_BOOKING_PAID_AT = `(
  SELECT p.captured_at FROM stays.payments p
  WHERE p.booking_id = b.id AND p.status = 'succeeded'
  ORDER BY p.captured_at DESC NULLS LAST, p.id DESC
  LIMIT 1
)`;

export async function sumHostUnsettledEarnings(hostId: number): Promise<number> {
  const row = await pool.query<{ total: string }>(
    `SELECT COALESCE(SUM(GREATEST(b.total_price - COALESCE(b.service_fee, 0), 0)), 0)::bigint AS total
     FROM stays.bookings b
     JOIN stays.listings l ON l.id = b.listing_id
     WHERE l.host_id = $1
       AND ${SQL_BOOKING_PAID_AT} IS NOT NULL
       AND b.status IN ('confirmed', 'checked_in', 'checked_out', 'completed')
       AND NOT EXISTS (
         SELECT 1 FROM stays.payouts p
         WHERE p.booking_id = b.id
           AND p.status IN ('paid', 'succeeded', 'processing', 'scheduled', 'pending')
       )`,
    [hostId],
  );
  return Number(row.rows[0]?.total ?? 0);
}

export type HostPayoutProfile = {
  shaba_number: string | null;
  shaba_owner_name: string | null;
  shaba_verification_status: string;
  settlement_mode: 'manual_weekly';
};

export async function loadHostPayoutProfile(hostId: number): Promise<HostPayoutProfile> {
  const row = await pool.query<{
    shaba_number: string | null;
    shaba_owner_name: string | null;
    shaba_verification_status: string | null;
  }>(
    `SELECT shaba_number, shaba_owner_name, shaba_verification_status
     FROM stays.users WHERE id = $1`,
    [hostId],
  );
  const u = row.rows[0];
  return {
    shaba_number: u?.shaba_number ?? null,
    shaba_owner_name: u?.shaba_owner_name ?? null,
    shaba_verification_status: u?.shaba_verification_status ?? 'not_submitted',
    settlement_mode: 'manual_weekly',
  };
}

function monthKey(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export async function getHostPayoutLedger(hostId: number) {
  const [payouts, unsettledTotal, payoutProfile] = await Promise.all([
    listHostPayouts(hostId),
    sumHostUnsettledEarnings(hostId),
    loadHostPayoutProfile(hostId),
  ]);
  const now = new Date();
  const thisMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

  const paid = payouts.filter((p) => p.status === 'paid' || p.status === 'succeeded');
  const pending = payouts.filter((p) => p.status === 'pending' || p.status === 'scheduled' || p.status === 'processing');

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
    payout_profile: payoutProfile,
    summary: {
      this_month_net: thisMonthNet,
      this_month_count: thisMonthPaid.length,
      paid_total: paidTotal,
      pending_total: pendingTotal,
      unsettled_total: unsettledTotal,
      payout_count: payouts.length,
    },
    chart,
  };
}
