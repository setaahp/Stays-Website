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
};

const TARGET_LISTING_COUNT = 50;

export const CITIES: Array<{ city: string; country: string; area: string }> = [
  { city: 'Tehran', country: 'Iran', area: 'Vanak' },
  { city: 'Tehran', country: 'Iran', area: 'Tajrish' },
  { city: 'Tehran', country: 'Iran', area: 'Saadat Abad' },
  { city: 'Isfahan', country: 'Iran', area: 'Old town' },
  { city: 'Isfahan', country: 'Iran', area: 'Jolfa' },
  { city: 'Shiraz', country: 'Iran', area: 'Hafez district' },
  { city: 'Shiraz', country: 'Iran', area: 'Eram Garden area' },
  { city: 'Mashhad', country: 'Iran', area: 'City center' },
  { city: 'Tabriz', country: 'Iran', area: 'El Goli' },
  { city: 'Bandar Abbas', country: 'Iran', area: 'Coast road' },
  { city: 'Kish', country: 'Iran', area: 'Marine boulevard' },
  { city: 'Yazd', country: 'Iran', area: 'Historic lanes' },
  { city: 'Rasht', country: 'Iran', area: 'Sardar Jangal' },
  { city: 'Qom', country: 'Iran', area: 'Near shrine' },
  { city: 'Kerman', country: 'Iran', area: 'Bazaar quarter' },
];

