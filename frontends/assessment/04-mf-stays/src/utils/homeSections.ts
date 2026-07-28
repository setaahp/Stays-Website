import type { Listing } from '../api/client';

export type HomeSection = {
  id: string;
  title: string;
  subtitle?: string;
  listings: Listing[];
  href?: string;
};

function isHome(l: Listing) {
  return (l.offering_type ?? 'home') === 'home';
}

function byRating(a: Listing, b: Listing) {
  const ra = Number(a.avg_rating ?? 0);
  const rb = Number(b.avg_rating ?? 0);
  if (rb !== ra) return rb - ra;
  return (b.review_count ?? 0) - (a.review_count ?? 0);
}

/** Prefer unused items, then refill from pool so rails stay full for demo. */
function takeListings(
  pool: Listing[],
  used: Set<number>,
  filter: (l: Listing) => boolean,
  limit: number,
): Listing[] {
  const primary: Listing[] = [];
  const fallback: Listing[] = [];

  for (const l of pool) {
    if (!filter(l)) continue;
    if (!used.has(l.id)) primary.push(l);
    else fallback.push(l);
  }

  const out = [...primary, ...fallback].slice(0, limit);
  out.forEach((l) => used.add(l.id));
  return out;
}

export function buildHomeSections(listings: Listing[], recentIds: number[]): HomeSection[] {
  const used = new Set<number>();
  const sections: HomeSection[] = [];
  const homes = listings.filter(isHome);
  const pool = homes.length ? homes : listings;
  const byId = new Map(listings.map((l) => [l.id, l]));

  if (recentIds.length) {
    const recent = recentIds
      .map((id) => byId.get(id))
      .filter((l): l is Listing => Boolean(l))
      .slice(0, 10);
    if (recent.length) {
      recent.forEach((l) => used.add(l.id));
      sections.push({
        id: 'recent',
        title: 'ادامهٔ جستجو',
        subtitle: 'اقامتگاه‌هایی که اخیراً دیدی',
        listings: recent,
        href: '/search?offering_type=home',
      });
    }
  }

  const popularSorted = [...pool].sort(byRating);
  let popular = takeListings(
    popularSorted,
    used,
    (l) => Number(l.avg_rating ?? 0) >= 4 || (l.review_count ?? 0) >= 3,
    10,
  );
  if (popular.length < 4) {
    popular = [
      ...popular,
      ...takeListings(popularSorted, used, () => true, 10 - popular.length),
    ];
  }
  if (popular.length) {
    sections.push({
      id: 'popular',
      title: 'محبوب‌ترین اقامتگاه‌ها',
      subtitle: 'انتخاب کاربران در این هفته',
      listings: popular.slice(0, 10),
      href: '/search?offering_type=home&sort=rating',
    });
  }

  const newest = [...pool].sort((a, b) => b.id - a.id);
  let fresh = takeListings(newest, used, (l) => (l.review_count ?? 0) <= 3, 10);
  if (fresh.length < 4) {
    fresh = [...fresh, ...takeListings(newest, used, () => true, 10 - fresh.length)];
  }
  if (fresh.length) {
    sections.push({
      id: 'new',
      title: 'اقامتگاه‌های جدید',
      subtitle: 'تازه‌های این ماه روی ساباط',
      listings: fresh.slice(0, 10),
      href: '/search?offering_type=home',
    });
  }

  const cityHint =
    popular[0]?.city ||
    pool.find((l) => l.city)?.city ||
    'اصفهان';
  let nearby = takeListings(
    pool,
    used,
    (l) => l.city === cityHint || (l.address?.includes(cityHint) ?? false),
    10,
  );
  if (nearby.length < 4) {
    nearby = [...nearby, ...takeListings(pool, used, () => true, 10 - nearby.length)];
  }
  if (nearby.length) {
    sections.push({
      id: 'nearby',
      title: 'نزدیک شما',
      subtitle: `پیشنهادهایی اطراف ${cityHint}`,
      listings: nearby.slice(0, 10),
      href: `/search?city=${encodeURIComponent(cityHint)}`,
    });
  }

  let special = takeListings(
    pool,
    used,
    (l) => Boolean(l.instant_book) || (Number(l.avg_rating ?? 0) >= 4.8 && (l.review_count ?? 0) >= 5),
    10,
  );
  if (special.length < 4) {
    special = [...special, ...takeListings(pool, used, () => true, 10 - special.length)];
  }
  if (special.length) {
    sections.push({
      id: 'special',
      title: 'پیشنهادهای ویژه',
      subtitle: 'رزرو آنی و اقامتگاه‌های منتخب',
      listings: special.slice(0, 10),
      href: '/search?offering_type=home&instant_book=1',
    });
  }

  const experiences = takeListings(
    listings,
    used,
    (l) => l.offering_type === 'experience' || l.offering_type === 'service',
    10,
  );
  if (experiences.length) {
    sections.push({
      id: 'experiences',
      title: 'تجربه‌ها و سرویس‌ها',
      subtitle: 'با میزبان‌های محلی، فراتر از اقامت',
      listings: experiences,
      href: '/search?offering_type=experience',
    });
  }

  return sections;
}
