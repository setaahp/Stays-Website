const RECENT_KEY = 'stays_recent_listings';
const MAX_RECENT = 12;

export function pushRecentListing(id: number): void {
  try {
    const prev = loadRecentListingIds();
    const next = [id, ...prev.filter((x) => x !== id)].slice(0, MAX_RECENT);
    localStorage.setItem(RECENT_KEY, JSON.stringify(next));
  } catch {
    /* ignore */
  }
}

export function loadRecentListingIds(): number[] {
  try {
    const raw = localStorage.getItem(RECENT_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'number') : [];
  } catch {
    return [];
  }
}
