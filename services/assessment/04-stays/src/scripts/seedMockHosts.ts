import { pool } from '../db.js';
import { photosForCity } from './seedListings.js';

export const DEMO_BOOKING_MARKER = '__demo_seed__';

type HostProfile = {
  email: string;
  username: string;
  full_name: string;
  avatar_url: string;
  member_since: string;
};

type HostListingSeed = {
  title: string;
  description: string;
  city: string;
  country: string;
  address: string;
  price_per_night: number;
  status: 'published' | 'draft';
  property_type?: string;
  room_type?: string;
};

const HOST_PROFILES: HostProfile[] = [
  {
    email: 'host@stays.demo',
    username: 'demo_host',
    full_name: 'محمد رضایی',
    avatar_url: 'https://i.pravatar.cc/150?u=arash-host',
    member_since: '2018-06-12T10:00:00Z',
  },
  {
    email: 'host.maryam@stays.demo',
    username: 'host_maryam',
    full_name: 'مریم کاظمی',
    avatar_url: 'https://i.pravatar.cc/150?u=maryam-host',
    member_since: '2020-03-08T10:00:00Z',
  },
  {
    email: 'host.reza@stays.demo',
    username: 'host_reza',
    full_name: 'رضا احمدی',
    avatar_url: 'https://i.pravatar.cc/150?u=reza-host',
    member_since: '2022-11-20T10:00:00Z',
  },
];

const EXTRA_GUESTS = [
  { email: 'guest.sara@stays.demo', username: 'guest_sara', full_name: 'سارا نوری' },
  { email: 'guest.ali@stays.demo', username: 'guest_ali', full_name: 'علی حسینی' },
];

const MARYAM_LISTINGS: HostListingSeed[] = [
  {
    title: 'Historic guesthouse in Jolfa, Isfahan',
    description: 'Steps from Vank Cathedral with a quiet courtyard. Perfect for culture lovers.',
    city: 'Isfahan',
    country: 'Iran',
    address: 'Jolfa, Isfahan',
    price_per_night: 68,
    status: 'published',
  },
  {
    title: 'Draft: Rooftop loft near Naqsh-e Jahan',
    description: 'Work in progress — panoramic square views and traditional breakfast.',
    city: 'Isfahan',
    country: 'Iran',
    address: 'Naqsh-e Jahan area',
    price_per_night: 95,
    status: 'draft',
  },
  {
    title: 'Garden villa by Zayandeh River',
    description: 'Spacious home with fruit trees and evening tea on the terrace.',
    city: 'Isfahan',
    country: 'Iran',
    address: 'Zayandeh River road',
    price_per_night: 120,
    status: 'published',
  },
];

const REZA_LISTINGS: HostListingSeed[] = [
  {
    title: 'Eram Garden cottage in Shiraz',
    description: 'A peaceful retreat among citrus trees, minutes from the historic garden.',
    city: 'Shiraz',
    country: 'Iran',
    address: 'Eram Garden area',
    price_per_night: 75,
    status: 'published',
  },
  {
    title: 'Draft: Coastal apartment in Bandar Abbas',
    description: 'Sea breeze balcony — finishing touches before publishing.',
    city: 'Bandar Abbas',
    country: 'Iran',
    address: 'Coast road',
    price_per_night: 55,
    status: 'draft',
  },
  {
    title: 'Persepolis day-trip base camp',
    description: 'Comfortable stay for archaeology explorers with early breakfast.',
    city: 'Shiraz',
    country: 'Iran',
    address: 'Hafez district',
    price_per_night: 62,
    status: 'published',
  },
];

