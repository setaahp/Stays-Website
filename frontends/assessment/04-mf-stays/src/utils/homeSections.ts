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
        title: 'Recently viewed',
        subtitle: 'Pick up where you left off',
        listings: recent,
      });
    }
  }

  const isfahan = pickUnique(
    listings,
    used,
    (l) =>
      l.city === 'Isfahan' ||
      l.title.toLowerCase().includes('isfahan') ||
      l.title.toLowerCase().includes('naqsh') ||
      (l.address?.toLowerCase().includes('jolfa') ?? false),
    10,
  );
  if (isfahan.length) {
    sections.push({
      id: 'isfahan',
      title: 'Near Naqsh-e Jahan',
      subtitle: 'Stays around Isfahan’s historic square',
      listings: isfahan,
    });
  }

  const flexible = pickUnique(listings, used, (l) => l.cancellation_policy === 'flexible', 10);
  if (flexible.length) {
    sections.push({
      id: 'flexible',
      title: 'Free cancellation',
      subtitle: 'Cancel up to 24 hours before check-in',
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
      title: 'Popular experiences & services',
      subtitle: 'Tours, hikes, home services, and more',
      listings: popular,
    });
  }

  const homes = pickUnique(listings, used, (l) => (l.offering_type ?? 'home') === 'home', 12);
  if (homes.length) {
    sections.push({
      id: 'homes',
      title: 'Homes around the world',
      listings: homes,
    });
  }

  const rest = listings.filter((l) => !used.has(l.id)).slice(0, 12);
  if (rest.length) {
    sections.push({
      id: 'more',
      title: 'More to explore',
      listings: rest,
    });
  }

  return sections;
}
