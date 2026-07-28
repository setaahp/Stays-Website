import { pool } from '../db.js';

export const DEFAULT_WISHLIST_NAME = 'My Wishlist';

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

/** Ensure the user has at least one collection — creates "My Wishlist" when empty. */
export async function ensureDefaultWishlist(userId: number): Promise<number> {
  const existing = await pool.query<{ id: number }>(
    `SELECT id FROM stays.wishlist_collections WHERE user_id = $1 ORDER BY created_at ASC LIMIT 1`,
    [userId],
  );
  if (existing.rows[0]) return Number(existing.rows[0].id);

  try {
    const row = await pool.query<{ id: number }>(
      `INSERT INTO stays.wishlist_collections (user_id, name)
       VALUES ($1, $2)
       RETURNING id`,
      [userId, DEFAULT_WISHLIST_NAME],
    );
    return Number(row.rows[0]!.id);
  } catch {
    const again = await pool.query<{ id: number }>(
      `SELECT id FROM stays.wishlist_collections WHERE user_id = $1 AND name = $2`,
      [userId, DEFAULT_WISHLIST_NAME],
    );
    if (again.rows[0]) return Number(again.rows[0].id);
    const any = await pool.query<{ id: number }>(
      `SELECT id FROM stays.wishlist_collections WHERE user_id = $1 ORDER BY created_at ASC LIMIT 1`,
      [userId],
    );
    return Number(any.rows[0]!.id);
  }
}

export async function migrateLegacyWishlists(): Promise<void> {
  const legacy = await pool.query<{ user_id: number; listing_id: number; created_at: Date }>(
    `SELECT user_id, listing_id, created_at FROM stays.wishlists`,
  );
  for (const row of legacy.rows) {
    const colId = await ensureDefaultWishlist(row.user_id);
    await pool.query(
      `INSERT INTO stays.wishlist_collection_items (collection_id, listing_id, created_at)
       VALUES ($1, $2, $3) ON CONFLICT DO NOTHING`,
      [colId, row.listing_id, row.created_at],
    );
  }
}
