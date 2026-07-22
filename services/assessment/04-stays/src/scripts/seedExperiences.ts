import { pool } from '../db.js';
import { CITIES, photosForCity } from './seedListings.js';

const TARGET_EXPERIENCE_COUNT = 50;
const TARGET_SERVICE_COUNT = 50;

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
  };
};

const EXPERIENCE_ACTIVITIES: Array<{
  category: string;
  preset: string;
  label: string;
  duration: number;
}> = [
  { category: 'cooking', preset: 'persian_dinner', label: 'کلاس شام ایرانی', duration: 150 },
  { category: 'cooking', preset: 'bread_baking', label: 'پخت نان سنتی', duration: 120 },
  { category: 'cooking', preset: 'street_food', label: 'گشت غذای خیابانی', duration: 180 },
  { category: 'cooking', preset: 'home_cooking', label: 'آشپزی در خانهٔ محلی', duration: 150 },
  { category: 'pottery', preset: 'wheel_throwing', label: 'آشنایی با چرخ سفال', duration: 120 },
  { category: 'pottery', preset: 'glazing', label: 'کارگاه لعاب', duration: 90 },
  { category: 'pottery', preset: 'miniature', label: 'نقاشی مینیاتور', duration: 120 },
  { category: 'pottery', preset: 'calligraphy', label: 'خوشنویسی فارسی', duration: 90 },
  { category: 'lecture', preset: 'history_talk', label: 'گفت‌وگوی تاریخ محلی', duration: 90 },
  { category: 'lecture', preset: 'storytelling', label: 'شب قصه‌گویی', duration: 120 },
  { category: 'lecture', preset: 'startup_mentor', label: 'جلسهٔ منتورینگ', duration: 60 },
  { category: 'lecture', preset: 'language_exchange', label: 'تبادل زبان', duration: 90 },
  { category: 'outdoor', preset: 'mountain_hike', label: 'پیاده‌روی کوهستانی', duration: 180 },
  { category: 'outdoor', preset: 'desert_camp', label: 'کمپ کویر', duration: 240 },
  { category: 'outdoor', preset: 'bird_watching', label: 'پرنده‌نگری', duration: 150 },
  { category: 'outdoor', preset: 'cycling_tour', label: 'تور دوچرخه', duration: 120 },
  { category: 'art', preset: 'gallery_tour', label: 'بازدید گالری', duration: 90 },
  { category: 'art', preset: 'live_music', label: 'موسیقی سنتی زنده', duration: 120 },
  { category: 'art', preset: 'theater', label: 'اجرای تئاتر', duration: 150 },
  { category: 'art', preset: 'photo_walk', label: 'گشت عکاسی', duration: 120 },
  { category: 'wellness', preset: 'yoga', label: 'جلسهٔ یوگا', duration: 75 },
  { category: 'wellness', preset: 'meditation', label: 'مدیتیشن راهنما', duration: 60 },
  { category: 'wellness', preset: 'breathwork', label: 'تمرین تنفس', duration: 60 },
  { category: 'wellness', preset: 'spa_ritual', label: 'آیین آرامش سنتی', duration: 90 },
];

