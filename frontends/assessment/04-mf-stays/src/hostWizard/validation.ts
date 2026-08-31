import {
  activityLabel,
  EXPERIENCE_CATALOG,
  findCategory,
  SERVICE_CATALOG,
} from './catalogs';
import type { HostWizardForm, WizardStep } from './types';
import { getWizardSteps, PHOTOS_MIN_COUNT, TITLE_MAX_LENGTH } from './constants';

export type ValidationResult =
  | { ok: true }
  | { ok: false; message: string; field?: string };

function profileActivityOk(form: HostWizardForm): boolean {
  const p = form.offering_profile;
  if (p.activity_preset === 'custom' || p.activity_custom.trim()) {
    return p.activity_custom.trim().length >= 3;
  }
  return !!p.activity_preset;
}

export function validateStep(step: WizardStep, form: HostWizardForm): ValidationResult {
  const offering = form.offering_type || 'home';
  const isExperience = offering === 'experience';
  const isService = offering === 'service';

  switch (step) {
    case 'intro':
      return { ok: true };

    case 'offering':
      if (!form.offering_type) return { ok: false, message: 'نوع پیشنهاد را انتخاب کن.', field: 'offering_type' };
      return { ok: true };

    case 'category':
      if (!form.offering_profile.category) {
        return {
          ok: false,
          message: isService ? 'دسته‌بندی خدمت را انتخاب کن.' : 'نوع تجربه را انتخاب کن.',
          field: 'category',
        };
      }
      return { ok: true };

    case 'activity':
      if (!profileActivityOk(form)) {
        return {
          ok: false,
          message: 'یک فعالیت مشخص انتخاب کن یا توضیح بده (حداقل ۳ نویسه).',
          field: 'activity',
        };
      }
      return { ok: true };

    case 'place':
    case 'property':
    case 'placement':
    case 'details':
    case 'location': {
      const isPlaceStep = step === 'place' || offering === 'home';
      if (isPlaceStep) {
        if (!form.property_type) return { ok: false, message: 'نوع ملک را انتخاب کن.', field: 'property_type' };
        if (!form.room_type) return { ok: false, message: 'نوع فضای مهمان را انتخاب کن.', field: 'room_type' };
        if (!form.environment_type) {
          return { ok: false, message: 'بافت منطقه را انتخاب کن.', field: 'environment_type' };
        }
      }
      if (!form.province.trim()) {
        return { ok: false, message: 'استان را انتخاب کن.', field: 'province' };
      }
      if (!form.city.trim()) return { ok: false, message: 'شهر الزامی است.', field: 'city' };
      if (!form.address.trim()) return { ok: false, message: 'آدرس الزامی است.', field: 'address' };
      if (form.latitude == null || form.longitude == null) {
        return { ok: false, message: 'موقعیت را روی نقشه مشخص کن.', field: 'map' };
      }
      return { ok: true };
    }

    case 'capacity':
    case 'basics':
    case 'amenities': {
      if (!form.max_guests || form.max_guests < 1) {
        return { ok: false, message: 'حداقل یک مهمان لازم است.', field: 'max_guests' };
      }
      if (form.bedrooms < 0) return { ok: false, message: 'تعداد اتاق خواب را مشخص کن.', field: 'bedrooms' };
      if (!form.beds || form.beds < 1) return { ok: false, message: 'حداقل یک تخت لازم است.', field: 'beds' };
      if (!form.baths || form.baths < 1) return { ok: false, message: 'حداقل یک حمام لازم است.', field: 'baths' };
      if ((step === 'capacity' || step === 'amenities' || offering === 'home') && form.amenities.length === 0) {
        return { ok: false, message: 'حداقل یک امکان را انتخاب کن.', field: 'amenities' };
      }
      return { ok: true };
    }

    case 'notes':
      return { ok: true };

    case 'content':
    case 'photos':
    case 'title':
    case 'description': {
      if (form.photos.length === 0) {
        return { ok: false, message: 'حداقل یک عکس اضافه کن.', field: 'photos' };
      }
      if (offering === 'home' && form.photos.length < PHOTOS_MIN_COUNT) {
        return {
          ok: false,
          message: `حداقل ${PHOTOS_MIN_COUNT} عکس لازم است (${form.photos.length} اضافه شده).`,
          field: 'photos',
        };
      }
      // Unified content step (home) requires title + description together.
      if (step === 'content' || (offering === 'home' && (step === 'title' || step === 'description' || step === 'photos'))) {
        if (!form.title.trim()) return { ok: false, message: 'عنوان آگهی را وارد کن.', field: 'title' };
        if (form.title.trim().length > TITLE_MAX_LENGTH) {
          return { ok: false, message: `عنوان حداکثر ${TITLE_MAX_LENGTH} نویسه باشد.`, field: 'title' };
        }
        if (!form.description.trim()) {
          return { ok: false, message: 'توضیحات اقامتگاه را بنویس.', field: 'description' };
        }
      }
      return { ok: true };
    }

    case 'pricing':
    case 'availability': {
      if (!form.price_per_night || form.price_per_night < 1) {
        return {
          ok: false,
          message: isExperience ? 'قیمت هر نفر را وارد کن.' : 'قیمت پایه هر شب را وارد کن.',
          field: 'price_per_night',
        };
      }
      if (isExperience && (!form.max_guests || form.max_guests < 1)) {
        return { ok: false, message: 'حداکثر مهمان هر جلسه را مشخص کن.', field: 'max_guests' };
      }
      if (isExperience && !form.session_starts_at) {
        return { ok: false, message: 'حداقل یک جلسهٔ آینده (تاریخ و ساعت) اضافه کن.', field: 'session_starts_at' };
      }
      if (offering === 'home') {
        if (form.weekend_price != null && form.weekend_price < 1) {
          return { ok: false, message: 'قیمت آخر هفته باید معتبر باشد.', field: 'weekend_price' };
        }
        if (!form.party_policy) {
          return { ok: false, message: 'سیاست برگزاری مهمانی را انتخاب کن.', field: 'party_policy' };
        }
        if (!form.pets_policy) {
          return { ok: false, message: 'سیاست حیوان خانگی را انتخاب کن.', field: 'pets_policy' };
        }
      }
      return { ok: true };
    }

    case 'review':
      return { ok: true };

    default:
      return { ok: true };
  }
}