/** Real city photos from Wikimedia Commons (Iran landmarks & streets) */
const CITY_PHOTOS: Record<string, string[]> = {
  Tehran: [
    'https://upload.wikimedia.org/wikipedia/commons/thumb/8/87/2018-09-26_Iran%2C_Tehran%2C_Azadi_Tower_%281%29.jpg/1280px-2018-09-26_Iran%2C_Tehran%2C_Azadi_Tower_%281%29.jpg',
    'https://upload.wikimedia.org/wikipedia/commons/thumb/6/65/2018-09-26_Iran%2C_Tehran%2C_Azadi_Tower_%282%29.jpg/1280px-2018-09-26_Iran%2C_Tehran%2C_Azadi_Tower_%282%29.jpg',
    'https://upload.wikimedia.org/wikipedia/commons/thumb/7/70/2018-09-26_Iran%2C_Tehran%2C_Azadi_Tower_%283%29.jpg/1280px-2018-09-26_Iran%2C_Tehran%2C_Azadi_Tower_%283%29.jpg',
    'https://upload.wikimedia.org/wikipedia/commons/thumb/0/0f/Tabiat-Bridge-by-DIBA-group.jpg/1280px-Tabiat-Bridge-by-DIBA-group.jpg',
    'https://upload.wikimedia.org/wikipedia/commons/thumb/c/ce/Palacio_de_Golest%C3%A1n%2C_Teher%C3%A1n%2C_Ir%C3%A1n%2C_2016-09-17%2C_DD_24-26_HDR.jpg/1280px-Palacio_de_Golest%C3%A1n%2C_Teher%C3%A1n%2C_Ir%C3%A1n%2C_2016-09-17%2C_DD_24-26_HDR.jpg',
    'https://upload.wikimedia.org/wikipedia/commons/thumb/f/f0/Vista_de_Teher%C3%A1n_desde_la_Torre_Milad%2C_Ir%C3%A1n%2C_2016-09-17%2C_DD_74.jpg/1280px-Vista_de_Teher%C3%A1n_desde_la_Torre_Milad%2C_Ir%C3%A1n%2C_2016-09-17%2C_DD_74.jpg',
  ],
  Isfahan: [
    'https://upload.wikimedia.org/wikipedia/commons/thumb/0/06/Naghsh-e_Jahan_Square.jpg/1280px-Naghsh-e_Jahan_Square.jpg',
    'https://upload.wikimedia.org/wikipedia/commons/thumb/6/65/Isfahan_Lotfollah_mosque_ceiling_symmetric.jpg/1280px-Isfahan_Lotfollah_mosque_ceiling_symmetric.jpg',
    'https://upload.wikimedia.org/wikipedia/commons/thumb/9/9b/Mezquita_Shah%2C_Isfah%C3%A1n%2C_Ir%C3%A1n%2C_2016-09-20%2C_DD_64.jpg/1280px-Mezquita_Shah%2C_Isfah%C3%A1n%2C_Ir%C3%A1n%2C_2016-09-20%2C_DD_64.jpg',
    'https://upload.wikimedia.org/wikipedia/commons/thumb/1/13/Ali_Gholi_Agha_hammam%2C_Isfahan%2C_Iran.jpg/1280px-Ali_Gholi_Agha_hammam%2C_Isfahan%2C_Iran.jpg',
    'https://upload.wikimedia.org/wikipedia/commons/thumb/b/bb/Si-o-se_Pol_5.JPG/1280px-Si-o-se_Pol_5.JPG',
    'https://upload.wikimedia.org/wikipedia/commons/thumb/7/74/Naqsh-e_Jahan_Square_from_the_gheisariye_Vault.jpg/1280px-Naqsh-e_Jahan_Square_from_the_gheisariye_Vault.jpg',
  ],
  Shiraz: [
    'https://upload.wikimedia.org/wikipedia/commons/thumb/5/5b/Persepolis_in_Shiraz_1.jpg/1280px-Persepolis_in_Shiraz_1.jpg',
    'https://upload.wikimedia.org/wikipedia/commons/thumb/7/7a/Persepolis_in_Shiraz_2.jpg/1280px-Persepolis_in_Shiraz_2.jpg',
    'https://upload.wikimedia.org/wikipedia/commons/thumb/1/1f/Mausoleo_de_Hafez%2C_Shiraz%2C_Ir%C3%A1n%2C_2016-09-24%2C_DD_12-14_HDR.jpg/1280px-Mausoleo_de_Hafez%2C_Shiraz%2C_Ir%C3%A1n%2C_2016-09-24%2C_DD_12-14_HDR.jpg',
    'https://upload.wikimedia.org/wikipedia/commons/thumb/2/21/Ba%C3%B1os_de_Vakil%2C_Shiraz%2C_Ir%C3%A1n%2C_2016-09-24%2C_DD_36-38_HDR.jpg/1280px-Ba%C3%B1os_de_Vakil%2C_Shiraz%2C_Ir%C3%A1n%2C_2016-09-24%2C_DD_36-38_HDR.jpg',
    'https://upload.wikimedia.org/wikipedia/commons/thumb/8/89/Mausoleo_de_Emir_Ali%2C_Shiraz%2C_Ir%C3%A1n%2C_2016-09-24%2C_DD_21-23_HDR.jpg/1280px-Mausoleo_de_Emir_Ali%2C_Shiraz%2C_Ir%C3%A1n%2C_2016-09-24%2C_DD_21-23_HDR.jpg',
    'https://upload.wikimedia.org/wikipedia/commons/thumb/4/43/Eram_Garden_Shiraz.jpg/1280px-Eram_Garden_Shiraz.jpg',
  ],
  Mashhad: [
    'https://upload.wikimedia.org/wikipedia/commons/thumb/5/59/Imam_Reza_shrine.jpg/1280px-Imam_Reza_shrine.jpg',
    'https://upload.wikimedia.org/wikipedia/commons/a/a5/Imam_Reza_Shrine_in_his_birthday_anniversary_01.jpg',
    'https://upload.wikimedia.org/wikipedia/commons/d/d8/Golden_Dome%2C_Imam_Reza_shrine_-_late_1920s.jpg',
    'https://upload.wikimedia.org/wikipedia/commons/thumb/1/15/5_%28%D9%85%D8%B9%D9%85%D8%A7%D8%B1%DB%8C_%D8%AD%D8%B1%D9%85_%D8%A7%D9%85%D8%A7%D9%85_%D8%B1%D8%B6%D8%A7_%28%D8%B9.jpg/1280px-5_%28%D9%85%D8%B9%D9%85%D8%A7%D8%B1%DB%8C_%D8%AD%D8%B1%D9%85_%D8%A7%D9%85%D8%A7%D9%85_%D8%B1%D8%B6%D8%A7_%28%D8%B9.jpg',
  ],
  Tabriz: [
    'https://upload.wikimedia.org/wikipedia/commons/thumb/9/90/Kabood_%28Blue%29_mosque%2C_Tabriz%2C_Iran.jpg/1280px-Kabood_%28Blue%29_mosque%2C_Tabriz%2C_Iran.jpg',
    'https://upload.wikimedia.org/wikipedia/commons/thumb/2/23/Landscape_of_Tabriz_06.jpg/1280px-Landscape_of_Tabriz_06.jpg',
    'https://upload.wikimedia.org/wikipedia/commons/thumb/9/98/Behnam%27s_House%2C_Sahand_University_of_Technology%2C_Tabriz%2C_Azerbaijan%2C_Iran%2C_08-19-2006.jpg/1280px-Behnam%27s_House%2C_Sahand_University_of_Technology%2C_Tabriz%2C_Azerbaijan%2C_Iran%2C_08-19-2006.jpg',
    'https://upload.wikimedia.org/wikipedia/commons/thumb/6/6f/El_Goli_Tabriz.jpg/1280px-El_Goli_Tabriz.jpg',
    'https://upload.wikimedia.org/wikipedia/commons/thumb/9/9e/Tabriz_Bazaar.jpg/1280px-Tabriz_Bazaar.jpg',
  ],
  'Bandar Abbas': [
    'https://upload.wikimedia.org/wikipedia/commons/thumb/3/36/Bandar_Abbas%2C_Hormozgan_Province%2C_Iran_-_panoramio.jpg/1280px-Bandar_Abbas%2C_Hormozgan_Province%2C_Iran_-_panoramio.jpg',
    'https://upload.wikimedia.org/wikipedia/commons/thumb/a/a8/A_vendor_woman_in_bandar_abbas_bazaar.jpg/1280px-A_vendor_woman_in_bandar_abbas_bazaar.jpg',
    'https://upload.wikimedia.org/wikipedia/commons/thumb/8/8c/Kish_island%2CIran%2Cpersian_golf_01.jpg/1280px-Kish_island%2CIran%2Cpersian_golf_01.jpg',
    'https://upload.wikimedia.org/wikipedia/commons/thumb/0/00/Gull_-_Kish_Island.jpg/1280px-Gull_-_Kish_Island.jpg',
    'https://upload.wikimedia.org/wikipedia/commons/thumb/a/ad/Kish_Island_Underground_City_Iran.jpg/1280px-Kish_Island_Underground_City_Iran.jpg',
  ],
  Kish: [
    'https://upload.wikimedia.org/wikipedia/commons/thumb/0/00/Gull_-_Kish_Island.jpg/1280px-Gull_-_Kish_Island.jpg',
    'https://upload.wikimedia.org/wikipedia/commons/thumb/a/ad/Kish_Island_Underground_City_Iran.jpg/1280px-Kish_Island_Underground_City_Iran.jpg',
    'https://upload.wikimedia.org/wikipedia/commons/thumb/c/c8/Kish_Islan_Qanat.jpg/1280px-Kish_Islan_Qanat.jpg',
    'https://upload.wikimedia.org/wikipedia/commons/thumb/8/8c/Kish_island%2CIran%2Cpersian_golf_01.jpg/1280px-Kish_island%2CIran%2Cpersian_golf_01.jpg',
    'https://upload.wikimedia.org/wikipedia/commons/thumb/3/36/Bandar_Abbas%2C_Hormozgan_Province%2C_Iran_-_panoramio.jpg/1280px-Bandar_Abbas%2C_Hormozgan_Province%2C_Iran_-_panoramio.jpg',
  ],
  Yazd: [
    'https://upload.wikimedia.org/wikipedia/commons/thumb/f/fd/20110102_Zoroastrian_Towers_of_Silence_Yazd_Iran.jpg/1280px-20110102_Zoroastrian_Towers_of_Silence_Yazd_Iran.jpg',
    'https://upload.wikimedia.org/wikipedia/commons/thumb/4/41/20110103_Jame-e_Kabir_and_Roknedin_Mauseleum_Yazd_Iran.jpg/1280px-20110103_Jame-e_Kabir_and_Roknedin_Mauseleum_Yazd_Iran.jpg',
    'https://upload.wikimedia.org/wikipedia/commons/thumb/0/00/Amir_Chakhmaq_Complex%2C_Yazd.jpg/1280px-Amir_Chakhmaq_Complex%2C_Yazd.jpg',
    'https://upload.wikimedia.org/wikipedia/commons/thumb/e/e8/Yazd_Windcatcher.jpg/1280px-Yazd_Windcatcher.jpg',
    'https://upload.wikimedia.org/wikipedia/commons/thumb/f/fa/IRIR_60-819_Bafq_-_Yazd%2C_Iran_6.jpg/1280px-IRIR_60-819_Bafq_-_Yazd%2C_Iran_6.jpg',
  ],
  Rasht: [
    'https://upload.wikimedia.org/wikipedia/commons/thumb/5/56/Rasht_City_Hall%2C_Gilan_Province%2C_Rasht-iran.jpg/1280px-Rasht_City_Hall%2C_Gilan_Province%2C_Rasht-iran.jpg',
    'https://upload.wikimedia.org/wikipedia/commons/thumb/4/40/District_3%2C_Rasht%2C_Gilan_Province%2C_Iran_-_panoramio.jpg/1280px-District_3%2C_Rasht%2C_Gilan_Province%2C_Iran_-_panoramio.jpg',
    'https://upload.wikimedia.org/wikipedia/commons/thumb/d/d6/Gilan%2C_Rasht_-_Astara_Rd%2C_Iran_-_panoramio.jpg/1280px-Gilan%2C_Rasht_-_Astara_Rd%2C_Iran_-_panoramio.jpg',
    'https://upload.wikimedia.org/wikipedia/commons/thumb/8/89/Gilan_Province%2C_Rasht_-_Astara_Rd%2C_Iran_-_panoramio.jpg/1280px-Gilan_Province%2C_Rasht_-_Astara_Rd%2C_Iran_-_panoramio.jpg',
    'https://upload.wikimedia.org/wikipedia/commons/thumb/7/7d/Iran_Hotel_%28Rasht%29_at_night.jpg/1280px-Iran_Hotel_%28Rasht%29_at_night.jpg',
  ],
  Qom: [
    'https://upload.wikimedia.org/wikipedia/commons/thumb/4/44/Fatima_Masumeh_Shrine%2C_Qom%2C_Iran.jpg/1280px-Fatima_Masumeh_Shrine%2C_Qom%2C_Iran.jpg',
    'https://upload.wikimedia.org/wikipedia/commons/thumb/0/00/Ceiling_of_a_shabestan_in_Fatima_Masumeh_Shrine%2C_Qom%2C_Iran.jpg/1280px-Ceiling_of_a_shabestan_in_Fatima_Masumeh_Shrine%2C_Qom%2C_Iran.jpg',
    'https://upload.wikimedia.org/wikipedia/commons/thumb/7/7d/One_of_the_iwan_ceilings_of_Fatima_Masumeh_Shrine_in_atabki_sahn%2C_Qom%2C_Iran.jpg/1280px-One_of_the_iwan_ceilings_of_Fatima_Masumeh_Shrine_in_atabki_sahn%2C_Qom%2C_Iran.jpg',
  ],
  Kerman: [
    'https://upload.wikimedia.org/wikipedia/commons/thumb/2/2c/Ganjali_Khan_Complex%2C_Kerman.jpg/1280px-Ganjali_Khan_Complex%2C_Kerman.jpg',
    'https://upload.wikimedia.org/wikipedia/commons/thumb/a/ad/Ganjali_Khan_Complex%2C_Kerman_01.jpg/1280px-Ganjali_Khan_Complex%2C_Kerman_01.jpg',
    'https://upload.wikimedia.org/wikipedia/commons/thumb/f/f0/Ganjali_Khan_Complex%2C_Kerman_02.jpg/1280px-Ganjali_Khan_Complex%2C_Kerman_02.jpg',
    'https://upload.wikimedia.org/wikipedia/commons/thumb/9/93/Ba%C3%B1os_de_Ganjali-khan%2C_Kerman%2C_Ir%C3%A1n%2C_2016-09-22%2C_DD_42.jpg/1280px-Ba%C3%B1os_de_Ganjali-khan%2C_Kerman%2C_Ir%C3%A1n%2C_2016-09-22%2C_DD_42.jpg',
    'https://upload.wikimedia.org/wikipedia/commons/thumb/9/97/Shahdad_Kaluts.jpg/1280px-Shahdad_Kaluts.jpg',
  ],
};

