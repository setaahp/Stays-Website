import type { HostProfile, Listing, ListingReviewCategories, Review } from '../api/client';

export type ListingHighlight = {
  id: string;
  label: string;
};

export type BedroomCard = {
  index: number;
  label: string;
  bedLabel: string;
};

export type StarDistribution = Record<1 | 2 | 3 | 4 | 5, number>;

const CATEGORY_KEYS: Array<keyof ListingReviewCategories> = [
  'cleanliness',
  'accuracy',
  'check_in',
  'communication',
  'location',
  'value',
];

export function isSuperhost(host: HostProfile | null | undefined): boolean {
  if (!host) return false;
  return Number(host.avg_rating) >= 4.8 && Number(host.review_count) >= 8;
}

/** Same heuristic as listing cards — high rating + enough reviews. */
export function isGuestFavorite(listing: Pick<Listing, 'avg_rating' | 'review_count'> | null | undefined): boolean {
  if (!listing) return false;
  const rating = Number(listing.avg_rating ?? 0);
  const reviews = Number(listing.review_count ?? 0);
  return rating >= 4.9 && reviews >= 10;
}

const PROPERTY_TYPE_LABELS: Record<string, { fa: string; en: string }> = {
  villa: { fa: 'ویلا', en: 'villa' },
  house: { fa: 'خانه', en: 'house' },
  apartment: { fa: 'آپارتمان', en: 'apartment' },
  cabin: { fa: 'کلبه', en: 'cabin' },
  townhouse: { fa: 'تاون‌هاوس', en: 'townhouse' },
  guesthouse: { fa: 'مهمان‌سرا', en: 'guesthouse' },
  hotel: { fa: 'هتل', en: 'hotel' },
};

export function propertyTypeLabel(propertyType: string, locale: string): string {
  const mapped = PROPERTY_TYPE_LABELS[propertyType];
  if (mapped) return locale === 'fa' ? mapped.fa : mapped.en;
  return propertyType.replace(/_/g, ' ');
}

export function deriveListingHighlights(listing: Listing): ListingHighlight[] {
  const amenities = new Set(listing.amenities.map((a) => a.toLowerCase()));
  const items: ListingHighlight[] = [];

  if (amenities.has('self_check_in') || listing.instant_book) {
    items.push({ id: 'self_check_in', label: 'selfCheckIn' });
  }
  if (listing.cancellation_policy === 'flexible') {
    items.push({ id: 'free_cancel', label: 'freeCancellation' });
  }
  if (listing.avg_rating != null && Number(listing.avg_rating) >= 4.7) {
    items.push({ id: 'great_location', label: 'greatLocation' });
  } else if (amenities.has('parking') || amenities.has('beach_access')) {
    items.push({ id: 'great_location', label: 'greatLocation' });
  }
  if (listing.instant_book) {
    items.push({ id: 'instant_book', label: 'instantBookHighlight' });
  }
  if (amenities.has('wifi')) {
    items.push({ id: 'wifi', label: 'fastWifi' });
  }

  return items.slice(0, 4);
}

export function deriveBedroomCards(listing: Listing): BedroomCard[] {
  const count = Math.max(1, listing.bedrooms || 1);
  const totalBeds = Math.max(1, listing.beds || 1);
  const base = Math.floor(totalBeds / count);
  const remainder = totalBeds % count;

  return Array.from({ length: count }, (_, i) => {
    const beds = base + (i < remainder ? 1 : 0);
    const bedLabel = beds >= 2 ? 'bedDouble' : 'bedQueen';
    return {
      index: i + 1,
      label: 'bedroomLabel',
      bedLabel,
    };
  });
}

export function reviewStarDistribution(reviews: Review[]): StarDistribution {
  const dist: StarDistribution = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  for (const r of reviews) {
    const star = Math.min(5, Math.max(1, Math.round(Number(r.rating))));
    dist[star as 1 | 2 | 3 | 4 | 5] += 1;
  }
  return dist;
}

export function reviewCategoryAverages(
  reviews: Review[],
  hostCategories?: Partial<ListingReviewCategories> | null,
): Partial<ListingReviewCategories> {
  if (hostCategories && Object.keys(hostCategories).length > 0) {
    return hostCategories;
  }
  const sums: Partial<Record<keyof ListingReviewCategories, number>> = {};
  const counts: Partial<Record<keyof ListingReviewCategories, number>> = {};
  for (const r of reviews) {
    if (!r.categories) continue;
    for (const key of CATEGORY_KEYS) {
      const v = r.categories[key];
      if (v == null) continue;
      sums[key] = (sums[key] ?? 0) + Number(v);
      counts[key] = (counts[key] ?? 0) + 1;
    }
  }
  const out: Partial<ListingReviewCategories> = {};
  for (const key of CATEGORY_KEYS) {
    if (counts[key]) out[key] = (sums[key] ?? 0) / (counts[key] ?? 1);
  }
  return out;
}

export function hostYearsLabel(host: HostProfile): string {
  const years = new Date().getFullYear() - host.member_since_year;
  if (years <= 0) return 'newHost';
  return 'yearsHosting';
}

export function hostYearsCount(host: HostProfile): number {
  return Math.max(0, new Date().getFullYear() - host.member_since_year);
}

export function formatResponseTime(hours: number | undefined, locale: string): string {
  if (hours == null || Number.isNaN(hours)) return '—';
  if (hours < 1) return locale === 'fa' ? 'کمتر از یک ساعت' : 'Under an hour';
  if (hours < 24) {
    const n = Math.round(hours);
    return locale === 'fa' ? `${n.toLocaleString('fa-IR')} ساعت` : `${n} hours`;
  }
  const days = Math.round(hours / 24);
  return locale === 'fa' ? `${days.toLocaleString('fa-IR')} روز` : `${days} days`;
}
