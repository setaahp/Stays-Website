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
  { category: 'cooking', preset: 'persian_dinner', label: 'Persian dinner class', duration: 150 },
  { category: 'cooking', preset: 'bread_baking', label: 'Traditional bread baking', duration: 120 },
  { category: 'cooking', preset: 'street_food', label: 'Street food walk', duration: 180 },
  { category: 'cooking', preset: 'home_cooking', label: 'Cook in a local home', duration: 150 },
  { category: 'pottery', preset: 'wheel_throwing', label: 'Wheel throwing intro', duration: 120 },
  { category: 'pottery', preset: 'glazing', label: 'Glazing workshop', duration: 90 },
  { category: 'pottery', preset: 'miniature', label: 'Miniature painting', duration: 120 },
  { category: 'pottery', preset: 'calligraphy', label: 'Persian calligraphy', duration: 90 },
  { category: 'lecture', preset: 'history_talk', label: 'Local history talk', duration: 90 },
  { category: 'lecture', preset: 'storytelling', label: 'Storytelling evening', duration: 120 },
  { category: 'lecture', preset: 'startup_mentor', label: 'Startup mentoring session', duration: 60 },
  { category: 'lecture', preset: 'language_exchange', label: 'Language exchange', duration: 90 },
  { category: 'outdoor', preset: 'mountain_hike', label: 'Mountain hike', duration: 180 },
  { category: 'outdoor', preset: 'desert_camp', label: 'Desert camping', duration: 240 },
  { category: 'outdoor', preset: 'bird_watching', label: 'Bird watching', duration: 150 },
  { category: 'outdoor', preset: 'cycling_tour', label: 'Cycling tour', duration: 120 },
  { category: 'art', preset: 'gallery_tour', label: 'Gallery tour', duration: 90 },
  { category: 'art', preset: 'live_music', label: 'Live traditional music', duration: 120 },
  { category: 'art', preset: 'theater', label: 'Theater performance', duration: 150 },
  { category: 'art', preset: 'photo_walk', label: 'Photography walk', duration: 120 },
  { category: 'wellness', preset: 'yoga', label: 'Yoga session', duration: 75 },
  { category: 'wellness', preset: 'meditation', label: 'Guided meditation', duration: 60 },
  { category: 'wellness', preset: 'breathwork', label: 'Breathwork class', duration: 60 },
  { category: 'wellness', preset: 'spa_ritual', label: 'Traditional spa ritual', duration: 90 },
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
    label: 'Bridal makeup',
    packages: [
      { id: 'trial', label: 'Bridal trial', price: 60 },
      { id: 'day', label: 'Wedding day makeup', price: 120 },
    ],
  },
  {
    category: 'beauty',
    preset: 'everyday_makeup',
    label: 'Everyday makeup',
    packages: [
      { id: 'basic', label: 'Basic look', price: 45 },
      { id: 'premium', label: 'Premium look', price: 70 },
    ],
  },
  {
    category: 'beauty',
    preset: 'hair_styling',
    label: 'Hair styling',
    packages: [
      { id: 'style', label: 'Styling session', price: 55 },
      { id: 'cut_style', label: 'Cut and style', price: 85 },
    ],
  },
  {
    category: 'beauty',
    preset: 'manicure',
    label: 'Manicure & nails',
    packages: [
      { id: 'classic', label: 'Classic manicure', price: 35 },
      { id: 'gel', label: 'Gel manicure', price: 50 },
    ],
  },
  {
    category: 'photography',
    preset: 'portrait',
    label: 'Portrait session',
    packages: [
      { id: '1hr', label: '1 hour session', price: 90 },
      { id: '2hr', label: '2 hour session', price: 150 },
    ],
  },
  {
    category: 'photography',
    preset: 'wedding',
    label: 'Wedding photography',
    packages: [
      { id: 'half', label: 'Half-day coverage', price: 250 },
      { id: 'full', label: 'Full-day coverage', price: 450 },
    ],
  },
  {
    category: 'photography',
    preset: 'product',
    label: 'Product photos',
    packages: [
      { id: '10', label: '10 product shots', price: 80 },
      { id: '25', label: '25 product shots', price: 160 },
    ],
  },
  {
    category: 'photography',
    preset: 'family',
    label: 'Family photoshoot',
    packages: [
      { id: 'outdoor', label: 'Outdoor session', price: 100 },
      { id: 'studio', label: 'Studio session', price: 120 },
    ],
  },
  {
    category: 'cleaning',
    preset: '1br_clean',
    label: '1 bedroom clean',
    packages: [
      { id: '1br', label: '1 bedroom clean', price: 70 },
      { id: '1br_deep', label: '1 bedroom deep clean', price: 95 },
    ],
  },
  {
    category: 'cleaning',
    preset: '2br_clean',
    label: '2 bedroom clean',
    packages: [
      { id: '2br', label: '2 bedroom clean', price: 100 },
      { id: '2br_deep', label: '2 bedroom deep clean', price: 140 },
    ],
  },
  {
    category: 'cleaning',
    preset: 'deep_clean',
    label: 'Deep clean',
    packages: [
      { id: 'standard', label: 'Standard deep clean', price: 130 },
      { id: 'premium', label: 'Premium deep clean', price: 180 },
    ],
  },
  {
    category: 'cleaning',
    preset: 'move_out',
    label: 'Move-out cleaning',
    packages: [
      { id: 'apt', label: 'Apartment move-out', price: 150 },
      { id: 'house', label: 'House move-out', price: 220 },
    ],
  },
  {
    category: 'repair',
    preset: 'plumbing',
    label: 'Plumbing visit',
    packages: [
      { id: 'inspect', label: 'Inspection visit', price: 50 },
      { id: 'repair', label: 'Repair visit', price: 90 },
    ],
  },
  {
    category: 'repair',
    preset: 'electrical',
    label: 'Electrical repair',
    packages: [
      { id: 'basic', label: 'Basic fix', price: 60 },
      { id: 'complex', label: 'Complex repair', price: 110 },
    ],
  },
  {
    category: 'repair',
    preset: 'appliance',
    label: 'Appliance fix',
    packages: [
      { id: 'diag', label: 'Diagnosis', price: 45 },
      { id: 'fix', label: 'Diagnosis + repair', price: 95 },
    ],
  },
  {
    category: 'repair',
    preset: 'ac_service',
    label: 'AC service',
    packages: [
      { id: 'service', label: 'AC service', price: 55 },
      { id: 'deep', label: 'Deep AC service', price: 85 },
    ],
  },
  {
    category: 'tutoring',
    preset: 'english',
    label: 'English tutoring',
    packages: [
      { id: '1hr', label: '1 hour lesson', price: 35 },
      { id: '5hr', label: '5 hour bundle', price: 150 },
    ],
  },
  {
    category: 'tutoring',
    preset: 'music',
    label: 'Music lesson',
    packages: [
      { id: 'trial', label: 'Trial lesson', price: 30 },
      { id: '4pack', label: '4-lesson pack', price: 110 },
    ],
  },
  {
    category: 'tutoring',
    preset: 'math',
    label: 'Math tutoring',
    packages: [
      { id: '1hr', label: '1 hour lesson', price: 40 },
      { id: '5hr', label: '5 hour bundle', price: 175 },
    ],
  },
  {
    category: 'tutoring',
    preset: 'coding',
    label: 'Coding lesson',
    packages: [
      { id: 'intro', label: 'Intro session', price: 45 },
      { id: 'project', label: 'Project coaching', price: 90 },
    ],
  },
  {
    category: 'catering',
    preset: 'home_party',
    label: 'Home party catering',
    packages: [
      { id: '10', label: 'Up to 10 guests', price: 180 },
      { id: '20', label: 'Up to 20 guests', price: 320 },
    ],
  },
  {
    category: 'catering',
    preset: 'corporate',
    label: 'Corporate lunch',
    packages: [
      { id: '15', label: '15-person lunch', price: 200 },
      { id: '30', label: '30-person lunch', price: 380 },
    ],
  },
  {
    category: 'catering',
    preset: 'bbq',
    label: 'BBQ setup',
    packages: [
      { id: 'basic', label: 'Basic BBQ setup', price: 150 },
      { id: 'premium', label: 'Premium BBQ setup', price: 250 },
    ],
  },
  {
    category: 'catering',
    preset: 'dessert_table',
    label: 'Dessert table',
    packages: [
      { id: 'small', label: 'Small dessert table', price: 120 },
      { id: 'large', label: 'Large dessert table', price: 220 },
    ],
  },
];