function dateOffset(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

async function upsertGuest(hash: string, guest: (typeof EXTRA_GUESTS)[0]): Promise<number> {
  const res = await pool.query<{ id: number }>(
    `INSERT INTO stays.users (email, password_hash, full_name, username, is_host)
     VALUES ($1, $2, $3, $4, false)
     ON CONFLICT (email) DO UPDATE SET
       full_name = EXCLUDED.full_name,
       username = COALESCE(stays.users.username, EXCLUDED.username)
     RETURNING id`,
    [guest.email, hash, guest.full_name, guest.username],
  );
  return res.rows[0]!.id;
}

async function applyHostProfile(profile: HostProfile): Promise<number> {
  const res = await pool.query<{ id: number }>(
    `UPDATE stays.users SET
       full_name = $2,
       avatar_url = $3,
       created_at = $4::timestamptz,
       username = $5,
       is_host = true
     WHERE email = $1
     RETURNING id`,
    [profile.email, profile.full_name, profile.avatar_url, profile.member_since, profile.username],
  );
  if (!res.rows[0]) {
    throw new Error(`Host not found for mock seed: ${profile.email}`);
  }
  return res.rows[0].id;
}

async function ensureNamedListings(hostId: number, seeds: HostListingSeed[]): Promise<number[]> {
  const ids: number[] = [];
  for (const seed of seeds) {
    const existing = await pool.query<{ id: number }>(
      `SELECT id FROM stays.listings WHERE host_id = $1 AND title = $2 LIMIT 1`,
      [hostId, seed.title],
    );
    const photos = photosForCity(seed.city, hostId + seed.title.length);
    const isPublished = seed.status === 'published';

    if (existing.rows[0]) {
      await pool.query(
        `UPDATE stays.listings SET
           description = $2, city = $3, country = $4, address = $5,
           price_per_night = $6, photos = $7::jsonb,
           listing_status = $8, is_active = $9, updated_at = NOW()
         WHERE id = $1`,
        [
          existing.rows[0].id,
          seed.description,
          seed.city,
          seed.country,
          seed.address,
          seed.price_per_night,
          JSON.stringify(photos),
          seed.status,
          isPublished,
        ],
      );
      ids.push(existing.rows[0].id);
      continue;
    }

    const inserted = await pool.query<{ id: number }>(
      `INSERT INTO stays.listings (
        host_id, title, description, property_type, room_type, city, country, address,
        price_per_night, cleaning_fee, max_guests, bedrooms, beds, baths, amenities, photos,
        listing_status, is_active, instant_book
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,10,4,2,2,1,'["wifi","kitchen","ac"]'::jsonb,$10::jsonb,$11,$12,false)
      RETURNING id`,
      [
        hostId,
        seed.title,
        seed.description,
        seed.property_type ?? 'house',
        seed.room_type ?? 'entire_place',
        seed.city,
        seed.country,
        seed.address,
        seed.price_per_night,
        JSON.stringify(photos),
        seed.status,
        isPublished,
      ],
    );
    ids.push(inserted.rows[0]!.id);
  }
  return ids;
}

async function markDemoHostDrafts(hostId: number): Promise<void> {
  await pool.query(
    `UPDATE stays.listings SET listing_status = 'published', is_active = true
     WHERE host_id = $1 AND offering_type = 'home'`,
    [hostId],
  );
  await pool.query(
    `UPDATE stays.listings SET listing_status = 'draft', is_active = false
     WHERE id IN (
       SELECT id FROM stays.listings
       WHERE host_id = $1 AND offering_type = 'home' AND listing_status = 'published'
       ORDER BY id
       LIMIT 3 OFFSET 8
     )`,
    [hostId],
  );
}

async function insertStayBooking(
  s: {
    listing_id: number;
    guest_id: number;
    check_in: string;
    check_out: string;
    guests: number;
    status: string;
  },
  nightly: number,
): Promise<void> {
  const nights = Math.max(
    1,
    Math.round(
      (new Date(s.check_out).getTime() - new Date(s.check_in).getTime()) / (1000 * 60 * 60 * 24),
    ),
  );
  const total = nightly * nights + 10 + 15;
  await pool.query(
    `INSERT INTO stays.bookings (
      listing_id, guest_id, check_in, check_out, guests, nights,
      nightly_price, cleaning_fee, service_fee, total_price, status, message_to_host, booking_kind
    ) VALUES ($1,$2,$3,$4,$5,$6,$7,10,15,$8,$9,$10,'stay')`,
    [
      s.listing_id,
      s.guest_id,
      s.check_in,
      s.check_out,
      s.guests,
      nights,
      nightly,
      total,
      s.status,
      DEMO_BOOKING_MARKER,
    ],
  );
}

async function seedHostBookings(
  hostId: number,
  guestIds: { demo: number; sara: number; ali: number },
): Promise<void> {
  await pool.query(
    `DELETE FROM stays.reviews WHERE booking_id IN (
      SELECT id FROM stays.bookings WHERE message_to_host = ANY($1::text[])
    )`,
    [[DEMO_BOOKING_MARKER, '__review_seed__']],
  );
  await pool.query(`DELETE FROM stays.bookings WHERE message_to_host = ANY($1::text[])`, [
    [DEMO_BOOKING_MARKER, '__review_seed__'],
  ]);

  const listings = await pool.query<{
    id: number;
    price_per_night: number;
    offering_type: string;
  }>(
    `SELECT id, price_per_night, offering_type FROM stays.listings
     WHERE host_id = $1 AND listing_status = 'published' AND is_active = true
     ORDER BY id
     LIMIT 12`,
    [hostId],
  );
  if (!listings.rows.length) return;

  const stayRows = listings.rows.filter((l) => (l.offering_type ?? 'home') === 'home');
  const serviceRow = listings.rows.find((l) => l.offering_type === 'service');
  const experienceRow = listings.rows.find((l) => l.offering_type === 'experience');

  if (stayRows.length) {
    const staySeeds = [
      {
        listing_id: stayRows[0]!.id,
        guest_id: guestIds.sara,
        check_in: dateOffset(10),
        check_out: dateOffset(13),
        guests: 2,
        status: 'confirmed',
        nightly: stayRows[0]!.price_per_night,
      },
      {
        listing_id: stayRows[1]?.id ?? stayRows[0]!.id,
        guest_id: guestIds.ali,
        check_in: dateOffset(18),
        check_out: dateOffset(20),
        guests: 1,
        status: 'waiting_for_host_approval',
        nightly: stayRows[1]?.price_per_night ?? stayRows[0]!.price_per_night,
      },
      {
        listing_id: stayRows[2]?.id ?? stayRows[0]!.id,
        guest_id: guestIds.demo,
        check_in: dateOffset(25),
        check_out: dateOffset(28),
        guests: 3,
        status: 'declined_by_host',
        nightly: stayRows[2]?.price_per_night ?? stayRows[0]!.price_per_night,
      },
      {
        listing_id: stayRows[3]?.id ?? stayRows[0]!.id,
        guest_id: guestIds.sara,
        check_in: dateOffset(35),
        check_out: dateOffset(38),
        guests: 2,
        status: 'confirmed',
        nightly: stayRows[3]?.price_per_night ?? stayRows[0]!.price_per_night,
      },
      {
        listing_id: stayRows[4]?.id ?? stayRows[0]!.id,
        guest_id: guestIds.ali,
        check_in: dateOffset(5),
        check_out: dateOffset(7),
        guests: 2,
        status: 'waiting_for_host_approval',
        nightly: stayRows[4]?.price_per_night ?? stayRows[0]!.price_per_night,
      },
    ];
    for (const s of staySeeds) {
      await insertStayBooking(s, s.nightly);
    }
  }

  if (experienceRow) {
    const session = await pool.query<{ id: number }>(
      `SELECT id FROM stays.listing_sessions WHERE listing_id = $1 ORDER BY starts_at LIMIT 1`,
      [experienceRow.id],
    );
    const sessionId = session.rows[0]?.id;
    const price = experienceRow.price_per_night;
    const total = price * 2 + Math.round(price * 0.12);
    await pool.query(
      `INSERT INTO stays.bookings (
        listing_id, guest_id, check_in, check_out, guests, nights,
        nightly_price, cleaning_fee, service_fee, total_price, status, message_to_host,
        booking_kind, session_id, qr_token
      ) VALUES ($1,$2,$3,$4,2,1,$5,0,$6,$7,'confirmed',$8,'experience',$9,$10)`,
      [
        experienceRow.id,
        guestIds.demo,
        dateOffset(2),
        dateOffset(3),
        price,
        Math.round(price * 0.12),
        total,
        DEMO_BOOKING_MARKER,
        sessionId ?? null,
        sessionId ? `demo-qr-${experienceRow.id}` : null,
      ],
    );
  }

  if (serviceRow) {
    const session = await pool.query<{ id: number }>(
      `SELECT id FROM stays.listing_sessions WHERE listing_id = $1 ORDER BY starts_at LIMIT 1`,
      [serviceRow.id],
    );
    const sessionId = session.rows[0]?.id;
    const price = 80;
    const total = price + Math.round(price * 0.12);
    await pool.query(
      `INSERT INTO stays.bookings (
        listing_id, guest_id, check_in, check_out, guests, nights,
        nightly_price, cleaning_fee, service_fee, total_price, status, message_to_host,
        booking_kind, session_id, service_address, service_type
      ) VALUES ($1,$2,$3,$4,1,1,$5,0,$6,$7,'waiting_for_host_approval',$8,'service',$9,$10,$11)`,
      [
        serviceRow.id,
        guestIds.sara,
        dateOffset(4),
        dateOffset(5),
        price,
        Math.round(price * 0.12),
        total,
        DEMO_BOOKING_MARKER,
        sessionId ?? null,
        'Vanak, Tehran',
        '1br',
      ],
    );
  }

  console.log(`[stays] seeded demo host bookings for host #${hostId}`);
}

async function seedHostReviews(hostId: number, guestIds: { demo: number; sara: number; ali: number }): Promise<void> {
  const confirmed = await pool.query<{ id: number; listing_id: number; guest_id: number }>(
    `SELECT b.id, b.listing_id, b.guest_id FROM stays.bookings b
     JOIN stays.listings l ON l.id = b.listing_id
     WHERE l.host_id = $1 AND b.status = 'confirmed' AND b.message_to_host = $2
     ORDER BY b.id LIMIT 6`,
    [hostId, DEMO_BOOKING_MARKER],
  );

  const comments = [
    { rating: 5, comment: 'Wonderful host — spotless place and great tips for the city.' },
    { rating: 4, comment: 'Lovely stay. Quiet neighborhood and easy check-in.' },
    { rating: 5, comment: 'Exceeded expectations. Would book again.' },
    { rating: 4, comment: 'Comfortable and well located.' },
  ];

  let i = 0;
  for (const b of confirmed.rows) {
    const c = comments[i % comments.length]!;
    await pool.query(
      `INSERT INTO stays.reviews (listing_id, booking_id, reviewer_id, rating, rating_host, comment)
       VALUES ($1,$2,$3,$4,$4,$5)
       ON CONFLICT (booking_id) DO UPDATE SET
         rating = EXCLUDED.rating,
         rating_host = EXCLUDED.rating_host,
         comment = EXCLUDED.comment`,
      [b.listing_id, b.id, b.guest_id, c.rating, c.comment],
    );
    i++;
  }

  const maryamId = await pool.query<{ id: number }>(
    `SELECT id FROM stays.users WHERE email = 'host.maryam@stays.demo'`,
  );
  if (maryamId.rows[0]) {
    const mListings = await pool.query<{ id: number }>(
      `SELECT id FROM stays.listings WHERE host_id = $1 AND listing_status = 'published' LIMIT 2`,
      [maryamId.rows[0].id],
    );
    for (const [idx, l] of mListings.rows.entries()) {
      const existing = await pool.query<{ id: number }>(
        `SELECT id FROM stays.bookings
         WHERE listing_id = $1 AND message_to_host = '__review_seed__' LIMIT 1`,
        [l.id],
      );
      let bookingId = existing.rows[0]?.id;
      if (!bookingId) {
        const fakeBooking = await pool.query<{ id: number }>(
          `INSERT INTO stays.bookings (
            listing_id, guest_id, check_in, check_out, guests, nights,
            nightly_price, cleaning_fee, service_fee, total_price, status, message_to_host
          ) VALUES ($1,$2,$3,$4,2,2,70,5,10,155,'completed','__review_seed__')
          RETURNING id`,
          [l.id, guestIds.demo, dateOffset(-30 - idx * 5), dateOffset(-28 - idx * 5)],
        );
        bookingId = fakeBooking.rows[0]?.id;
      }
      if (bookingId) {
        await pool.query(
          `INSERT INTO stays.reviews (listing_id, booking_id, reviewer_id, rating, rating_host, comment)
           VALUES ($1,$2,$3,5,5,$4)
           ON CONFLICT (booking_id) DO NOTHING`,
          [l.id, bookingId, guestIds.ali, 'Maryam was an amazing host — beautiful Isfahan home.'],
        );
      }
    }
  }
}

export async function ensureMockHostData(passwordHash: string, demoGuestId: number): Promise<void> {
  const hostIds = new Map<string, number>();
  for (const profile of HOST_PROFILES) {
    const id = await applyHostProfile(profile);
    hostIds.set(profile.email, id);
  }

  const saraId = await upsertGuest(passwordHash, EXTRA_GUESTS[0]!);
  const aliId = await upsertGuest(passwordHash, EXTRA_GUESTS[1]!);

  const maryamId = hostIds.get('host.maryam@stays.demo');
  const rezaId = hostIds.get('host.reza@stays.demo');
  const demoHostId = hostIds.get('host@stays.demo');

  if (maryamId) await ensureNamedListings(maryamId, MARYAM_LISTINGS);
  if (rezaId) await ensureNamedListings(rezaId, REZA_LISTINGS);
  if (demoHostId) {
    await markDemoHostDrafts(demoHostId);
    await seedHostBookings(demoHostId, { demo: demoGuestId, sara: saraId, ali: aliId });
    await seedHostReviews(demoHostId, { demo: demoGuestId, sara: saraId, ali: aliId });
  }

  console.log('[stays] mock host profiles, listings, and reservations ready');
}
