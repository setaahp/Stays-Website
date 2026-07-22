import { Router } from 'express';
import { pool } from '../db.js';
import { optionalAuth, requireAuth } from '../middleware/auth.js';
import { getWishlistedListingIds } from '../lib/wishlistHelpers.js';
import { getActiveLocksForListing } from '../lib/bookingLocks.js';
import {
  asDateStr,
  buildAvailabilityDays,
  CONFIRMED_CALENDAR_STATUSES,
  PENDING_CALENDAR_STATUSES,
  type DateRange,
} from '../lib/availabilityCalendar.js';
import { hostSatisfactionScores } from '../lib/hostSatisfaction.js';
import { onGuestDiscovery, onHostSessionsManage } from '../lib/processHooks.js';

const router = Router();

function mapListing(row: Record<string, unknown>, extras: Record<string, unknown> = {}) {
  return {
    id: row.id,
    host_id: row.host_id,
    host_name: row.host_name,
    title: row.title,
    description: row.description,
    property_type: row.property_type,
    room_type: row.room_type,
    city: row.city,
    country: row.country,
    address: row.address,
    latitude: row.latitude,
    longitude: row.longitude,
    price_per_night: row.price_per_night,
    cleaning_fee: row.cleaning_fee,
    max_guests: row.max_guests,
    bedrooms: row.bedrooms,
    beds: row.beds,
    baths: row.baths,
    amenities: row.amenities,
    photos: row.photos,
    is_active: row.is_active,
    listing_status: row.listing_status ?? 'published',
    offering_type: row.offering_type ?? 'home',
    pricing_model: row.pricing_model ?? 'per_night',
    service_area: row.service_area ?? {},
    service_types: row.service_types ?? [],
    duration_minutes: row.duration_minutes ?? null,
    offering_profile: row.offering_profile ?? {},
    instant_book: row.instant_book ?? false,
    cancellation_policy: row.cancellation_policy ?? 'moderate',
    blocked_dates: row.blocked_dates ?? [],
    available_from: row.available_from,
    avg_rating: row.avg_rating != null ? Number(row.avg_rating) : null,
    review_count: row.review_count != null ? Number(row.review_count) : 0,
    ...extras,
  };
}

