import { ensureDatabaseReady, pool } from '../db.js';
import { seedDemoData } from './seed.js';

async function resetDatabase(): Promise<void> {
  await ensureDatabaseReady();

  await pool.query(`
    TRUNCATE TABLE
      stays.booking_locks,
      stays.messages,
      stays.reviews,
      stays.bookings,
      stays.listing_sessions,
      stays.wishlist_collection_items,
      stays.wishlist_collections,
      stays.wishlists,
      stays.listings,
      stays.users
    RESTART IDENTITY CASCADE
  `);

  console.log('[stays] cleared all tables');
  await seedDemoData();
  console.log('[stays] fresh demo data loaded — password: stays-demo');
}

resetDatabase()
  .catch((err) => {
    console.error('[stays] reset failed:', err);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
