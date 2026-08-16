/** Client-side mirror of server instant-book night rules. */

function asDateStr(value: string): string {
  return String(value).slice(0, 10);
}

function eachNightInRange(checkIn: string, checkOut: string): string[] {
  const days: string[] = [];
  let cur = asDateStr(checkIn);
  const end = asDateStr(checkOut);
  const addDay = (iso: string) => {
    const [y, m, d] = iso.split('-').map(Number);
    const dt = new Date(y, m - 1, d + 1);
    return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
  };
  while (cur < end) {
    days.push(cur);
    cur = addDay(cur);
  }
  return days;
}

export type InstantBookListingFields = {
  instant_book?: boolean | null;
  instant_book_selective?: boolean | null;
  instant_book_dates?: string[] | null;
};

export function isStayInstantBookable(
  checkIn: string,
  checkOut: string,
  listing: InstantBookListingFields,
  globalEnabled = true,
): boolean {
  if (!globalEnabled || !listing.instant_book) return false;
  const nights = eachNightInRange(checkIn, checkOut);
  if (nights.length === 0) return false;
  if (!listing.instant_book_selective) return true;
  const set = new Set((listing.instant_book_dates ?? []).map(asDateStr));
  return nights.every((n) => set.has(n));
}

export function isNightInstantBookable(
  night: string,
  listing: InstantBookListingFields,
  globalEnabled = true,
): boolean {
  if (!globalEnabled || !listing.instant_book) return false;
  if (!listing.instant_book_selective) return true;
  return (listing.instant_book_dates ?? []).map(asDateStr).includes(asDateStr(night));
}

/** Nights the host marked instant on their calendar (selective mode only). */
export function listingInstantNightMarkers(listing: InstantBookListingFields): string[] {
  if (!listing.instant_book || !listing.instant_book_selective) return [];
  return (listing.instant_book_dates ?? []).map(asDateStr);
}
