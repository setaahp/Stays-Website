import { CITY_COORDS, DEFAULT_PHOTO } from './constants';
import type { HostWizardForm } from './types';

/** Assessment sandbox — host onboarding is demo-only for now */
export const HOST_WIZARD_DEMO_MODE = true;

const TEHRAN = CITY_COORDS.Tehran ?? { lat: 35.6892, lng: 51.389 };

export function createDemoHostForm(): HostWizardForm {
  return {
    offering_type: 'home',
    offering_profile: { category: '', activity_preset: '', activity_custom: '', extra_notes: '' },
    property_type: 'apartment',
    room_type: 'entire_place',
    title: 'Bright apartment in Tehran (demo)',
    description:
      'Demo listing for testing the host wizard. Cozy entire apartment near Vanak with Wi‑Fi, kitchen, and city views.',
    city: 'Tehran',
    country: 'Iran',
    address: 'Vanak Square, District 3, Tehran',
    latitude: TEHRAN.lat,
    longitude: TEHRAN.lng,
    amenities: ['wifi', 'kitchen', 'ac', 'workspace', 'washer'],
    photos: [
      DEFAULT_PHOTO,
      'https://upload.wikimedia.org/wikipedia/commons/thumb/0/0f/Tabiat-Bridge-by-DIBA-group.jpg/1280px-Tabiat-Bridge-by-DIBA-group.jpg',
      'https://upload.wikimedia.org/wikipedia/commons/thumb/c/ce/Palacio_de_Golest%C3%A1n%2C_Teher%C3%A1n%2C_Ir%C3%A1n%2C_2016-09-17%2C_DD_24-26_HDR.jpg/1280px-Palacio_de_Golest%C3%A1n%2C_Teher%C3%A1n%2C_Ir%C3%A1n%2C_2016-09-17%2C_DD_24-26_HDR.jpg',
    ],
    max_guests: 4,
    bedrooms: 2,
    beds: 2,
    baths: 1,
    price_per_night: 65,
    cleaning_fee: 15,
    instant_book: true,
    cancellation_policy: 'moderate',
    available_from: '',
    blocked_dates: [],
    session_starts_at: '',
    session_capacity: 8,
  };
}
