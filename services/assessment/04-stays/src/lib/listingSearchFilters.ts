import type { Request } from 'express';

export type ListingSearchSort = 'recommended' | 'price_asc' | 'price_desc' | 'newest';

export type ListingSearchBBox = {
  swLat: number;
  swLng: number;
  neLat: number;
  neLng: number;
};

export type ListingSearchQuery = {
  city: string;
  guests: number;
  checkIn: string | null;
  checkOut: string | null;
  minPrice: number | null;
  maxPrice: number | null;
  placeType: 'any' | 'room' | 'entire_home' | null;
  roomType: string | null;
  propertyType: string | null;
  bedroomsMin: number | null;
  bedsMin: number | null;
  bathsMin: number | null;
  instantBook: boolean | null;
  selfCheckIn: boolean | null;
  cancellationPolicy: string | null;
  allowsPets: boolean | null;
  superhost: boolean | null;
  guestFavorite: boolean | null;
  amenities: string[];
  accessibility: string[];
  hostLanguage: string | null;
  offeringType: string | null;
  userId: number | null;
  bbox: ListingSearchBBox | null;
  sort: ListingSearchSort;
  limit: number;
  offset: number;
  pinnedListingId: number | null;
};

function parseBBox(q: Record<string, unknown>): ListingSearchBBox | null {
  const swLat = Number(q.sw_lat);
  const swLng = Number(q.sw_lng);
  const neLat = Number(q.ne_lat);
  const neLng = Number(q.ne_lng);
  if ([swLat, swLng, neLat, neLng].some((n) => Number.isNaN(n))) return null;
  const south = Math.min(swLat, neLat);
  const north = Math.max(swLat, neLat);
  const west = Math.min(swLng, neLng);
  const east = Math.max(swLng, neLng);
  if (north - south < 0.0001 || east - west < 0.0001) return null;
  return { swLat: south, swLng: west, neLat: north, neLng: east };
}

function parseSort(raw: unknown): ListingSearchSort {
  if (raw === 'price_asc' || raw === 'price_desc' || raw === 'newest') return raw;
  return 'recommended';
}

export function parseListingSearchQuery(req: Pick<Request, 'query'>, userId: number | null = null): ListingSearchQuery {
  const q = req.query;
  const city = typeof q.city === 'string' ? q.city.trim() : typeof q.location === 'string' ? q.location.trim() : '';
  const guests = Number(q.guests || q.adults) || 1;
  const checkIn =
    typeof q.check_in === 'string'
      ? q.check_in
      : typeof q.checkin === 'string'
        ? q.checkin
        : null;
  const checkOut =
    typeof q.check_out === 'string'
      ? q.check_out
      : typeof q.checkout === 'string'
        ? q.checkout
        : null;

  const placeRaw = typeof q.place_type === 'string' ? q.place_type : '';
  const placeType =
    placeRaw === 'room' || placeRaw === 'entire_home' ? placeRaw : placeRaw === 'any' ? 'any' : null;

  const roomType =
    typeof q.room_type === 'string' && q.room_type
      ? q.room_type
      : placeType === 'entire_home'
        ? 'entire_place'
        : null;

  const amenitiesRaw = typeof q.amenities === 'string' ? q.amenities : '';
  const accessibilityRaw = typeof q.accessibility === 'string' ? q.accessibility : '';

  const offeringRaw =
    typeof q.offering_type === 'string'
      ? q.offering_type
      : typeof q.offering === 'string'
        ? q.offering
        : '';

  return {
    city,
    guests,
    checkIn,
    checkOut,
    minPrice: q.min_price ? Number(q.min_price) : null,
    maxPrice: q.max_price ? Number(q.max_price) : null,
    placeType: placeType as ListingSearchQuery['placeType'],
    roomType,
    propertyType: typeof q.property_type === 'string' ? q.property_type : null,
    bedroomsMin: q.bedrooms ? Number(q.bedrooms) : null,
    bedsMin: q.beds ? Number(q.beds) : null,
    bathsMin: q.baths ? Number(q.baths) : null,
    instantBook: q.instant_book === '1' || q.instant_book === 'true' ? true : null,
    selfCheckIn: q.self_check_in === '1' || q.self_check_in === 'true' ? true : null,
    cancellationPolicy:
      typeof q.cancellation_policy === 'string' && q.cancellation_policy.trim()
        ? q.cancellation_policy.trim()
        : null,
    allowsPets: q.allows_pets === '1' || q.allows_pets === 'true' ? true : null,
    superhost: q.superhost === '1' || q.superhost === 'true' ? true : null,
    guestFavorite: q.guest_favorite === '1' || q.guest_favorite === 'true' ? true : null,
    amenities: amenitiesRaw
      .split(',')
      .map((a) => a.trim())
      .filter(Boolean),
    accessibility: accessibilityRaw
      .split(',')
      .map((a) => a.trim())
      .filter(Boolean),
    hostLanguage: typeof q.host_language === 'string' && q.host_language ? q.host_language : null,
    offeringType: ['home', 'experience', 'service'].includes(offeringRaw) ? offeringRaw : null,
    userId,
    bbox: parseBBox(q as Record<string, unknown>),
    sort: parseSort(q.sort),
    limit: Math.min(Math.max(Number(q.limit) || 18, 1), 50),
    offset: Math.max(Number(q.offset) || 0, 0),
    pinnedListingId: q.pinned_listing_id ? Number(q.pinned_listing_id) : null,
  };
}

