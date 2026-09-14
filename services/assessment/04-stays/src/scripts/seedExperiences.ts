import { pool } from '../db.js';

const TARGET_EXPERIENCE_COUNT = 3;
const TARGET_SERVICE_COUNT = 3;

type ExperienceSeed = {
  title: string;
  description: string;
  city: string;
  country: string;
  address: string;
  price: number;
  max_guests: number;
  duration_minutes: number;
  photos: string[];
  instant_book: boolean;
  offering_profile: {
    category: string;
    activity_preset: string;
    activity_custom: string;
    extra_notes: string;
    what_youll_do?: Array<{ title: string; description: string; photo_url?: string }>;
  };
};

type ServiceSeed = {
  title: string;
  description: string;
  city: string;
  country: string;
  address: string;
  price: number;
  max_guests: number;
  photos: string[];
  instant_book: boolean;
  service_area: { type: string; cities: string[] };
  service_types: Array<{ id: string; label: string; price: number }>;
  offering_profile: {
    category: string;
    activity_preset: string;
    activity_custom: string;
    extra_notes: string;
    what_youll_do?: Array<{ title: string; description: string; photo_url?: string }>;
  };
};

export const CURATED_EXPERIENCES: ExperienceSeed[] = [
  {
    title: 'کلاس شام ایرانی در خانهٔ محلی',
    description:
      'همراه میزبان محلی، خورش و نان سنتی بپزید و سر یک میز صمیمی شام بخورید. مناسب همهٔ سطوح.',
    city: 'اصفهان',
    country: 'ایران',
    address: 'جلفا، اصفهان',
    price: 45,
    max_guests: 8,
    duration_minutes: 150,
    photos: [
      'https://images.unsplash.com/photo-1556910103-1c02745aae4d?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1414235077428-338989a2e8c0?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1467003909585-2f8a72700288?auto=format&fit=crop&w=1200&q=80',
    ],
    instant_book: true,
    offering_profile: {
      category: 'cooking',
      activity_preset: 'persian_dinner',
      activity_custom: '',
      extra_notes: 'مواد اولیه فراهم است. آلرژی‌ها را از قبل بگویید.',
      what_youll_do: [
        {
          title: 'خوش‌آمدگویی در خانه',
          description: 'میزبان را ملاقات می‌کنید، مواد اولیه را می‌بینید و برنامهٔ پخت را مرور می‌کنید.',
        },
        {
          title: 'پخت خورش و نان',
          description: 'با راهنمایی میزبان خورش و نان سنتی را آماده می‌کنید — مناسب همهٔ سطوح.',
        },
        {
          title: 'شام دور هم',
          description: 'سر یک میز صمیمی غذا می‌خورید و دربارهٔ طعم‌ها و داستان‌های محلی حرف می‌زنید.',
        },
      ],
    },
  },
  {
    title: 'کارگاه سفال و لعاب',
    description:
      'روی چرخ سفال کار کنید و قطعهٔ خودتان را لعاب بزنید. فضای کارگاهی آرام با راهنمای هنرمند.',
    city: 'یزد',
    country: 'ایران',
    address: 'بافت تاریخی، یزد',
    price: 38,
    max_guests: 6,
    duration_minutes: 120,
    photos: [
      'https://images.unsplash.com/photo-1565193566173-7a0ee3dbe261?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1578749556568-bc2c40e68b61?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1493106819501-66d381c466f1?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1452860606245-08befc0ff44b?auto=format&fit=crop&w=1200&q=80',
    ],
    instant_book: true,
    offering_profile: {
      category: 'pottery',
      activity_preset: 'wheel_throwing',
      activity_custom: '',
      extra_notes: 'لباس راحت بپوشید. قطعه بعد از پخت قابل تحویل است.',
      what_youll_do: [
        {
          title: 'آشنایی با کارگاه',
          description: 'فضای کارگاه و ابزار را می‌بینید و نکات ایمنی کوتاهی می‌شنوید.',
        },
        {
          title: 'کار با چرخ سفال',
          description: 'روی چرخ سفال کار می‌کنید و فرم قطعهٔ خودتان را شکل می‌دهید.',
        },
        {
          title: 'لعاب و جمع‌بندی',
          description: 'قطعه را لعاب می‌زنید و دربارهٔ تحویل بعد از پخت هماهنگ می‌کنید.',
        },
      ],
    },
  },
  {
    title: 'پیاده‌روی غروب در داربند',
    description:
      'مسیر کوهستانی ملایم با چشم‌انداز شهر و غروب. راهنمای محلی، چای و عکس‌برداری در ایستگاه‌های منظره.',
    city: 'تهران',
    country: 'ایران',
    address: 'ورودی دارband، تهران',
    price: 32,
    max_guests: 10,
    duration_minutes: 120,
    photos: [
      'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1519681393784-d120267933ba?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1478131143081-80f7f84ca84d?auto=format&fit=crop&w=1200&q=80',
    ],
    instant_book: true,
    offering_profile: {
      category: 'outdoor',
      activity_preset: 'mountain_hike',
      activity_custom: '',
      extra_notes: 'کفش مناسب پیاده‌روی بپوشید. آب و میان‌وعده همراه داشته باشید.',
      what_youll_do: [
        {
          title: 'ملاقات در ورودی',
          description: 'با راهنما آشنا می‌شوید و مسیر و ایمنی را مرور می‌کنید.',
        },
        {
          title: 'پیاده‌روی در مسیر کوه',
          description: 'مسیر ملایم با توقف برای عکس و استراحت کوتاه.',
        },
        {
          title: 'غروب و چای',
          description: 'در ایستگاه منظره غروب را تماشا می‌کنید و چای محلی می‌نوشید.',
        },
      ],
    },
  },
];

