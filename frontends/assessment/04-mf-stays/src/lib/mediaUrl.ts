/**
 * Resolve listing/media paths for <img src>.
 * API returns relative `/api/v1/stays/media/files/...`; prepend base when needed.
 */
const STAYS_API_BASE = (
  (import.meta.env.VITE_STAYS_API_BASE as string | undefined) ||
  (import.meta.env.VITE_STAYS_API_BASE_URL as string | undefined)
)?.replace(/\/$/, '') ?? '';

export function resolveMediaUrl(src: string | null | undefined): string | null {
  if (src == null) return null;
  const trimmed = src.trim();
  if (!trimmed) return null;
  if (/^(https?:|data:|blob:)/i.test(trimmed)) return trimmed;
  if (trimmed.startsWith('/api/')) {
    return STAYS_API_BASE ? `${STAYS_API_BASE}${trimmed}` : trimmed;
  }
  if (trimmed.startsWith('//')) return `https:${trimmed}`;
  return trimmed;
}
