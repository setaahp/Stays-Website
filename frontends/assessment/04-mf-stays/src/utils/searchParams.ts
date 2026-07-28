import type { GuestCounts } from '../components/GuestCountsPicker';
import { totalPayingGuests } from '../components/GuestCountsPicker';
import type { FlexTrip } from './searchDates';

export type FlexibilityDays = 0 | 1 | 2 | 3;

export type SearchCriteria = {
  location: string;
  checkIn: string;
  checkOut: string;
  adults: number;
  children: number;
  infants: number;
  pets: number;
  flexibility: FlexibilityDays;
  flexTrip: FlexTrip;
  offeringType?: 'home' | 'experience' | 'service';
};

export function parseFlexibility(raw: string | null): FlexibilityDays {
  if (raw === '1' || raw === '2' || raw === '3') return Number(raw) as FlexibilityDays;
  return 0;
}

export function parseFlexTrip(raw: string | null): FlexTrip {
  if (raw === 'weekend' || raw === 'week' || raw === 'month') return raw;
  return null;
}

export function criteriaFromSearchParams(params: URLSearchParams): SearchCriteria {
  const location = params.get('location') ?? params.get('city') ?? '';
  return {
    location,
    checkIn: params.get('checkin') ?? params.get('check_in') ?? '',
    checkOut: params.get('checkout') ?? params.get('check_out') ?? '',
    adults: Math.max(1, Number(params.get('adults') ?? params.get('guests') ?? 1) || 1),
    children: Math.max(0, Number(params.get('children') ?? 0) || 0),
    infants: Math.max(0, Number(params.get('infants') ?? 0) || 0),
    pets: Math.max(0, Number(params.get('pets') ?? 0) || 0),
    flexibility: parseFlexibility(params.get('flexibility')),
    flexTrip: parseFlexTrip(params.get('flex_trip')),
    offeringType: parseOffering(params.get('offering_type')),
  };
}

function parseOffering(raw: string | null): SearchCriteria['offeringType'] {
  if (raw === 'home' || raw === 'experience' || raw === 'service') return raw;
  return undefined;
}

export function searchParamsFromCriteria(c: SearchCriteria, base?: URLSearchParams): URLSearchParams {
  const q = new URLSearchParams(base ?? undefined);
  q.delete('city');
  q.delete('check_in');
  q.delete('check_out');

  if (c.location) {
    q.set('location', c.location);
    q.set('city', c.location);
  } else {
    q.delete('location');
    q.delete('city');
  }

  if (c.checkIn) {
    q.set('checkin', c.checkIn);
    q.set('check_in', c.checkIn);
  } else {
    q.delete('checkin');
    q.delete('check_in');
  }

  if (c.checkOut) {
    q.set('checkout', c.checkOut);
    q.set('check_out', c.checkOut);
  } else {
    q.delete('checkout');
    q.delete('check_out');
  }

  const guests = totalPayingGuests({
    adults: c.adults,
    children: c.children,
    infants: c.infants,
    pets: c.pets,
  });
  q.set('guests', String(Math.max(1, guests)));
  q.set('adults', String(c.adults));
  q.set('children', String(c.children));
  q.set('infants', String(c.infants));
  q.set('pets', String(c.pets));

  if (c.flexibility > 0) q.set('flexibility', String(c.flexibility));
  else q.delete('flexibility');

  if (c.flexTrip) q.set('flex_trip', c.flexTrip);
  else q.delete('flex_trip');

  if (c.offeringType) q.set('offering_type', c.offeringType);
  return q;
}

export function guestCountsFromCriteria(c: SearchCriteria): GuestCounts {
  return {
    adults: c.adults,
    children: c.children,
    infants: c.infants,
    pets: c.pets,
  };
}