export const CURATED_SERVICES: ServiceSeed[] = [
  {
    title: 'عکاسی پرتره و فضای باز',
    description: 'جلسهٔ عکاسی حرفه‌ای در فضای شهری یا طبیعت. تحویل ادیت‌شده ظرف ۴۸ ساعت.',
    city: 'تهران',
    country: 'ایران',
    address: 'ونک، تهران',
    price: 90,
    max_guests: 4,
    photos: [
      'https://images.unsplash.com/photo-1542038784456-1ea8e935640e?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1516035069371-29a1b244cc32?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1492691527719-9d1e07e534b4?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1452587925148-ce544e77e70d?auto=format&fit=crop&w=1200&q=80',
    ],
    instant_book: false,
    service_area: { type: 'cities', cities: ['تهران'] },
    service_types: [
      { id: '1hr', label: 'جلسهٔ یک‌ساعته', price: 90 },
      { id: '2hr', label: 'جلسهٔ دوساعته', price: 150 },
    ],
    offering_profile: {
      category: 'photography',
      activity_preset: 'portrait',
      activity_custom: '',
      extra_notes: 'لوکیشن پیشنهادی: پارک آب‌وآتش یا تجریش.',
    },
  },
  {
    title: 'نظافت حرفه‌ای منزل',
    description: 'تیم نظافت با مواد استاندارد. مناسب آپارتمان و خانه؛ بسته‌های یک‌خوابه تا عمیق.',
    city: 'تهران',
    country: 'ایران',
    address: 'سعادت‌آباد، تهران',
    price: 70,
    max_guests: 1,
    photos: [
      'https://images.unsplash.com/photo-1581578731548-c64695cc6952?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1527515637462-cff94eecc1ac?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1563453392212-326f5e854473?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1585421514738-01798e348b17?auto=format&fit=crop&w=1200&q=80',
    ],
    instant_book: true,
    service_area: { type: 'cities', cities: ['تهران'] },
    service_types: [
      { id: '1br', label: 'نظافت یک‌خوابه', price: 70 },
      { id: 'deep', label: 'نظافت عمیق', price: 130 },
    ],
    offering_profile: {
      category: 'cleaning',
      activity_preset: '1br_clean',
      activity_custom: '',
      extra_notes: 'زمان تقریبی ۲ تا ۴ ساعت بسته به متراژ.',
    },
  },
  {
    title: 'ماساژ آرامش‌بخش در منزل',
    description: 'ماساژ حرفه‌ای با روغن‌های گیاهی در محل اقامت شما. مناسب رفع خستگی سفر.',
    city: 'شیراز',
    country: 'ایران',
    address: 'مرکز شهر، شیراز',
    price: 65,
    max_guests: 2,
    photos: [
      'https://images.unsplash.com/photo-1544161515-4ab6ce6db874?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1519823551278-64fa8a0a8d85?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1600334089648-b0d9d2788eb2?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1596178065880-2315535110b4?auto=format&fit=crop&w=1200&q=80',
    ],
    instant_book: true,
    service_area: { type: 'cities', cities: ['شیراز'] },
    service_types: [
      { id: '60m', label: 'ماساژ ۶۰ دقیقه', price: 65 },
      { id: '90m', label: 'ماساژ ۹۰ دقیقه', price: 95 },
    ],
    offering_profile: {
      category: 'massage',
      activity_preset: 'relaxation',
      activity_custom: '',
      extra_notes: 'تخت ماساژ قابل حمل همراه است. حمام قبل از جلسه توصیه می‌شود.',
    },
  },
];

