import { pool } from '../db.js';

export type ListingSeed = {
  title: string;
  description: string;
  property_type: string;
  room_type: string;
  city: string;
  country: string;
  address: string;
  price_per_night: number;
  cleaning_fee: number;
  max_guests: number;
  bedrooms: number;
  beds: number;
  baths: number;
  amenities: string[];
  photos: string[];
  instant_book?: boolean;
  latitude?: number;
  longitude?: number;
};

/** Kept for destination suggestions / search UI */
export const CITIES: Array<{ city: string; country: string; area: string; photoKey: string }> = [
  { city: 'کیش', country: 'ایران', area: 'ساحل', photoKey: 'villa' },
  { city: 'ماسوله', country: 'ایران', area: 'جنگل', photoKey: 'cabin' },
  { city: 'رشت', country: 'ایران', area: 'گیلان', photoKey: 'forest' },
  { city: 'کرمان', country: 'ایران', area: 'شهداد', photoKey: 'desert' },
  { city: 'یزد', country: 'ایران', area: 'بافت تاریخی', photoKey: 'traditional' },
  { city: 'تهران', country: 'ایران', area: 'مرکز', photoKey: 'villa' },
  { city: 'اصفهان', country: 'ایران', area: 'نقش جهان', photoKey: 'traditional' },
  { city: 'شیراز', country: 'ایران', area: 'حافظیه', photoKey: 'traditional' },
];

/** Curated high-quality photos by theme — exactly 4 each for the gallery mosaic */
const THEME_PHOTOS: Record<string, string[]> = {
  villa: [
    'https://images.unsplash.com/photo-1613490493576-7fde63acd811?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=1200&q=80',
  ],
  cabin: [
    'https://images.unsplash.com/photo-1449158743715-0a90ebb6d2d8?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1542718610-a1d656d1884c?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1478131143081-80f7f84ca84d?auto=format&fit=crop&w=1200&q=80',
  ],
  forest: [
    'https://images.unsplash.com/photo-1448375240586-882707db888b?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1511497584788-876760111969?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1441974231531-c6227db76b6e?auto=format&fit=crop&w=1200&q=80',
  ],
  desert: [
    'https://images.unsplash.com/photo-1509316785289-025f5b846b35?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1473580044384-7ba9967e16a0?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1682687982501-1e58ab814714?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?auto=format&fit=crop&w=1200&q=80',
  ],
  traditional: [
    'https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1564013799919-ab600027ffc6?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1571896349842-33c89424de2d?auto=format&fit=crop&w=1200&q=80',
  ],
};

const MIN_LISTING_PHOTOS = 4;

/** Exactly 3 homes — distinct photo themes (villa · cabin · forest) */
export const CURATED_HOMES: ListingSeed[] = [
  {
    title: 'ویلای ساحلی لوکس در کیش',
    description:
      'ویلای مدرن با استخر و دسترسی به ساحل. مناسب خانواده و سفرهای گروهی؛ آشپزخانه کامل، پارکینگ و فضای باز.',
    property_type: 'villa',
    room_type: 'entire_place',
    city: 'کیش',
    country: 'ایران',
    address: 'بلوار ساحلی، کیش',
    price_per_night: 4_500_000,
    cleaning_fee: 350_000,
    max_guests: 8,
    bedrooms: 4,
    beds: 5,
    baths: 3,
    amenities: ['wifi', 'pool', 'parking', 'kitchen', 'ac', 'bbq', 'tv'],
    photos: THEME_PHOTOS.villa!,
    instant_book: true,
    latitude: 26.5321,
    longitude: 53.9868,
  },
  {
    title: 'کلبهٔ چوبی کوهستانی',
    description:
      'کلبهٔ دنج چوبی با شومینه و چشم‌انداز کوه. آرام، گرم و مناسب زوج‌ها یا سفر دونفره در طبیعت.',
    property_type: 'cabin',
    room_type: 'entire_place',
    city: 'ماسوله',
    country: 'ایران',
    address: 'مسیر جنگلی، ماسوله',
    price_per_night: 1_850_000,
    cleaning_fee: 150_000,
    max_guests: 4,
    bedrooms: 2,
    beds: 2,
    baths: 1,
    amenities: ['wifi', 'heating', 'kitchen', 'yard', 'parking'],
    photos: THEME_PHOTOS.cabin!,
    instant_book: true,
    latitude: 37.155,
    longitude: 48.991,
  },
  {
    title: 'اقامتگاه جنگلی در گیلان',
    description:
      'خانهٔ جنگلی میان درختان شمال. صبح‌ها مه و صدای پرنده؛ حیاط، باربیکیو و فضای مناسب خانواده.',
    property_type: 'house',
    room_type: 'entire_place',
    city: 'رشت',
    country: 'ایران',
    address: 'سردار جنگل، رشت',
    price_per_night: 2_200_000,
    cleaning_fee: 180_000,
    max_guests: 6,
    bedrooms: 3,
    beds: 4,
    baths: 2,
    amenities: ['wifi', 'kitchen', 'yard', 'bbq', 'parking', 'heating'],
    photos: THEME_PHOTOS.forest!,
    instant_book: false,
    latitude: 37.2808,
    longitude: 49.5832,
  },
];

