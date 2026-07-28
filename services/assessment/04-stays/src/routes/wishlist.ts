import { randomBytes } from 'crypto';
import { Router } from 'express';
import { pool } from '../db.js';
import { requireAuth } from '../middleware/auth.js';
import { ensureDefaultWishlist } from '../lib/wishlistHelpers.js';

const router = Router();

function mapListingRow(row: Record<string, unknown>) {
  return {
    ...row,
    is_wishlisted: true,
    avg_rating: row.avg_rating != null ? Number(row.avg_rating) : null,
  };
}

function parsePhotosJson(photos: unknown): string[] {
  if (Array.isArray(photos)) return photos.map(String).filter(Boolean);
  if (typeof photos === 'string') {
    try {
      const parsed = JSON.parse(photos);
      if (Array.isArray(parsed)) return parsed.map(String).filter(Boolean);
    } catch {
      /* ignore */
    }
  }
  return [];
}

router.get('/collections', requireAuth, async (req, res) => {
  await ensureDefaultWishlist(req.authUser!.id);

  const rows = await pool.query(
    `SELECT wc.id, wc.name, wc.created_at, wc.share_token,
      COUNT(wci.listing_id)::int AS item_count
     FROM stays.wishlist_collections wc
     LEFT JOIN stays.wishlist_collection_items wci ON wci.collection_id = wc.id
     WHERE wc.user_id = $1
     GROUP BY wc.id
     ORDER BY wc.created_at ASC`,
    [req.authUser!.id],
  );

  const data = [];
  for (const c of rows.rows) {
    const previews = await pool.query<{ photos: unknown }>(
      `SELECT l.photos
       FROM stays.wishlist_collection_items wci
       JOIN stays.listings l ON l.id = wci.listing_id
       WHERE wci.collection_id = $1 AND l.is_active = true
       ORDER BY wci.created_at DESC
       LIMIT 4`,
      [c.id],
    );
    const preview_photos: string[] = [];
    for (const row of previews.rows) {
      const first = parsePhotosJson(row.photos)[0];
      if (first) preview_photos.push(first);
    }
    data.push({
      id: c.id,
      name: c.name,
      created_at: c.created_at,
      item_count: Number(c.item_count) || 0,
      preview_photo: preview_photos[0] ?? null,
      preview_photos,
      share_token: c.share_token ?? null,
      is_shared: Boolean(c.share_token),
    });
  }

  return res.json({ ok: true, data });
});

router.post('/collections', requireAuth, async (req, res) => {
  const name = String((req.body as { name?: string }).name ?? '').trim();
  if (!name) return res.status(400).json({ ok: false, error: 'Name is required' });
  try {
    const row = await pool.query(
      `INSERT INTO stays.wishlist_collections (user_id, name) VALUES ($1, $2) RETURNING id, name, created_at`,
      [req.authUser!.id, name],
    );
    return res.status(201).json({
      ok: true,
      data: {
        ...row.rows[0],
        item_count: 0,
        preview_photo: null,
        preview_photos: [],
        share_token: null,
        is_shared: false,
      },
    });
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : '';
    if (msg.includes('unique') || msg.includes('duplicate')) {
      return res.status(409).json({ ok: false, error: 'You already have a wishlist with this name' });
    }
    throw e;
  }
});