const DEFAULT_PHOTOS = CITY_PHOTOS.Tehran!;

const PROPERTY_TYPES = ['apartment', 'house', 'villa', 'townhouse', 'cabin'] as const;
const ROOM_TYPES = ['entire_place', 'private_room', 'shared_room'] as const;
const AMENITY_POOL = [
  'wifi',
  'kitchen',
  'washer',
  'ac',
  'parking',
  'pool',
  'breakfast',
  'beach_access',
  'workspace',
  'tv',
  'heating',
  'elevator',
];

const TITLE_STEMS = [
  'Bright {type} in {city}',
  'Cozy stay in {area}, {city}',
  'Stylish {type} with city views',
  'Quiet retreat near {area}',
  'Family-friendly home in {city}',
  'Designer {type} in {city}',
  'Sunny corner unit in {area}',
  'Walkable {type} in {city}',
  'Newly renovated space in {city}',
  'Charming {type} by {area}',
];

function pick<T>(arr: readonly T[], index: number): T {
  return arr[index % arr.length]!;
}

export function photosForCity(city: string, listingId: number): string[] {
  const pool = CITY_PHOTOS[city] ?? DEFAULT_PHOTOS;
  const count = 5 + (listingId % 4);
  const photos: string[] = [];
  const offset = listingId % pool.length;
  for (let i = 0; i < count; i++) {
    const url = pool[(offset + i) % pool.length]!;
    if (!photos.includes(url)) photos.push(url);
  }
  return photos.length ? photos : [...DEFAULT_PHOTOS.slice(0, 5)];
}