export function listingSearchOrderBy(sort: ListingSearchSort, pinnedListingId: number | null = null): string {
  const pin =
    pinnedListingId != null && !Number.isNaN(pinnedListingId)
      ? `CASE WHEN l.id = ${Math.trunc(pinnedListingId)} THEN 0 ELSE 1 END, `
      : '';
  switch (sort) {
    case 'price_asc':
      return `${pin}l.price_per_night ASC NULLS LAST, l.id ASC`;
    case 'price_desc':
      return `${pin}l.price_per_night DESC NULLS LAST, l.id ASC`;
    case 'newest':
      return `${pin}l.created_at DESC NULLS LAST, l.id DESC`;
    default:
      return `${pin}COALESCE(AVG(r.rating), 0) DESC, COUNT(r.id) DESC, l.created_at DESC`;
  }
}

export type FilterBuildResult = { where: string; params: unknown[]; nextIndex: number };

/** Shared WHERE builder — AND logic across categories. */
export function buildListingSearchWhere(
  query: ListingSearchQuery,
  opts?: { skipPrice?: boolean },
): FilterBuildResult {
  const params: unknown[] = [query.guests];
  let where = "l.listing_status = 'published' AND l.is_active = true AND l.max_guests >= $1";
  let i = 2;

  if (query.city) {
    where += ` AND (l.city ILIKE $${i} OR l.country ILIKE $${i})`;
    params.push(`%${query.city}%`);
    i++;
  }
  if (!opts?.skipPrice && query.minPrice != null && !Number.isNaN(query.minPrice)) {
    where += ` AND l.price_per_night >= $${i}`;
    params.push(query.minPrice);
    i++;
  }
  if (!opts?.skipPrice && query.maxPrice != null && !Number.isNaN(query.maxPrice)) {
    where += ` AND l.price_per_night <= $${i}`;
    params.push(query.maxPrice);
    i++;
  }

  if (query.placeType === 'room') {
    where += ` AND l.room_type IN ('private_room', 'shared_room')`;
  } else if (query.roomType) {
    where += ` AND l.room_type = $${i}`;
    params.push(query.roomType);
    i++;
  }

  if (query.propertyType) {
    where += ` AND l.property_type = $${i}`;
    params.push(query.propertyType);
    i++;
  }
  if (query.bedroomsMin != null && !Number.isNaN(query.bedroomsMin) && query.bedroomsMin > 0) {
    where += ` AND l.bedrooms >= $${i}`;
    params.push(query.bedroomsMin);
    i++;
  }
  if (query.bedsMin != null && !Number.isNaN(query.bedsMin) && query.bedsMin > 0) {
    where += ` AND l.beds >= $${i}`;
    params.push(query.bedsMin);
    i++;
  }
  if (query.bathsMin != null && !Number.isNaN(query.bathsMin) && query.bathsMin > 0) {
    where += ` AND l.baths >= $${i}`;
    params.push(query.bathsMin);
    i++;
  }
  if (query.instantBook) {
    where += ` AND l.instant_book = true`;
  }
  if (query.selfCheckIn) {
    where += ` AND l.amenities @> $${i}::jsonb`;
    params.push(JSON.stringify(['self_check_in']));
    i++;
  }
  if (query.cancellationPolicy) {
    where += ` AND COALESCE(l.cancellation_policy, 'moderate') = $${i}`;
    params.push(query.cancellationPolicy);
    i++;
  }
  if (query.allowsPets) {
    where += ` AND l.amenities @> $${i}::jsonb`;
    params.push(JSON.stringify(['pets_allowed']));
    i++;
  }
  if (query.amenities.length) {
    where += ` AND l.amenities @> $${i}::jsonb`;
    params.push(JSON.stringify(query.amenities));
    i++;
  }
  if (query.accessibility.length) {
    where += ` AND l.amenities @> $${i}::jsonb`;
    params.push(JSON.stringify(query.accessibility));
    i++;
  }
  if (query.hostLanguage) {
    where += ` AND l.amenities @> $${i}::jsonb`;
    params.push(JSON.stringify([`lang_${query.hostLanguage}`]));
    i++;
  }
  if (query.superhost) {
    where += ` AND (
      SELECT COALESCE(AVG(hr.rating), 0)
      FROM stays.reviews hr
      JOIN stays.listings hl ON hl.id = hr.listing_id
      WHERE hl.host_id = l.host_id AND hr.moderation_status = 'published'
    ) >= 4.8
    AND (
      SELECT COUNT(*)::int
      FROM stays.reviews hr
      JOIN stays.listings hl ON hl.id = hr.listing_id
      WHERE hl.host_id = l.host_id AND hr.moderation_status = 'published'
    ) >= 8`;
  }
  if (query.guestFavorite) {
    where += ` AND (
      SELECT COALESCE(AVG(hr.rating), 0)
      FROM stays.reviews hr
      WHERE hr.listing_id = l.id AND hr.moderation_status = 'published'
    ) >= 4.9
    AND (
      SELECT COUNT(*)::int FROM stays.reviews hr
      WHERE hr.listing_id = l.id AND hr.moderation_status = 'published'
    ) >= 10`;
  }
  if (query.offeringType) {
    where += ` AND COALESCE(l.offering_type, 'home') = $${i}`;
    params.push(query.offeringType);
    i++;
  }

  if (query.bbox) {
    where += ` AND l.latitude IS NOT NULL AND l.longitude IS NOT NULL`;
    where += ` AND l.latitude >= $${i} AND l.latitude <= $${i + 1}`;
    params.push(query.bbox.swLat, query.bbox.neLat);
    i += 2;
    where += ` AND l.longitude >= $${i} AND l.longitude <= $${i + 1}`;
    params.push(query.bbox.swLng, query.bbox.neLng);
    i += 2;
  }

  if (query.checkIn && query.checkOut) {
    where += ` AND NOT EXISTS (
      SELECT 1 FROM stays.bookings b
      WHERE b.listing_id = l.id AND b.status IN ('confirmed','checked_in','checked_out')
        AND b.check_in < $${i + 1}::date AND b.check_out > $${i}::date
    )`;
    params.push(query.checkIn, query.checkOut);
    i += 2;
    where += ` AND (l.available_from IS NULL OR l.available_from <= $${i}::date)`;
    params.push(query.checkIn);
    i++;
    where += ` AND NOT EXISTS (
      SELECT 1 FROM generate_series($${i}::date, ($${i + 1}::date - interval '1 day')::date, interval '1 day') AS gs(d)
      WHERE EXISTS (
        SELECT 1 FROM stays.listing_calendar_days lcd
        WHERE lcd.listing_id = l.id
          AND lcd.day = gs.d::date
          AND lcd.availability IN ('blocked_manual', 'blocked_ical')
      )
    )`;
    params.push(query.checkIn, query.checkOut);
    i += 2;
    where += ` AND NOT EXISTS (
      SELECT 1 FROM stays.booking_locks bl
      WHERE bl.listing_id = l.id AND bl.expires_at > NOW()
        AND bl.check_in < $${i + 1}::date AND bl.check_out > $${i}::date
        AND ($${i + 2}::int IS NULL OR bl.guest_id IS DISTINCT FROM $${i + 2}::int)
    )`;
    params.push(query.checkIn, query.checkOut, query.userId);
    i += 3;
  }

  return { where, params, nextIndex: i };
}
