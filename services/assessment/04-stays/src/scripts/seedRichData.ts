import { pool } from '../db.js';
import { ensureMinPhotos, photosForCity } from './seedListings.js';

const REVIEW_MARKER = '__review_seed__';

const USER_AVATARS: Record<string, string> = {
  'guest@stays.demo': 'https://i.pravatar.cc/150?u=stays-demo-guest',
  'guest.sara@stays.demo': 'https://i.pravatar.cc/150?u=stays-sara',
  'guest.ali@stays.demo': 'https://i.pravatar.cc/150?u=stays-ali',
  'host@stays.demo': 'https://i.pravatar.cc/150?u=arash-host',
  'host.maryam@stays.demo': 'https://i.pravatar.cc/150?u=maryam-host',
  'host.reza@stays.demo': 'https://i.pravatar.cc/150?u=reza-host',
};

const REVIEW_COMMENTS: Array<{ rating: number; comment: string; reply?: string }> = [
  {
    rating: 5,
    comment: 'خانه‌ای تمیز و میزبانی مهربان. حس آرامش واقعی داشت؛ حتماً دوباره می‌آیم.',
    reply: 'ممنون از لطفتان؛ همیشه مهمان ما هستید.',
  },
  { rating: 5, comment: 'موقعیت عالی و ورود خیلی آسان بود. عکس‌ها دقیقاً همان واقعیت بودند.' },
  { rating: 4, comment: 'اقامت راحت بود و میزبان راهنمایی‌های خوبی دربارهٔ محله داد.' },
  { rating: 5, comment: 'فراتر از انتظار؛ ساکت، تمیز و با امکانات کامل.' },
  { rating: 4, comment: 'فضای دنجی بود. آشپزخانه کوچک است اما هرچه لازم داشتیم مهیا بود.' },
  { rating: 5, comment: 'تجربهٔ فوق‌العاده؛ راهنما خیلی گرم بود و منظره‌ها تماشایی.' },
  { rating: 4, comment: 'پیاده‌روی دلپذیری بود با سرعت آرام. توقف چای هم خیلی قشنگ بود.' },
  { rating: 5, comment: 'خدمت حرفه‌ای، سر وقت آمدند و خانه را درخشان تحویل دادند.' },
  { rating: 4, comment: 'ارزش خوبی داشت و زمان‌بندی منعطف بود. پیشنهاد می‌کنم.' },
  { rating: 5, comment: 'ترکیب اصالت و راحتی مدرن؛ حیاط خانه را خیلی دوست داشتم.' },
];

