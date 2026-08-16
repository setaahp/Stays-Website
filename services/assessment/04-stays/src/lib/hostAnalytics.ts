/**
 * Host dashboard analytics — earnings, occupancy, conversion funnel, CSV export.
 */

import { pool } from '../db.js';

const HOST_FEE_RATE = 0.12;

export type AnalyticsPeriod = '7d' | '30d' | 'ytd' | 'custom';

export type HostAnalytics = {
  period: { from: string; to: string; preset: AnalyticsPeriod };
  stats: {
    gross_earnings: number;
    net_earnings: number;
    fees: number;
    occupancy_rate: number;
    avg_nightly_rate: number;
    response_rate: number;
    booking_count: number;
  };
  earnings_series: Array<{ date: string; label: string; gross: number; net: number }>;
  booking_sources: Array<{ source: string; count: number; revenue: number }>;
  funnel: {
    views: number;
    wishlist_adds: number;
    booking_requests: number;
    confirmed: number;
    dropoff: {
      views_to_wishlist: number | null;
      wishlist_to_request: number | null;
      request_to_confirmed: number | null;
    };
  };
  listings: Array<{
    id: number;
    title: string;
    views: number;
    bookings: number;
    revenue: number;
    rating: number;
    review_count: number;
  }>;
};

const PAID_STATUSES = [
  'confirmed',
  'paid',
  'checked_in',
  'in_stay',
  'checked_out',
  'completed',
];

const REQUEST_STATUSES = [
  'pending',
  'pending_approval',
  'waiting_for_host_approval',
  'request_submitted',
  'waiting_for_payment',
  'confirmed',
  'paid',
  'checked_in',
  'in_stay',
  'checked_out',
  'completed',
  'declined_by_host',
  'rejected',
  'expired_approval',
  'cancelled_by_guest',
  'cancelled_by_host',
  'cancelled',
];

function isoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function resolvePeriod(
  preset: AnalyticsPeriod,
  customFrom?: string,
  customTo?: string,
): { from: string; to: string; preset: AnalyticsPeriod } {
  const to = new Date();
  to.setHours(23, 59, 59, 999);
  const from = new Date(to);

  if (preset === 'custom' && customFrom && customTo) {
    const f = String(customFrom).slice(0, 10);
    const t = String(customTo).slice(0, 10);
    if (f <= t) return { from: f, to: t, preset: 'custom' };
  }

  if (preset === '7d') {
    from.setDate(from.getDate() - 6);
  } else if (preset === 'ytd') {
    from.setMonth(0, 1);
  } else {
    // 30d default
    from.setDate(from.getDate() - 29);
    preset = preset === '30d' ? '30d' : '30d';
  }
  from.setHours(0, 0, 0, 0);
  return { from: isoDate(from), to: isoDate(to), preset };
}

export function normalizeBookingSource(raw: unknown): 'search' | 'wishlist' | 'direct' {
  const s = String(raw || 'direct').toLowerCase().trim();
  if (s === 'search' || s === 'wishlist' || s === 'direct') return s;
  if (s === 'wish' || s === 'saved') return 'wishlist';
  if (s === 'link' || s === 'share' || s === 'referral') return 'direct';
  return 'direct';
}

export async function recordListingView(input: {
  listingId: number;
  viewerId?: number | null;
  source?: string;
}): Promise<void> {
  const source = normalizeBookingSource(input.source);
  // Skip host viewing own listing
  if (input.viewerId) {
    const own = await pool.query(
      `SELECT 1 FROM stays.listings WHERE id = $1 AND host_id = $2`,
      [input.listingId, input.viewerId],
    );
    if ((own.rowCount ?? 0) > 0) return;
  }

  // Dedupe same viewer within 30 minutes
  if (input.viewerId) {
    const recent = await pool.query(
      `SELECT 1 FROM stays.listing_views
       WHERE listing_id = $1 AND viewer_id = $2
         AND created_at > NOW() - INTERVAL '30 minutes'
       LIMIT 1`,
      [input.listingId, input.viewerId],
    );
    if ((recent.rowCount ?? 0) > 0) return;
  }

  await pool.query(
    `INSERT INTO stays.listing_views (listing_id, viewer_id, source) VALUES ($1, $2, $3)`,
    [input.listingId, input.viewerId ?? null, source],
  );
  await pool.query(
    `UPDATE stays.listings SET view_count = COALESCE(view_count, 0) + 1 WHERE id = $1`,
    [input.listingId],
  );
}

