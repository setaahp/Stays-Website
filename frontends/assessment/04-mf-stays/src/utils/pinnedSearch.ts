/** Build `/search` URL for homepage category cards — always uses full SearchPage (map + pins). */
export function buildPinnedSearchUrl(input: {
  pinnedListingId: number;
  pinnedReason: string;
  offeringType?: 'home' | 'experience' | 'service';
  city?: string;
  guests?: number;
  extra?: Record<string, string>;
}): string {
  const q = new URLSearchParams();
  q.set('pinned_listing_id', String(input.pinnedListingId));
  q.set('pinned_reason', input.pinnedReason);
  if (input.offeringType) q.set('offering_type', input.offeringType);
  if (input.city) q.set('city', input.city);
  if (input.guests != null) q.set('guests', String(Math.max(1, input.guests)));
  if (input.extra) {
    for (const [key, value] of Object.entries(input.extra)) {
      if (value) q.set(key, value);
    }
  }
  return `/search?${q.toString()}`;
}