const SERVICE_ACTIVITIES: Array<{
  category: string;
  preset: string;
  label: string;
  packages: Array<{ id: string; label: string; price: number }>;
}> = [
  {
    category: 'beauty',
    preset: 'bridal_makeup',
    label: 'آرایش عروس',
    packages: [
      { id: 'trial', label: 'آرایش آزمایشی عروس', price: 60 },
      { id: 'day', label: 'آرایش روز عروسی', price: 120 },
    ],
  },
  {
    category: 'beauty',
    preset: 'everyday_makeup',
    label: 'آرایش روزانه',
    packages: [
      { id: 'basic', label: 'استایل ساده', price: 45 },
      { id: 'premium', label: 'استایل ویژه', price: 70 },
    ],
  },
  {
    category: 'beauty',
    preset: 'hair_styling',
    label: 'آرایش مو',
    packages: [
      { id: 'style', label: 'جلسهٔ استایل', price: 55 },
      { id: 'cut_style', label: 'کوتاهی و استایل', price: 85 },
    ],
  },
  {
    category: 'beauty',
    preset: 'manicure',
    label: 'مانیکور و ناخن',
    packages: [
      { id: 'classic', label: 'مانیکور کلاسیک', price: 35 },
      { id: 'gel', label: 'مانیکور ژل', price: 50 },
    ],
  },
  {
    category: 'photography',
    preset: 'portrait',
    label: 'عکاسی پرتره',
    packages: [
      { id: '1hr', label: 'جلسهٔ یک‌ساعته', price: 90 },
      { id: '2hr', label: 'جلسهٔ دوساعته', price: 150 },
    ],
  },
  {
    category: 'photography',
    preset: 'wedding',
    label: 'عکاسی عروسی',
    packages: [
      { id: 'half', label: 'پوشش نیم‌روز', price: 250 },
      { id: 'full', label: 'پوشش یک‌روزه', price: 450 },
    ],
  },
  {
    category: 'photography',
    preset: 'product',
    label: 'عکاسی محصول',
    packages: [
      { id: '10', label: '۱۰ عکس محصول', price: 80 },
      { id: '25', label: '۲۵ عکس محصول', price: 160 },
    ],
  },
  {
    category: 'photography',
    preset: 'family',
    label: 'عکاسی خانواده',
    packages: [
      { id: 'outdoor', label: 'جلسهٔ فضای باز', price: 100 },
      { id: 'studio', label: 'جلسهٔ استودیو', price: 120 },
    ],
  },
  {
    category: 'cleaning',
    preset: '1br_clean',
    label: 'نظافت یک‌خوابه',
    packages: [
      { id: '1br', label: 'نظافت یک‌خوابه', price: 70 },
      { id: '1br_deep', label: 'نظافت عمیق یک‌خوابه', price: 95 },
    ],
  },
  {
    category: 'cleaning',
    preset: '2br_clean',
    label: 'نظافت دوخوابه',
    packages: [
      { id: '2br', label: 'نظافت دوخوابه', price: 100 },
      { id: '2br_deep', label: 'نظافت عمیق دوخوابه', price: 140 },
    ],
  },
  {
    category: 'cleaning',
    preset: 'deep_clean',
    label: 'نظافت عمیق',
    packages: [
      { id: 'standard', label: 'نظافت عمیق استاندارد', price: 130 },
      { id: 'premium', label: 'نظافت عمیق ویژه', price: 180 },
    ],
  },
  {
    category: 'cleaning',
    preset: 'move_out',
    label: 'نظافت هنگام تخلیه',
    packages: [
      { id: 'apt', label: 'تخلیه آپارتمان', price: 150 },
      { id: 'house', label: 'تخلیه خانه', price: 220 },
    ],
  },
  {
    category: 'repair',
    preset: 'plumbing',
    label: 'بازدید لوله‌کشی',
    packages: [
      { id: 'inspect', label: 'بازدید کارشناسی', price: 50 },
      { id: 'repair', label: 'بازدید تعمیر', price: 90 },
    ],
  },
  {
    category: 'repair',
    preset: 'electrical',
    label: 'تعمیر برق',
    packages: [
      { id: 'basic', label: 'تعمیر ساده', price: 60 },
      { id: 'complex', label: 'تعمیر پیچیده', price: 110 },
    ],
  },
  {
    category: 'repair',
    preset: 'appliance',
    label: 'تعمیر لوازم',
    packages: [
      { id: 'diag', label: 'عیب‌یابی', price: 45 },
      { id: 'fix', label: 'عیب‌یابی + repair', price: 95 },
    ],
  },
  {
    category: 'repair',
    preset: 'ac_service',
    label: 'سرویس کولر',
    packages: [
      { id: 'service', label: 'سرویس کولر', price: 55 },
      { id: 'deep', label: 'Deep سرویس کولر', price: 85 },
    ],
  },
  {
    category: 'tutoring',
    preset: 'english',
    label: 'تدریس انگلیسی',
    packages: [
      { id: '1hr', label: 'کلاس یک‌ساعته', price: 35 },
      { id: '5hr', label: 'بستهٔ ۵ ساعته', price: 150 },
    ],
  },
  {
    category: 'tutoring',
    preset: 'music',
    label: 'کلاس موسیقی',
    packages: [
      { id: 'trial', label: 'جلسهٔ آزمایشی', price: 30 },
      { id: '4pack', label: 'بستهٔ ۴ جلسه', price: 110 },
    ],
  },
  {
    category: 'tutoring',
    preset: 'math',
    label: 'تدریس ریاضی',
    packages: [
      { id: '1hr', label: 'کلاس یک‌ساعته', price: 40 },
      { id: '5hr', label: 'بستهٔ ۵ ساعته', price: 175 },
    ],
  },
  {
    category: 'tutoring',
    preset: 'coding',
    label: 'کلاس برنامه‌نویسی',
    packages: [
      { id: 'intro', label: 'جلسهٔ آشنایی', price: 45 },
      { id: 'project', label: 'همراهی پروژه', price: 90 },
    ],
  },
  {
    category: 'catering',
    preset: 'home_party',
    label: 'کترینگ مهمانی خانگی',
    packages: [
      { id: '10', label: 'تا ۱۰ مهمان', price: 180 },
      { id: '20', label: 'تا ۲۰ مهمان', price: 320 },
    ],
  },
  {
    category: 'catering',
    preset: 'corporate',
    label: 'ناهار سازمانی',
    packages: [
      { id: '15', label: 'ناهار ۱۵ نفره', price: 200 },
      { id: '30', label: 'ناهار ۳۰ نفره', price: 380 },
    ],
  },
  {
    category: 'catering',
    preset: 'bbq',
    label: 'چیدمان باربیکیو',
    packages: [
      { id: 'basic', label: 'Basic چیدمان باربیکیو', price: 150 },
      { id: 'premium', label: 'Premium چیدمان باربیکیو', price: 250 },
    ],
  },
  {
    category: 'catering',
    preset: 'dessert_table',
    label: 'میز دسر',
    packages: [
      { id: 'small', label: 'میز دسر کوچک', price: 120 },
      { id: 'large', label: 'میز دسر بزرگ', price: 220 },
    ],
  },
];

