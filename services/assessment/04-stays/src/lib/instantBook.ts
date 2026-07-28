/**
 * Instant-book resolution for stays.
 *
 * - Listing off → never instant (unless selective dates? no: master flag required).
 * - instant_book + !selective → every night is instant (legacy “all nights”).
 * - instant_book + selective → only nights in instant_book_dates.
 * - Mixed stay (any night not instant) → whole booking is request_to_book.
 */

import { asDateStr, eachNightInRange } from './availabilityCalendar.js';

export type InstantBookListingFields = {
  instant_book?: boolean | null;
  instant_book_selective?: boolean | null;
  instant_book_dates?: unknown;
};

export function parseInstantBookDates(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return [...new Set(raw.map((d) => asDateStr(d)).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)))].sort();
}

export function isNightInstantBookable(
  night: string,
  listing: InstantBookListingFields,
  globalEnabled: boolean,
): boolean {
  if (!globalEnabled) return false;
  if (!listing.instant_book) return false;
  if (!listing.instant_book_selective) return true;
  const set = new Set(parseInstantBookDates(listing.instant_book_dates));
  return set.has(asDateStr(night));
}

/** True only when every occupied night [checkIn, checkOut) is instant-eligible. */
export function isStayInstantBookable(
  checkIn: string,
  checkOut: string,
  listing: InstantBookListingFields,
  globalEnabled: boolean,
): boolean {
  if (!globalEnabled || !listing.instant_book) return false;
  const nights = eachNightInRange(checkIn, checkOut);
  if (nights.length === 0) return false;
  if (!listing.instant_book_selective) return true;
  const set = new Set(parseInstantBookDates(listing.instant_book_dates));
  return nights.every((n) => set.has(n));
}
