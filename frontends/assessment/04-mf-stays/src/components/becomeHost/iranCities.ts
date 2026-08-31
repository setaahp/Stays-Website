import iranCitiesRaw from '../../data/iran-cities.json';

export interface ProvinceEntry {
  province: string;
  cities: string[];
}

export interface IranCityHit {
  city: string;
  province: string;
}

const iranCities = iranCitiesRaw as ProvinceEntry[];

export const IRAN_CITY_ENTRIES: IranCityHit[] = iranCities.flatMap(p =>
  p.cities.map(c => ({ city: c, province: p.province })),
);

export function filterIranCities(query: string, limit = 8): IranCityHit[] {
  const q = query.trim();
  if (!q) return [];
  return IRAN_CITY_ENTRIES.filter(e => e.city.includes(q) || e.province.includes(q)).slice(0, limit);
}