router.get('/', optionalAuth, async (req, res) => {
  const city = typeof req.query.city === 'string' ? req.query.city.trim() : '';
  const guests = Number(req.query.guests) || 1;
  const checkIn = typeof req.query.check_in === 'string' ? req.query.check_in : null;
  const checkOut = typeof req.query.check_out === 'string' ? req.query.check_out : null;
  const minPrice = req.query.min_price ? Number(req.query.min_price) : null;
  const maxPrice = req.query.max_price ? Number(req.query.max_price) : null;
  const roomType = typeof req.query.room_type === 'string' ? req.query.room_type : null;

  const userId = req.authUser?.id ?? null;
  const params: unknown[] = [guests];
  let where = "l.listing_status = 'published' AND l.is_active = true AND l.max_guests >= $1";
  let i = 2;

  if (city) {
    where += ` AND (l.city ILIKE $${i} OR l.country ILIKE $${i})`;
    params.push(`%${city}%`);
    i++;
  }
  if (minPrice != null && !Number.isNaN(minPrice)) {
    where += ` AND l.price_per_night >= $${i}`;
    params.push(minPrice);
    i++;
  }
  if (maxPrice != null && !Number.isNaN(maxPrice)) {
    where += ` AND l.price_per_night <= $${i}`;
    params.push(maxPrice);
    i++;
  }
  if (roomType) {
    where += ` AND l.room_type = $${i}`;
    params.push(roomType);
    i++;
  }

  const offeringRaw =
    typeof req.query.offering_type === 'string'
      ? req.query.offering_type
      : typeof req.query.offering === 'string'
        ? req.query.offering
        : '';
  const offeringType = ['home', 'experience', 'service'].includes(offeringRaw) ? offeringRaw : null;
  if (offeringType) {
    where += ` AND COALESCE(l.offering_type, 'home') = $${i}`;
    params.push(offeringType);
    i++;
  }

  if (checkIn && checkOut) {
    where += ` AND NOT EXISTS (
      SELECT 1 FROM stays.bookings b
      WHERE b.listing_id = l.id AND b.status IN ('pending','pending_approval','confirmed','paid','in_stay')
        AND b.check_in < $${i + 1}::date AND b.check_out > $${i}::date
    )`;
    params.push(checkIn, checkOut);
    i += 2;
    where += ` AND (l.available_from IS NULL OR l.available_from <= $${i}::date)`;
    params.push(checkIn);
    i++;
    where += ` AND NOT EXISTS (
      SELECT 1 FROM generate_series($${i}::date, ($${i + 1}::date - interval '1 day')::date, interval '1 day') AS gs(d)
      WHERE gs.d::text IN (
        SELECT jsonb_array_elements_text(COALESCE(l.blocked_dates, '[]'::jsonb))
      )
    )`;
    params.push(checkIn, checkOut);
    i += 2;
    where += ` AND NOT EXISTS (
      SELECT 1 FROM stays.booking_locks bl
      WHERE bl.listing_id = l.id AND bl.expires_at > NOW()
        AND bl.check_in < $${i + 1}::date AND bl.check_out > $${i}::date
        AND ($${i + 2}::int IS NULL OR bl.guest_id IS DISTINCT FROM $${i + 2}::int)
    )`;
    params.push(checkIn, checkOut, userId);
    i += 3;
  }

  const sql = `
    SELECT l.*, u.full_name AS host_name,
      COALESCE(AVG(r.rating), 0) AS avg_rating,
      COUNT(r.id)::int AS review_count
    FROM stays.listings l
    JOIN stays.users u ON u.id = l.host_id
    LEFT JOIN stays.reviews r ON r.listing_id = l.id
    WHERE ${where}
    GROUP BY l.id, u.full_name
    ORDER BY l.created_at DESC
  `;
  const rows = await pool.query(sql, params);
  const wishSet = userId ? await getWishlistedListingIds(userId) : new Set<number>();
  if (userId && (city || checkIn || checkOut || roomType || offeringType)) {
    onGuestDiscovery(
      userId,
      {
        ...(city ? { city } : {}),
        ...(checkIn ? { check_in: checkIn } : {}),
        ...(checkOut ? { check_out: checkOut } : {}),
        ...(roomType ? { room_type: roomType } : {}),
        ...(offeringType ? { offering_type: offeringType } : {}),
      },
    );
  }
  return res.json({
    ok: true,
    data: rows.rows.map((r) => mapListing(r, { is_wishlisted: wishSet.has(r.id as number) })),
  });
});

router.get('/destinations/suggest', async (req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  const params: unknown[] = [];
  let filter = "l.listing_status = 'published' AND l.is_active = true";
  if (q) {
    filter += ` AND (l.city ILIKE $1 OR l.country ILIKE $1)`;
    params.push(`%${q}%`);
  }
  const rows = await pool.query(
    `SELECT l.city, l.country,
      COUNT(DISTINCT l.id)::int AS listing_count,
      COUNT(DISTINCT b.id)::int AS booking_count
     FROM stays.listings l
     LEFT JOIN stays.bookings b ON b.listing_id = l.id
       AND b.status IN ('pending','confirmed','paid','in_stay','completed')
     WHERE ${filter}
     GROUP BY l.city, l.country
     ORDER BY booking_count DESC, listing_count DESC, l.city ASC
     LIMIT 16`,
    params,
  );
  const destinations = rows.rows.map((r) => ({
    city: r.city as string,
    country: r.country as string,
    listing_count: Number(r.listing_count),
    booking_count: Number(r.booking_count),
    label: `${r.city}, ${r.country}`,
  }));
  return res.json({
    ok: true,
    data: {
      popular: destinations.slice(0, 6),
      browse: destinations,
    },
  });
});

router.get('/mine', requireAuth, async (req, res) => {
  const rows = await pool.query(
    `SELECT l.*, u.full_name AS host_name,
      COALESCE(AVG(r.rating), 0) AS avg_rating,
      COUNT(r.id)::int AS review_count
     FROM stays.listings l
     JOIN stays.users u ON u.id = l.host_id
     LEFT JOIN stays.reviews r ON r.listing_id = l.id
     WHERE l.host_id = $1
     GROUP BY l.id, u.full_name
     ORDER BY l.updated_at DESC`,
    [req.authUser!.id],
  );
  return res.json({ ok: true, data: rows.rows.map((r) => mapListing(r)) });
});

