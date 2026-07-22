import type { Listing } from '../api/client';

export type HomeSection = {
  id: string;
  title: string;
  subtitle?: string;
  listings: Listing[];
};

function pickUnique(
  listings: Listing[],
  used: Set<number>,
  filter: (l: Listing) => boolean,
  limit: number,
): Listing[] {
  const out: Listing[] = [];
  for (const l of listings) {
    if (used.has(l.id)) continue;
    if (!filter(l)) continue;
    out.push(l);
    used.add(l.id);
    if (out.length >= limit) break;
  }
  return out;
}

export function buildHomeSections(listings: Listing[], recentIds: number[]): HomeSection[] {
  const used = new Set<number>();
  const sections: HomeSection[] = [];
  const byId = new Map(listings.map((l) => [l.id, l]));

  if (recentIds.length) {
    const recent = recentIds
      .map((id) => byId.get(id))
      .filter((l): l is Listing => Boolean(l))
      .slice(0, 10);
    recent.forEach((l) => used.add(l.id));
    if (recent.length) {
      sections.push({
        id: 'recent',
        title: 'ادامهٔ مسیر تو',
        subtitle: 'همان‌جا که قبلاً نگاه کرده بودی',
        listings: recent,
      });
    }
  }

  const isfahan = pickUnique(
    listings,
    used,
    (l) =>
      l.city === 'اصفهان' ||
      l.city === 'Isfahan' ||
      l.title.includes('اصفهان') ||
      l.title.includes('نقش جهان') ||
      (l.address?.includes('جلفا') ?? false),
    10,
  );
  if (isfahan.length) {
    sections.push({
      id: 'isfahan',
      title: 'نزدیک نقش جهان',
      subtitle: 'اقامتگاه‌هایی دور میدان تاریخی اصفهان',
      listings: isfahan,
    });
  }

  const flexible = pickUnique(listings, used, (l) => l.cancellation_policy === 'flexible', 10);
  if (flexible.length) {
    sections.push({
      id: 'flexible',
      title: 'با خیال راحت',
      subtitle: 'لغو رایگان تا ۲۴ ساعت قبل از ورود',
      listings: flexible,
    });
  }

  let popular = pickUnique(
    listings,
    used,
    (l) =>
      (l.offering_type === 'experience' || l.offering_type === 'service') &&
      Number(l.avg_rating ?? 0) >= 3.5,
    10,
  );
  if (popular.length < 4) {
    popular = [
      ...popular,
      ...pickUnique(
        listings,
        used,
        (l) => l.offering_type === 'experience' || l.offering_type === 'service',
        10 - popular.length,
      ),
    ];
  }
  if (popular.length) {
    sections.push({
      id: 'popular-offerings',
      title: 'تجربه‌ها و خدمات محلی',
      subtitle: 'پیاده‌روی، آشپزی، میزبانی و خدمات خانه',
      listings: popular,
    });
  }

  const homes = pickUnique(listings, used, (l) => (l.offering_type ?? 'home') === 'home', 12);
  if (homes.length) {
    sections.push({
      id: 'homes',
      title: 'خانه‌های منتخب',
      subtitle: 'جاهایی برای آرام گرفتن',
      listings: homes,
    });
  }

  const rest = listings.filter((l) => !used.has(l.id)).slice(0, 12);
  if (rest.length) {
    sections.push({
      id: 'more',
      title: 'باز هم برای کشف',
      listings: rest,
    });
  }

  return sections;
}
