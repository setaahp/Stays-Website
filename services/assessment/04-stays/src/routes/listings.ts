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
  preparationBufferRanges,
  WAITING_PAYMENT_CALENDAR_STATUSES,
  type DateRange,
} from '../lib/availabilityCalendar.js';
import { getPlatformBookingSettings } from '../lib/platformBookingSettings.js';
import { resolveListingStayRules, parseStayRulePatch } from '../lib/stayRules.js';
import { parsePricingDiscountsJson } from '../lib/pricingDiscounts.js';
import {
  averageCategoriesFromReviews,
  hostSatisfactionScores,
  mergeSatisfactionFromCategories,
} from '../lib/hostSatisfaction.js';
import { onGuestDiscovery, onHostSessionsManage } from '../lib/processHooks.js';
import { recordListingView, normalizeBookingSource } from '../lib/hostAnalytics.js';
import { hostBookingAllowedFromRow, HOST_PAYOUT_READY_SQL } from '../lib/hostPayout.js';
import { fetchPriceHistogram } from '../lib/priceHistogram.js';
import { buildListingSearchWhere, listingSearchOrderBy, parseListingSearchQuery } from '../lib/listingSearchFilters.js';
import { quoteStayListing, BookingEngineError } from '../bookingEngine/index.js';
import { assertListingPublishReady, PublishGateError } from '../lib/publishGates.js';
import {
  DEFAULT_CHECK_IN_TIME,
  DEFAULT_CHECK_OUT_TIME,
  normalizeClockTime,
  parseClockTimeInput,
} from '../lib/staySchedule.js';
import { validateListingPatch, validateCheckInOutTimes } from '../lib/listingPatchValidation.js';
import {
  canManageListing,
  ensureOwnerMembership,
  isListingOwner,
  LISTING_ROLE_CALENDAR,
  LISTING_ROLE_MESSAGES,
  LISTING_ROLE_OWNER,
  LISTING_ROLE_VIEW,
  requiredRolesForListingPatch,
} from '../lib/listingAuth.js';
import {
  listingCalendarCompat,
  loadBlockedDates,
  loadInstantBookDates,
  replaceIcalBlockedDates,
  replaceInstantBookDates,
  replaceManualBlockedDates,
  replacePriceOverrides,
} from '../lib/listingCalendar.js';

const router = Router();

/** Public listing DTO — never includes calendar secrets or door/access codes. */
function mapListing(row: Record<string, unknown>, extras: Record<string, unknown> = {}) {
  return {
    id: row.id,
    host_id: row.host_id,
    host_name: row.host_name,
    title: row.title,
    description: row.description,
    property_type: row.property_type,
    room_type: row.room_type,
    privacy_type: row.privacy_type ?? null,
    metadata: row.metadata ?? {},
    city: row.city,
    country: row.country,
    address: row.address,
    latitude: row.latitude,
    longitude: row.longitude,
    price_per_night: row.price_per_night,
    cleaning_fee: row.cleaning_fee,
    weekend_price: row.weekend_price != null ? Number(row.weekend_price) : null,
    smart_pricing: Boolean(row.smart_pricing),
    smart_pricing_min: row.smart_pricing_min != null ? Number(row.smart_pricing_min) : null,
    smart_pricing_max: row.smart_pricing_max != null ? Number(row.smart_pricing_max) : null,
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
    instant_book_selective: Boolean(row.instant_book_selective),
    instant_book_dates: Array.isArray(row.instant_book_dates) ? row.instant_book_dates : [],
    cancellation_policy: row.cancellation_policy ?? 'moderate',
    blocked_dates: row.blocked_dates ?? [],
    ical_blocked_dates: Array.isArray(row.ical_blocked_dates) ? row.ical_blocked_dates : [],
    price_overrides: row.price_overrides ?? {},
    available_from: row.available_from,
    minimum_stay: row.minimum_stay != null ? Number(row.minimum_stay) : null,
    maximum_stay: row.maximum_stay != null ? Number(row.maximum_stay) : null,
    advance_notice_days: row.advance_notice_days != null ? Number(row.advance_notice_days) : null,
    allow_same_day_booking:
      row.allow_same_day_booking != null ? Boolean(row.allow_same_day_booking) : null,
    booking_window_days: row.booking_window_days != null ? Number(row.booking_window_days) : null,
    preparation_time_days:
      row.preparation_time_days != null ? Number(row.preparation_time_days) : null,
    ical_last_synced_at: row.ical_last_synced_at ?? null,
    pricing_discounts: row.pricing_discounts ?? null,
    require_verified_guest: Boolean(row.require_verified_guest),
    host_payouts_ready:
      row.host_payouts_ready != null
        ? Boolean(row.host_payouts_ready)
        : hostBookingAllowedFromRow({
            shaba_verification_status:
              (row.host_shaba_verification_status as string | null | undefined) ?? 'not_submitted',
          }),
    host_shaba_verification_status:
      (row.host_shaba_verification_status as string | null | undefined) ?? 'not_submitted',
    check_in_time: normalizeClockTime(row.check_in_time, DEFAULT_CHECK_IN_TIME),
    check_out_time: normalizeClockTime(row.check_out_time, DEFAULT_CHECK_OUT_TIME),
    avg_rating: row.avg_rating != null ? Number(row.avg_rating) : null,
    review_count: row.review_count != null ? Number(row.review_count) : 0,
    ...extras,
  };
}

type HostSecretFields = {
  ical_import_url: string | null;
  access_instructions: string;
  ical_export_token?: string | null;
};

/** Host/cohost-only fields. Export token is owner-only. */
function hostSecretFields(
  row: Record<string, unknown>,
  opts: { includeExportToken: boolean },
): HostSecretFields {
  const secrets: HostSecretFields = {
    ical_import_url: (row.ical_import_url as string | null | undefined) ?? null,
    access_instructions: String(row.access_instructions ?? ''),
  };
  if (opts.includeExportToken) {
    secrets.ical_export_token = (row.ical_export_token as string | null | undefined) ?? null;
  }
  return secrets;
}

async function mapListingFromDb(
  row: Record<string, unknown>,
  extras: Record<string, unknown> = {},
) {
  const cal = await listingCalendarCompat(Number(row.id));
  return mapListing({ ...row, ...cal }, extras);
}