const TARGET_LISTING_COUNT = CURATED_HOMES.length;

function themePhotosForCity(city: string): string[] {
  const loc = CITIES.find((c) => c.city === city);
  const key = loc?.photoKey ?? 'villa';
  return [...(THEME_PHOTOS[key] ?? THEME_PHOTOS.villa!)];
}

/** Ensure every sample listing exposes at least 4 distinct photos for the gallery. */
export function ensureMinPhotos(photos: string[], city = ''): string[] {
  const out = photos.filter((p): p is string => typeof p === 'string' && p.length > 0);
  if (out.length >= MIN_LISTING_PHOTOS) return out;
  for (const url of themePhotosForCity(city)) {
    if (out.length >= MIN_LISTING_PHOTOS) break;
    if (!out.includes(url)) out.push(url);
  }
  for (const url of THEME_PHOTOS.villa!) {
    if (out.length >= MIN_LISTING_PHOTOS) break;
    if (!out.includes(url)) out.push(url);
  }
  return out;
}

export function photosForCity(city: string, _listingId = 0): string[] {
  return ensureMinPhotos(themePhotosForCity(city), city);
}

export function generateListingSeeds(count: number, startIndex = 0): ListingSeed[] {
  return CURATED_HOMES.slice(startIndex, startIndex + count);
}

export async function ensureBulkListings(hostId: number): Promise<void> {
  await pool.query(`DELETE FROM stays.listings WHERE host_id = $1 AND offering_type = 'home'`, [hostId]);

  for (const l of CURATED_HOMES) {
    await pool.query(
      `INSERT INTO stays.listings (
        host_id, title, description, property_type, room_type, city, country, address,
        price_per_night, cleaning_fee, max_guests, bedrooms, beds, baths, amenities, photos,
        listing_status, is_active, instant_book, offering_type, latitude, longitude
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15::jsonb,$16::jsonb,'published',true,$17,'home',$18,$19)`,
      [
        hostId,
        l.title,
        l.description,
        l.property_type,
        l.room_type,
        l.city,
        l.country,
        l.address,
        l.price_per_night,
        l.cleaning_fee,
        l.max_guests,
        l.bedrooms,
        l.beds,
        l.baths,
        JSON.stringify(l.amenities),
        JSON.stringify(ensureMinPhotos(l.photos, l.city)),
        Boolean(l.instant_book),
        l.latitude ?? null,
        l.longitude ?? null,
      ],
    );
  }

  console.log(`[stays] curated homes: ${TARGET_LISTING_COUNT}`);
}