const EXPERIENCE_TITLE_STEMS = [
  '{label} در {city}',
  '{label} — تجربهٔ محلی {city}',
  '{label} نزدیک {area}',
  'تجربهٔ گروهی {label} در {area}',
  '{label} اصیل در {city}',
];

const SERVICE_TITLE_STEMS = [
  '{label} — {city}',
  'خدمات {label} در {city}',
  '{label} در محل شما · {city}',
  '{label} حرفه‌ای — {area}',
  'رزرو {label} در {city}',
];

function pick<T>(arr: readonly T[], index: number): T {
  return arr[index % arr.length]!;
}

export function generateExperienceSeeds(count: number, startIndex = 0): ExperienceSeed[] {
  const seeds: ExperienceSeed[] = [];
  for (let i = 0; i < count; i++) {
    const n = startIndex + i;
    const loc = pick(CITIES, n);
    const activity = pick(EXPERIENCE_ACTIVITIES, n);
    const stem = pick(EXPERIENCE_TITLE_STEMS, n)
      .replace('{label}', activity.label)
      .replace('{city}', loc.city)
      .replace('{area}', loc.area);
    const maxGuests = 6 + (n % 7);
    const price = 25 + (n % 10) * 8;
    seeds.push({
      title: stem,
      description: `تجربهٔ گروهی ${activity.label} در ${loc.area}، ${loc.city}. با میزبانی یک راهنمای محلی و فضای صمیمی.`,
      city: loc.city,
      country: loc.country,
      address: `${loc.area}، ${loc.city}`,
      price,
      max_guests: maxGuests,
      duration_minutes: activity.duration,
      photos: photosForCity(loc.city, n + 1000),
      instant_book: n % 4 !== 0,
      offering_profile: {
        category: activity.category,
        activity_preset: activity.preset,
        activity_custom: '',
        extra_notes: `قرار ملاقات در ${loc.area}. مناسب همهٔ سطوح.`,
      },
    });
  }
  return seeds;
}