router.get('/mine/drafts', requireAuth, async (req, res) => {
  const rows = await pool.query(
    `SELECT l.* FROM stays.listings l
     WHERE l.host_id = $1 AND l.listing_status = 'draft'
     ORDER BY l.updated_at DESC`,
    [req.authUser!.id],
  );
  return res.json({ ok: true, data: rows.rows.map((r) => mapListing(r)) });
});

router.get('/mine/sessions', requireAuth, async (req, res) => {
  const offering = typeof req.query.offering_type === 'string' ? req.query.offering_type : 'experience';
  const rows = await pool.query(
    `SELECT s.id, s.listing_id, s.starts_at, s.ends_at, s.capacity, s.spots_booked, s.label, s.status,
      l.title AS listing_title, l.offering_type, l.max_guests
     FROM stays.listing_sessions s
     JOIN stays.listings l ON l.id = s.listing_id
     WHERE l.host_id = $1 AND l.offering_type = $2
     ORDER BY s.starts_at ASC`,
    [req.authUser!.id, offering],
  );
  const data = rows.rows.map((r) => ({
    id: r.id,
    listing_id: r.listing_id,
    listing_title: r.listing_title,
    starts_at: r.starts_at,
    ends_at: r.ends_at,
    capacity: Number(r.capacity),
    spots_booked: Number(r.spots_booked),
    spots_left: Number(r.capacity) - Number(r.spots_booked),
    label: r.label,
    status: r.status,
  }));
  onHostSessionsManage(req.authUser!.id);
  return res.json({ ok: true, data });
});

router.post('/:id/sessions', requireAuth, async (req, res) => {
  const listingId = Number(req.params.id);
  const { starts_at, ends_at, capacity, label } = req.body as {
    starts_at?: string;
    ends_at?: string;
    capacity?: number;
    label?: string;
  };
  if (!starts_at || !ends_at) {
    return res.status(400).json({ ok: false, error: 'starts_at and ends_at required' });
  }
  const owner = await pool.query(
    `SELECT id, offering_type, max_guests FROM stays.listings WHERE id = $1 AND host_id = $2`,
    [listingId, req.authUser!.id],
  );
  const l = owner.rows[0];
  if (!l) return res.status(404).json({ ok: false, error: 'Listing not found' });
  if (l.offering_type !== 'experience') {
    return res.status(400).json({ ok: false, error: 'Sessions only for experience listings' });
  }
  const cap = capacity ?? l.max_guests ?? 8;
  const row = await pool.query(
    `INSERT INTO stays.listing_sessions (listing_id, starts_at, ends_at, capacity, label)
     VALUES ($1, $2, $3, $4, $5) RETURNING *`,
    [listingId, starts_at, ends_at, cap, label ?? 'Session'],
  );
  return res.status(201).json({ ok: true, data: row.rows[0] });
});

