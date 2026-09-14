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

export type ReverseGeocodeDetails = {
  city: string | null;
  state: string | null;
  neighbourhood: string | null;
  route_name: string | null;
  place: string | null;
  formatted_address: string;
};

export async function reverseGeocodeCity(lat: number, lng: number): Promise<string | null> {
  const details = await reverseGeocodeDetails(lat, lng);
  return details?.city ?? null;
}

/** Full Neshan reverse payload for pin placement / address fields. */
export async function reverseGeocodeDetails(
  lat: number,
  lng: number,
): Promise<ReverseGeocodeDetails | null> {
  try {
    const res = await staysApi.geoReverse(lat, lng);
    return {
      city: res.city?.trim() || null,
      state: res.state?.trim() || null,
      neighbourhood: res.neighbourhood?.trim() || null,
      route_name: res.route_name?.trim() || null,
      place: res.place?.trim() || null,
      formatted_address: String(res.formatted_address ?? '').trim(),
    };
  } catch (err) {
    console.error('[stays] geoReverse failed:', err);
    return null;
  }
}

function buildAddressQuery(parts: {
  address?: string;
  city?: string;
  country?: string;
  province?: string;
  neighborhood?: string;
}): string {
  return [parts.address, parts.neighborhood, parts.city, parts.province, parts.country]
    .map((s) => s?.trim())
    .filter(Boolean)
    .join(' ');
}

export class GeocodeRequestError extends Error {
  constructor(message: string, readonly cause?: unknown) {
    super(message);
    this.name = 'GeocodeRequestError';
  }
}

/** Resolve coordinates from address fields via stays → Neshan proxy. */
export async function geocodeListingLocation(form: {
  address?: string;
  city?: string;
  country?: string;
  province?: string;
  neighborhood?: string;
}): Promise<{ latitude: number; longitude: number } | null> {
  const query = buildAddressQuery(form);
  if (query.length < 3) return null;

  try {
    const res = await staysApi.geoSearch(query);
    if (!Number.isFinite(res.latitude) || !Number.isFinite(res.longitude)) {
      console.error('[stays] geoSearch returned invalid coordinates', res);
      throw new GeocodeRequestError('geoSearch returned invalid coordinates');
    }
    return {
      latitude: Number(res.latitude.toFixed(5)),
      longitude: Number(res.longitude.toFixed(5)),
    };
  } catch (err) {
    if (err instanceof GeocodeRequestError) throw err;
    console.error('[stays] geoSearch failed:', err);
    throw new GeocodeRequestError(
      err instanceof Error ? err.message : 'geoSearch failed',
      err,
    );
  }
}

export { DEBOUNCE_MS as GEOCODE_DEBOUNCE_MS };