function daysInclusive(from: string, to: string): number {
  const a = new Date(`${from}T00:00:00Z`).getTime();
  const b = new Date(`${to}T00:00:00Z`).getTime();
  return Math.max(1, Math.round((b - a) / 86400000) + 1);
}

function dropoffPct(from: number, to: number): number | null {
  if (from <= 0) return null;
  // Clamp: growth (to > from) can exceed −100% and look invalid in the UI.
  const raw = ((from - to) / from) * 100;
  const clamped = Math.max(-100, Math.min(100, raw));
  return Math.round(clamped * 10) / 10;
}

export async function getHostAnalytics(
  hostId: number,
  period: { from: string; to: string; preset: AnalyticsPeriod },
): Promise<HostAnalytics> {
  const { from, to, preset } = period;
  const fromTs = `${from}T00:00:00.000Z`;
  const toTs = `${to}T23:59:59.999Z`;

  const listingIdsRow = await pool.query<{ id: number }>(
    `SELECT id FROM stays.listings
     WHERE host_id = $1 AND listing_status <> 'deleted'`,
    [hostId],
  );
  const listingIds = listingIdsRow.rows.map((r) => Number(r.id));
  if (listingIds.length === 0) {
    return emptyAnalytics(period);
  }

  // Paid earnings in period (by succeeded payment captured_at, fallback created_at)
  const earnings = await pool.query<{
    gross: string;
    nights: string;
    bookings: string;
    avg_nightly: string;
  }>(
    `SELECT
       COALESCE(SUM(b.total_price), 0)::bigint AS gross,
       COALESCE(SUM(b.nights), 0)::bigint AS nights,
       COUNT(*)::int AS bookings,
       COALESCE(
         CASE WHEN SUM(b.nights) > 0
           THEN ROUND(SUM(b.total_price)::numeric / SUM(b.nights))
           ELSE AVG(b.nightly_price)
         END, 0
       )::int AS avg_nightly
     FROM stays.bookings b
     JOIN stays.listings l ON l.id = b.listing_id
     WHERE l.host_id = $1
       AND b.status = ANY($4::text[])
       AND COALESCE(
         (SELECT MIN(p.captured_at) FROM stays.payments p
          WHERE p.booking_id = b.id AND p.status = 'succeeded'),
         b.created_at
       ) >= $2::timestamptz
       AND COALESCE(
         (SELECT MIN(p.captured_at) FROM stays.payments p
          WHERE p.booking_id = b.id AND p.status = 'succeeded'),
         b.created_at
       ) <= $3::timestamptz
       AND b.amends_booking_id IS NULL`,
    [hostId, fromTs, toTs, PAID_STATUSES],
  );
  const gross = Number(earnings.rows[0]?.gross ?? 0);
  const fees = Math.round(gross * HOST_FEE_RATE);
  const net = gross - fees;
  const avgNightly = Number(earnings.rows[0]?.avg_nightly ?? 0);
  const bookingCount = Number(earnings.rows[0]?.bookings ?? 0);

  // Occupancy: booked nights overlapping period / (listings * days)
  const occ = await pool.query<{ occupied: string }>(
    `SELECT COALESCE(SUM(
       GREATEST(0,
         (LEAST(b.check_out::date, $3::date) - GREATEST(b.check_in::date, $2::date))
       )
     ), 0)::bigint AS occupied
     FROM stays.bookings b
     JOIN stays.listings l ON l.id = b.listing_id
     WHERE l.host_id = $1
       AND b.status = ANY($4::text[])
       AND b.check_in < $3::date AND b.check_out > $2::date
       AND b.amends_booking_id IS NULL`,
    [hostId, from, to, PAID_STATUSES],
  );
  const occupiedNights = Number(occ.rows[0]?.occupied ?? 0);
  const activeListings = await pool.query<{ n: string }>(
    `SELECT COUNT(*)::int AS n FROM stays.listings
     WHERE host_id = $1 AND listing_status = 'published' AND is_active = true`,
    [hostId],
  );
  const listingCount = Math.max(1, Number(activeListings.rows[0]?.n ?? 1));
  const capacity = listingCount * daysInclusive(from, to);
  const occupancyRate = Math.min(100, Math.round((occupiedNights / capacity) * 1000) / 10);

  // Response rate: answered among request-to-book bookings in period (booking status FSM only)
  const resp = await pool.query<{ total: string; answered: string }>(
    `SELECT
       COUNT(*)::int AS total,
       COUNT(*) FILTER (
         WHERE b.status IN (
           'declined_by_host', 'expired_approval', 'waiting_for_payment', 'confirmed',
           'checked_in', 'checked_out', 'completed',
           'cancelled_by_guest', 'cancelled_by_host'
         )
       )::int AS answered
     FROM stays.bookings b
     JOIN stays.listings l ON l.id = b.listing_id
     WHERE l.host_id = $1
       AND b.amends_booking_id IS NULL
       AND COALESCE(b.booking_mode, 'request_to_book') <> 'instant_book'
       AND b.created_at >= $2::timestamptz AND b.created_at <= $3::timestamptz
       AND b.status IN (
         'waiting_for_host_approval', 'request_submitted',
         'declined_by_host', 'expired_approval', 'waiting_for_payment', 'confirmed',
         'checked_in', 'checked_out', 'completed',
         'cancelled_by_guest', 'cancelled_by_host'
       )`,
    [hostId, fromTs, toTs],
  );
  const respTotal = Number(resp.rows[0]?.total ?? 0);
  const respAnswered = Number(resp.rows[0]?.answered ?? 0);
  const responseRate =
    respTotal > 0 ? Math.round((respAnswered / respTotal) * 1000) / 10 : 100;

  // Earnings series — daily for ≤45d, else monthly
  const spanDays = daysInclusive(from, to);
  const series =
    spanDays <= 45
      ? await dailyEarningsSeries(hostId, from, to)
      : await monthlyEarningsSeries(hostId, from, to);

  // Booking sources
  const sources = await pool.query<{ source: string; count: string; revenue: string }>(
    `SELECT COALESCE(NULLIF(b.booking_source, ''), 'direct') AS source,
            COUNT(*)::int AS count,
            COALESCE(SUM(b.total_price), 0)::bigint AS revenue
     FROM stays.bookings b
     JOIN stays.listings l ON l.id = b.listing_id
     WHERE l.host_id = $1
       AND b.amends_booking_id IS NULL
       AND b.created_at >= $2::timestamptz AND b.created_at <= $3::timestamptz
     GROUP BY 1
     ORDER BY count DESC`,
    [hostId, fromTs, toTs],
  );
  const bookingSources = (['search', 'wishlist', 'direct'] as const).map((src) => {
    const row = sources.rows.find((r) => normalizeBookingSource(r.source) === src);
    return {
      source: src,
      count: Number(row?.count ?? 0),
      revenue: Number(row?.revenue ?? 0),
    };
  });

  // Funnel
  const viewsRow = await pool.query<{ n: string }>(
    `SELECT COUNT(*)::int AS n
     FROM stays.listing_views v
     JOIN stays.listings l ON l.id = v.listing_id
     WHERE l.host_id = $1
       AND v.created_at >= $2::timestamptz AND v.created_at <= $3::timestamptz`,
    [hostId, fromTs, toTs],
  );
  const views = Number(viewsRow.rows[0]?.n ?? 0);

  const wishRow = await pool.query<{ n: string }>(
    `SELECT COUNT(*)::int AS n FROM (
       SELECT DISTINCT wc.user_id, wci.listing_id
       FROM stays.wishlist_collection_items wci
       JOIN stays.wishlist_collections wc ON wc.id = wci.collection_id
       JOIN stays.listings l ON l.id = wci.listing_id
       WHERE l.host_id = $1
         AND wci.created_at >= $2::timestamptz AND wci.created_at <= $3::timestamptz
     ) t`,
    [hostId, fromTs, toTs],
  );
  const wishlistAdds = Number(wishRow.rows[0]?.n ?? 0);

  const reqRow = await pool.query<{ n: string }>(
    `SELECT COUNT(*)::int AS n
     FROM stays.bookings b
     JOIN stays.listings l ON l.id = b.listing_id
     WHERE l.host_id = $1
       AND b.amends_booking_id IS NULL
       AND b.created_at >= $2::timestamptz AND b.created_at <= $3::timestamptz
       AND b.status = ANY($4::text[])`,
    [hostId, fromTs, toTs, REQUEST_STATUSES],
  );
  const bookingRequests = Number(reqRow.rows[0]?.n ?? 0);

  const confRow = await pool.query<{ n: string }>(
    `SELECT COUNT(*)::int AS n
     FROM stays.bookings b
     JOIN stays.listings l ON l.id = b.listing_id
     WHERE l.host_id = $1
       AND b.amends_booking_id IS NULL
       AND b.status = ANY($4::text[])
       AND COALESCE(
         (SELECT MIN(p.captured_at) FROM stays.payments p
          WHERE p.booking_id = b.id AND p.status = 'succeeded'),
         b.created_at
       ) >= $2::timestamptz
       AND COALESCE(
         (SELECT MIN(p.captured_at) FROM stays.payments p
          WHERE p.booking_id = b.id AND p.status = 'succeeded'),
         b.created_at
       ) <= $3::timestamptz`,
    [hostId, fromTs, toTs, PAID_STATUSES],
  );
  const confirmed = Number(confRow.rows[0]?.n ?? 0);

  // Listings comparison
  const listingsCmp = await pool.query<{
    id: number;
    title: string;
    views: string;
    bookings: string;
    revenue: string;
    rating: string;
    review_count: string;
  }>(
    `SELECT l.id, l.title,
       (
         SELECT COUNT(*)::int FROM stays.listing_views v
         WHERE v.listing_id = l.id
           AND v.created_at >= $2::timestamptz AND v.created_at <= $3::timestamptz
       ) AS views,
       (
         SELECT COUNT(*)::int FROM stays.bookings b
         WHERE b.listing_id = l.id AND b.amends_booking_id IS NULL
           AND b.created_at >= $2::timestamptz AND b.created_at <= $3::timestamptz
           AND b.status = ANY($4::text[])
       ) AS bookings,
       (
         SELECT COALESCE(SUM(b.total_price), 0)::bigint FROM stays.bookings b
         WHERE b.listing_id = l.id AND b.amends_booking_id IS NULL
           AND b.status = ANY($5::text[])
           AND COALESCE(
             (SELECT MIN(p.captured_at) FROM stays.payments p
              WHERE p.booking_id = b.id AND p.status = 'succeeded'),
             b.created_at
           ) >= $2::timestamptz
           AND COALESCE(
             (SELECT MIN(p.captured_at) FROM stays.payments p
              WHERE p.booking_id = b.id AND p.status = 'succeeded'),
             b.created_at
           ) <= $3::timestamptz
       ) AS revenue,
       COALESCE(l.avg_rating, 0) AS rating,
       COALESCE(l.review_count, 0) AS review_count
     FROM stays.listings l
     WHERE l.host_id = $1 AND l.listing_status <> 'deleted'
     ORDER BY revenue DESC, views DESC`,
    [hostId, fromTs, toTs, REQUEST_STATUSES, PAID_STATUSES],
  );

  return {
    period: { from, to, preset },
    stats: {
      gross_earnings: gross,
      net_earnings: net,
      fees,
      occupancy_rate: occupancyRate,
      avg_nightly_rate: avgNightly,
      response_rate: responseRate,
      booking_count: bookingCount,
    },
    earnings_series: series,
    booking_sources: bookingSources,
    funnel: {
      views,
      wishlist_adds: wishlistAdds,
      booking_requests: bookingRequests,
      confirmed,
      dropoff: {
        views_to_wishlist: dropoffPct(views, wishlistAdds),
        wishlist_to_request: dropoffPct(wishlistAdds, bookingRequests),
        request_to_confirmed: dropoffPct(bookingRequests, confirmed),
      },
    },
    listings: listingsCmp.rows.map((r) => ({
      id: Number(r.id),
      title: String(r.title),
      views: Number(r.views),
      bookings: Number(r.bookings),
      revenue: Number(r.revenue),
      rating: Number(r.rating),
      review_count: Number(r.review_count),
    })),
  };
}

