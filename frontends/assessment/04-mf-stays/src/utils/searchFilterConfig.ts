import type { ComponentType } from 'react';
import {
  IconHome,
  IconCity,
  IconTraditional,
  IconLuxury,
  IconGlobe,
  IconPool,
  IconClean,
  IconBeach,
  IconSettings,
  IconDesert,
  IconCatering,
  IconFarm,
} from '../design-system/icons';

export type PlaceType = 'any' | 'home' | 'room' | 'hotel';

export type FilterDraft = {
  placeType: PlaceType;
  minPrice: string;
  maxPrice: string;
  propertyType: string;
  bedrooms: number;
  beds: number;
  baths: number;
  instantBook: boolean;
  selfCheckIn: boolean;
  allowsPets: boolean;
  superhost: boolean;
  guestFavorite: boolean;
  amenities: string[];
  accessibility: string[];
  hostLanguage: string;
};

export const AMENITY_OPTIONS = [
  { id: 'wifi', fa: 'وای‌فای', en: 'Wifi', Icon: IconGlobe },
  { id: 'kitchen', fa: 'آشپزخانه', en: 'Kitchen', Icon: IconHome },
  { id: 'parking', fa: 'پارکینگ', en: 'Parking', Icon: IconFarm },
  { id: 'pool', fa: 'استخر', en: 'Pool', Icon: IconPool },
  { id: 'ac', fa: 'کولر', en: 'AC', Icon: IconSettings },
  { id: 'washer', fa: 'ماشین لباسشویی', en: 'Washer', Icon: IconClean },
  { id: 'tv', fa: 'تلویزیون', en: 'TV', Icon: IconHome },
  { id: 'heating', fa: 'گرمایش', en: 'Heating', Icon: IconDesert },
  { id: 'bbq', fa: 'باربیکیو', en: 'BBQ', Icon: IconDesert },
  { id: 'breakfast', fa: 'صبحانه', en: 'Breakfast', Icon: IconCatering },
  { id: 'yard', fa: 'حیاط', en: 'Yard', Icon: IconBeach },
] as const;

export const AMENITY_PREVIEW_COUNT = 8;

export const ACCESSIBILITY_OPTIONS = [
  { id: 'step_free_entry', fa: 'ورود بدون پله', en: 'Step-free entry' },
  { id: 'wide_doorway', fa: 'درِ عریض', en: 'Wide doorway' },
  { id: 'accessible_parking', fa: 'پارکینگ مناسب', en: 'Accessible parking' },
  { id: 'grab_bars', fa: 'میله دستشویی', en: 'Grab bars' },
] as const;

export const PROPERTY_TYPE_OPTIONS: Array<{
  id: string;
  fa: string;
  en: string;
  Icon: ComponentType<{ size?: number }>;
}> = [
  { id: 'house', fa: 'خانه', en: 'House', Icon: IconHome },
  { id: 'apartment', fa: 'آپارتمان', en: 'Apartment', Icon: IconCity },
  { id: 'guesthouse', fa: 'مهمان‌سرا', en: 'Guesthouse', Icon: IconTraditional },
  { id: 'hotel', fa: 'هتل', en: 'Hotel', Icon: IconLuxury },
  { id: 'villa', fa: 'ویلا', en: 'Villa', Icon: IconLuxury },
  { id: 'cabin', fa: 'کلبه', en: 'Cabin', Icon: IconTraditional },
];

export const HOST_LANGUAGES = [
  { id: 'fa', fa: 'فارسی', en: 'Persian' },
  { id: 'en', fa: 'انگلیسی', en: 'English' },
  { id: 'ar', fa: 'عربی', en: 'Arabic' },
  { id: 'de', fa: 'آلمانی', en: 'German' },
  { id: 'fr', fa: 'فرانسوی', en: 'French' },
] as const;

export const FILTER_PARAM_KEYS = [
  'place_type',
  'min_price',
  'max_price',
  'property_type',
  'room_type',
  'bedrooms',
  'beds',
  'baths',
  'instant_book',
  'self_check_in',
  'allows_pets',
  'superhost',
  'guest_favorite',
  'amenities',
  'accessibility',
  'host_language',
  'cancellation_policy',
] as const;

/** Alias used by search results page when building API queries. */
export const LISTING_FILTER_PARAM_KEYS = FILTER_PARAM_KEYS;

export type TimeOfDay = 'morning' | 'afternoon' | 'evening' | 'flexible';

export const TIME_OF_DAY_OPTIONS: Array<{ id: TimeOfDay; fa: string; en: string }> = [
  { id: 'morning', fa: 'صبح', en: 'Morning' },
  { id: 'afternoon', fa: 'بعدازظهر', en: 'Afternoon' },
  { id: 'evening', fa: 'عصر', en: 'Evening' },
  { id: 'flexible', fa: 'انعطاف‌پذیر', en: 'Flexible' },
];

