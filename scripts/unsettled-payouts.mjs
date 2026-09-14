#!/usr/bin/env node
/**
 * Settlement v1 — list paid bookings awaiting manual SHABA payout (CLI only).
 *
 * Usage (repo root):
 *   node scripts/unsettled-payouts.mjs
 *   node scripts/unsettled-payouts.mjs --host-id=42
 *   node scripts/unsettled-payouts.mjs --json
 *
 * Env:
 *   STAYS_DATABASE_URL  (default sandbox)
 */
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = join(__dirname, '..');
const require = createRequire(join(REPO_ROOT, 'services/assessment/04-stays/package.json'));
const { Client } = require('pg');

function argHostId() {
  const fromEnv = process.env.HOST_ID;
  const flag = process.argv.find((a) => a.startsWith('--host-id='));
  const raw = flag ? flag.slice('--host-id='.length) : fromEnv;
  if (raw == null || raw === '') return null;
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? n : null;
}

const hostId = argHostId();
const asJson = process.argv.includes('--json');
const dbUrl =
  process.env.STAYS_DATABASE_URL ||
  'postgresql://postgres:sandbox-dev@127.0.0.1:5433/stays_assessment';

const SQL_BOOKING_PAID_AT = `(
  SELECT p.captured_at FROM stays.payments p
  WHERE p.booking_id = b.id AND p.status = 'succeeded'
  ORDER BY p.captured_at DESC NULLS LAST, p.id DESC
  LIMIT 1
)`;

const UNSETTLED_SQL = `
  SELECT
    b.id AS booking_id,
    l.host_id,
    u.shaba_number AS sheba,
    u.shaba_owner_name,
    u.shaba_verification_status,
    GREATEST(b.total_price - COALESCE(b.service_fee, 0), 0)::bigint AS amount,
    ${SQL_BOOKING_PAID_AT} AS paid_at,
    b.status,
    l.title AS listing_title
  FROM stays.bookings b
  JOIN stays.listings l ON l.id = b.listing_id
  JOIN stays.users u ON u.id = l.host_id
  WHERE ${SQL_BOOKING_PAID_AT} IS NOT NULL
    AND b.status IN ('confirmed', 'checked_in', 'checked_out', 'completed')
    AND NOT EXISTS (
      SELECT 1 FROM stays.payouts p
      WHERE p.booking_id = b.id
        AND p.status IN ('paid', 'succeeded', 'processing', 'scheduled', 'pending')
    )
    AND ($1::int IS NULL OR l.host_id = $1::int)
  ORDER BY paid_at ASC NULLS LAST, b.id ASC
`;

const client = new Client({ connectionString: dbUrl });
await client.connect();

try {
  const { rows } = await client.query(UNSETTLED_SQL, [hostId]);

  if (asJson) {
    console.log(
      JSON.stringify(
        {
          count: rows.length,
          host_id_filter: hostId,
          rows: rows.map((r) => ({
            booking_id: r.booking_id,
            host_id: r.host_id,
            sheba: r.sheba,
            shaba_owner_name: r.shaba_owner_name,
            shaba_verification_status: r.shaba_verification_status,
            amount: Number(r.amount),
            paid_at: r.paid_at ? new Date(r.paid_at).toISOString() : null,
            status: r.status,
            listing_title: r.listing_title,
          })),
        },
        null,
        2,
      ),
    );
    process.exit(0);
  }

  const total = rows.reduce((s, r) => s + Number(r.amount || 0), 0);
  const filterLabel = hostId != null ? `host_id=${hostId}` : 'all hosts';
  console.log(`Unsettled bookings (${filterLabel}) — ${rows.length} row(s)`);
  console.log(`Total amount: ${total.toLocaleString('en-US')} IRR (host share after service fee)`);
  console.log(`DB: ${dbUrl.replace(/:[^:@/]+@/, ':***@')}`);
  console.log('');

  if (!rows.length) {
    console.log('(none)');
    process.exit(0);
  }

  for (const r of rows) {
    const paid = r.paid_at ? new Date(r.paid_at).toISOString() : '—';
    const sheba = r.sheba || '(no SHABA)';
    console.log(`booking_id=${r.booking_id}  host_id=${r.host_id}  amount=${Number(r.amount)}`);
    console.log(`  sheba=${sheba}  owner=${r.shaba_owner_name || '—'}  status=${r.shaba_verification_status || 'not_submitted'}`);
    console.log(`  listing=${r.listing_title || '—'}  paid_at=${paid}  booking_status=${r.status}`);
    console.log('');
  }
} finally {
  await client.end();
}
