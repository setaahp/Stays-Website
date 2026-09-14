import { pool } from '../db.js';
import { photosForCity } from './seedListings.js';

const DEMO_LISTING_TITLE = '[آزمایشی] اقامتگاه تأیید میزبان';

const DEMO_AMENITIES = ['wifi', 'kitchen', 'washer', 'ac', 'workspace'];

/** Single listing + host settings for the guest → host approval → pay demo path. */
export async function ensureDemoApprovalFlow(hostId: number): Promise<number> {
  await pool.query(
    `UPDATE stays.listings
     SET instant_book = false
     WHERE host_id = $1 AND COALESCE(offering_type, 'home') = 'home'`,
    [hostId],
  );

  const existing = await pool.query<{ id: number }>(
    `SELECT id FROM stays.listings WHERE host_id = $1 AND title = $2 LIMIT 1`,
    [hostId, DEMO_LISTING_TITLE],
  );
  if (existing.rows[0]) {
    await pool.query(
      `UPDATE stays.listings
       SET instant_book = false, listing_status = 'published', is_active = true, updated_at = NOW()
       WHERE id = $1`,
      [existing.rows[0].id],
    );
    return existing.rows[0].id;
  }

  const photos = photosForCity('Shiraz', 9001);
  const row = await pool.query<{ id: number }>(
    `INSERT INTO stays.listings (
      host_id, title, description, property_type, room_type, city, country, address,
      price_per_night, cleaning_fee, max_guests, bedrooms, beds, baths, amenities, photos,
      listing_status, is_active, instant_book, offering_type, cancellation_policy
    ) VALUES (
      $1, $2, $3, 'apartment', 'entire_place', 'Shiraz', 'Iran', 'Shiraz, Demo district',
      $4, 15, 4, 2, 2, 1, $5::jsonb, $6::jsonb,
      'published', true, false, 'home', 'moderate'
    ) RETURNING id`,
    [
      hostId,
      DEMO_LISTING_TITLE,
      'Use this listing to test the full flow: guest requests → host approves in Requests queue → guest pays on Trips. Login as demo_guest / demo_host (password stays-demo1) and switch roles from the header.',
      89,
      JSON.stringify(DEMO_AMENITIES),
      JSON.stringify(photos),
    ],
  );
  return row.rows[0]!.id;
}

export const DEMO_LISTING_TITLE_EXPORT = DEMO_LISTING_TITLE;