function emptyAnalytics(period: {
  from: string;
  to: string;
  preset: AnalyticsPeriod;
}): HostAnalytics {
  return {
    period,
    stats: {
      gross_earnings: 0,
      net_earnings: 0,
      fees: 0,
      occupancy_rate: 0,
      avg_nightly_rate: 0,
      response_rate: 100,
      booking_count: 0,
    },
    earnings_series: [],
    booking_sources: [
      { source: 'search', count: 0, revenue: 0 },
      { source: 'wishlist', count: 0, revenue: 0 },
      { source: 'direct', count: 0, revenue: 0 },
    ],
    funnel: {
      views: 0,
      wishlist_adds: 0,
      booking_requests: 0,
      confirmed: 0,
      dropoff: {
        views_to_wishlist: null,
        wishlist_to_request: null,
        request_to_confirmed: null,
      },
    },
    listings: [],
  };
}

async function dailyEarningsSeries(hostId: number, from: string, to: string) {
  const rows = await pool.query<{ day: string; gross: string }>(
    `SELECT COALESCE(
              (SELECT MIN(p.captured_at) FROM stays.payments p
               WHERE p.booking_id = b.id AND p.status = 'succeeded'),
              b.created_at
            )::date::text AS day,
            COALESCE(SUM(b.total_price), 0)::bigint AS gross
     FROM stays.bookings b
     JOIN stays.listings l ON l.id = b.listing_id
     WHERE l.host_id = $1
       AND b.status = ANY($4::text[])
       AND b.amends_booking_id IS NULL
       AND COALESCE(
         (SELECT MIN(p.captured_at) FROM stays.payments p
          WHERE p.booking_id = b.id AND p.status = 'succeeded'),
         b.created_at
       ) >= $2::date
       AND COALESCE(
         (SELECT MIN(p.captured_at) FROM stays.payments p
          WHERE p.booking_id = b.id AND p.status = 'succeeded'),
         b.created_at
       ) < ($3::date + INTERVAL '1 day')
     GROUP BY 1
     ORDER BY 1`,
    [hostId, from, to, PAID_STATUSES],
  );
  const map = new Map(rows.rows.map((r) => [String(r.day).slice(0, 10), Number(r.gross)]));
  const out: Array<{ date: string; label: string; gross: number; net: number }> = [];
  const cur = new Date(`${from}T12:00:00Z`);
  const end = new Date(`${to}T12:00:00Z`);
  while (cur <= end) {
    const key = isoDate(cur);
    const gross = map.get(key) ?? 0;
    out.push({
      date: key,
      label: key.slice(5),
      gross,
      net: Math.round(gross * (1 - HOST_FEE_RATE)),
    });
    cur.setUTCDate(cur.getUTCDate() + 1);
  }
  return out;
}