function pickPhotos(city: string, index: number): string[] {
  return photosForCity(city, index + 1);
}

function pickAmenities(index: number): string[] {
  const count = 3 + (index % 5);
  const out: string[] = [];
  for (let i = 0; i < count; i++) {
    const a = pick(AMENITY_POOL, index + i);
    if (!out.includes(a)) out.push(a);
  }
  return out;
}

export function generateListingSeeds(count: number, startIndex = 0): ListingSeed[] {
  const listings: ListingSeed[] = [];
  for (let i = 0; i < count; i++) {
    const n = startIndex + i;
    const loc = pick(CITIES, n);
    const property_type = pick(PROPERTY_TYPES, n);
    const room_type = pick(ROOM_TYPES, n);
    const stem = pick(TITLE_STEMS, n)
      .replace('{city}', loc.city)
      .replace('{area}', loc.area)
      .replace('{type}', property_type.replace('_', ' '));
    const bedrooms = 1 + (n % 4);
    const beds = bedrooms + (n % 2);
    const baths = 1 + (n % 3);
    const max_guests = Math.min(8, beds + 1 + (n % 3));
    const price = 30 + (n % 12) * 15 + (room_type === 'entire_place' ? 20 : 0);
    listings.push({
      title: stem,
      description: `Welcoming ${room_type.replace(/_/g, ' ')} in ${loc.area}, ${loc.city}. Great for short trips and longer stays. Listing #${n + 1}.`,
      property_type,
      room_type,
      city: loc.city,
      country: loc.country,
      address: `${loc.city}, ${loc.area}`,
      price_per_night: price,
      cleaning_fee: 5 + (n % 4) * 5,
      max_guests,
      bedrooms,
      beds,
      baths,
      amenities: pickAmenities(n),
      photos: pickPhotos(loc.city, n),
      instant_book: n % 5 === 0,
    });
  }
  return listings;
}

