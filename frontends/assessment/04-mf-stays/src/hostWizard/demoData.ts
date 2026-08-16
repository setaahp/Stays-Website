import { CITY_COORDS, DEFAULT_PHOTO } from './constants';
import type { HostWizardForm } from './types';

/** Assessment sandbox — host onboarding is demo-only for now */
export const HOST_WIZARD_DEMO_MODE = true;

const TEHRAN = CITY_COORDS.Tehran ?? { lat: 35.6892, lng: 51.389 };

export function createDemoHostForm(): HostWizardForm {
  return {
    intro_acknowledged: true,
    offering_type: 'home',
    offering_profile: { category: '', activity_preset: '', activity_custom: '', extra_notes: '' },
    property_type: 'apartment',
    room_type: 'entire_place',
    environment_type: 'urban',
    title: 'آپارتمان روشن در تهران',
    description:
      'آپارتمان دنج نزدیک ونک با گرمایش، سرمایش و چشم‌انداز شهر. کل واحد در اختیار مهمان است. ساکت بعد از ۲۲.',
    description_space: 'آپارتمان دنج نزدیک ونک با گرمایش، سرمایش و چشم‌انداز شهر.',
    description_access: 'کل واحد در اختیار مهمان است؛ پارکینگ در حیاط.',
    description_other: 'ساکت بعد از ۲۲؛ حیوان خانگی مجاز نیست.',
    city: 'تهران',
    country: 'ایران',
    address: 'خیابان ولیعصر، بالاتر از ونک',
    province: 'تهران',
    neighborhood: 'ونک',
    plaque: '۱۲',
    unit: '۴',
    landline_phone: '02188776655',
    postal_code: '1968912345',
    latitude: TEHRAN.lat,
    longitude: TEHRAN.lng,
    amenities: ['heating', 'ac', 'parking', 'western_wc', 'iranian_wc'],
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
    weekend_price: 80,
    smart_pricing: false,
    smart_pricing_min: 50,
    smart_pricing_max: 120,
    min_nights: 1,
    max_nights: 30,
    check_in_time: '15:00',
    check_out_time: '11:00',
    access_instructions: 'قفل دیجیتال؛ کد ورود ۲۴ ساعت قبل از اقامت پیامک می‌شود. وای‌فای: SabatGuest / welcome123',
    instant_book: true,
    cancellation_policy: 'moderate',
    available_from: '',
    blocked_dates: [],
    requires_marriage_certificate: true,
    party_policy: 'not_allowed',
    pets_policy: 'not_allowed',
    session_starts_at: '',
    session_capacity: 8,
  };
}