/** Authenticated host/cohost listing DTO (secrets included per ownership). */
async function mapListingFromDbForManager(
  row: Record<string, unknown>,
  userId: number,
  extras: Record<string, unknown> = {},
) {
  const listingId = Number(row.id);
  const cal = await listingCalendarCompat(listingId);
  const merged = { ...row, ...cal };
  const owner = await isListingOwner(listingId, userId);
  return {
    ...mapListing(merged, extras),
    ...hostSecretFields(merged, { includeExportToken: owner }),
  };
}

router.get('/price-histogram', optionalAuth, async (req, res) => {
  const query = parseListingSearchQuery(req, req.authUser?.id ?? null);
  const data = await fetchPriceHistogram(query);
  return res.json({ ok: true, data });
});

router.get('/search-meta', optionalAuth, async (req, res) => {
  const query = parseListingSearchQuery(req, req.authUser?.id ?? null);
  const full = buildListingSearchWhere(query);
  const countRes = await pool.query(
    `SELECT COUNT(DISTINCT l.id)::int AS count FROM stays.listings l WHERE ${full.where}`,
    full.params,
  );

  const priceMeta = await fetchPriceHistogram(query);

  return res.json({
    ok: true,
    data: {
      count: countRes.rows[0]?.count ?? 0,
      min_price: priceMeta.min_price,
      max_price: priceMeta.max_price,
      histogram: priceMeta.histogram,
    },
  });
});