/** Which collections already contain this listing (for multi-select popover). */
router.get('/membership/:listingId', requireAuth, async (req, res) => {
  await ensureDefaultWishlist(req.authUser!.id);
  const listingId = Number(req.params.listingId);
  const rows = await pool.query<{ collection_id: number }>(
    `SELECT wci.collection_id
     FROM stays.wishlist_collection_items wci
     JOIN stays.wishlist_collections wc ON wc.id = wci.collection_id
     WHERE wc.user_id = $1 AND wci.listing_id = $2`,
    [req.authUser!.id, listingId],
  );
  return res.json({
    ok: true,
    data: { collection_ids: rows.rows.map((r) => Number(r.collection_id)) },
  });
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

/** Move listing from one collection to another (same user). */
router.post('/collections/:collectionId/items/:listingId/move', requireAuth, async (req, res) => {
  const toId = Number(req.params.collectionId);
  const listingId = Number(req.params.listingId);
  const fromId = Number((req.body as { from_collection_id?: number }).from_collection_id);
  if (!fromId) return res.status(400).json({ ok: false, error: 'from_collection_id required' });
  if (fromId === toId) return res.json({ ok: true });

  const owns = await pool.query(
    `SELECT id FROM stays.wishlist_collections WHERE user_id = $1 AND id = ANY($2::int[])`,
    [req.authUser!.id, [fromId, toId]],
  );
  if ((owns.rowCount ?? 0) < 2) {
    return res.status(404).json({ ok: false, error: 'Collection not found' });
  }

  await pool.query(
    `INSERT INTO stays.wishlist_collection_items (collection_id, listing_id) VALUES ($1, $2)
     ON CONFLICT DO NOTHING`,
    [toId, listingId],
  );
  await pool.query(
    `DELETE FROM stays.wishlist_collection_items WHERE collection_id = $1 AND listing_id = $2`,
    [fromId, listingId],
  );
  await pool.query(
    `INSERT INTO stays.wishlists (user_id, listing_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
    [req.authUser!.id, listingId],
  );
  return res.json({ ok: true });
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
  await ensureDefaultWishlist(req.authUser!.id);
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
  const body = req.body as { collection_id?: number; collection_ids?: number[] };
  let ids = Array.isArray(body.collection_ids)
    ? body.collection_ids.map(Number).filter((n) => Number.isFinite(n) && n > 0)
    : [];
  if (!ids.length && body.collection_id) ids = [Number(body.collection_id)];

  if (!ids.length) {
    const defaultId = await ensureDefaultWishlist(req.authUser!.id);
    ids = [defaultId];
  } else {
    await ensureDefaultWishlist(req.authUser!.id);
  }

  const owns = await pool.query(
    `SELECT id FROM stays.wishlist_collections WHERE user_id = $1 AND id = ANY($2::int[])`,
    [req.authUser!.id, ids],
  );
  if ((owns.rowCount ?? 0) !== ids.length) {
    return res.status(404).json({ ok: false, error: 'Collection not found' });
  }

  for (const collectionId of ids) {
    await pool.query(
      `INSERT INTO stays.wishlist_collection_items (collection_id, listing_id) VALUES ($1, $2)
       ON CONFLICT DO NOTHING`,
      [collectionId, listingId],
    );
  }
  await pool.query(
    `INSERT INTO stays.wishlists (user_id, listing_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
    [req.authUser!.id, listingId],
  );
  return res.status(201).json({ ok: true });
});

/** Public read-only shared collection (no auth) */
router.get('/shared/:token', async (req, res) => {
  const token = String(req.params.token || '').trim();
  if (!token) return res.status(400).json({ ok: false, error: 'Token required' });

  const collection = await pool.query(
    `SELECT id, name, share_token FROM stays.wishlist_collections WHERE share_token = $1`,
    [token],
  );
  const c = collection.rows[0];
  if (!c) return res.status(404).json({ ok: false, error: 'Shared wishlist not found' });

  const rows = await pool.query(
    `SELECT l.*, u.full_name AS host_name,
      COALESCE(AVG(r.rating), 0) AS avg_rating,
      COUNT(r.id)::int AS review_count
     FROM stays.wishlist_collection_items wci
     JOIN stays.listings l ON l.id = wci.listing_id
     JOIN stays.users u ON u.id = l.host_id
     LEFT JOIN stays.reviews r ON r.listing_id = l.id
     WHERE wci.collection_id = $1 AND l.is_active = true
     GROUP BY l.id, u.full_name
     ORDER BY MAX(wci.created_at) DESC`,
    [c.id],
  );

  return res.json({
    ok: true,
    data: {
      name: c.name,
      share_token: c.share_token,
      listings: rows.rows.map((row) => ({ ...mapListingRow(row), is_wishlisted: false })),
    },
  });
});

router.post('/collections/:collectionId/share', requireAuth, async (req, res) => {
  const collectionId = Number(req.params.collectionId);
  const enabled = (req.body as { enabled?: boolean }).enabled !== false;
  const owns = await pool.query(
    `SELECT id, name, share_token FROM stays.wishlist_collections WHERE id = $1 AND user_id = $2`,
    [collectionId, req.authUser!.id],
  );
  const c = owns.rows[0];
  if (!c) return res.status(404).json({ ok: false, error: 'Collection not found' });

  if (!enabled) {
    await pool.query(`UPDATE stays.wishlist_collections SET share_token = NULL WHERE id = $1`, [
      collectionId,
    ]);
    return res.json({
      ok: true,
      data: { share_token: null, path: null, is_shared: false },
    });
  }

  let shareToken = c.share_token as string | null;
  if (!shareToken) {
    shareToken = randomBytes(16).toString('hex');
    await pool.query(
      `UPDATE stays.wishlist_collections SET share_token = $1 WHERE id = $2`,
      [shareToken, collectionId],
    );
  }

  return res.json({
    ok: true,
    data: {
      share_token: shareToken,
      path: `/wishlist/shared/${shareToken}`,
      is_shared: true,
    },
  });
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