export async function ensureBulkListings(hostId: number): Promise<void> {
  const count = await pool.query<{ c: number }>(
    `SELECT COUNT(*)::int AS c FROM stays.listings WHERE host_id = $1 AND offering_type = 'home'`,
    [hostId],
  );
  const have = count.rows[0]?.c ?? 0;
  if (have >= TARGET_LISTING_COUNT) return;

  const needed = TARGET_LISTING_COUNT - have;
  const seeds = generateListingSeeds(needed, have);

  for (const l of seeds) {
    await pool.query(
      `INSERT INTO stays.listings (
        host_id, title, description, property_type, room_type, city, country, address,
        price_per_night, cleaning_fee, max_guests, bedrooms, beds, baths, amenities, photos,
        listing_status, is_active, instant_book, offering_type
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15::jsonb,$16::jsonb,'published',true,$17,'home')`,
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
        JSON.stringify(l.photos),
        Boolean(l.instant_book),
      ],
    );
  }

  console.log(`[stays] added ${needed} listings (${have} → ${TARGET_LISTING_COUNT})`);
}

export async function refreshDemoListingPhotos(hostId: number): Promise<void> {
  const rows = await pool.query<{ id: number; city: string }>(
    'SELECT id, city FROM stays.listings WHERE host_id = $1',
    [hostId],
  );
  for (const row of rows.rows) {
    const photos = photosForCity(row.city, row.id);
    await pool.query('UPDATE stays.listings SET photos = $1::jsonb, updated_at = NOW() WHERE id = $2', [
      JSON.stringify(photos),
      row.id,
    ]);
  }
  if (rows.rowCount) {
    console.log(`[stays] refreshed city photos for ${rows.rowCount} listings`);
  }
}
