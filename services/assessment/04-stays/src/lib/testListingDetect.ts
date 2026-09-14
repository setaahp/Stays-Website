import { existsSync, statSync } from 'node:fs';
import { CURATED_HOMES } from '../scripts/seedListings.js';
import { CURATED_EXPERIENCES, CURATED_SERVICES } from '../scripts/seedExperiences.js';
import { mediaFilePath, mediaKeyFromFileUrl } from './mediaStore.js';

/** Minimum on-disk size for a local upload to count as a real listing photo. */
export const TINY_MEDIA_BYTES = 5 * 1024;

const CURATED_TITLES = new Set<string>([
  ...CURATED_HOMES.map((l) => l.title),
  ...CURATED_EXPERIENCES.map((l) => l.title),
  ...CURATED_SERVICES.map((l) => l.title),
]);

/** Titles created by E2E / integration probes — never show on the public homepage. */
const TITLE_TEST_RE =
  /\b(E2E|Legacy E2E|Empty Price|Discount Test|Service Sessions Test)\b|(?:^|\s)Test(?:\s+\d|\s*$)/i;

export type ListingPhotoProbe = {
  id: number;
  title: string;
  offering_type: string | null;
  listing_status: string | null;
  host_id: number;
  photos: unknown;
};

export type TestListingMatch = {
  id: number;
  title: string;
  offering_type: string;
  listing_status: string;
  host_id: number;
  reason: string;
  photos_preview: string[];
};

function photoStrings(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter((p): p is string => typeof p === 'string' && p.trim().length > 0);
}

export function localMediaByteSize(url: string): number | null {
  const key = mediaKeyFromFileUrl(url);
  if (!key) return null;
  const path = mediaFilePath(key);
  if (!existsSync(path)) return -1;
  return statSync(path).size;
}

export function photosUseFakeCdn(photos: string[]): boolean {
  return photos.some((p) => p.includes('cdn.example.test'));
}

export function photosUseTinyLocalMedia(photos: string[], minBytes = TINY_MEDIA_BYTES): boolean {
  const local = photos.filter((p) => p.startsWith('/api/v1/stays/media/files/'));
  if (!local.length) return false;
  return local.every((p) => {
    const size = localMediaByteSize(p);
    return size == null || size < minBytes;
  });
}

export function detectTestListing(row: ListingPhotoProbe): string | null {
  if (row.listing_status === 'deleted') return null;
  if (CURATED_TITLES.has(row.title)) return null;

  if (TITLE_TEST_RE.test(row.title)) return 'title-test-pattern';

  const photos = photoStrings(row.photos);
  if (photosUseFakeCdn(photos)) return 'cdn.example.test-photo-url';

  if (photos.length && photosUseTinyLocalMedia(photos)) return 'tiny-local-media-upload';

  return null;
}

export function describeTestListing(row: ListingPhotoProbe): TestListingMatch | null {
  const reason = detectTestListing(row);
  if (!reason) return null;
  const photos = photoStrings(row.photos);
  return {
    id: row.id,
    title: row.title,
    offering_type: String(row.offering_type ?? 'home'),
    listing_status: String(row.listing_status ?? 'published'),
    host_id: row.host_id,
    reason,
    photos_preview: photos.slice(0, 2),
  };
}