function amenityList(params: URLSearchParams): string[] {
  return (params.get('amenities') ?? '').split(',').filter(Boolean);
}

function setAmenityList(params: URLSearchParams, list: string[]): URLSearchParams {
  const next = new URLSearchParams(params);
  if (list.length) next.set('amenities', list.join(','));
  else next.delete('amenities');
  return next;
}

export function toggleAmenityParam(params: URLSearchParams, id: string, active: boolean): URLSearchParams {
  const list = amenityList(params);
  const nextList = active ? [...new Set([...list, id])] : list.filter((x) => x !== id);
  return setAmenityList(params, nextList);
}

export function hasAmenityParam(params: URLSearchParams, id: string): boolean {
  return amenityList(params).includes(id);
}

export function toggleFlagParam(params: URLSearchParams, key: string, active: boolean): URLSearchParams {
  const next = new URLSearchParams(params);
  if (active) next.set(key, '1');
  else next.delete(key);
  return next;
}

export function isFreeCancellationActive(params: URLSearchParams): boolean {
  return params.get('cancellation_policy') === 'flexible';
}

export function toggleFreeCancellation(params: URLSearchParams, active: boolean): URLSearchParams {
  const next = new URLSearchParams(params);
  if (active) next.set('cancellation_policy', 'flexible');
  else next.delete('cancellation_policy');
  return next;
}

/** Home search quick pills (order matches Airbnb-style bar). */
export type HomeQuickPill =
  | { id: 'instant_book'; kind: 'flag'; param: 'instant_book' }
  | { id: 'free_cancellation'; kind: 'cancellation' }
  | { id: 'self_check_in'; kind: 'flag'; param: 'self_check_in' }
  | { id: 'parking' | 'ac' | 'wifi' | 'tv'; kind: 'amenity'; amenityId: string };

export const HOME_QUICK_PILLS: HomeQuickPill[] = [
  { id: 'instant_book', kind: 'flag', param: 'instant_book' },
  { id: 'free_cancellation', kind: 'cancellation' },
  { id: 'self_check_in', kind: 'flag', param: 'self_check_in' },
  { id: 'parking', kind: 'amenity', amenityId: 'parking' },
  { id: 'ac', kind: 'amenity', amenityId: 'ac' },
  { id: 'wifi', kind: 'amenity', amenityId: 'wifi' },
  { id: 'tv', kind: 'amenity', amenityId: 'tv' },
];

export type QuickFilterPillDef = {
  id: string;
  labelFa: string;
  labelEn: string;
  isActive: (params: URLSearchParams) => boolean;
  toggle: (params: URLSearchParams, active: boolean) => URLSearchParams;
};

/** @deprecated Prefer HOME_QUICK_PILLS / context filters. */
export const QUICK_FILTER_PILLS: QuickFilterPillDef[] = [];

export function isSelfCheckInActive(params: URLSearchParams): boolean {
  return params.get('self_check_in') === '1';
}

export function toggleSelfCheckIn(params: URLSearchParams, active: boolean): URLSearchParams {
  return toggleFlagParam(params, 'self_check_in', active);
}

export function getCategoryParam(params: URLSearchParams): string {
  const raw = params.get('property_type') ?? '';
  if (!raw || raw === 'hotel') return '';
  return raw;
}

export function setCategoryParam(params: URLSearchParams, categoryId: string): URLSearchParams {
  const next = new URLSearchParams(params);
  if (categoryId) next.set('property_type', categoryId);
  else next.delete('property_type');
  return next;
}

export function getTimeOfDay(params: URLSearchParams): TimeOfDay | '' {
  const raw = params.get('time_of_day');
  if (raw === 'morning' || raw === 'afternoon' || raw === 'evening' || raw === 'flexible') return raw;
  return '';
}

export function setTimeOfDay(params: URLSearchParams, value: TimeOfDay | ''): URLSearchParams {
  const next = new URLSearchParams(params);
  if (value && value !== 'flexible') next.set('time_of_day', value);
  else next.delete('time_of_day');
  return next;
}

export type OfferingFilterContext = 'home' | 'experience' | 'service';

export function offeringFilterContext(params: URLSearchParams): OfferingFilterContext {
  const raw = params.get('offering_type') ?? params.get('offering');
  if (raw === 'experience') return 'experience';
  if (raw === 'service') return 'service';
  return 'home';
}

/** Build search-meta query from current URL (+ optional property_type override for Types draft). */
export function searchMetaQueryFromParams(
  params: URLSearchParams,
  opts?: { propertyType?: string | null },
): Record<string, string> {
  const q: Record<string, string> = {};
  for (const k of [
    'city',
    'location',
    'check_in',
    'check_out',
    'checkin',
    'checkout',
    'guests',
    'adults',
    'children',
    'offering_type',
    ...LISTING_FILTER_PARAM_KEYS,
  ]) {
    const v = params.get(k);
    if (v) q[k] = v;
  }
  if (!q.guests) q.guests = params.get('guests') ?? params.get('adults') ?? '1';
  if (opts && 'propertyType' in opts) {
    if (opts.propertyType) q.property_type = opts.propertyType;
    else delete q.property_type;
  }
  return q;
}