async function monthlyEarningsSeries(hostId: number, from: string, to: string) {
  const rows = await pool.query<{ month: string; gross: string }>(
    `SELECT to_char(
              COALESCE(
                (SELECT MIN(p.captured_at) FROM stays.payments p
                 WHERE p.booking_id = b.id AND p.status = 'succeeded'),
                b.created_at
              ),
              'YYYY-MM'
            ) AS month,
            COALESCE(SUM(b.total_price), 0)::bigint AS gross
     FROM stays.bookings b
     JOIN stays.listings l ON l.id = b.listing_id
     WHERE l.host_id = $1
       AND b.status = ANY($4::text[])
       AND b.amends_booking_id IS NULL
       AND COALESCE(
         (SELECT MIN(p.captured_at) FROM stays.payments p
          WHERE p.booking_id = b.id AND p.status = 'succeeded'),
         b.created_at
       ) >= $2::date
       AND COALESCE(
         (SELECT MIN(p.captured_at) FROM stays.payments p
          WHERE p.booking_id = b.id AND p.status = 'succeeded'),
         b.created_at
       ) < ($3::date + INTERVAL '1 day')
     GROUP BY 1
     ORDER BY 1`,
    [hostId, from, to, PAID_STATUSES],
  );
  return rows.rows.map((r) => {
    const gross = Number(r.gross);
    return {
      date: String(r.month),
      label: String(r.month),
      gross,
      net: Math.round(gross * (1 - HOST_FEE_RATE)),
    };
  });
}

