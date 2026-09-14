/**
 * v1 launch guards. Dev (`vite`) keeps demo chrome and all offering bookings.
 * Production builds hide demo-only UI and disable experience/service booking.
 */

export function isDemoChromeEnabled(): boolean {
  return import.meta.env.DEV;
}

export function isOfferingGuestBookable(offering: string | null | undefined): boolean {
  const key = String(offering ?? 'home').trim().toLowerCase();
  if (key === 'home' || key === 'stay' || key === '') return true;
  return import.meta.env.DEV;
}