router.post('/draft', requireAuth, async (req, res) => {
  const b = req.body as Record<string, unknown>;
  const draftId = b.id != null ? Number(b.id) : null;
  if (draftId) {
    const owner = await pool.query(
      'SELECT host_id FROM stays.listings WHERE id = $1 AND listing_status = $2',
      [draftId, 'draft'],
    );
    if (!owner.rows[0] || owner.rows[0].host_id !== req.authUser!.id) {
      return res.status(403).json({ ok: false, error: 'Forbidden' });
    }
    const row = await pool.query(
      `UPDATE stays.listings SET
        title = COALESCE($2, title), description = COALESCE($3, description),
        property_type = COALESCE($4, property_type), room_type = COALESCE($5, room_type),
        city = COALESCE($6, city), country = COALESCE($7, country), address = COALESCE($8, address),
        latitude = COALESCE($9, latitude), longitude = COALESCE($10, longitude),
        price_per_night = COALESCE($11, price_per_night), cleaning_fee = COALESCE($12, cleaning_fee),
        max_guests = COALESCE($13, max_guests), bedrooms = COALESCE($14, bedrooms),
        beds = COALESCE($15, beds), baths = COALESCE($16, baths),
        amenities = COALESCE($17::jsonb, amenities),
        photos = COALESCE($18::jsonb, photos), instant_book = COALESCE($19, instant_book),
        cancellation_policy = COALESCE($20, cancellation_policy),
        blocked_dates = COALESCE($21::jsonb, blocked_dates),
        available_from = COALESCE($22::date, available_from),
        offering_type = COALESCE($23, offering_type),
        offering_profile = COALESCE($24::jsonb, offering_profile),
        pricing_model = COALESCE($25, pricing_model),
        service_area = COALESCE($26::jsonb, service_area),
        service_types = COALESCE($27::jsonb, service_types),
        duration_minutes = COALESCE($28, duration_minutes),
        updated_at = NOW()
      WHERE id = $1 RETURNING *`,
      [
        draftId,
        b.title ?? null,
        b.description ?? null,
        b.property_type ?? null,
        b.room_type ?? null,
        b.city ?? null,
        b.country ?? null,
        b.address ?? null,
        b.latitude != null ? Number(b.latitude) : null,
        b.longitude != null ? Number(b.longitude) : null,
        b.price_per_night != null ? Number(b.price_per_night) : null,
        b.cleaning_fee != null ? Number(b.cleaning_fee) : null,
        b.max_guests != null ? Number(b.max_guests) : null,
        b.bedrooms != null ? Number(b.bedrooms) : null,
        b.beds != null ? Number(b.beds) : null,
        b.baths != null ? Number(b.baths) : null,
        b.amenities != null ? JSON.stringify(b.amenities) : null,
        b.photos != null ? JSON.stringify(b.photos) : null,
        b.instant_book != null ? Boolean(b.instant_book) : null,
        b.cancellation_policy ?? null,
        b.blocked_dates != null ? JSON.stringify(b.blocked_dates) : null,
        b.available_from ?? null,
        b.offering_type ?? null,
        b.offering_profile != null ? JSON.stringify(b.offering_profile) : null,
        b.pricing_model ?? null,
        b.service_area != null ? JSON.stringify(b.service_area) : null,
        b.service_types != null ? JSON.stringify(b.service_types) : null,
        b.duration_minutes != null ? Number(b.duration_minutes) : null,
      ],
    );
    return res.json({ ok: true, data: mapListing(row.rows[0]) });
  }
  const row = await pool.query(
    `INSERT INTO stays.listings (
      host_id, title, description, property_type, room_type, city, country, address,
      latitude, longitude, price_per_night, cleaning_fee, max_guests, bedrooms, beds, baths,
      amenities, photos, listing_status, is_active, instant_book, cancellation_policy,
      blocked_dates, available_from, offering_type, offering_profile, pricing_model,
      service_area, service_types, duration_minutes
    ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17::jsonb,$18::jsonb,'draft',false,$19,$20,$21::jsonb,$22::date,$23,$24::jsonb,$25,$26::jsonb,$27::jsonb,$28)
    RETURNING *`,
    [
      req.authUser!.id,
      b.title ?? 'Draft listing',
      b.description ?? '',
      b.property_type ?? 'apartment',
      b.room_type ?? 'entire_place',
      b.city ?? '',
      b.country ?? 'Iran',
      b.address ?? null,
      b.latitude != null ? Number(b.latitude) : null,
      b.longitude != null ? Number(b.longitude) : null,
      Number(b.price_per_night ?? 0),
      Number(b.cleaning_fee ?? 0),
      Number(b.max_guests ?? 2),
      Number(b.bedrooms ?? 1),
      Number(b.beds ?? 1),
      Number(b.baths ?? 1),
      JSON.stringify(b.amenities ?? []),
      JSON.stringify(b.photos ?? []),
      Boolean(b.instant_book ?? false),
      b.cancellation_policy ?? 'moderate',
      JSON.stringify(b.blocked_dates ?? []),
      b.available_from ?? null,
      b.offering_type ?? 'home',
      JSON.stringify(b.offering_profile ?? {}),
      b.pricing_model ?? 'per_night',
      JSON.stringify(b.service_area ?? {}),
      JSON.stringify(b.service_types ?? []),
      b.duration_minutes != null ? Number(b.duration_minutes) : null,
    ],
  );
  return res.status(201).json({ ok: true, data: mapListing(row.rows[0]) });
});

