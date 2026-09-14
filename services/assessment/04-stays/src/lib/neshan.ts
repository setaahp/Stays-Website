/**
 * Neshan Maps geocoding clients (server-side only).
 * API key stays in NESHAN_API_KEY — never expose to the frontend.
 */

const NESHAN_GEOCODE_URL = 'https://api.neshan.org/v6/geocoding';
const NESHAN_REVERSE_URL = 'https://api.neshan.org/v2/reverse';

export function getNeshanApiKey(): string | null {
  const key = process.env.NESHAN_API_KEY?.trim();
  return key || null;
}

export function isNeshanConfigured(): boolean {
  return Boolean(getNeshanApiKey());
}

export type NeshanForwardResult = {
  latitude: number;
  longitude: number;
};

export type NeshanReverseResult = {
  latitude: number;
  longitude: number;
  formatted_address: string;
  city: string | null;
  state: string | null;
  neighbourhood: string | null;
  route_name: string | null;
  place: string | null;
};

export class NeshanError extends Error {
  constructor(
    message: string,
    readonly code: string,
    readonly status = 502,
  ) {
    super(message);
    this.name = 'NeshanError';
  }
}

type NeshanForwardResponse = {
  status?: string;
  location?: { x?: number; y?: number };
  message?: string;
};

type NeshanReverseResponse = {
  status?: string;
  formatted_address?: string;
  city?: string;
  state?: string;
  neighbourhood?: string;
  route_name?: string;
  place?: string;
  message?: string;
  addresses?: Array<{ formatted?: string }>;
};

async function neshanFetch(url: string): Promise<Response> {
  const key = getNeshanApiKey();
  if (!key) {
    throw new NeshanError('Neshan API is not configured', 'NESHAN_NOT_CONFIGURED', 503);
  }
  return fetch(url, {
    method: 'GET',
    headers: {
      Accept: 'application/json',
      'Api-Key': key,
    },
  });
}

function mapUpstreamStatus(status: number, bodyStatus?: string): NeshanError {
  if (status === 480 || bodyStatus === 'KeyNotFound') {
    return new NeshanError('Neshan API key is invalid', 'NESHAN_KEY_INVALID', 503);
  }
  if (status === 481 || bodyStatus === 'LimitExceeded') {
    return new NeshanError('Neshan API quota exceeded', 'NESHAN_LIMIT', 429);
  }
  if (status === 482 || bodyStatus === 'RateExceeded') {
    return new NeshanError('Neshan rate limit exceeded', 'NESHAN_RATE_LIMIT', 429);
  }
  if (status === 400 || bodyStatus === 'INVALID_ARGUMENT') {
    return new NeshanError('Invalid geocoding request', 'INVALID_ARGUMENT', 400);
  }
  if (status === 470 || bodyStatus === 'CoordinateParseError') {
    return new NeshanError('Invalid coordinates', 'INVALID_COORDINATES', 400);
  }
  return new NeshanError('Neshan geocoding failed', 'NESHAN_UPSTREAM_ERROR', 502);
}

/** Street-first label from reverse parts (Neshan v2 has no precision query param). */
function composeAddressFromParts(json: NeshanReverseResponse): string {
  const ordered = [json.place, json.route_name, json.neighbourhood, json.city, json.state]
    .map((s) => s?.trim())
    .filter((s): s is string => Boolean(s));
  const deduped: string[] = [];
  for (const part of ordered) {
    if (!deduped.includes(part)) deduped.push(part);
  }
  return deduped.join('، ');
}

function pickBestFormattedAddress(json: NeshanReverseResponse): string {
  const composed = composeAddressFromParts(json);
  const candidates = [
    String(json.formatted_address ?? '').trim(),
    ...(json.addresses ?? []).map((a) => String(a.formatted ?? '').trim()),
    composed,
  ].filter(Boolean);
  if (!candidates.length) return '';
  // Prefer the longest non-empty label (usually includes street / landmark detail).
  return candidates.reduce((best, cur) => (cur.length > best.length ? cur : best));
}

/** Forward geocode: free-text address → lat/lng. */
export async function neshanForwardGeocode(addressRaw: string): Promise<NeshanForwardResult> {
  const address = addressRaw.trim();
  if (!address) {
    throw new NeshanError('address required', 'ADDRESS_REQUIRED', 400);
  }

  const url = `${NESHAN_GEOCODE_URL}?${new URLSearchParams({ address })}`;
  const res = await neshanFetch(url);
  const json = (await res.json().catch(() => ({}))) as NeshanForwardResponse;

  if (!res.ok || json.status !== 'OK') {
    throw mapUpstreamStatus(res.status, json.status);
  }

  const lng = Number(json.location?.x);
  const lat = Number(json.location?.y);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    throw new NeshanError('No coordinates found for address', 'GEOCODE_NOT_FOUND', 404);
  }

  return { latitude: lat, longitude: lng };
}

/**
 * Reverse geocode: lat/lng → address parts.
 * Neshan v2 documents only `lat` + `lng` (no precision / zoom parameter).
 */
export async function neshanReverseGeocode(latRaw: number, lngRaw: number): Promise<NeshanReverseResult> {
  const lat = Number(latRaw);
  const lng = Number(lngRaw);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
    throw new NeshanError('Valid lat and lng required', 'INVALID_COORDINATES', 400);
  }

  const url = `${NESHAN_REVERSE_URL}?${new URLSearchParams({
    lat: String(lat),
    lng: String(lng),
  })}`;
  const res = await neshanFetch(url);
  const json = (await res.json().catch(() => ({}))) as NeshanReverseResponse;

  if (!res.ok || json.status !== 'OK') {
    throw mapUpstreamStatus(res.status, json.status);
  }

  return {
    latitude: lat,
    longitude: lng,
    formatted_address: pickBestFormattedAddress(json),
    city: json.city?.trim() || null,
    state: json.state?.trim() || null,
    neighbourhood: json.neighbourhood?.trim() || null,
    route_name: json.route_name?.trim() || null,
    place: json.place?.trim() || null,
  };
}
