import { Router } from 'express';
import { pool } from '../db.js';
import { hostSatisfactionScores } from '../lib/hostSatisfaction.js';

const router = Router();

router.get('/:id', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isFinite(id) || id <= 0) {
    return res.status(400).json({ ok: false, error: 'Invalid host id' });
  }

  const row = await pool.query(
    `SELECT u.id, u.full_name, u.avatar_url, u.created_at, u.is_host,
      u.email_verified, u.phone_verified, u.identity_verified,
      u.profile_intro,
      COALESCE(u.travel_stamps, '{"show_public":true,"places":[null,null,null,null,null]}'::jsonb) AS travel_stamps,
      COUNT(DISTINCT r.id)::int AS review_count,
      COALESCE(ROUND(AVG(r.rating)::numeric, 2), 0) AS avg_rating,
      COUNT(DISTINCT l.id)::int AS listing_count
     FROM stays.users u
     LEFT JOIN stays.listings l ON l.host_id = u.id AND l.listing_status = 'published' AND l.is_active = true
     LEFT JOIN stays.reviews r ON r.listing_id = l.id
       AND r.moderation_status = 'published'
       AND r.revealed_at IS NOT NULL
     WHERE u.id = $1
     GROUP BY u.id`,
    [id],
  );
  const h = row.rows[0];
  if (!h) return res.status(404).json({ ok: false, error: 'Host not found' });

  const listings = await pool.query(
    `SELECT id, host_id, title, description, property_type, room_type, city, country,
      COALESCE(offering_type, 'home') AS offering_type,
      price_per_night, cleaning_fee, max_guests, bedrooms, beds, baths,
      amenities, photos, avg_rating, review_count, instant_book, cancellation_policy,
      listing_status, is_active
     FROM stays.listings
     WHERE host_id = $1 AND listing_status = 'published' AND is_active = true
     ORDER BY created_at DESC LIMIT 24`,
    [id],
  );

  const reviews = await pool.query(
    `SELECT r.id, r.rating, r.comment, r.host_reply, r.created_at, r.listing_id, r.booking_id,
      u.full_name AS reviewer_name, u.avatar_url AS reviewer_avatar_url,
      NULLIF(TRIM(COALESCE(u.residential_address, '')), '') AS reviewer_location,
      b.nights AS stay_nights,
      b.guests AS stay_guests
     FROM stays.reviews r
     JOIN stays.listings l ON l.id = r.listing_id
     JOIN stays.users u ON u.id = r.reviewer_id
     LEFT JOIN stays.bookings b ON b.id = r.booking_id
     WHERE l.host_id = $1
       AND r.moderation_status = 'published'
       AND r.revealed_at IS NOT NULL
     ORDER BY r.created_at DESC
     LIMIT 50`,
    [id],
  );

  const memberSince = new Date(h.created_at as string).getFullYear();
  const avgRating = Number(h.avg_rating);
  const reviewCount = Number(h.review_count);
  const intro = typeof h.profile_intro === 'string' ? h.profile_intro.trim() : '';
  const bio =
    intro ||
    `Hosting on Stays since ${memberSince}. ${h.listing_count} active listing(s), ${reviewCount} guest review(s).`;
  const responseRate = Math.min(99, 90 + Math.min(reviewCount, 9));
  const avgResponseHours = reviewCount > 0 ? 1 + (reviewCount % 3) : 2;

  const stampsRaw = h.travel_stamps as {
    show_public?: boolean;
    places?: Array<{ name?: string; country?: string; flag?: string } | null>;
  } | null;
  const showStamps = stampsRaw?.show_public !== false;
  const travelPlaces = showStamps
    ? (Array.isArray(stampsRaw?.places) ? stampsRaw!.places : [])
        .filter((p): p is { name: string; country?: string; flag?: string } => Boolean(p?.name?.trim()))
        .map((p) => ({
          name: String(p.name).trim(),
          country: typeof p.country === 'string' ? p.country.trim() : '',
          flag: typeof p.flag === 'string' ? p.flag.trim() : '',
        }))
    : [];

  return res.json({
    ok: true,
    data: {
      id: h.id,
      full_name: h.full_name,
      avatar_url: h.avatar_url,
      member_since: h.created_at,
      member_since_year: memberSince,
      review_count: reviewCount,
      avg_rating: avgRating,
      listing_count: h.listing_count,
      email_verified: Boolean(h.email_verified),
      phone_verified: Boolean(h.phone_verified),
      identity_verified: Boolean(h.identity_verified),
      response_rate: responseRate,
      avg_response_hours: avgResponseHours,
      profile_intro: intro || null,
      bio,
      satisfaction_scores: hostSatisfactionScores(h.id as number, avgRating),
      travel_stamps_public: showStamps,
      travel_places: travelPlaces,
      reviews: reviews.rows,
      listings: listings.rows,
    },
  });
});

export default router;