const ACTIVE_BOOKING_STATUSES = ['pending', 'pending_approval', 'confirmed', 'paid', 'in_stay'] as const;

function asDateStrLegacy(value: unknown): string {
  return asDateStr(value);
}

function dateRangeDays(start: string, end: string, inclusiveEnd = false): string[] {
  const days: string[] = [];
  const cur = new Date(`${asDateStrLegacy(start)}T12:00:00Z`);
  const last = new Date(`${asDateStrLegacy(end)}T12:00:00Z`);
  if (inclusiveEnd) last.setUTCDate(last.getUTCDate() + 1);
  while (cur < last) {
    days.push(cur.toISOString().slice(0, 10));
    cur.setUTCDate(cur.getUTCDate() + 1);
  }
  return days;
}

router.get('/:id/sessions', optionalAuth, async (req, res) => {
  const id = Number(req.params.id);
  const from = typeof req.query.from === 'string' ? req.query.from : null;
  const to = typeof req.query.to === 'string' ? req.query.to : null;
  const listing = await pool.query(
    'SELECT id, offering_type, max_guests, price_per_night FROM stays.listings WHERE id = $1 AND listing_status = $2 AND is_active = true',
    [id, 'published'],
  );
  if (!listing.rows[0]) return res.status(404).json({ ok: false, error: 'Listing not found' });

  let sql = `SELECT id, listing_id, starts_at, ends_at, capacity, spots_booked, label, status
    FROM stays.listing_sessions WHERE listing_id = $1 AND status = 'open' AND starts_at > NOW()`;
  const params: unknown[] = [id];
  if (from) {
    sql += ` AND starts_at >= $${params.length + 1}::timestamptz`;
    params.push(from);
  }
  if (to) {
    sql += ` AND starts_at < $${params.length + 1}::timestamptz`;
    params.push(to);
  }
  sql += ' ORDER BY starts_at ASC LIMIT 60';

  const rows = await pool.query(sql, params);
  const sessions = rows.rows.map((r) => {
    const spotsLeft = Number(r.capacity) - Number(r.spots_booked);
    return {
      id: r.id,
      listing_id: r.listing_id,
      starts_at: r.starts_at,
      ends_at: r.ends_at,
      label: r.label,
      capacity: Number(r.capacity),
      spots_booked: Number(r.spots_booked),
      spots_left: spotsLeft,
      is_full: spotsLeft <= 0,
      price_per_person: listing.rows[0].price_per_night,
    };
  });
  return res.json({ ok: true, data: sessions });
});