router.get('/', optionalAuth, async (req, res) => {
  const query = parseListingSearchQuery(req, req.authUser?.id ?? null);
  const userId = query.userId;
  const { where, params } = buildListingSearchWhere(query);
  const orderBy = listingSearchOrderBy(query.sort, query.pinnedListingId);

  const countRes = await pool.query<{ count: number }>(
    `SELECT COUNT(DISTINCT l.id)::int AS count FROM stays.listings l WHERE ${where}`,
    params,
  );
  const total = countRes.rows[0]?.count ?? 0;

  const sql = `
    SELECT l.*, u.full_name AS host_name,
      u.email_verified AS host_email_verified,
      u.phone_verified AS host_phone_verified,
      u.identity_verified AS host_identity_verified,
      COALESCE(NULLIF(l.avg_rating, 0), COALESCE(AVG(r.rating), 0)) AS avg_rating,
      COALESCE(NULLIF(l.review_count, 0), COUNT(r.id)::int) AS review_count
    FROM stays.listings l
    JOIN stays.users u ON u.id = l.host_id
    LEFT JOIN stays.reviews r ON r.listing_id = l.id
      AND r.moderation_status = 'published' AND r.revealed_at IS NOT NULL
    WHERE ${where}
    GROUP BY l.id, u.full_name, u.email_verified, u.phone_verified, u.identity_verified
    ORDER BY ${orderBy}
    LIMIT $${params.length + 1} OFFSET $${params.length + 2}
  `;
  const rows = await pool.query(sql, [...params, query.limit, query.offset]);
  const wishSet = userId ? await getWishlistedListingIds(userId) : new Set<number>();
  if (userId && (query.city || query.checkIn || query.checkOut || query.roomType || query.offeringType)) {
    onGuestDiscovery(
      userId,
      {
        ...(query.city ? { city: query.city } : {}),
        ...(query.checkIn ? { check_in: query.checkIn } : {}),
        ...(query.checkOut ? { check_out: query.checkOut } : {}),
        ...(query.roomType ? { room_type: query.roomType } : {}),
        ...(query.offeringType ? { offering_type: query.offeringType } : {}),
      },
    );
  }
  return res.json({
    ok: true,
    data: rows.rows.map((r) =>
      mapListing(r, {
        is_wishlisted: wishSet.has(r.id as number),
        host_profile: {
          id: r.host_id,
          full_name: r.host_name,
          email_verified: Boolean(r.host_email_verified),
          phone_verified: Boolean(r.host_phone_verified),
          identity_verified: Boolean(r.host_identity_verified),
          member_since_year: new Date().getFullYear(),
          review_count: Number(r.review_count) || 0,
          avg_rating: Number(r.avg_rating) || 0,
          listing_count: 0,
          bio: '',
        },
      }),
    ),
    total,
    limit: query.limit,
    offset: query.offset,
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
       AND b.status IN (
         'waiting_for_host_approval','request_submitted',
         'waiting_for_payment','confirmed','checked_in','checked_out','completed'
       )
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
  const userId = req.authUser!.id;
  const rows = await pool.query(
    `SELECT l.*, u.full_name AS host_name,
      COALESCE(AVG(r.rating), 0) AS avg_rating,
      COUNT(r.id)::int AS review_count
     FROM stays.listings l
     JOIN stays.users u ON u.id = l.host_id
     LEFT JOIN stays.reviews r ON r.listing_id = l.id
       AND r.moderation_status = 'published' AND r.revealed_at IS NOT NULL
     WHERE l.host_id = $1 AND COALESCE(l.listing_status, 'published') <> 'deleted'
     GROUP BY l.id, u.full_name
     ORDER BY l.updated_at DESC`,
    [userId],
  );
  return res.json({
    ok: true,
    data: await Promise.all(rows.rows.map((r) => mapListingFromDbForManager(r, userId))),
  });
});

router.get('/mine/drafts', requireAuth, async (req, res) => {
  const userId = req.authUser!.id;
  const rows = await pool.query(
    `SELECT l.* FROM stays.listings l
     WHERE l.host_id = $1 AND l.listing_status = 'draft'
     ORDER BY l.updated_at DESC`,
    [userId],
  );
  return res.json({
    ok: true,
    data: await Promise.all(rows.rows.map((r) => mapListingFromDbForManager(r, userId))),
  });
});

router.get('/mine/sessions', requireAuth, async (req, res) => {
  const offering = typeof req.query.offering_type === 'string' ? req.query.offering_type : 'experience';
  const rows = await pool.query(
    `SELECT s.id, s.listing_id, s.starts_at, s.ends_at, s.capacity, s.spots_booked, s.label, s.status,
      l.title AS listing_title, l.offering_type, l.max_guests
     FROM stays.listing_sessions s
     JOIN stays.listings l ON l.id = s.listing_id
     WHERE l.host_id = $1 AND l.offering_type = $2
       AND COALESCE(l.listing_status, 'published') <> 'deleted'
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
    `SELECT id, offering_type, max_guests, host_id FROM stays.listings WHERE id = $1`,
    [listingId],
  );
  const l = owner.rows[0];
  if (!l) return res.status(404).json({ ok: false, error: 'Listing not found' });
  if (!(await canManageListing(listingId, req.authUser!.id, { role: LISTING_ROLE_CALENDAR }))) {
    return res.status(403).json({ ok: false, error: 'Forbidden' });
  }
  const offeringType = String(l.offering_type ?? '');
  if (offeringType !== 'experience' && offeringType !== 'service') {
    return res.status(400).json({ ok: false, error: 'Sessions only for experience or service listings' });
  }
  // Services book one guest party per slot; experiences use listing max_guests.
  const cap =
    offeringType === 'service'
      ? Math.max(1, Number(capacity) || 1)
      : capacity ?? l.max_guests ?? 8;
  try {
    const row = await pool.query(
      `INSERT INTO stays.listing_sessions (listing_id, starts_at, ends_at, capacity, label)
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [listingId, starts_at, ends_at, cap, label ?? 'Session'],
    );
    return res.status(201).json({ ok: true, data: row.rows[0] });
  } catch (err: unknown) {
    const code = err && typeof err === 'object' && 'code' in err ? String((err as { code: string }).code) : '';
    if (code === '23505') {
      return res.status(409).json({ ok: false, error: 'duplicate session time' });
    }
    throw err;
  }
});

router.post('/draft', requireAuth, async (req, res) => {
  const b = req.body as Record<string, unknown>;
  const draftId = b.id != null ? Number(b.id) : null;
  const discountsPatch =
    'pricing_discounts' in b
      ? b.pricing_discounts == null
        ? null
        : parsePricingDiscountsJson(b.pricing_discounts) ?? {}
      : undefined;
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
        available_from = COALESCE($21::date, available_from),
        offering_type = COALESCE($22, offering_type),
        offering_profile = COALESCE($23::jsonb, offering_profile),
        pricing_model = COALESCE($24, pricing_model),
        service_area = COALESCE($25::jsonb, service_area),
        service_types = COALESCE($26::jsonb, service_types),
        duration_minutes = COALESCE($27, duration_minutes),
        privacy_type = COALESCE($28, privacy_type),
        metadata = COALESCE($29::jsonb, metadata),
        pricing_discounts = CASE WHEN $30::boolean THEN $31::jsonb ELSE pricing_discounts END,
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
        b.available_from ?? null,
        b.offering_type ?? null,
        b.offering_profile != null ? JSON.stringify(b.offering_profile) : null,
        b.pricing_model ?? null,
        b.service_area != null ? JSON.stringify(b.service_area) : null,
        b.service_types != null ? JSON.stringify(b.service_types) : null,
        b.duration_minutes != null ? Number(b.duration_minutes) : null,
        b.privacy_type ?? null,
        b.metadata != null ? JSON.stringify(b.metadata) : null,
        discountsPatch !== undefined,
        discountsPatch != null ? JSON.stringify(discountsPatch) : null,
      ],
    );
    if (b.blocked_dates != null) {
      const days = Array.isArray(b.blocked_dates) ? b.blocked_dates.map(String) : [];
      await replaceManualBlockedDates(draftId, days);
    }
    return res.json({ ok: true, data: await mapListingFromDbForManager(row.rows[0], req.authUser!.id) });
  }
  const row = await pool.query(
    `INSERT INTO stays.listings (
      host_id, title, description, property_type, room_type, city, country, address,
      latitude, longitude, price_per_night, cleaning_fee, max_guests, bedrooms, beds, baths,
      amenities, photos, listing_status, is_active, instant_book, cancellation_policy,
      available_from, offering_type, offering_profile, pricing_model,
      service_area, service_types, duration_minutes, privacy_type, metadata, pricing_discounts
    ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17::jsonb,$18::jsonb,'draft',false,$19,$20,$21::date,$22,$23::jsonb,$24,$25::jsonb,$26::jsonb,$27,$28,$29::jsonb,$30::jsonb)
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
      b.available_from ?? null,
      b.offering_type ?? 'home',
      JSON.stringify(b.offering_profile ?? {}),
      b.pricing_model ?? 'per_night',
      JSON.stringify(b.service_area ?? {}),
      JSON.stringify(b.service_types ?? []),
      b.duration_minutes != null ? Number(b.duration_minutes) : null,
      b.privacy_type ?? null,
      JSON.stringify(b.metadata ?? {}),
      JSON.stringify(discountsPatch ?? {}),
    ],
  );
  const created = row.rows[0];
  await ensureOwnerMembership(Number(created.id), req.authUser!.id);
  if (b.blocked_dates != null) {
    const days = Array.isArray(b.blocked_dates) ? b.blocked_dates.map(String) : [];
    await replaceManualBlockedDates(Number(created.id), days);
  }
  return res.status(201).json({ ok: true, data: await mapListingFromDbForManager(created, req.authUser!.id) });
});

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
    `SELECT id, host_id, available_from, listing_status, is_active,
            instant_book, instant_book_selective,
            minimum_stay, maximum_stay, advance_notice_days, allow_same_day_booking, booking_window_days,
            preparation_time_days
     FROM stays.listings WHERE id = $1`,
    [id],
  );
  if (!listing.rows[0]) return res.status(404).json({ ok: false, error: 'Listing not found' });

  const viewerId = req.authUser?.id ?? null;
  const hostId = Number(listing.rows[0].host_id);
  const isHost =
    viewerId != null &&
    (viewerId === hostId ||
      (await canManageListing(id, viewerId, { role: LISTING_ROLE_CALENDAR })));
  const status = String(listing.rows[0].listing_status ?? 'published');
  const active = listing.rows[0].is_active !== false;
  if ((!active || status !== 'published') && !isHost) {
    return res.status(404).json({ ok: false, error: 'Listing not found' });
  }
  const platform = await getPlatformBookingSettings();
  const stayRules = resolveListingStayRules(listing.rows[0], platform);

  // Load all non-cancelled overlapping bookings. Engine decides visibility/blocking.
  const bookings = await pool.query<{
    check_in: string;
    check_out: string;
    status: string;
    guest_id: number;
  }>(
    `SELECT check_in, check_out, status, guest_id FROM stays.bookings
     WHERE listing_id = $1
       AND status = ANY($2::varchar[])
       AND check_in < $4::date AND check_out > $3::date`,
    [
      id,
      [
        ...CONFIRMED_CALENDAR_STATUSES,
        ...PENDING_CALENDAR_STATUSES,
        ...WAITING_PAYMENT_CALENDAR_STATUSES,
      ],
      from,
      to,
    ],
  );

  const allConfirmedBookings: DateRange[] = [];
  const waitingPaymentRanges: DateRange[] = [];
  const myPendingRequests: Array<DateRange & { status: string }> = [];
  const hostPendingRequests: DateRange[] = [];
  const pendingBlockingRanges: DateRange[] = [];
  const apiBookings: Array<{ check_in: string; check_out: string; status: string }> = [];

  for (const b of bookings.rows) {
    const range: DateRange = {
      check_in: asDateStr(b.check_in),
      check_out: asDateStr(b.check_out),
    };
    const status = String(b.status);
    apiBookings.push({ ...range, status });

    if ((WAITING_PAYMENT_CALENDAR_STATUSES as readonly string[]).includes(status)) {
      waitingPaymentRanges.push(range);
    } else if ((CONFIRMED_CALENDAR_STATUSES as readonly string[]).includes(status)) {
      allConfirmedBookings.push(range);
    } else if ((PENDING_CALENDAR_STATUSES as readonly string[]).includes(status)) {
      if (isHost) hostPendingRequests.push(range);
      if (viewerId != null && b.guest_id === viewerId) {
        myPendingRequests.push({ ...range, status });
      }
      // Pending nights: yellow for host / owner; block others only if setting enabled
      if (isHost || platform.lock_pending_bookings || (viewerId != null && b.guest_id === viewerId)) {
        pendingBlockingRanges.push(range);
      }
    }
  }

  const blocked = await loadBlockedDates(id);
  const availableFrom = listing.rows[0].available_from
    ? asDateStr(listing.rows[0].available_from)
    : null;
  const instantBookDates = await loadInstantBookDates(id);
  const instantBookSelective = Boolean(listing.rows[0].instant_book_selective);
  const listingInstantBook = Boolean(listing.rows[0].instant_book);

  const reservedRanges: DateRange[] = [];
  const locks = await getActiveLocksForListing(id, from, to);
  for (const lock of locks) {
    if (viewerId && lock.guest_id === viewerId) continue;
    reservedRanges.push({
      check_in: asDateStr(lock.check_in),
      check_out: asDateStr(lock.check_out),
    });
  }

  // Preparation buffer nights after confirmed stays
  for (const prep of preparationBufferRanges(allConfirmedBookings, stayRules.preparation_time_days)) {
    reservedRanges.push(prep);
  }

  const days = buildAvailabilityDays({
    from,
    to,
    blockedDates: blocked,
    availableFrom,
    confirmedRanges: allConfirmedBookings,
    pendingRanges: pendingBlockingRanges,
    waitingPaymentRanges,
    reservedRanges,
    lockPendingBookings: platform.lock_pending_bookings,
  });

  const booked_dates = Object.entries(days)
    .filter(
      ([, s]) =>
        s === 'pending' || s === 'confirmed' || s === 'reserved' || s === 'waiting_payment',
    )
    .map(([date, status]) => ({ date, status }));

  return res.json({
    ok: true,
    data: {
      from,
      to,
      available_from: availableFrom,
      blocked: [...blocked],
      instant_book: listingInstantBook,
      instant_book_selective: instantBookSelective,
      instant_book_dates: instantBookDates,
      bookings: apiBookings,
      holds: reservedRanges,
      reserved_ranges: reservedRanges,
      all_confirmed_bookings: allConfirmedBookings,
      my_pending_requests: myPendingRequests,
      host_pending_requests: isHost ? hostPendingRequests : [],
      booked_dates,
      days,
      settings: {
        lock_pending_bookings: platform.lock_pending_bookings,
        minimum_stay: stayRules.minimum_stay,
        maximum_stay: stayRules.maximum_stay,
        advance_notice_days: stayRules.advance_notice_days,
        allow_same_day_booking: stayRules.allow_same_day_booking,
        booking_window_days: stayRules.booking_window_days,
      },
    },
  });
});

router.get('/:id/quote', optionalAuth, async (req, res) => {
  const id = Number(req.params.id);
  const checkIn = typeof req.query.check_in === 'string' ? req.query.check_in.slice(0, 10) : '';
  const checkOut = typeof req.query.check_out === 'string' ? req.query.check_out.slice(0, 10) : '';
  const guests = Math.max(1, Number(req.query.guests) || 1);
  if (!checkIn || !checkOut) {
    return res.status(400).json({ ok: false, error: 'check_in and check_out are required' });
  }
  try {
    const data = await quoteStayListing(id, checkIn, checkOut, guests);
    return res.json({ ok: true, data });
  } catch (e) {
    if (e instanceof BookingEngineError) {
      const code = e.code === 'NOT_FOUND' ? 404 : 400;
      return res.status(code).json({ ok: false, error: e.message, code: e.code });
    }
    throw e;
  }
});

router.get('/:id', optionalAuth, async (req, res) => {
  const id = Number(req.params.id);
  const row = await pool.query(
    `SELECT l.*, u.full_name AS host_name,
      u.shaba_verification_status AS host_shaba_verification_status,
      ${HOST_PAYOUT_READY_SQL} AS host_payouts_ready,
      COALESCE(AVG(r.rating), 0) AS avg_rating,
      COUNT(r.id)::int AS review_count
     FROM stays.listings l
     JOIN stays.users u ON u.id = l.host_id
     LEFT JOIN stays.reviews r ON r.listing_id = l.id
       AND r.moderation_status = 'published' AND r.revealed_at IS NOT NULL
     WHERE l.id = $1
     GROUP BY l.id, u.full_name, u.shaba_verification_status`,
    [id],
  );
  if (!row.rows[0]) return res.status(404).json({ ok: false, error: 'Listing not found' });

  const listing = row.rows[0];
  const status = String(listing.listing_status ?? 'published');
  const active = listing.is_active !== false;
  if (status === 'deleted') {
    return res.status(404).json({ ok: false, error: 'Listing not found' });
  }
  const isOwner =
    req.authUser != null &&
    (Number(listing.host_id) === req.authUser.id ||
      (await canManageListing(id, req.authUser.id, { role: LISTING_ROLE_VIEW })));
  // Public surface: only published + active. Host may still open own listing.
  if ((!active || status !== 'published') && !isOwner) {
    return res.status(404).json({ ok: false, error: 'Listing not found' });
  }

  const reviews = await pool.query(
    `SELECT r.id, r.rating, r.rating_host, r.categories, r.comment, r.host_reply, r.created_at, r.updated_at,
      r.booking_id, r.listing_id,
      u.full_name AS reviewer_name, u.avatar_url AS reviewer_avatar_url,
      NULLIF(TRIM(COALESCE(l.city, '')), '') AS reviewer_location,
      EXTRACT(YEAR FROM u.created_at)::int AS reviewer_member_since_year,
      b.nights AS stay_nights,
      b.guests AS stay_guests
     FROM stays.reviews r
     JOIN stays.listings l ON l.id = r.listing_id
     JOIN stays.users u ON u.id = r.reviewer_id
     LEFT JOIN stays.bookings b ON b.id = r.booking_id
     WHERE r.listing_id = $1
       AND r.moderation_status = 'published'
       AND r.revealed_at IS NOT NULL
     ORDER BY r.created_at DESC`,
    [id],
  );

  let is_wishlisted = false;
  if (req.authUser) {
    const wishSet = await getWishlistedListingIds(req.authUser.id);
    is_wishlisted = wishSet.has(id);
    onGuestDiscovery(req.authUser.id, {}, id);
  }

  const viewSource = normalizeBookingSource(req.query.from ?? req.query.source);
  void recordListingView({
    listingId: id,
    viewerId: req.authUser?.id ?? null,
    source: viewSource,
  }).catch(() => {});

  const hostId = row.rows[0].host_id as number;
  const hostStats = await pool.query(
    `SELECT u.id, u.full_name, u.avatar_url, u.created_at, u.email_verified, u.phone_verified,
      u.identity_verified,
      COUNT(DISTINCT r2.id)::int AS host_review_count,
      COALESCE(ROUND(AVG(r2.rating)::numeric, 1), 0) AS host_avg_rating,
      COUNT(DISTINCT l2.id)::int AS host_listing_count
     FROM stays.users u
     LEFT JOIN stays.listings l2 ON l2.host_id = u.id AND l2.listing_status = 'published' AND l2.is_active = true
     LEFT JOIN stays.reviews r2 ON r2.listing_id = l2.id
       AND r2.moderation_status = 'published' AND r2.revealed_at IS NOT NULL
     WHERE u.id = $1
     GROUP BY u.id`,
    [hostId],
  );
  const hs = hostStats.rows[0];
  const memberYear = hs ? new Date(hs.created_at as string).getFullYear() : new Date().getFullYear();
  const denormAvg = Number(row.rows[0].avg_rating ?? 0);
  const denormCount = Number(row.rows[0].review_count ?? 0);
  const hostAvg = denormCount > 0 ? denormAvg : hs ? Number(hs.host_avg_rating) : 0;
  const reviewCount = denormCount > 0 ? denormCount : hs ? Number(hs.host_review_count) : 0;
  const denormCats =
    row.rows[0].category_averages && typeof row.rows[0].category_averages === 'object'
      ? (row.rows[0].category_averages as Record<string, number>)
      : null;
  const categoryAvgs =
    denormCats && Object.keys(denormCats).length
      ? denormCats
      : averageCategoriesFromReviews(reviews.rows);
  const hostProfile = hs
    ? {
        id: hs.id,
        full_name: hs.full_name,
        avatar_url: hs.avatar_url,
        member_since_year: memberYear,
        review_count: reviewCount,
        avg_rating: hostAvg,
        listing_count: hs.host_listing_count,
        email_verified: Boolean(hs.email_verified),
        phone_verified: Boolean(hs.phone_verified),
        identity_verified: Boolean(hs.identity_verified),
        response_rate: Math.min(99, 90 + Math.min(reviewCount, 9)),
        avg_response_hours: reviewCount > 0 ? 1 + (reviewCount % 3) : 2,
        bio: `Hosting on Stays since ${memberYear}. Passionate about great guest experiences.`,
        satisfaction_scores: mergeSatisfactionFromCategories(
          hostSatisfactionScores(hs.id as number, hostAvg),
          categoryAvgs,
        ),
        category_averages: categoryAvgs,
      }
    : null;

  return res.json({
    ok: true,
    data: await (async () => {
      const extras = { is_wishlisted, host_profile: hostProfile };
      if (req.authUser && (await canManageListing(id, req.authUser.id, { role: LISTING_ROLE_VIEW }))) {
        return mapListingFromDbForManager(row.rows[0], req.authUser.id, extras);
      }
      return mapListingFromDb(row.rows[0], extras);
    })(),
    reviews: reviews.rows,
  });
});

/** Authenticated host/cohost-only secrets (door codes, iCal import URL; export token = owner only). */
router.get('/:id/host-secrets', requireAuth, async (req, res) => {
  const id = Number(req.params.id);
  const userId = req.authUser!.id;
  if (!(await canManageListing(id, userId, { role: LISTING_ROLE_CALENDAR }))) {
    return res.status(403).json({ ok: false, error: 'Forbidden' });
  }
  const row = await pool.query('SELECT * FROM stays.listings WHERE id = $1', [id]);
  if (!row.rows[0]) return res.status(404).json({ ok: false, error: 'Not found' });
  const owner = await isListingOwner(id, userId);
  return res.json({
    ok: true,
    data: hostSecretFields(row.rows[0], { includeExportToken: owner }),
  });
});

router.post('/:id/publish', requireAuth, async (req, res) => {
  const id = Number(req.params.id);
  const owner = await pool.query('SELECT * FROM stays.listings WHERE id = $1', [id]);
  const l = owner.rows[0];
  if (!l) return res.status(404).json({ ok: false, error: 'Not found' });
  if (!(await canManageListing(id, req.authUser!.id))) {
    return res.status(403).json({ ok: false, error: 'Forbidden' });
  }
  try {
    await assertListingPublishReady({ ...l, id });
  } catch (e) {
    if (e instanceof PublishGateError) {
      return res.status(400).json({ ok: false, error: e.message, code: e.code });
    }
    throw e;
  }
  await pool.query('UPDATE stays.users SET is_host = true WHERE id = $1', [req.authUser!.id]);
  await ensureOwnerMembership(id, Number(l.host_id));
  const row = await pool.query(
    `UPDATE stays.listings SET listing_status = 'published', is_active = true, updated_at = NOW()
     WHERE id = $1 RETURNING *`,
    [id],
  );
  return res.json({ ok: true, data: await mapListingFromDbForManager(row.rows[0], req.authUser!.id) });
});

/** Unpublish — hide from public search/detail; host can republish later. */
router.post('/:id/unpublish', requireAuth, async (req, res) => {
  const id = Number(req.params.id);
  const owner = await pool.query(
    `SELECT id, host_id, listing_status FROM stays.listings WHERE id = $1`,
    [id],
  );
  if (!owner.rows[0]) return res.status(404).json({ ok: false, error: 'Not found' });
  if (!(await canManageListing(id, req.authUser!.id))) {
    return res.status(403).json({ ok: false, error: 'Forbidden' });
  }
  const status = String(owner.rows[0].listing_status ?? '');
  if (status === 'deleted') {
    return res.status(400).json({ ok: false, error: 'Listing is deleted' });
  }
  if (status === 'draft') {
    return res.status(400).json({ ok: false, error: 'Draft is not published' });
  }
  const row = await pool.query(
    `UPDATE stays.listings
     SET listing_status = 'unpublished', is_active = false, updated_at = NOW()
     WHERE id = $1
     RETURNING *`,
    [id],
  );
  return res.json({ ok: true, data: await mapListingFromDbForManager(row.rows[0], req.authUser!.id) });
});

/**
 * Legacy create — always inserts a draft (never published).
 * Prefer POST /listings/draft + POST /listings/:id/publish for wizard flows.
 * Client-supplied listing_status / is_active are ignored.
 */
router.post('/', requireAuth, async (req, res) => {
  const b = req.body as Record<string, unknown>;
  const required = ['title', 'city', 'price_per_night'];
  for (const k of required) {
    if (b[k] == null || b[k] === '') {
      return res.status(400).json({ ok: false, error: `${k} required` });
    }
  }
  const row = await pool.query(
    `INSERT INTO stays.listings (
      host_id, title, description, property_type, room_type, city, country, address,
      price_per_night, cleaning_fee, max_guests, bedrooms, beds, baths, amenities, photos,
      instant_book, cancellation_policy, listing_status, is_active
    ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15::jsonb,$16::jsonb,$17,$18,'draft',false)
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
  const created = row.rows[0];
  await ensureOwnerMembership(Number(created.id), req.authUser!.id);
  if (b.blocked_dates != null) {
    const days = Array.isArray(b.blocked_dates) ? b.blocked_dates.map(String) : [];
    await replaceManualBlockedDates(Number(created.id), days);
  }
  if (b.price_overrides != null && typeof b.price_overrides === 'object') {
    await replacePriceOverrides(Number(created.id), b.price_overrides as Record<string, number>);
  }
  if (b.instant_book_dates != null) {
    const days = Array.isArray(b.instant_book_dates) ? b.instant_book_dates.map(String) : [];
    await replaceInstantBookDates(Number(created.id), days);
  }
  return res.status(201).json({ ok: true, data: await mapListingFromDbForManager(created, req.authUser!.id) });
});

