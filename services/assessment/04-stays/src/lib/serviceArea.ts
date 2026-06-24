export type ServiceArea =
  | { type: 'cities'; cities: string[] }
  | { type: 'radius'; center_lat: number; center_lng: number; radius_km: number };

export function parseServiceArea(raw: unknown): ServiceArea | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Record<string, unknown>;
  if (o.type === 'cities' && Array.isArray(o.cities)) {
    return { type: 'cities', cities: o.cities.map(String) };
  }
  if (o.type === 'radius' && o.center_lat != null && o.center_lng != null && o.radius_km != null) {
    return {
      type: 'radius',
      center_lat: Number(o.center_lat),
      center_lng: Number(o.center_lng),
      radius_km: Number(o.radius_km),
    };
  }
  return null;
}

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const r = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return r * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/** Demo validation: match city name in address or listing city */
export function isServiceAvailable(
  area: unknown,
  serviceAddress: string,
  listingCity: string,
): boolean {
  const parsed = parseServiceArea(area);
  const addr = serviceAddress.trim().toLowerCase();
  if (!parsed) {
    return addr.includes(listingCity.toLowerCase()) || listingCity.length > 0;
  }
  if (parsed.type === 'cities') {
    return parsed.cities.some((c) => addr.includes(c.toLowerCase()));
  }
  return true;
}

export function serviceAreaMessage(): string {
  return 'Service not available in your area';
}