router.get('/:id/availability', optionalAuth, async (req, res) => {
  const id = Number(req.params.id);
  const from = typeof req.query.from === 'string' ? req.query.from : null;
  const to = typeof req.query.to === 'string' ? req.query.to : null;
  if (!from || !to) {
    return res.status(400).json({ ok: false, error: 'from and to query params required (YYYY-MM-DD)' });
  }

  const listing = await pool.query(
    'SELECT id, host_id, blocked_dates, available_from, listing_status, is_active FROM stays.listings WHERE id = $1',
    [id],
  );
  if (!listing.rows[0]) return res.status(404).json({ ok: false, error: 'Listing not found' });

  const viewerId = req.authUser?.id ?? null;
  const hostId = Number(listing.rows[0].host_id);
  const isHost = viewerId != null && viewerId === hostId;

  const bookings = await pool.query<{
    check_in: string;
    check_out: string;
    status: string;
    guest_id: number;
  }>(
    `SELECT check_in, check_out, status, guest_id FROM stays.bookings
     WHERE listing_id = $1
       AND (
         status = ANY($2::varchar[])
         OR (status = ANY($3::varchar[]) AND ($4::int IS NOT NULL AND (guest_id = $4 OR $5 = true)))
       )
       AND check_in < $7::date AND check_out > $6::date`,
    [
      id,
      [...CONFIRMED_CALENDAR_STATUSES],
      [...PENDING_CALENDAR_STATUSES],
      viewerId,
      isHost,
      from,
      to,
    ],
  );

  const allConfirmedBookings: DateRange[] = [];
  const myPendingRequests: Array<DateRange & { status: string }> = [];
  const hostPendingRequests: DateRange[] = [];
  const foreignOccupiedRanges: DateRange[] = [];

  for (const b of bookings.rows) {
    const range: DateRange = {
      check_in: asDateStr(b.check_in),
      check_out: asDateStr(b.check_out),
    };
    if ((CONFIRMED_CALENDAR_STATUSES as readonly string[]).includes(b.status)) {
      allConfirmedBookings.push(range);
    } else if ((PENDING_CALENDAR_STATUSES as readonly string[]).includes(b.status)) {
      if (isHost) {
        hostPendingRequests.push(range);
      } else if (viewerId != null && b.guest_id === viewerId) {
        myPendingRequests.push({ ...range, status: b.status });
      } else {
        foreignOccupiedRanges.push(range);
      }
    }
  }

  const blocked = Array.isArray(listing.rows[0].blocked_dates)
    ? (listing.rows[0].blocked_dates as string[])
    : [];
  const availableFrom = listing.rows[0].available_from as string | null;

  const reservedRanges: DateRange[] = [];
  const locks = await getActiveLocksForListing(id, from, to);
  for (const lock of locks) {
    if (viewerId && lock.guest_id === viewerId) continue;
    reservedRanges.push({
      check_in: asDateStr(lock.check_in),
      check_out: asDateStr(lock.check_out),
    });
  }

  const pendingForCalendar = isHost ? hostPendingRequests : myPendingRequests;

  const days = buildAvailabilityDays({
    from,
    to,
    blockedDates: blocked,
    availableFrom,
    confirmedRanges: allConfirmedBookings,
    pendingRanges: pendingForCalendar,
    reservedRanges,
    foreignOccupiedRanges,
  });

  const booked_dates = Object.entries(days)
    .filter(([, s]) => s === 'pending' || s === 'confirmed' || s === 'reserved')
    .map(([date, status]) => ({ date, status }));

  return res.json({
    ok: true,
    data: {
      from,
      to,
      available_from: availableFrom,
      blocked: [...blocked],
      all_confirmed_bookings: allConfirmedBookings,
      my_pending_requests: myPendingRequests,
      host_pending_requests: isHost ? hostPendingRequests : [],
      booked_dates,
      days,
    },
  });
});

router.get('/:id', optionalAuth, async (req, res) => {
  const id = Number(req.params.id);
  const row = await pool.query(
    `SELECT l.*, u.full_name AS host_name,
      COALESCE(AVG(r.rating), 0) AS avg_rating,
      COUNT(r.id)::int AS review_count
     FROM stays.listings l
     JOIN stays.users u ON u.id = l.host_id
     LEFT JOIN stays.reviews r ON r.listing_id = l.id
     WHERE l.id = $1
     GROUP BY l.id, u.full_name`,
    [id],
  );
  if (!row.rows[0]) return res.status(404).json({ ok: false, error: 'Listing not found' });

  const reviews = await pool.query(
    `SELECT r.id, r.rating, r.rating_host, r.comment, r.host_reply, r.created_at,
      u.full_name AS reviewer_name, u.avatar_url AS reviewer_avatar_url
     FROM stays.reviews r
     JOIN stays.users u ON u.id = r.reviewer_id
     WHERE r.listing_id = $1
     ORDER BY r.created_at DESC`,
    [id],
  );

  let is_wishlisted = false;
  if (req.authUser) {
    const wishSet = await getWishlistedListingIds(req.authUser.id);
    is_wishlisted = wishSet.has(id);
    onGuestDiscovery(req.authUser.id, {}, id);
  }

  const hostId = row.rows[0].host_id as number;
  const hostStats = await pool.query(
    `SELECT u.id, u.full_name, u.avatar_url, u.created_at,
      COUNT(DISTINCT r2.id)::int AS host_review_count,
      COALESCE(ROUND(AVG(r2.rating)::numeric, 1), 0) AS host_avg_rating,
      COUNT(DISTINCT l2.id)::int AS host_listing_count
     FROM stays.users u
     LEFT JOIN stays.listings l2 ON l2.host_id = u.id AND l2.listing_status = 'published'
     LEFT JOIN stays.reviews r2 ON r2.listing_id = l2.id
     WHERE u.id = $1
     GROUP BY u.id`,
    [hostId],
  );
  const hs = hostStats.rows[0];
  const memberYear = hs ? new Date(hs.created_at as string).getFullYear() : new Date().getFullYear();
  const hostAvg = hs ? Number(hs.host_avg_rating) : 0;
  const hostProfile = hs
    ? {
        id: hs.id,
        full_name: hs.full_name,
        avatar_url: hs.avatar_url,
        member_since_year: memberYear,
        review_count: hs.host_review_count,
        avg_rating: hostAvg,
        listing_count: hs.host_listing_count,
        bio: `Hosting on Stays since ${memberYear}. Passionate about great guest experiences.`,
        satisfaction_scores: hostSatisfactionScores(hs.id as number, hostAvg),
      }
    : null;

  return res.json({
    ok: true,
    data: mapListing(row.rows[0], { is_wishlisted, host_profile: hostProfile }),
    reviews: reviews.rows,
  });
});

