import { Router } from 'express';
import { pool } from '../db.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

function mapListingRow(row: Record<string, unknown>) {
  return {
    ...row,
    is_wishlisted: true,
    avg_rating: row.avg_rating != null ? Number(row.avg_rating) : null,
  };
}

router.get('/collections', requireAuth, async (req, res) => {
  const rows = await pool.query(
    `SELECT wc.id, wc.name, wc.created_at,
      COUNT(wci.listing_id)::int AS item_count,
      (
        SELECT (l.photos->>0)
        FROM stays.wishlist_collection_items wci2
        JOIN stays.listings l ON l.id = wci2.listing_id
        WHERE wci2.collection_id = wc.id AND l.is_active = true
        ORDER BY wci2.created_at DESC
        LIMIT 1
      ) AS preview_photo
     FROM stays.wishlist_collections wc
     LEFT JOIN stays.wishlist_collection_items wci ON wci.collection_id = wc.id
     WHERE wc.user_id = $1
     GROUP BY wc.id
     ORDER BY wc.created_at DESC`,
    [req.authUser!.id],
  );
  return res.json({ ok: true, data: rows.rows });
});

router.post('/collections', requireAuth, async (req, res) => {
  const name = String((req.body as { name?: string }).name ?? '').trim();
  if (!name) return res.status(400).json({ ok: false, error: 'Name is required' });
  try {
    const row = await pool.query(
      `INSERT INTO stays.wishlist_collections (user_id, name) VALUES ($1, $2) RETURNING id, name, created_at`,
      [req.authUser!.id, name],
    );
    return res.status(201).json({ ok: true, data: { ...row.rows[0], item_count: 0 } });
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : '';
    if (msg.includes('unique') || msg.includes('duplicate')) {
      return res.status(409).json({ ok: false, error: 'You already have a wishlist with this name' });
    }
    throw e;
  }
});

router.get('/collections/:collectionId/items', requireAuth, async (req, res) => {
  const collectionId = Number(req.params.collectionId);
  const owns = await pool.query(
    `SELECT 1 FROM stays.wishlist_collections WHERE id = $1 AND user_id = $2`,
    [collectionId, req.authUser!.id],
  );
  if (!owns.rowCount) return res.status(404).json({ ok: false, error: 'Collection not found' });

  const rows = await pool.query(
    `SELECT l.*, u.full_name AS host_name,
      COALESCE(AVG(r.rating), 0) AS avg_rating,
      COUNT(r.id)::int AS review_count,
      wci.created_at AS wishlisted_at
     FROM stays.wishlist_collection_items wci
     JOIN stays.listings l ON l.id = wci.listing_id
     JOIN stays.users u ON u.id = l.host_id
     LEFT JOIN stays.reviews r ON r.listing_id = l.id
     WHERE wci.collection_id = $1 AND l.is_active = true
     GROUP BY l.id, u.full_name, wci.created_at
     ORDER BY wci.created_at DESC`,
    [collectionId],
  );
  return res.json({ ok: true, data: rows.rows.map(mapListingRow) });
});

router.post('/collections/:collectionId/items/:listingId', requireAuth, async (req, res) => {
  const collectionId = Number(req.params.collectionId);
  const listingId = Number(req.params.listingId);
  const owns = await pool.query(
    `SELECT 1 FROM stays.wishlist_collections WHERE id = $1 AND user_id = $2`,
    [collectionId, req.authUser!.id],
  );
  if (!owns.rowCount) return res.status(404).json({ ok: false, error: 'Collection not found' });

  await pool.query(
    `INSERT INTO stays.wishlist_collection_items (collection_id, listing_id) VALUES ($1, $2)
     ON CONFLICT DO NOTHING`,
    [collectionId, listingId],
  );
  await pool.query(
    `INSERT INTO stays.wishlists (user_id, listing_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
    [req.authUser!.id, listingId],
  );
  return res.status(201).json({ ok: true });
});

router.delete('/collections/:collectionId/items/:listingId', requireAuth, async (req, res) => {
  const collectionId = Number(req.params.collectionId);
  const listingId = Number(req.params.listingId);
  await pool.query(
    `DELETE FROM stays.wishlist_collection_items wci
     USING stays.wishlist_collections wc
     WHERE wci.collection_id = wc.id AND wc.user_id = $1 AND wci.collection_id = $2 AND wci.listing_id = $3`,
    [req.authUser!.id, collectionId, listingId],
  );
  const remaining = await pool.query(
    `SELECT 1 FROM stays.wishlist_collection_items wci
     JOIN stays.wishlist_collections wc ON wc.id = wci.collection_id
     WHERE wc.user_id = $1 AND wci.listing_id = $2 LIMIT 1`,
    [req.authUser!.id, listingId],
  );
  if (!remaining.rowCount) {
    await pool.query('DELETE FROM stays.wishlists WHERE user_id = $1 AND listing_id = $2', [
      req.authUser!.id,
      listingId,
    ]);
  }
  return res.json({ ok: true });
});

/** Flat list — all saved listings across collections */
router.get('/', requireAuth, async (req, res) => {
  const rows = await pool.query(
    `SELECT DISTINCT ON (l.id) l.*, u.full_name AS host_name,
      COALESCE(AVG(r.rating), 0) AS avg_rating,
      COUNT(r.id)::int AS review_count,
      MAX(wci.created_at) AS wishlisted_at
     FROM stays.wishlist_collection_items wci
     JOIN stays.wishlist_collections wc ON wc.id = wci.collection_id
     JOIN stays.listings l ON l.id = wci.listing_id
     JOIN stays.users u ON u.id = l.host_id
     LEFT JOIN stays.reviews r ON r.listing_id = l.id
     WHERE wc.user_id = $1 AND l.is_active = true
     GROUP BY l.id, u.full_name
     ORDER BY l.id, MAX(wci.created_at) DESC`,
    [req.authUser!.id],
  );
  return res.json({ ok: true, data: rows.rows.map(mapListingRow) });
});

router.post('/:listingId', requireAuth, async (req, res) => {
  const listingId = Number(req.params.listingId);
  const collectionId = Number((req.body as { collection_id?: number }).collection_id);
  if (!collectionId) {
    return res.status(400).json({ ok: false, error: 'collection_id is required' });
  }
  const owns = await pool.query(
    `SELECT 1 FROM stays.wishlist_collections WHERE id = $1 AND user_id = $2`,
    [collectionId, req.authUser!.id],
  );
  if (!owns.rowCount) return res.status(404).json({ ok: false, error: 'Collection not found' });

  await pool.query(
    `INSERT INTO stays.wishlist_collection_items (collection_id, listing_id) VALUES ($1, $2)
     ON CONFLICT DO NOTHING`,
    [collectionId, listingId],
  );
  await pool.query(
    `INSERT INTO stays.wishlists (user_id, listing_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
    [req.authUser!.id, listingId],
  );
  return res.status(201).json({ ok: true });
});

router.delete('/:listingId', requireAuth, async (req, res) => {
  const listingId = Number(req.params.listingId);
  await pool.query(
    `DELETE FROM stays.wishlist_collection_items wci
     USING stays.wishlist_collections wc
     WHERE wci.collection_id = wc.id AND wc.user_id = $1 AND wci.listing_id = $2`,
    [req.authUser!.id, listingId],
  );
  await pool.query('DELETE FROM stays.wishlists WHERE user_id = $1 AND listing_id = $2', [
    req.authUser!.id,
    listingId,
  ]);
  return res.json({ ok: true });
});

export default router;