const EXPERIENCE_TITLE_STEMS = [
  '{label} in {city}',
  '{city} {label}',
  'Guided {label} — {area}',
  'Small-group {label} near {area}',
  'Authentic {label} experience in {city}',
];

const SERVICE_TITLE_STEMS = [
  '{label} — {city}',
  'On-demand {label} in {city}',
  '{city} {label} service',
  'Professional {label} — {area}',
  '{label} at your location in {city}',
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
      description: `Join a small-group ${activity.label.toLowerCase()} in ${loc.area}, ${loc.city}. Hosted by a local expert. Experience #${n + 1}.`,
      city: loc.city,
      country: loc.country,
      address: `${loc.area}, ${loc.city}`,
      price,
      max_guests: maxGuests,
      duration_minutes: activity.duration,
      photos: photosForCity(loc.city, n + 1000),
      instant_book: n % 4 !== 0,
      offering_profile: {
        category: activity.category,
        activity_preset: activity.preset,
        activity_custom: '',
        extra_notes: `Meet in ${loc.area}. All levels welcome.`,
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
      description: `Book ${activity.label.toLowerCase()} in ${loc.city}. Flexible scheduling and clear packages. Service #${n + 1}.`,
      city: loc.city,
      country: loc.country,
      address: `Service hub, ${loc.city}`,
      price: basePrice,
      max_guests: 4 + (n % 5),
      photos: photosForCity(loc.city, n + 2000).slice(0, 4),
      instant_book: n % 5 === 0,
      service_area: {
        type: 'cities',
        cities: [loc.city, loc.city.toLowerCase()],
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
      'Morning session',
      'Afternoon session',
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
    await seedSessions(svcId, 2, 1, ['9:00 AM slot', '2:00 PM slot'], 2 + (svcId % 4));
  }

  console.log(
    `[stays] added ${needExp} experiences (${haveExp} → ${TARGET_EXPERIENCE_COUNT}) and ${needSvc} services (${haveSvc} → ${TARGET_SERVICE_COUNT})`,
  );
}