router.put('/:id', requireAuth, async (req, res) => {
  return patchListingHandler(req, res);
});

/** Partial listing update — same ownership + field rules as PUT; never mutates booking snapshots. */
router.patch('/:id', requireAuth, async (req, res) => {
  return patchListingHandler(req, res);
});

async function patchListingHandler(
  req: import('express').Request,
  res: import('express').Response,
) {
  const id = Number(req.params.id);
  const owner = await pool.query(
    'SELECT host_id, check_in_time, check_out_time FROM stays.listings WHERE id = $1',
    [id],
  );
  if (!owner.rows[0]) return res.status(404).json({ ok: false, error: 'Not found' });
  const b = req.body as Record<string, unknown>;
  const patchRoles = requiredRolesForListingPatch(b);
  if (!(await canManageListing(id, req.authUser!.id, { role: patchRoles }))) {
    return res.status(403).json({ ok: false, error: 'Forbidden', code: 'FORBIDDEN' });
  }

  const basicErr = validateListingPatch(b);
  if (basicErr) {
    return res.status(400).json({ ok: false, error: basicErr.message, code: basicErr.code });
  }

  // Validate check-in/out against the resulting pair (patched + existing).
  if ('check_in_time' in b || 'check_out_time' in b) {
    const cin =
      'check_in_time' in b
        ? b.check_in_time
        : normalizeClockTime(owner.rows[0].check_in_time, DEFAULT_CHECK_IN_TIME);
    const cout =
      'check_out_time' in b
        ? b.check_out_time
        : normalizeClockTime(owner.rows[0].check_out_time, DEFAULT_CHECK_OUT_TIME);
    const timeErr = validateCheckInOutTimes(cin, cout);
    if (timeErr) {
      return res.status(400).json({ ok: false, error: timeErr.message, code: timeErr.code });
    }
  }

  const stayPatch = parseStayRulePatch(b);
  const discountsPatch =
    'pricing_discounts' in b
      ? b.pricing_discounts == null
        ? null
        : parsePricingDiscountsJson(b.pricing_discounts) ?? {}
      : undefined;
  const requireVerifiedPatch =
    'require_verified_guest' in b ? Boolean(b.require_verified_guest) : undefined;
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
      instant_book = COALESCE($18, instant_book),
      cancellation_policy = COALESCE($19, cancellation_policy),
      minimum_stay = CASE WHEN $20::boolean THEN $21 ELSE minimum_stay END,
      maximum_stay = CASE WHEN $22::boolean THEN $23 ELSE maximum_stay END,
      advance_notice_days = CASE WHEN $24::boolean THEN $25 ELSE advance_notice_days END,
      allow_same_day_booking = CASE WHEN $26::boolean THEN $27 ELSE allow_same_day_booking END,
      booking_window_days = CASE WHEN $28::boolean THEN $29 ELSE booking_window_days END,
      pricing_discounts = CASE WHEN $30::boolean THEN $31::jsonb ELSE pricing_discounts END,
      require_verified_guest = CASE WHEN $32::boolean THEN $33 ELSE require_verified_guest END,
      instant_book_selective = COALESCE($34, instant_book_selective),
      preparation_time_days = CASE WHEN $35::boolean THEN $36 ELSE preparation_time_days END,
      ical_import_url = CASE WHEN $37::boolean THEN $38 ELSE ical_import_url END,
      check_in_time = CASE WHEN $39::boolean THEN $40::time ELSE check_in_time END,
      check_out_time = CASE WHEN $41::boolean THEN $42::time ELSE check_out_time END,
      access_instructions = CASE WHEN $43::boolean THEN $44 ELSE access_instructions END,
      updated_at = NOW()
    WHERE id = $1 RETURNING *`,
    [
      id,
      b.title != null ? String(b.title).trim() : null,
      b.description != null ? String(b.description) : null,
      b.property_type ?? null,
      b.room_type ?? null,
      b.city ?? null,
      b.country ?? null,
      b.address ?? null,
      b.price_per_night != null ? Number(b.price_per_night) : null,
      b.cleaning_fee != null ? Number(b.cleaning_fee) : null,
      b.max_guests != null ? Math.floor(Number(b.max_guests)) : null,
      b.bedrooms != null ? Number(b.bedrooms) : null,
      b.beds != null ? Number(b.beds) : null,
      b.baths != null ? Number(b.baths) : null,
      b.amenities != null ? JSON.stringify(b.amenities) : null,
      b.photos != null ? JSON.stringify(b.photos) : null,
      b.is_active != null ? Boolean(b.is_active) : null,
      b.instant_book != null ? Boolean(b.instant_book) : null,
      b.cancellation_policy ?? null,
      stayPatch.minimum_stay !== undefined,
      stayPatch.minimum_stay ?? null,
      stayPatch.maximum_stay !== undefined,
      stayPatch.maximum_stay ?? null,
      stayPatch.advance_notice_days !== undefined,
      stayPatch.advance_notice_days ?? null,
      stayPatch.allow_same_day_booking !== undefined,
      stayPatch.allow_same_day_booking ?? null,
      stayPatch.booking_window_days !== undefined,
      stayPatch.booking_window_days ?? null,
      discountsPatch !== undefined,
      discountsPatch == null ? null : JSON.stringify(discountsPatch),
      requireVerifiedPatch !== undefined,
      requireVerifiedPatch ?? false,
      b.instant_book_selective != null ? Boolean(b.instant_book_selective) : null,
      stayPatch.preparation_time_days !== undefined,
      stayPatch.preparation_time_days ?? null,
      'ical_import_url' in b,
      'ical_import_url' in b
        ? b.ical_import_url == null || b.ical_import_url === ''
          ? null
          : String(b.ical_import_url)
        : null,
      'check_in_time' in b,
      parseClockTimeInput(b.check_in_time, DEFAULT_CHECK_IN_TIME),
      'check_out_time' in b,
      parseClockTimeInput(b.check_out_time, DEFAULT_CHECK_OUT_TIME),
      'access_instructions' in b,
      'access_instructions' in b ? String(b.access_instructions ?? '') : null,
    ],
  );

  if (b.blocked_dates != null) {
    const days = Array.isArray(b.blocked_dates) ? b.blocked_dates.map(String) : [];
    await replaceManualBlockedDates(id, days);
  }
  if (b.price_overrides != null && typeof b.price_overrides === 'object') {
    await replacePriceOverrides(id, b.price_overrides as Record<string, number>);
  }
  if (b.instant_book_dates != null) {
    const days = Array.isArray(b.instant_book_dates) ? b.instant_book_dates.map(String) : [];
    await replaceInstantBookDates(id, days);
  }
  if (b.ical_blocked_dates != null) {
    const days = Array.isArray(b.ical_blocked_dates) ? b.ical_blocked_dates.map(String) : [];
    await replaceIcalBlockedDates(id, days);
  }

  // Listing row only — stays.bookings keeps nightly_price / total_price / policy snapshots.
  return res.json({ ok: true, data: await mapListingFromDbForManager(row.rows[0], req.authUser!.id) });
}

/**
 * Retrieve or create the iCal export token — listing owner only (not cohosts).
 * Pass rotate=true to invalidate the previous token and issue a new one.
 */
async function ensureIcalExportToken(
  listingId: number,
  userId: number,
  rotate = false,
): Promise<string> {
  const { randomUUID } = await import('node:crypto');
  if (!(await isListingOwner(listingId, userId))) {
    throw Object.assign(new Error('Forbidden'), { status: 403 });
  }
  const existing = await pool.query<{ ical_export_token: string | null }>(
    'SELECT ical_export_token FROM stays.listings WHERE id = $1',
    [listingId],
  );
  const row = existing.rows[0];
  if (!row) {
    throw Object.assign(new Error('Not found'), { status: 404 });
  }
  if (row.ical_export_token && !rotate) return row.ical_export_token;
  const token = randomUUID().replace(/-/g, '');
  await pool.query(
    `UPDATE stays.listings SET ical_export_token = $2, updated_at = NOW() WHERE id = $1`,
    [listingId, token],
  );
  return token;
}

/** Public export feed — token auth, no session required. Never includes guest PII. */
router.get('/:id/ical/export.ics', async (req, res) => {
  const id = Number(req.params.id);
  const token = String(req.query.token ?? '');
  if (!token) return res.status(401).send('token required');
  const listing = await pool.query(
    `SELECT id, title, host_id, ical_export_token FROM stays.listings WHERE id = $1`,
    [id],
  );
  const row = listing.rows[0];
  if (!row || row.ical_export_token !== token) return res.status(404).send('Not found');

  const bookings = await pool.query(
    `SELECT b.id, b.check_in, b.check_out, b.status
     FROM stays.bookings b
     WHERE b.listing_id = $1
       AND b.status IN ('confirmed','checked_in','checked_out')`,
    [id],
  );

  const { buildListingIcal } = await import('../lib/ical.js');
  const ics = buildListingIcal({
    listingId: id,
    title: String(row.title ?? 'Listing'),
    blockedDates: await loadBlockedDates(id),
    bookings: bookings.rows.map((b) => ({
      id: Number(b.id),
      check_in: String(b.check_in).slice(0, 10),
      check_out: String(b.check_out).slice(0, 10),
      status: String(b.status),
    })),
  });
  res.setHeader('Content-Type', 'text/calendar; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="listing-${id}.ics"`);
  return res.send(ics);
});