/** Upsert curated homes without hard-deleting rows (safe when bookings reference listing ids). */
export async function upsertCuratedHomes(hostId: number): Promise<void> {
  const curatedTitles = CURATED_HOMES.map((l) => l.title);

  await pool.query(
    `UPDATE stays.listings
     SET listing_status = 'deleted', is_active = false, updated_at = NOW()
     WHERE host_id = $1 AND offering_type = 'home'
       AND COALESCE(listing_status, 'published') <> 'deleted'
       AND NOT (title = ANY($2::text[]))`,
    [hostId, curatedTitles],
  );

  for (const l of CURATED_HOMES) {
    const existing = await pool.query<{ id: number }>(
      `SELECT id FROM stays.listings
       WHERE host_id = $1 AND offering_type = 'home' AND title = $2
       ORDER BY id DESC LIMIT 1`,
      [hostId, l.title],
    );
    const photos = JSON.stringify(ensureMinPhotos(l.photos, l.city));
    if (existing.rows[0]) {
      await pool.query(
        `UPDATE stays.listings SET
          description = $1, property_type = $2, room_type = $3, city = $4, country = $5, address = $6,
          price_per_night = $7, cleaning_fee = $8, max_guests = $9, bedrooms = $10, beds = $11, baths = $12,
          amenities = $13::jsonb, photos = $14::jsonb, instant_book = $15,
          listing_status = 'published', is_active = true, latitude = $16, longitude = $17, updated_at = NOW()
         WHERE id = $18`,
        [
          l.description,
          l.property_type,
          l.room_type,
          l.city,
          l.country,
          l.address,
          l.price_per_night,
          l.cleaning_fee,
          l.max_guests,
          l.bedrooms,
          l.beds,
          l.baths,
          JSON.stringify(l.amenities),
          photos,
          Boolean(l.instant_book),
          l.latitude ?? null,
          l.longitude ?? null,
          existing.rows[0].id,
        ],
      );
      continue;
    }
    await pool.query(
      `INSERT INTO stays.listings (
        host_id, title, description, property_type, room_type, city, country, address,
        price_per_night, cleaning_fee, max_guests, bedrooms, beds, baths, amenities, photos,
        listing_status, is_active, instant_book, offering_type, latitude, longitude
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15::jsonb,$16::jsonb,'published',true,$17,'home',$18,$19)`,
      [
        hostId,
        l.title,
        l.description,
        l.property_type,
        l.room_type,
        l.city,
        l.country,
        l.address,
        l.price_per_night,
        l.cleaning_fee,
        l.max_guests,
        l.bedrooms,
        l.beds,
        l.baths,
        JSON.stringify(l.amenities),
        photos,
        Boolean(l.instant_book),
        l.latitude ?? null,
        l.longitude ?? null,
      ],
    );
  }

  console.log(`[stays] upserted curated homes: ${TARGET_LISTING_COUNT}`);
}

export async function localizeExistingHomeListings(hostId: number): Promise<void> {
  const rows = await pool.query<{ id: number }>(
    `SELECT id FROM stays.listings WHERE host_id = $1 AND offering_type = 'home' ORDER BY id`,
    [hostId],
  );
  for (let i = 0; i < rows.rows.length; i++) {
    const seed = CURATED_HOMES[i];
    if (!seed) break;
    const id = rows.rows[i]!.id;
    await pool.query(
      `UPDATE stays.listings SET
        title = $1, description = $2, property_type = $3, city = $4, country = $5, address = $6,
        price_per_night = $7, cleaning_fee = $8, max_guests = $9, bedrooms = $10, beds = $11, baths = $12,
        amenities = $13::jsonb, photos = $14::jsonb, instant_book = $15, updated_at = NOW()
       WHERE id = $16`,
      [
        seed.title,
        seed.description,
        seed.property_type,
        seed.city,
        seed.country,
        seed.address,
        seed.price_per_night,
        seed.cleaning_fee,
        seed.max_guests,
        seed.bedrooms,
        seed.beds,
        seed.baths,
        JSON.stringify(seed.amenities),
        JSON.stringify(ensureMinPhotos(seed.photos, seed.city)),
        Boolean(seed.instant_book),
        id,
      ],
    );
  }
  if (rows.rowCount) console.log(`[stays] synced ${rows.rowCount} curated homes`);
}

export async function refreshDemoListingPhotos(hostId: number): Promise<void> {
  const rows = await pool.query<{ id: number; offering_type: string }>(
    `SELECT id, offering_type FROM stays.listings WHERE host_id = $1 AND offering_type = 'home' ORDER BY id`,
    [hostId],
  );
  for (let i = 0; i < rows.rows.length; i++) {
    const seed = CURATED_HOMES[i];
    if (!seed) continue;
    await pool.query(`UPDATE stays.listings SET photos = $1::jsonb, updated_at = NOW() WHERE id = $2`, [
      JSON.stringify(ensureMinPhotos(seed.photos, seed.city)),
      rows.rows[i]!.id,
    ]);
  }
  if (rows.rowCount) console.log(`[stays] refreshed curated home photos (${rows.rowCount})`);
}
