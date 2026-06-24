import { Router } from 'express';
import { pool } from '../db.js';
import { hostSatisfactionScores } from '../lib/hostSatisfaction.js';

const router = Router();

router.get('/:id', async (req, res) => {
  const id = Number(req.params.id);
  const row = await pool.query(
    `SELECT u.id, u.full_name, u.avatar_url, u.created_at, u.is_host,
      COUNT(DISTINCT r.id)::int AS review_count,
      COALESCE(ROUND(AVG(r.rating)::numeric, 1), 0) AS avg_rating,
      COUNT(DISTINCT l.id)::int AS listing_count
     FROM stays.users u
     LEFT JOIN stays.listings l ON l.host_id = u.id AND l.listing_status = 'published' AND l.is_active = true
     LEFT JOIN stays.reviews r ON r.listing_id = l.id
     WHERE u.id = $1
     GROUP BY u.id`,
    [id],
  );
  const h = row.rows[0];
  if (!h) return res.status(404).json({ ok: false, error: 'Host not found' });

  const listings = await pool.query(
    `SELECT id, title, city, photos, price_per_night
     FROM stays.listings
     WHERE host_id = $1 AND listing_status = 'published' AND is_active = true
     ORDER BY created_at DESC LIMIT 12`,
    [id],
  );

  const memberSince = new Date(h.created_at as string).getFullYear();
  const avgRating = Number(h.avg_rating);
  const bio = `Hosting on Stays since ${memberSince}. ${h.listing_count} active listing(s), ${h.review_count} guest review(s).`;

  return res.json({
    ok: true,
    data: {
      id: h.id,
      full_name: h.full_name,
      avatar_url: h.avatar_url,
      member_since: h.created_at,
      member_since_year: memberSince,
      review_count: h.review_count,
      avg_rating: avgRating,
      listing_count: h.listing_count,
      bio,
      satisfaction_scores: hostSatisfactionScores(h.id as number, avgRating),
      listings: listings.rows,
    },
  });
});

export default router;