export function autoTitle(form: HostWizardForm): string {
  if (form.title.trim()) return form.title.trim();
  const city = form.city.trim();
  const offering = form.offering_type || 'home';

  if (offering === 'experience') {
    const act = activityLabel(
      EXPERIENCE_CATALOG,
      form.offering_profile.category,
      form.offering_profile.activity_preset,
      form.offering_profile.activity_custom,
    );
    const cat = findCategory(EXPERIENCE_CATALOG, form.offering_profile.category)?.label;
    if (act && city) return `${act}${cat ? ` — ${cat}` : ''} در ${city}`.slice(0, TITLE_MAX_LENGTH);
    if (act) return act.slice(0, TITLE_MAX_LENGTH);
  }

  if (offering === 'service') {
    const act = activityLabel(
      SERVICE_CATALOG,
      form.offering_profile.category,
      form.offering_profile.activity_preset,
      form.offering_profile.activity_custom,
    );
    if (act && city) return `${act} در ${city}`.slice(0, TITLE_MAX_LENGTH);
    if (act) return act.slice(0, TITLE_MAX_LENGTH);
  }

  const typeLabel =
    form.property_type === 'apartment'
      ? 'آپارتمان'
      : form.property_type === 'house'
        ? 'خانه'
        : form.property_type === 'villa'
          ? 'ویلا'
          : form.property_type === 'townhouse'
            ? 'خانهٔ شهری'
            : form.property_type === 'cabin'
              ? 'کلبه'
              : form.property_type === 'guesthouse'
                ? 'مهمان‌سرا'
                : form.property_type === 'hotel'
                  ? 'هتل'
                  : form.property_type.replace(/_/g, ' ');
  const room =
    form.room_type === 'entire_place'
      ? 'کل'
      : form.room_type === 'private_room'
        ? 'اتاق خصوصی در'
        : 'اتاق مشترک در';
  if (!city) return '';
  return `${room} ${typeLabel} در ${city}`.slice(0, TITLE_MAX_LENGTH);
}

export function suggestTitles(form: HostWizardForm): string[] {
  const city = form.city.trim();
  const typeLabel =
    form.property_type === 'apartment'
      ? 'آپارتمان'
      : form.property_type === 'house'
        ? 'خانه'
        : form.property_type === 'villa'
          ? 'ویلا'
          : form.property_type === 'guesthouse'
            ? 'مهمان‌سرا'
            : form.property_type === 'hotel'
              ? 'هتل'
              : form.property_type === 'cabin'
                ? 'کلبه'
                : 'اقامتگاه';
  const room =
    form.room_type === 'entire_place' ? 'کل' : form.room_type === 'private_room' ? 'اتاق دنج' : 'فضای مشترک';
  const ideas = city
    ? [
        `${typeLabel} دنج در ${city}`,
        `${room} ${typeLabel} نزدیک مرکز`,
        `${typeLabel} روشن و آرام`,
        `اقامت دلپذیر در ${city}`,
      ]
    : [
        `${typeLabel} دنج`,
        `${room} ${typeLabel} نزدیک مرکز`,
        `${typeLabel} روشن و آرام`,
        'اقامت دلپذیر',
      ];
  return [...new Set(ideas.map((t) => t.slice(0, TITLE_MAX_LENGTH)))];
}

export function buildDescription(form: HostWizardForm): string {
  const parts: string[] = [];
  const offering = form.offering_type || 'home';
  const p = form.offering_profile;

  if (offering === 'experience' || offering === 'service') {
    const catalog = offering === 'experience' ? EXPERIENCE_CATALOG : SERVICE_CATALOG;
    const cat = findCategory(catalog, p.category);
    const act = activityLabel(catalog, p.category, p.activity_preset, p.activity_custom);
    if (cat) parts.push(`دسته‌بندی: ${cat.label}`);
    if (act) parts.push(`فعالیت: ${act}`);
  }

  if (form.description.trim()) parts.push(form.description.trim());
  else {
    if (form.description_space.trim()) parts.push(form.description_space.trim());
    if (form.description_access.trim()) parts.push(form.description_access.trim());
    if (form.description_other.trim()) parts.push(form.description_other.trim());
  }
  if (p.extra_notes.trim()) parts.push(p.extra_notes.trim());

  return parts.join('\n\n');
}

export function wizardStepsFor(form: HostWizardForm) {
  return getWizardSteps(form.offering_type || 'home');
}