router.post('/:id/publish', requireAuth, async (req, res) => {
  const id = Number(req.params.id);
  const owner = await pool.query('SELECT * FROM stays.listings WHERE id = $1', [id]);
  const l = owner.rows[0];
  if (!l) return res.status(404).json({ ok: false, error: 'Not found' });
  if (l.host_id !== req.authUser!.id) return res.status(403).json({ ok: false, error: 'Forbidden' });
  if (!l.title?.trim() || !l.city?.trim() || !l.price_per_night) {
    return res.status(400).json({ ok: false, error: 'title, city, price_per_night required to publish' });
  }
  const offering = l.offering_type ?? 'home';
  const photos = Array.isArray(l.photos) ? l.photos : [];
  if (photos.length === 0) {
    return res.status(400).json({ ok: false, error: 'At least one photo required to publish' });
  }
  if (offering === 'home' && !l.address?.trim()) {
    return res.status(400).json({ ok: false, error: 'address required for home listings' });
  }
  if (offering === 'experience') {
    const profile = (l.offering_profile ?? {}) as { category?: string; activity_preset?: string; activity_custom?: string };
    if (!profile.category) {
      return res.status(400).json({ ok: false, error: 'Experience category required' });
    }
    if (!profile.activity_preset && !profile.activity_custom?.trim()) {
      return res.status(400).json({ ok: false, error: 'Experience activity required' });
    }
    const sess = await pool.query(
      `SELECT 1 FROM stays.listing_sessions WHERE listing_id = $1 AND starts_at > NOW() LIMIT 1`,
      [id],
    );
    if (!sess.rowCount) {
      return res.status(400).json({ ok: false, error: 'Add at least one future session before publishing' });
    }
  }
  if (offering === 'service') {
    const profile = (l.offering_profile ?? {}) as { category?: string; activity_preset?: string; activity_custom?: string };
    if (!profile.category) {
      return res.status(400).json({ ok: false, error: 'Service category required' });
    }
    if (!profile.activity_preset && !profile.activity_custom?.trim()) {
      return res.status(400).json({ ok: false, error: 'Service type required' });
    }
    const types = Array.isArray(l.service_types) ? l.service_types : [];
    if (types.length === 0) {
      return res.status(400).json({ ok: false, error: 'Define at least one service type' });
    }
  }
  await pool.query('UPDATE stays.users SET is_host = true WHERE id = $1', [req.authUser!.id]);
  const row = await pool.query(
    `UPDATE stays.listings SET listing_status = 'published', is_active = true, updated_at = NOW()
     WHERE id = $1 RETURNING *`,
    [id],
  );
  return res.json({ ok: true, data: mapListing(row.rows[0]) });
});

