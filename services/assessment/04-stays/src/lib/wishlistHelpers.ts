import { pool } from '../db.js';

export async function getWishlistedListingIds(userId: number): Promise<Set<number>> {
  const w = await pool.query<{ listing_id: number }>(
    `SELECT DISTINCT wci.listing_id
     FROM stays.wishlist_collection_items wci
     JOIN stays.wishlist_collections wc ON wc.id = wci.collection_id
     WHERE wc.user_id = $1`,
    [userId],
  );
  return new Set(w.rows.map((r) => r.listing_id));
}

export async function migrateLegacyWishlists(): Promise<void> {
  const legacy = await pool.query<{ user_id: number; listing_id: number; created_at: Date }>(
    `SELECT user_id, listing_id, created_at FROM stays.wishlists`,
  );
  for (const row of legacy.rows) {
    const col = await pool.query<{ id: number }>(
      `INSERT INTO stays.wishlist_collections (user_id, name)
       VALUES ($1, 'Favorites')
       ON CONFLICT (user_id, name) DO UPDATE SET name = EXCLUDED.name
       RETURNING id`,
      [row.user_id],
    );
    await pool.query(
      `INSERT INTO stays.wishlist_collection_items (collection_id, listing_id, created_at)
       VALUES ($1, $2, $3) ON CONFLICT DO NOTHING`,
      [col.rows[0]!.id, row.listing_id, row.created_at],
    );
  }
}