export function generateExperienceSeeds(count: number, startIndex = 0): ExperienceSeed[] {
  return CURATED_EXPERIENCES.slice(startIndex, startIndex + count);
}

export function generateServiceSeeds(count: number, startIndex = 0): ServiceSeed[] {
  return CURATED_SERVICES.slice(startIndex, startIndex + count);
}

async function seedSessions(
  listingId: number,
  durationHours: number,
  capacity: number,
  labels: string[],
  startOffset: number,
): Promise<void> {
  const now = new Date();
  for (let i = 0; i < labels.length; i++) {
    const start = new Date(now);
    start.setDate(start.getDate() + startOffset + i * 2);
    start.setHours(9 + (i % 3) * 3, 0, 0, 0);
    const end = new Date(start);
    end.setHours(start.getHours() + durationHours);
    await pool.query(
      `INSERT INTO stays.listing_sessions (listing_id, starts_at, ends_at, capacity, label)
       VALUES ($1, $2, $3, $4, $5)`,
      [listingId, start.toISOString(), end.toISOString(), capacity, labels[i]],
    );
  }
}

export async function ensureExperienceServiceListings(hostId: number): Promise<void> {
  await pool.query(
    `DELETE FROM stays.listings WHERE host_id = $1 AND offering_type IN ('experience', 'service')`,
    [hostId],
  );

  for (const e of CURATED_EXPERIENCES) {
    const exp = await pool.query<{ id: number }>(
      `INSERT INTO stays.listings (
        host_id, title, description, property_type, room_type, city, country, address,
        price_per_night, cleaning_fee, max_guests, bedrooms, beds, baths, amenities, photos,
        listing_status, is_active, instant_book, offering_type, pricing_model, duration_minutes,
        offering_profile
      ) VALUES ($1,$2,$3,'experience','entire_place',$4,$5,$6,
        $7,0,$8,0,0,0,'[]'::jsonb,$9::jsonb,'published',true,$10,'experience','per_person',$11,
        $12::jsonb)
      RETURNING id`,
      [
        hostId,
        e.title,
        e.description,
        e.city,
        e.country,
        e.address,
        e.price,
        e.max_guests,
        JSON.stringify(e.photos),
        e.instant_book,
        e.duration_minutes,
        JSON.stringify(e.offering_profile),
      ],
    );
    const expId = exp.rows[0]!.id;
    await seedSessions(
      expId,
      Math.ceil(e.duration_minutes / 60),
      Math.min(8, e.max_guests),
      ['نشست صبح', 'نشست بعدازظهر'],
      2,
    );
  }

  for (const s of CURATED_SERVICES) {
    const svc = await pool.query<{ id: number }>(
      `INSERT INTO stays.listings (
        host_id, title, description, property_type, room_type, city, country, address,
        price_per_night, cleaning_fee, max_guests, amenities, photos,
        listing_status, is_active, instant_book, offering_type, pricing_model, service_area, service_types,
        offering_profile
      ) VALUES ($1,$2,$3,'service','entire_place',$4,$5,$6,
        $7,0,$8,'[]'::jsonb,$9::jsonb,'published',true,$10,'service','flat_session',
        $11::jsonb,$12::jsonb,$13::jsonb)
      RETURNING id`,
      [
        hostId,
        s.title,
        s.description,
        s.city,
        s.country,
        s.address,
        s.price,
        s.max_guests,
        JSON.stringify(s.photos),
        s.instant_book,
        JSON.stringify(s.service_area),
        JSON.stringify(s.service_types),
        JSON.stringify(s.offering_profile),
      ],
    );
    const svcId = svc.rows[0]!.id;
    await seedSessions(svcId, 2, 1, ['نوبت ۹ صبح', 'نوبت ۲ بعدازظهر'], 2);
  }

  console.log(
    `[stays] curated offerings: ${TARGET_EXPERIENCE_COUNT} experiences + ${TARGET_SERVICE_COUNT} services`,
  );
}