function dateOffset(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

async function ensureUserAvatars(): Promise<void> {
  for (const [email, url] of Object.entries(USER_AVATARS)) {
    await pool.query(`UPDATE stays.users SET avatar_url = $2 WHERE email = $1`, [email, url]);
  }
}

async function ensureListingPhotos(): Promise<void> {
  const rows = await pool.query<{ id: number; city: string; photos: unknown }>(
    `SELECT id, city, photos FROM stays.listings WHERE listing_status = 'published'`,
  );
  for (const row of rows.rows) {
    const existing = Array.isArray(row.photos) ? (row.photos as string[]) : [];
    const photos = ensureMinPhotos(existing, row.city);
    if (photos.length === existing.length && existing.length >= 4) continue;
    await pool.query(`UPDATE stays.listings SET photos = $2::jsonb WHERE id = $1`, [
      row.id,
      JSON.stringify(photos),
    ]);
  }
}

async function ensureListingReviews(): Promise<void> {
  const guests = await pool.query<{ id: number; email: string }>(
    `SELECT id, email FROM stays.users WHERE email IN (
      'guest@stays.demo', 'guest.sara@stays.demo', 'guest.ali@stays.demo'
    )`,
  );
  if (!guests.rows.length) return;

  const listings = await pool.query<{ id: number; price_per_night: number; review_count: number }>(
    `SELECT l.id, l.price_per_night,
      (SELECT COUNT(*)::int FROM stays.reviews r WHERE r.listing_id = l.id) AS review_count
     FROM stays.listings l
     WHERE l.listing_status = 'published' AND l.is_active = true
     ORDER BY l.id`,
  );

  let commentIdx = 0;
  for (const listing of listings.rows) {
    const target = 3 + (listing.id % 3);
    const need = Math.max(0, target - listing.review_count);
    if (need === 0) continue;

    for (let i = 0; i < need; i++) {
      const guest = guests.rows[(listing.id + i) % guests.rows.length]!;
      const c = REVIEW_COMMENTS[commentIdx % REVIEW_COMMENTS.length]!;
      commentIdx++;

      const checkIn = dateOffset(-60 - listing.id - i * 7);
      const checkOut = dateOffset(-57 - listing.id - i * 7);
      const booking = await pool.query<{ id: number }>(
        `INSERT INTO stays.bookings (
          listing_id, guest_id, check_in, check_out, guests, nights,
          nightly_price, cleaning_fee, service_fee, total_price, status, message_to_host
        ) VALUES ($1,$2,$3,$4,2,3,$5,10,15,$6,'completed',$7)
        RETURNING id`,
        [
          listing.id,
          guest.id,
          checkIn,
          checkOut,
          listing.price_per_night,
          listing.price_per_night * 3 + 25,
          REVIEW_MARKER,
        ],
      );
      const bookingId = booking.rows[0]?.id;
      if (!bookingId) continue;

      await pool.query(
        `INSERT INTO stays.reviews (listing_id, booking_id, reviewer_id, rating, rating_host, comment, host_reply)
         VALUES ($1,$2,$3,$4,$4,$5,$6)
         ON CONFLICT (booking_id) DO NOTHING`,
        [listing.id, bookingId, guest.id, c.rating, c.comment, c.reply ?? ''],
      );
    }
  }
}

async function ensureMaryamRezaOfferings(): Promise<void> {
  const hosts = await pool.query<{ id: number; email: string }>(
    `SELECT id, email FROM stays.users WHERE email IN ('host.maryam@stays.demo', 'host.reza@stays.demo')`,
  );

  const ISFAHAN_PHOTOS = photosForCity('Isfahan', 42);
  const SHIRAZ_PHOTOS = photosForCity('Shiraz', 77);

  for (const host of hosts.rows) {
    const isMaryam = host.email.includes('maryam');
    const city = isMaryam ? 'Isfahan' : 'Shiraz';
    const photos = isMaryam ? ISFAHAN_PHOTOS : SHIRAZ_PHOTOS;

    const expTitle = isMaryam
      ? 'Naqsh-e Jahan walking tour with tea house stop'
      : 'Persepolis sunrise photo walk';
    const existingExp = await pool.query<{ id: number }>(
      `SELECT id FROM stays.listings WHERE host_id = $1 AND title = $2 LIMIT 1`,
      [host.id, expTitle],
    );
    if (!existingExp.rows[0]) {
      const exp = await pool.query<{ id: number }>(
        `INSERT INTO stays.listings (
          host_id, title, description, property_type, room_type, city, country, address,
          price_per_night, cleaning_fee, max_guests, amenities, photos,
          listing_status, is_active, instant_book, offering_type, pricing_model, duration_minutes,
          offering_profile, cancellation_policy
        ) VALUES ($1,$2,$3,'experience','entire_place',$4,'Iran',$5,
          $6,0,10,'[]'::jsonb,$7::jsonb,'published',true,true,'experience','per_person',120,
          $8::jsonb,'flexible')
        RETURNING id`,
        [
          host.id,
          expTitle,
          isMaryam
            ? 'Small-group stroll around the square, bazaar alleys, and a traditional tea house.'
            : 'Guided morning walk with photography tips at iconic Shiraz sites.',
          city,
          isMaryam ? 'Naqsh-e Jahan Square' : 'Hafez district',
          isMaryam ? 28 : 32,
          JSON.stringify(photos),
          JSON.stringify({
            category: 'culture',
            activity_preset: 'walking_tour',
            activity_custom: '',
          }),
        ],
      );
      const expId = exp.rows[0]!.id;
      const now = new Date();
      for (const [days, hour, label] of [
        [2, 9, 'Morning tour'],
        [4, 16, 'Afternoon tour'],
        [6, 9, 'Morning tour'],
      ] as const) {
        const start = new Date(now);
        start.setDate(start.getDate() + days);
        start.setHours(hour, 0, 0, 0);
        const end = new Date(start);
        end.setHours(start.getHours() + 2);
        await pool.query(
          `INSERT INTO stays.listing_sessions (listing_id, starts_at, ends_at, capacity, label)
           VALUES ($1,$2,$3,8,$4)`,
          [expId, start.toISOString(), end.toISOString(), label],
        );
      }
    }

    const svcTitle = isMaryam ? 'In-home chef — Isfahan' : 'Garden maintenance — Shiraz';
    const existingSvc = await pool.query<{ id: number }>(
      `SELECT id FROM stays.listings WHERE host_id = $1 AND title = $2 LIMIT 1`,
      [host.id, svcTitle],
    );
    if (!existingSvc.rows[0]) {
      const svc = await pool.query<{ id: number }>(
        `INSERT INTO stays.listings (
          host_id, title, description, property_type, room_type, city, country, address,
          price_per_night, cleaning_fee, max_guests, amenities, photos,
          listing_status, is_active, instant_book, offering_type, pricing_model, service_area, service_types,
          offering_profile, cancellation_policy
        ) VALUES ($1,$2,$3,'service','entire_place',$4,'Iran',$5,
          $6,0,8,'[]'::jsonb,$7::jsonb,'published',true,false,'service','flat_session',
          $8::jsonb,$9::jsonb,$10::jsonb,'flexible')
        RETURNING id`,
        [
          host.id,
          svcTitle,
          isMaryam
            ? 'Private chef prepares a traditional dinner at your rental — ingredients included.'
            : 'Lawn care, pruning, and seasonal planting for villas and courtyards.',
          city,
          `${city} metro`,
          isMaryam ? 95 : 70,
          JSON.stringify(photos.slice(0, 4)),
          JSON.stringify({ type: 'cities', cities: [city, city.toLowerCase()] }),
          JSON.stringify([
            { id: 'basic', label: isMaryam ? 'Dinner for 2–4' : 'Standard visit', price: isMaryam ? 95 : 70 },
            { id: 'premium', label: isMaryam ? 'Feast for 6–8' : 'Full garden reset', price: isMaryam ? 160 : 120 },
          ]),
          JSON.stringify({ category: isMaryam ? 'food' : 'outdoor' }),
        ],
      );
      const svcId = svc.rows[0]!.id;
      const now = new Date();
      for (const [days, hour] of [
        [3, 11],
        [3, 17],
        [5, 11],
      ] as const) {
        const start = new Date(now);
        start.setDate(start.getDate() + days);
        start.setHours(hour, 0, 0, 0);
        const end = new Date(start);
        end.setHours(start.getHours() + 2);
        await pool.query(
          `INSERT INTO stays.listing_sessions (listing_id, starts_at, ends_at, capacity, label)
           VALUES ($1,$2,$3,1,$4)`,
          [svcId, start.toISOString(), end.toISOString(), `${hour}:00 slot`],
        );
      }
    }
  }
}

export async function ensureRichDemoData(): Promise<void> {
  await ensureUserAvatars();
  await ensureListingPhotos();
  await pool.query(
    `UPDATE stays.listings SET max_guests = GREATEST(max_guests, 8) WHERE offering_type = 'service'`,
  );
  await ensureListingReviews();
  await ensureMaryamRezaOfferings();
  console.log('[stays] rich demo data — avatars, photos, reviews, extra offerings');
}
