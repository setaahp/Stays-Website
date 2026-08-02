/** Session attribution for host analytics booking sources. */

export type BookingSource = 'search' | 'wishlist' | 'direct';

const KEY = 'stays_booking_source';

export function rememberBookingSource(source: BookingSource): void {
  try {
    sessionStorage.setItem(KEY, source);
  } catch {
    /* ignore */
  }
}

export function readBookingSource(): BookingSource {
  try {
    const s = sessionStorage.getItem(KEY);
    if (s === 'search' || s === 'wishlist' || s === 'direct') return s;
  } catch {
    /* ignore */
  }
  return 'direct';
}

export function bookingSourceFromQuery(raw: string | null | undefined): BookingSource | null {
  const s = String(raw || '').toLowerCase();
  if (s === 'search' || s === 'wishlist' || s === 'direct') return s;
  return null;
}