export async function getHostTransactionsCsv(
  hostId: number,
  from: string,
  to: string,
): Promise<string> {
  const fromTs = `${from}T00:00:00.000Z`;
  const toTs = `${to}T23:59:59.999Z`;
  const rows = await pool.query<{
    id: number;
    paid_at: string | null;
    created_at: string;
    check_in: string;
    check_out: string;
    listing_title: string;
    guest_name: string;
    nights: number;
    total_price: number;
    status: string;
    booking_source: string;
  }>(
    `SELECT b.id,
            (SELECT MIN(p.captured_at) FROM stays.payments p
             WHERE p.booking_id = b.id AND p.status = 'succeeded') AS paid_at,
            b.created_at, b.check_in, b.check_out,
            l.title AS listing_title, g.full_name AS guest_name,
            b.nights, b.total_price, b.status,
            COALESCE(b.booking_source, 'direct') AS booking_source
     FROM stays.bookings b
     JOIN stays.listings l ON l.id = b.listing_id
     JOIN stays.users g ON g.id = b.guest_id
     WHERE l.host_id = $1
       AND b.amends_booking_id IS NULL
       AND b.status = ANY($4::text[])
       AND COALESCE(
         (SELECT MIN(p.captured_at) FROM stays.payments p
          WHERE p.booking_id = b.id AND p.status = 'succeeded'),
         b.created_at
       ) >= $2::timestamptz
       AND COALESCE(
         (SELECT MIN(p.captured_at) FROM stays.payments p
          WHERE p.booking_id = b.id AND p.status = 'succeeded'),
         b.created_at
       ) <= $3::timestamptz
     ORDER BY COALESCE(
       (SELECT MIN(p.captured_at) FROM stays.payments p
        WHERE p.booking_id = b.id AND p.status = 'succeeded'),
       b.created_at
     ) DESC`,
    [hostId, fromTs, toTs, PAID_STATUSES],
  );

  const header = [
    'booking_id',
    'paid_at',
    'check_in',
    'check_out',
    'nights',
    'listing',
    'guest',
    'gross',
    'platform_fee',
    'net',
    'status',
    'source',
  ];
  const lines = [header.join(',')];
  for (const r of rows.rows) {
    const gross = Number(r.total_price);
    const fee = Math.round(gross * HOST_FEE_RATE);
    const net = gross - fee;
    const paid = (r.paid_at || r.created_at || '').toString().slice(0, 19);
    lines.push(
      [
        r.id,
        csvEscape(paid),
        String(r.check_in).slice(0, 10),
        String(r.check_out).slice(0, 10),
        r.nights,
        csvEscape(r.listing_title),
        csvEscape(r.guest_name),
        gross,
        fee,
        net,
        csvEscape(r.status),
        csvEscape(r.booking_source),
      ].join(','),
    );
  }
  return lines.join('\n') + '\n';
}

function csvEscape(v: unknown): string {
  const s = String(v ?? '');
  if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}