/** Upsert curated experiences/services without hard-deleting listing rows. */
export async function upsertCuratedOfferings(hostId: number): Promise<void> {
  const curatedTitles = [
    ...CURATED_EXPERIENCES.map((e) => e.title),
    ...CURATED_SERVICES.map((s) => s.title),
  ];

  await pool.query(
    `UPDATE stays.listings
     SET listing_status = 'deleted', is_active = false, updated_at = NOW()
     WHERE host_id = $1 AND offering_type IN ('experience', 'service')
       AND COALESCE(listing_status, 'published') <> 'deleted'
       AND NOT (title = ANY($2::text[]))`,
    [hostId, curatedTitles],
  );

  for (const e of CURATED_EXPERIENCES) {
    const existing = await pool.query<{ id: number }>(
      `SELECT id FROM stays.listings
       WHERE host_id = $1 AND offering_type = 'experience' AND title = $2
       ORDER BY id DESC LIMIT 1`,
      [hostId, e.title],
    );
    if (existing.rows[0]) {
      await pool.query(
        `UPDATE stays.listings SET
          description = $1, city = $2, country = $3, address = $4,
          price_per_night = $5, max_guests = $6, duration_minutes = $7,
          photos = $8::jsonb, instant_book = $9, offering_profile = $10::jsonb,
          listing_status = 'published', is_active = true, updated_at = NOW()
         WHERE id = $11`,
        [
          e.description,
          e.city,
          e.country,
          e.address,
          e.price,
          e.max_guests,
          e.duration_minutes,
          JSON.stringify(e.photos),
          e.instant_book,
          JSON.stringify(e.offering_profile),
          existing.rows[0].id,
        ],
      );
      continue;
    }
    const exp = await pool.query<{ id: number }>(
      `INSERT INTO stays.listings (
        host_id, title, description, property_type, room_type, city, country, address,
        price_per_night, cleaning_fee, max_guests, bedrooms, beds, baths, amenities, photos,
        listing_status, is_active, instant_book, offering_type, pricing_model, duration_minutes,
        offering_profile
      ) VALUES ($1,$2,$3,'experience','entire_place',$4,$5,$6,
        $7,0,$8,0,0,0,'[]'::jsonb,$9::jsonb,'published',true,$10,'experience','per_person',$11,
        $12::jsonb)
      RETURNING id`,
      [
        hostId,
        e.title,
        e.description,
        e.city,
        e.country,
        e.address,
        e.price,
        e.max_guests,
        JSON.stringify(e.photos),
        e.instant_book,
        e.duration_minutes,
        JSON.stringify(e.offering_profile),
      ],
    );
    await seedSessions(
      exp.rows[0]!.id,
      Math.ceil(e.duration_minutes / 60),
      Math.min(8, e.max_guests),
      ['نشست صبح', 'نشست بعدازظهر'],
      2,
    );
  }

  for (const s of CURATED_SERVICES) {
    const existing = await pool.query<{ id: number }>(
      `SELECT id FROM stays.listings
       WHERE host_id = $1 AND offering_type = 'service' AND title = $2
       ORDER BY id DESC LIMIT 1`,
      [hostId, s.title],
    );
    if (existing.rows[0]) {
      await pool.query(
        `UPDATE stays.listings SET
          description = $1, city = $2, country = $3, address = $4,
          price_per_night = $5, max_guests = $6, photos = $7::jsonb, instant_book = $8,
          service_area = $9::jsonb, service_types = $10::jsonb, offering_profile = $11::jsonb,
          listing_status = 'published', is_active = true, updated_at = NOW()
         WHERE id = $12`,
        [
          s.description,
          s.city,
          s.country,
          s.address,
          s.price,
          s.max_guests,
          JSON.stringify(s.photos),
          s.instant_book,
          JSON.stringify(s.service_area),
          JSON.stringify(s.service_types),
          JSON.stringify(s.offering_profile),
          existing.rows[0].id,
        ],
      );
      continue;
    }
    const svc = await pool.query<{ id: number }>(
      `INSERT INTO stays.listings (
        host_id, title, description, property_type, room_type, city, country, address,
        price_per_night, cleaning_fee, max_guests, amenities, photos,
        listing_status, is_active, instant_book, offering_type, pricing_model, service_area, service_types,
        offering_profile
      ) VALUES ($1,$2,$3,'service','entire_place',$4,$5,$6,
        $7,0,$8,'[]'::jsonb,$9::jsonb,'published',true,$10,'service','flat_session',
        $11::jsonb,$12::jsonb,$13::jsonb)
      RETURNING id`,
      [
        hostId,
        s.title,
        s.description,
        s.city,
        s.country,
        s.address,
        s.price,
        s.max_guests,
        JSON.stringify(s.photos),
        s.instant_book,
        JSON.stringify(s.service_area),
        JSON.stringify(s.service_types),
        JSON.stringify(s.offering_profile),
      ],
    );
    await seedSessions(svc.rows[0]!.id, 2, 1, ['نوبت ۹ صبح', 'نوبت ۲ بعدازظهر'], 2);
  }

  console.log(
    `[stays] upserted curated offerings: ${TARGET_EXPERIENCE_COUNT} experiences + ${TARGET_SERVICE_COUNT} services`,
  );
}