router.post('/:id/ical/export-link', requireAuth, async (req, res) => {
  const id = Number(req.params.id);
  try {
    const rotate = Boolean((req.body as { rotate?: boolean } | undefined)?.rotate);
    const token = await ensureIcalExportToken(id, req.authUser!.id, rotate);
    const base = `${req.protocol}://${req.get('host')}`;
    const url = `${base}/api/v1/stays/listings/${id}/ical/export.ics?token=${token}`;
    return res.json({ ok: true, data: { url, token } });
  } catch (e) {
    const err = e as Error & { status?: number };
    return res.status(err.status ?? 500).json({ ok: false, error: err.message });
  }
});

router.post('/:id/ical/import', requireAuth, async (req, res) => {
  const id = Number(req.params.id);
  const userId = req.authUser!.id;
  const owner = await pool.query('SELECT host_id, ical_import_url FROM stays.listings WHERE id = $1', [
    id,
  ]);
  if (!owner.rows[0]) return res.status(404).json({ ok: false, error: 'Not found' });
  if (!(await canManageListing(id, userId, { role: LISTING_ROLE_CALENDAR }))) {
    return res.status(403).json({ ok: false, error: 'Forbidden' });
  }

  const body = req.body as { url?: string; sync_now?: boolean };
  const url = (body.url ?? owner.rows[0].ical_import_url ?? '').trim();
  if (!url) return res.status(400).json({ ok: false, error: 'Import URL required' });

  await pool.query(`UPDATE stays.listings SET ical_import_url = $2, updated_at = NOW() WHERE id = $1`, [
    id,
    url,
  ]);

  if (body.sync_now === false) {
    return res.json({
      ok: true,
      data: await mapListingFromDbForManager(
        (await pool.query('SELECT * FROM stays.listings WHERE id = $1', [id])).rows[0],
        userId,
      ),
    });
  }

  try {
    const { syncListingIcalImport } = await import('../lib/icalSync.js');
    const result = await syncListingIcalImport(id);
    const updated = await pool.query('SELECT * FROM stays.listings WHERE id = $1', [id]);
    return res.json({
      ok: true,
      data: await mapListingFromDbForManager(updated.rows[0], userId),
      imported_nights: result.imported_nights,
    });
  } catch (e) {
    return res.status(400).json({
      ok: false,
      error: e instanceof Error ? e.message : 'iCal sync failed',
    });
  }
});

