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
    title: 'آپارتمان روشن در تهران',
    description:
      'آپارتمان دنج نزدیک ونک با وای‌فای، آشپزخانه و چشم‌انداز شهر.\n\nکل واحد در اختیار مهمان است.\n\nساکت بعد از ۲۲.',
    description_space: 'آپارتمان دنج نزدیک ونک با وای‌فای، آشپزخانه و چشم‌انداز شهر.',
    description_access: 'کل واحد در اختیار مهمان است؛ پارکینگ در حیاط.',
    description_other: 'ساکت بعد از ۲۲؛ حیوان خانگی مجاز نیست.',
    city: 'تهران',
    country: 'ایران',
    address: 'میدان ونک، منطقه ۳، تهران',
    latitude: TEHRAN.lat,
    longitude: TEHRAN.lng,
    amenities: ['wifi', 'kitchen', 'ac', 'workspace', 'washer', 'tv', 'heating'],
    photos: [
      DEFAULT_PHOTO,
      'https://upload.wikimedia.org/wikipedia/commons/thumb/0/0f/Tabiat-Bridge-by-DIBA-group.jpg/1280px-Tabiat-Bridge-by-DIBA-group.jpg',
      'https://upload.wikimedia.org/wikipedia/commons/thumb/c/ce/Palacio_de_Golest%C3%A1n%2C_Teher%C3%A1n%2C_Ir%C3%A1n%2C_2016-09-17%2C_DD_24-26_HDR.jpg/1280px-Palacio_de_Golest%C3%A1n%2C_Teher%C3%A1n%2C_Ir%C3%A1n%2C_2016-09-17%2C_DD_24-26_HDR.jpg',
      'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?auto=format&fit=crop&w=1200&q=80',
    ],
    max_guests: 4,
    bedrooms: 2,
    beds: 2,
    baths: 1,
    price_per_night: 65,
    cleaning_fee: 15,
    weekend_price: 80,
    smart_pricing: false,
    smart_pricing_min: 50,
    smart_pricing_max: 120,
    min_nights: 1,
    max_nights: 30,
    instant_book: true,
    cancellation_policy: 'moderate',
    available_from: '',
    blocked_dates: [],
    session_starts_at: '',
    session_capacity: 8,
  };
}
