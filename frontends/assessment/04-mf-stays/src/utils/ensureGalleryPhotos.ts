const MIN_GALLERY_PHOTOS = 4;

/** Known-good Unsplash fillers (verified) for demo / broken remote URLs */
export const GALLERY_FILLER_PHOTOS = [
  'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?auto=format&fit=crop&w=1200&q=80',
  'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=1200&q=80',
  'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=1200&q=80',
  'https://images.unsplash.com/photo-1493809842364-78817add7ffb?auto=format&fit=crop&w=1200&q=80',
  'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=1200&q=80',
  'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1200&q=80',
];

/** Ensure the gallery always has at least 4 images to display — no empty mosaic cells. */
export function ensureGalleryPhotos(
  photos: string[] | null | undefined,
  exclude: ReadonlySet<string> = new Set(),
): string[] {
  const out = (photos ?? []).filter(
    (p): p is string => typeof p === 'string' && p.length > 0 && !exclude.has(p),
  );
  if (out.length >= MIN_GALLERY_PHOTOS) return out;
  for (const url of GALLERY_FILLER_PHOTOS) {
    if (out.length >= MIN_GALLERY_PHOTOS) break;
    if (exclude.has(url) || out.includes(url)) continue;
    out.push(url);
  }
  return out;
}
