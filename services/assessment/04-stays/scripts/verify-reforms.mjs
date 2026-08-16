import 'dotenv/config';
import { ensureDatabaseReady, pool } from '../src/db.js';

await ensureDatabaseReady();

const r = await pool.query(`
  SELECT
    to_regclass('stays.payments') AS payments,
    to_regclass('stays.refunds') AS refunds,
    to_regclass('stays.listing_calendar_days') AS calendar,
    to_regclass('stays.listing_members') AS members,
    to_regclass('stays.wallets') AS wallets,
    to_regclass('stays.wallet_transactions') AS wallet_tx,
    to_regclass('stays.otp_codes') AS otp,
    to_regclass('stays.cohosts') AS cohosts,
    to_regclass('stays.referral_rewards') AS referral,
    to_regclass('stays.sms_log') AS sms_log,
    to_regclass('stays.zarinpal_transactions') AS zarinpal_tx_should_be_null,
    to_regclass('stays.wishlists') AS wishlists
`);
console.log('tables', r.rows[0]);

const payCols = await pool.query(`
  SELECT column_name FROM information_schema.columns
  WHERE table_schema = 'stays' AND table_name = 'payments'
    AND column_name IN ('authority','ref_id','card_pan_masked','purpose','wallet_tx_id')
  ORDER BY column_name
`);
console.log('payments iran cols', payCols.rows);

const x = await pool.query(
  `SELECT conname FROM pg_constraint WHERE conname = 'bookings_stay_no_overlap'`,
);
console.log('exclude', x.rows);

const cols = await pool.query(`
  SELECT column_name FROM information_schema.columns
  WHERE table_schema = 'stays' AND table_name = 'bookings'
    AND column_name IN ('paid_at','payment_intent_id','host_response_status','refund_amount','stripe_refund_id')
`);
console.log('legacy booking cols still present', cols.rows);

const lcols = await pool.query(`
  SELECT column_name FROM information_schema.columns
  WHERE table_schema = 'stays' AND table_name = 'listings'
    AND column_name IN ('blocked_dates','ical_blocked_dates','price_overrides','instant_book_dates')
`);
console.log('legacy listing calendar cols', lcols.rows);

const fk = await pool.query(`
  SELECT conname, confdeltype
  FROM pg_constraint
  WHERE conname IN (
    'bookings_listing_id_fkey','bookings_guest_id_fkey',
    'payments_booking_id_fkey','refunds_booking_id_fkey','payouts_host_id_fkey'
  )
`);
console.log('fk delete types (a=no action/restrict)', fk.rows);

await pool.end();