export function draftFromParams(params: URLSearchParams): FilterDraft {
  const placeRaw = params.get('place_type');
  const propRaw = params.get('property_type') ?? '';
  let placeType: PlaceType = 'any';
  if (placeRaw === 'room') placeType = 'room';
  else if (placeRaw === 'entire_home') placeType = 'home';
  else if (propRaw === 'hotel') placeType = 'hotel';

  const propertyType = placeType === 'hotel' ? '' : propRaw;
  return {
    placeType,
    minPrice: params.get('min_price') ?? '',
    maxPrice: params.get('max_price') ?? '',
    propertyType,
    bedrooms: Number(params.get('bedrooms') || 0),
    beds: Number(params.get('beds') || 0),
    baths: Number(params.get('baths') || 0),
    instantBook: params.get('instant_book') === '1',
    selfCheckIn: params.get('self_check_in') === '1',
    allowsPets: params.get('allows_pets') === '1',
    superhost: params.get('superhost') === '1',
    guestFavorite: params.get('guest_favorite') === '1',
    amenities: (params.get('amenities') ?? '').split(',').filter(Boolean),
    accessibility: (params.get('accessibility') ?? '').split(',').filter(Boolean),
    hostLanguage: params.get('host_language') ?? '',
  };
}

export function applyDraftToParams(params: URLSearchParams, draft: FilterDraft) {
  FILTER_PARAM_KEYS.forEach((k) => params.delete(k));
  params.delete('room_type');

  if (draft.placeType === 'room') params.set('place_type', 'room');
  else if (draft.placeType === 'home') params.set('place_type', 'entire_home');
  else if (draft.placeType === 'hotel') params.set('property_type', 'hotel');
  if (draft.minPrice) params.set('min_price', draft.minPrice);
  if (draft.maxPrice) params.set('max_price', draft.maxPrice);
  if (draft.propertyType && draft.placeType !== 'hotel') params.set('property_type', draft.propertyType);
  if (draft.bedrooms > 0) params.set('bedrooms', String(draft.bedrooms));
  if (draft.beds > 0) params.set('beds', String(draft.beds));
  if (draft.baths > 0) params.set('baths', String(draft.baths));
  if (draft.instantBook) params.set('instant_book', '1');
  if (draft.selfCheckIn) params.set('self_check_in', '1');
  if (draft.allowsPets) params.set('allows_pets', '1');
  if (draft.superhost) params.set('superhost', '1');
  if (draft.guestFavorite) params.set('guest_favorite', '1');
  if (draft.amenities.length) params.set('amenities', draft.amenities.join(','));
  if (draft.accessibility.length) params.set('accessibility', draft.accessibility.join(','));
  if (draft.hostLanguage) params.set('host_language', draft.hostLanguage);
}

export function countActiveFilters(params: URLSearchParams): number {
  const base = FILTER_PARAM_KEYS.filter((k) => {
    const v = params.get(k);
    return v != null && v !== '' && v !== '0';
  }).length;
  return base + (getTimeOfDay(params) ? 1 : 0);
}

export function draftToQueryRecord(params: URLSearchParams, draft: FilterDraft): Record<string, string> {
  const q: Record<string, string> = {};
  for (const k of [
    'city',
    'location',
    'check_in',
    'check_out',
    'checkin',
    'checkout',
    'guests',
    'adults',
    'children',
    'offering_type',
  ]) {
    const v = params.get(k);
    if (v) q[k] = v;
  }
  if (!q.guests) q.guests = params.get('guests') ?? params.get('adults') ?? '1';
  if (draft.placeType === 'room') q.place_type = 'room';
  else if (draft.placeType === 'home') q.place_type = 'entire_home';
  else if (draft.placeType === 'hotel') q.property_type = 'hotel';
  if (draft.minPrice) q.min_price = draft.minPrice;
  if (draft.maxPrice) q.max_price = draft.maxPrice;
  if (draft.propertyType && draft.placeType !== 'hotel') q.property_type = draft.propertyType;
  if (draft.bedrooms > 0) q.bedrooms = String(draft.bedrooms);
  if (draft.beds > 0) q.beds = String(draft.beds);
  if (draft.baths > 0) q.baths = String(draft.baths);
  if (draft.instantBook) q.instant_book = '1';
  if (draft.selfCheckIn) q.self_check_in = '1';
  if (draft.allowsPets) q.allows_pets = '1';
  if (draft.superhost) q.superhost = '1';
  if (draft.guestFavorite) q.guest_favorite = '1';
  if (draft.amenities.length) q.amenities = draft.amenities.join(',');
  if (draft.accessibility.length) q.accessibility = draft.accessibility.join(',');
  if (draft.hostLanguage) q.host_language = draft.hostLanguage;
  return q;
}
