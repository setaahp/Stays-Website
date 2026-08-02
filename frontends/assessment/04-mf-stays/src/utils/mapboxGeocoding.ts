import { staysApi, type DestinationSuggestion } from '../api/client';

export type GeocodingResult = {
  id: string;
  name: string;
  subtext: string;
  city: string;
  source: 'mapbox' | 'catalog';
  latitude?: number | null;
  longitude?: number | null;
};

const MAPBOX_TOKEN = import.meta.env.VITE_MAPBOX_TOKEN as string | undefined;
const DEBOUNCE_MS = 300;

let debounceTimer: number | undefined;

type MapboxFeature = {
  id: string;
  text: string;
  place_name: string;
  place_type?: string[];
  center?: [number, number];
  context?: Array<{ id: string; text: string }>;
};

function featureToResult(f: MapboxFeature): GeocodingResult {
  const region = f.context?.find((c) => c.id.startsWith('region'))?.text;
  const country = f.context?.find((c) => c.id.startsWith('country'))?.text;
  const subtext = [region, country].filter(Boolean).join(', ') || f.place_name.replace(`${f.text}, `, '');
  const [lng, lat] = f.center ?? [];
  return {
    id: f.id,
    name: f.text,
    subtext,
    city: f.text,
    source: 'mapbox',
    latitude: lat ?? null,
    longitude: lng ?? null,
  };
}

async function mapboxForward(query: string, proximity?: string): Promise<GeocodingResult[]> {
  if (!MAPBOX_TOKEN) return [];
  const params = new URLSearchParams({
    access_token: MAPBOX_TOKEN,
    types: 'place,locality,neighborhood,region,district',
    limit: '8',
    language: 'fa,en',
  });
  if (proximity) params.set('proximity', proximity);
  const url = `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(query)}.json?${params}`;
  const res = await fetch(url);
  if (!res.ok) return [];
  const json = (await res.json()) as { features?: MapboxFeature[] };
  return (json.features ?? []).map(featureToResult);
}

function catalogToResult(d: DestinationSuggestion): GeocodingResult {
  return {
    id: `cat-${d.city}-${d.country}`,
    name: d.city,
    subtext: d.country,
    city: d.city,
    source: 'catalog',
  };
}

export async function geocodePlaces(
  query: string,
  opts?: { proximity?: { lng: number; lat: number } },
): Promise<GeocodingResult[]> {
  const q = query.trim();
  if (q.length < 2) return [];

  const proximity = opts?.proximity ? `${opts.proximity.lng},${opts.proximity.lat}` : undefined;

  try {
    const [mapbox, catalog] = await Promise.all([
      mapboxForward(q, proximity),
      staysApi.destinations(q).then((r) => r.data.browse.slice(0, 6).map(catalogToResult)),
    ]);
    if (mapbox.length) return mapbox;
    return catalog;
  } catch {
    try {
      const catalog = await staysApi.destinations(q);
      return catalog.data.browse.slice(0, 8).map(catalogToResult);
    } catch {
      return [];
    }
  }
}

export function geocodePlacesDebounced(
  query: string,
  onResult: (results: GeocodingResult[]) => void,
  opts?: { proximity?: { lng: number; lat: number } },
): () => void {
  if (debounceTimer) window.clearTimeout(debounceTimer);
  if (query.trim().length < 2) {
    onResult([]);
    return () => {};
  }
  debounceTimer = window.setTimeout(() => {
    geocodePlaces(query, opts).then(onResult).catch(() => onResult([]));
  }, DEBOUNCE_MS);
  return () => {
    if (debounceTimer) window.clearTimeout(debounceTimer);
  };
}

export async function reverseGeocodeCity(lat: number, lng: number): Promise<string | null> {
  if (!MAPBOX_TOKEN) return null;
  const params = new URLSearchParams({
    access_token: MAPBOX_TOKEN,
    types: 'place,locality',
    limit: '1',
  });
  const url = `https://api.mapbox.com/geocoding/v5/mapbox.places/${lng},${lat}.json?${params}`;
  const res = await fetch(url);
  if (!res.ok) return null;
  const json = (await res.json()) as { features?: MapboxFeature[] };
  const f = json.features?.[0];
  return f?.text ?? null;
}

function buildAddressQuery(parts: {
  address?: string;
  city?: string;
  country?: string;
}): string {
  return [parts.address, parts.city, parts.country]
    .map((s) => s?.trim())
    .filter(Boolean)
    .join(', ');
}

/** Resolve coordinates from address fields (host wizard submit / publish). */
export async function geocodeListingLocation(form: {
  address?: string;
  city?: string;
  country?: string;
}): Promise<{ latitude: number; longitude: number } | null> {
  const query = buildAddressQuery(form);
  if (query.length < 2) return null;

  const results = await geocodePlaces(query);
  const hit = results.find((r) => r.latitude != null && r.longitude != null);
  if (!hit?.latitude || !hit?.longitude) return null;

  return {
    latitude: Number(hit.latitude.toFixed(5)),
    longitude: Number(hit.longitude.toFixed(5)),
  };
}

export { DEBOUNCE_MS as GEOCODE_DEBOUNCE_MS };