export function generateServiceSeeds(count: number, startIndex = 0): ServiceSeed[] {
  const seeds: ServiceSeed[] = [];
  for (let i = 0; i < count; i++) {
    const n = startIndex + i;
    const loc = pick(CITIES, n);
    const activity = pick(SERVICE_ACTIVITIES, n);
    const stem = pick(SERVICE_TITLE_STEMS, n)
      .replace('{label}', activity.label)
      .replace('{city}', loc.city)
      .replace('{area}', loc.area);
    const basePrice = activity.packages[0]?.price ?? 80;
    seeds.push({
      title: stem,
      description: `رزرو ${activity.label} در ${loc.city}. زمان‌بندی منعطف و بسته‌های شفاف قیمت.`,
      city: loc.city,
      country: loc.country,
      address: `مرکز خدمات، ${loc.city}`,
      price: basePrice,
      max_guests: 4 + (n % 5),
      photos: photosForCity(loc.city, n + 2000).slice(0, 4),
      instant_book: n % 5 === 0,
      service_area: {
        type: 'cities',
        cities: [loc.city],
      },
      service_types: activity.packages,
      offering_profile: {
        category: activity.category,
        activity_preset: activity.preset,
        activity_custom: '',
        extra_notes: `Serving ${loc.city} and nearby areas.`,
      },
    });
  }
  return seeds;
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
  const expCount = await pool.query<{ c: number }>(
    `SELECT COUNT(*)::int AS c FROM stays.listings WHERE host_id = $1 AND offering_type = 'experience'`,
    [hostId],
  );
  const svcCount = await pool.query<{ c: number }>(
    `SELECT COUNT(*)::int AS c FROM stays.listings WHERE host_id = $1 AND offering_type = 'service'`,
    [hostId],
  );

  const haveExp = expCount.rows[0]?.c ?? 0;
  const haveSvc = svcCount.rows[0]?.c ?? 0;

  const needExp = Math.max(0, TARGET_EXPERIENCE_COUNT - haveExp);
  const needSvc = Math.max(0, TARGET_SERVICE_COUNT - haveSvc);

  if (needExp === 0 && needSvc === 0) return;

  for (const e of generateExperienceSeeds(needExp, haveExp)) {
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
    await seedSessions(expId, Math.ceil(e.duration_minutes / 60), Math.min(8, e.max_guests), [
      'نشست صبح',
      'نشست بعدازظهر',
    ], 2 + (expId % 5));
  }

  for (const s of generateServiceSeeds(needSvc, haveSvc)) {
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
    await seedSessions(svcId, 2, 1, ['نوبت ۹ صبح', 'نوبت ۲ بعدازظهر'], 2 + (svcId % 4));
  }

  console.log(
    `[stays] added ${needExp} experiences (${haveExp} → ${TARGET_EXPERIENCE_COUNT}) and ${needSvc} services (${haveSvc} → ${TARGET_SERVICE_COUNT})`,
  );
}

/** Rewrite existing experience/service demo listings to Persian copy. */
export async function localizeExistingOfferings(hostId: number): Promise<void> {
  const expRows = await pool.query<{ id: number }>(
    `SELECT id FROM stays.listings WHERE host_id = $1 AND offering_type = 'experience' ORDER BY id`,
    [hostId],
  );
  for (let i = 0; i < expRows.rows.length; i++) {
    const id = expRows.rows[i]!.id;
    const seed = generateExperienceSeeds(1, i)[0]!;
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
        id,
      ],
    );
  }

  const svcRows = await pool.query<{ id: number }>(
    `SELECT id FROM stays.listings WHERE host_id = $1 AND offering_type = 'service' ORDER BY id`,
    [hostId],
  );
  for (let i = 0; i < svcRows.rows.length; i++) {
    const id = svcRows.rows[i]!.id;
    const seed = generateServiceSeeds(1, i)[0]!;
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
        id,
      ],
    );
  }

  console.log(
    `[stays] localized ${expRows.rowCount ?? 0} experiences and ${svcRows.rowCount ?? 0} services to Persian`,
  );
}