router.post('/', requireAuth, async (req, res) => {
  const b = req.body as Record<string, unknown>;
  const required = ['title', 'city', 'price_per_night'];
  for (const k of required) {
    if (b[k] == null || b[k] === '') {
      return res.status(400).json({ ok: false, error: `${k} required` });
    }
  }
  await pool.query('UPDATE stays.users SET is_host = true WHERE id = $1', [req.authUser!.id]);
  const row = await pool.query(
    `INSERT INTO stays.listings (
      host_id, title, description, property_type, room_type, city, country, address,
      price_per_night, cleaning_fee, max_guests, bedrooms, beds, baths, amenities, photos,
      instant_book, cancellation_policy, listing_status
    ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15::jsonb,$16::jsonb,$17,$18,'published')
    RETURNING *`,
    [
      req.authUser!.id,
      b.title,
      b.description ?? '',
      b.property_type ?? 'apartment',
      b.room_type ?? 'entire_place',
      b.city,
      b.country ?? 'Iran',
      b.address ?? null,
      Number(b.price_per_night),
      Number(b.cleaning_fee ?? 0),
      Number(b.max_guests ?? 2),
      Number(b.bedrooms ?? 1),
      Number(b.beds ?? 1),
      Number(b.baths ?? 1),
      JSON.stringify(b.amenities ?? []),
      JSON.stringify(b.photos ?? []),
      Boolean(b.instant_book ?? false),
      (b.cancellation_policy as string) ?? 'moderate',
    ],
  );
  return res.status(201).json({ ok: true, data: row.rows[0] });
});

router.put('/:id', requireAuth, async (req, res) => {
  const id = Number(req.params.id);
  const owner = await pool.query('SELECT host_id FROM stays.listings WHERE id = $1', [id]);
  if (!owner.rows[0]) return res.status(404).json({ ok: false, error: 'Not found' });
  if (owner.rows[0].host_id !== req.authUser!.id) {
    return res.status(403).json({ ok: false, error: 'Forbidden' });
  }
  const b = req.body as Record<string, unknown>;
  const row = await pool.query(
    `UPDATE stays.listings SET
      title = COALESCE($2, title),
      description = COALESCE($3, description),
      property_type = COALESCE($4, property_type),
      room_type = COALESCE($5, room_type),
      city = COALESCE($6, city),
      country = COALESCE($7, country),
      address = COALESCE($8, address),
      price_per_night = COALESCE($9, price_per_night),
      cleaning_fee = COALESCE($10, cleaning_fee),
      max_guests = COALESCE($11, max_guests),
      bedrooms = COALESCE($12, bedrooms),
      beds = COALESCE($13, beds),
      baths = COALESCE($14, baths),
      amenities = COALESCE($15::jsonb, amenities),
      photos = COALESCE($16::jsonb, photos),
      is_active = COALESCE($17, is_active),
      updated_at = NOW()
    WHERE id = $1 RETURNING *`,
    [
      id,
      b.title ?? null,
      b.description ?? null,
      b.property_type ?? null,
      b.room_type ?? null,
      b.city ?? null,
      b.country ?? null,
      b.address ?? null,
      b.price_per_night != null ? Number(b.price_per_night) : null,
      b.cleaning_fee != null ? Number(b.cleaning_fee) : null,
      b.max_guests != null ? Number(b.max_guests) : null,
      b.bedrooms != null ? Number(b.bedrooms) : null,
      b.beds != null ? Number(b.beds) : null,
      b.baths != null ? Number(b.baths) : null,
      b.amenities != null ? JSON.stringify(b.amenities) : null,
      b.photos != null ? JSON.stringify(b.photos) : null,
      b.is_active != null ? Boolean(b.is_active) : null,
    ],
  );
  return res.json({ ok: true, data: row.rows[0] });
});

router.delete('/:id', requireAuth, async (req, res) => {
  const id = Number(req.params.id);
  const owner = await pool.query('SELECT host_id FROM stays.listings WHERE id = $1', [id]);
  if (!owner.rows[0]) return res.status(404).json({ ok: false, error: 'Not found' });
  if (owner.rows[0].host_id !== req.authUser!.id) {
    return res.status(403).json({ ok: false, error: 'Forbidden' });
  }
  await pool.query('UPDATE stays.listings SET is_active = false, updated_at = NOW() WHERE id = $1', [id]);
  return res.json({ ok: true });
});

export default router;
