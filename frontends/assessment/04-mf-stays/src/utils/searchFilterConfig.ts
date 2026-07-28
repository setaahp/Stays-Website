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

export type PlaceType = 'any' | 'room' | 'entire_home';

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
] as const;

/** Alias used by search results page when building API queries. */
export const LISTING_FILTER_PARAM_KEYS = FILTER_PARAM_KEYS;

export type QuickFilterPillDef = {
  id: string;
  labelFa: string;
  labelEn: string;
  isActive: (params: URLSearchParams) => boolean;
  toggle: (params: URLSearchParams, active: boolean) => URLSearchParams;
};

function amenityList(params: URLSearchParams): string[] {
  return (params.get('amenities') ?? '').split(',').filter(Boolean);
}

function setAmenityList(params: URLSearchParams, list: string[]) {
  const next = new URLSearchParams(params);
  if (list.length) next.set('amenities', list.join(','));
  else next.delete('amenities');
  return next;
}

function toggleAmenity(params: URLSearchParams, id: string, on: boolean): URLSearchParams {
  const list = amenityList(params);
  const next = on ? [...new Set([...list, id])] : list.filter((x) => x !== id);
  return setAmenityList(params, next);
}

/** Horizontally scrollable quick-filter pills on search results (from amenity/type config). */
export const QUICK_FILTER_PILLS: QuickFilterPillDef[] = [
  ...PROPERTY_TYPE_OPTIONS.filter((p) => ['hotel', 'guesthouse', 'apartment', 'house'].includes(p.id)).map(
    (p): QuickFilterPillDef => ({
      id: `property_${p.id}`,
      labelFa: p.fa,
      labelEn: p.en,
      isActive: (params: URLSearchParams) => params.get('property_type') === p.id,
      toggle: (params: URLSearchParams, active: boolean) => {
        const next = new URLSearchParams(params);
        if (active) next.set('property_type', p.id);
        else next.delete('property_type');
        return next;
      },
    }),
  ),
  {
    id: 'self_check_in',
    labelFa: 'ورود خودکار',
    labelEn: 'Self check-in',
    isActive: (params) => params.get('self_check_in') === '1',
    toggle: (params, active) => {
      const next = new URLSearchParams(params);
      if (active) next.set('self_check_in', '1');
      else next.delete('self_check_in');
      return next;
    },
  },
  {
    id: 'baths_1',
    labelFa: '۱+ حمام',
    labelEn: '1+ bathrooms',
    isActive: (params) => Number(params.get('baths') || 0) >= 1,
    toggle: (params, active) => {
      const next = new URLSearchParams(params);
      if (active) next.set('baths', '1');
      else next.delete('baths');
      return next;
    },
  },
  {
    id: 'instant_book',
    labelFa: 'رزرو آنی',
    labelEn: 'Instant Book',
    isActive: (params) => params.get('instant_book') === '1',
    toggle: (params, active) => {
      const next = new URLSearchParams(params);
      if (active) next.set('instant_book', '1');
      else next.delete('instant_book');
      return next;
    },
  },
  ...AMENITY_OPTIONS.map((a) => ({
    id: `amenity_${a.id}`,
    labelFa: a.fa,
    labelEn: a.en,
    isActive: (params: URLSearchParams) => amenityList(params).includes(a.id),
    toggle: (params: URLSearchParams, active: boolean) => toggleAmenity(params, a.id, active),
  })),
];

export function draftFromParams(params: URLSearchParams): FilterDraft {
  const placeRaw = params.get('place_type');
  const placeType: PlaceType =
    placeRaw === 'room' || placeRaw === 'entire_home' ? placeRaw : 'any';
  return {
    placeType,
    minPrice: params.get('min_price') ?? '',
    maxPrice: params.get('max_price') ?? '',
    propertyType: params.get('property_type') ?? '',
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

  if (draft.placeType !== 'any') params.set('place_type', draft.placeType);
  if (draft.minPrice) params.set('min_price', draft.minPrice);
  if (draft.maxPrice) params.set('max_price', draft.maxPrice);
  if (draft.propertyType) params.set('property_type', draft.propertyType);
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
  return FILTER_PARAM_KEYS.filter((k) => {
    const v = params.get(k);
    return v != null && v !== '' && v !== '0';
  }).length;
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
  if (draft.placeType !== 'any') q.place_type = draft.placeType;
  if (draft.minPrice) q.min_price = draft.minPrice;
  if (draft.maxPrice) q.max_price = draft.maxPrice;
  if (draft.propertyType) q.property_type = draft.propertyType;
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