router.post('/:id/ical/sync', requireAuth, async (req, res) => {
  const id = Number(req.params.id);
  const userId = req.authUser!.id;
  const owner = await pool.query('SELECT host_id, ical_import_url FROM stays.listings WHERE id = $1', [
    id,
  ]);
  if (!owner.rows[0]) return res.status(404).json({ ok: false, error: 'Not found' });
  if (!(await canManageListing(id, userId, { role: LISTING_ROLE_CALENDAR }))) {
    return res.status(403).json({ ok: false, error: 'Forbidden' });
  }
  if (!owner.rows[0].ical_import_url) {
    return res.status(400).json({ ok: false, error: 'No import URL configured' });
  }

  try {
    const { syncListingIcalImport } = await import('../lib/icalSync.js');
    const result = await syncListingIcalImport(id);
    const updated = await pool.query('SELECT * FROM stays.listings WHERE id = $1', [id]);
    return res.json({
      ok: true,
      data: await mapListingFromDbForManager(updated.rows[0], userId),
      imported_nights: result.imported_nights,
    });
  } catch (e) {
    return res.status(400).json({
      ok: false,
      error: e instanceof Error ? e.message : 'iCal sync failed',
    });
  }
});

router.delete('/:id', requireAuth, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isFinite(id) || id <= 0) {
    return res.status(400).json({ ok: false, error: 'Invalid listing id' });
  }
  const owner = await pool.query('SELECT host_id, listing_status FROM stays.listings WHERE id = $1', [id]);
  if (!owner.rows[0]) return res.status(404).json({ ok: false, error: 'Not found' });
  // Owner only (listings.host_id). Calendar/messages cohosts cannot delete.
  if (!(await isListingOwner(id, req.authUser!.id))) {
    return res.status(403).json({ ok: false, error: 'Forbidden' });
  }
  const status = String(owner.rows[0].listing_status ?? '');
  if (status === 'deleted') {
    return res.status(400).json({ ok: false, error: 'Listing is deleted' });
  }

  const blocking = await pool.query(
    `SELECT 1 FROM stays.bookings
     WHERE listing_id = $1
       AND status IN ('confirmed', 'checked_in')
       AND (check_out > CURRENT_DATE OR status = 'checked_in')
     LIMIT 1`,
    [id],
  );
  if ((blocking.rowCount ?? 0) > 0) {
    return res.status(409).json({
      ok: false,
      error:
        'Listing has active or upcoming confirmed bookings. Cancel or manage those reservations first.',
      code: 'LISTING_HAS_ACTIVE_BOOKINGS',
    });
  }

  // Soft-delete: keep the row for booking/payout history; hide from search + host active list.
  await pool.query(
    `UPDATE stays.listings
     SET listing_status = 'deleted', is_active = false, updated_at = NOW()
     WHERE id = $1 AND COALESCE(listing_status, 'published') <> 'deleted'`,
    [id],
  );
  return res.json({ ok: true });
});

export default router;
