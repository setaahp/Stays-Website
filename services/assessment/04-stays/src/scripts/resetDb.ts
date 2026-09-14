import { ensureDatabaseReady, pool } from '../db.js';
import { demoSandboxAllowed } from '../lib/demoSandbox.js';
import { seedDemoData } from './seed.js';

async function resetDatabase(): Promise<void> {
  if (!demoSandboxAllowed()) {
    throw new Error(
      '[stays] reset refused — requires PAYMENT_MODE=demo and NODE_ENV≠production',
    );
  }

  await ensureDatabaseReady();

  await pool.query(`
    TRUNCATE TABLE
      stays.sms_log,
      stays.otp_codes,
      stays.referral_rewards,
      stays.wallet_transactions,
      stays.wallets,
      stays.cohosts,
      stays.gift_cards,
      stays.booking_locks,
      stays.notifications,
      stays.messages,
      stays.reviews,
      stays.guest_reviews,
      stays.refunds,
      stays.payments,
      stays.payouts,
      stays.bookings,
      stays.listing_sessions,
      stays.listing_calendar_days,
      stays.listing_members,
      stays.workflow_sessions,
      stays.flow_process_registry,
      stays.wishlist_collection_items,
      stays.wishlist_collections,
      stays.listings,
      stays.users
    RESTART IDENTITY CASCADE
  `);

  console.log('[stays] cleared all tables');
  await seedDemoData();
  console.log('[stays] fresh demo data loaded — password: stays-demo1 (sandbox only)');
}

resetDatabase()
  .catch((err) => {
    console.error('[stays] reset failed:', err);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
