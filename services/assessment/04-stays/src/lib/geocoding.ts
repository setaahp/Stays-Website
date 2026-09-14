const MAPBOX_TOKEN = process.env.MAPBOX_ACCESS_TOKEN?.trim();

export function buildGeocodeQuery(parts: {
  address?: string | null;
  city?: string | null;
  country?: string | null;
}): string {
  return [parts.address, parts.city, parts.country]
    .map((s) => s?.trim())
    .filter(Boolean)
    .join(', ');
}

type MapboxGeocodeResponse = {
  features?: Array<{ center?: [number, number] }>;
};

/** Forward-geocode via Neshan when configured, else Mapbox (batch scripts). */
export async function forwardGeocode(query: string): Promise<{ lat: number; lng: number } | null> {
  const q = query.trim();
  if (!q) return null;

  try {
    const { isNeshanConfigured, neshanForwardGeocode } = await import('./neshan.js');
    if (isNeshanConfigured()) {
      const hit = await neshanForwardGeocode(q);
      return { lat: hit.latitude, lng: hit.longitude };
    }
  } catch {
    /* fall through to Mapbox */
  }

  if (!MAPBOX_TOKEN) return null;

  const params = new URLSearchParams({
    access_token: MAPBOX_TOKEN,
    limit: '1',
    language: 'fa,en',
  });
  const url = `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(q)}.json?${params}`;
  const res = await fetch(url);
  if (!res.ok) return null;

  const json = (await res.json()) as MapboxGeocodeResponse;
  const center = json.features?.[0]?.center;
  if (!center || center.length < 2) return null;

  const [lng, lat] = center;
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  return { lat, lng };
}

export async function geocodeListingLocation(parts: {
  address?: string | null;
  city?: string | null;
  country?: string | null;
}): Promise<{ lat: number; lng: number } | null> {
  const query = buildGeocodeQuery(parts);
  if (!query) return null;
  return forwardGeocode(query);
}

export function hasMapboxToken(): boolean {
  return !!MAPBOX_TOKEN;
}

export function hasGeocoderConfigured(): boolean {
  return Boolean(process.env.NESHAN_API_KEY?.trim()) || hasMapboxToken();
}