export async function localizeExistingOfferings(hostId: number): Promise<void> {
  const expRows = await pool.query<{ id: number }>(
    `SELECT id FROM stays.listings WHERE host_id = $1 AND offering_type = 'experience' ORDER BY id`,
    [hostId],
  );
  for (let i = 0; i < expRows.rows.length; i++) {
    const seed = CURATED_EXPERIENCES[i];
    if (!seed) break;
    await pool.query(
      `UPDATE stays.listings SET
        title = $1, description = $2, city = $3, country = $4, address = $5,
        photos = $6::jsonb, offering_profile = $7::jsonb, updated_at = NOW()
       WHERE id = $8`,
      [
        seed.title,
        seed.description,
        seed.city,
        seed.country,
        seed.address,
        JSON.stringify(seed.photos),
        JSON.stringify(seed.offering_profile),
        expRows.rows[i]!.id,
      ],
    );
  }

  const svcRows = await pool.query<{ id: number }>(
    `SELECT id FROM stays.listings WHERE host_id = $1 AND offering_type = 'service' ORDER BY id`,
    [hostId],
  );
  for (let i = 0; i < svcRows.rows.length; i++) {
    const seed = CURATED_SERVICES[i];
    if (!seed) break;
    await pool.query(
      `UPDATE stays.listings SET
        title = $1, description = $2, city = $3, country = $4, address = $5,
        photos = $6::jsonb, service_area = $7::jsonb, service_types = $8::jsonb,
        offering_profile = $9::jsonb, updated_at = NOW()
       WHERE id = $10`,
      [
        seed.title,
        seed.description,
        seed.city,
        seed.country,
        seed.address,
        JSON.stringify(seed.photos),
        JSON.stringify(seed.service_area),
        JSON.stringify(seed.service_types),
        JSON.stringify(seed.offering_profile),
        svcRows.rows[i]!.id,
      ],
    );
  }

  console.log(
    `[stays] synced ${expRows.rowCount ?? 0} experiences and ${svcRows.rowCount ?? 0} services`,
  );
}
