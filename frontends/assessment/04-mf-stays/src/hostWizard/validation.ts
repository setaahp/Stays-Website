import {
  activityLabel,
  EXPERIENCE_CATALOG,
  findCategory,
  SERVICE_CATALOG,
} from './catalogs';
import type { HostWizardForm, WizardStep } from './types';
import { getWizardSteps } from './constants';

export type ValidationResult = { ok: true } | { ok: false; message: string };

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
    case 'offering':
      if (!form.offering_type) return { ok: false, message: 'نوع پیشنهاد را انتخاب کن.' };
      return { ok: true };

    case 'category':
      if (!form.offering_profile.category) {
        return {
          ok: false,
          message: isService ? 'دسته‌بندی خدمت را انتخاب کن.' : 'نوع تجربه را انتخاب کن.',
        };
      }
      return { ok: true };

    case 'activity':
      if (!profileActivityOk(form)) {
        return {
          ok: false,
          message: 'یک فعالیت مشخص انتخاب کن یا توضیح بده (حداقل ۳ نویسه).',
        };
      }
      return { ok: true };

    case 'details':
      if (!form.property_type) return { ok: false, message: 'نوع ملک را انتخاب کن.' };
      if (!form.room_type) return { ok: false, message: 'نوع فضای مهمان را انتخاب کن.' };
      return { ok: true };

    case 'location':
      if (!form.city.trim()) return { ok: false, message: 'شهر الزامی است.' };
      if (!form.address.trim()) return { ok: false, message: 'آدرس یا محل ملاقات الزامی است.' };
      if (form.latitude == null || form.longitude == null) {
        return { ok: false, message: 'موقعیت را روی نقشه مشخص کن.' };
      }
      return { ok: true };

    case 'notes':
      return { ok: true };

    case 'amenities':
      if (form.amenities.length === 0) {
        return { ok: false, message: 'حداقل یک امکان را انتخاب کن.' };
      }
      return { ok: true };

    case 'photos':
      if (form.photos.length === 0) {
        return { ok: false, message: 'حداقل یک عکس اضافه کن.' };
      }
      return { ok: true };

    case 'pricing':
      if (!form.price_per_night || form.price_per_night < 1) {
        return {
          ok: false,
          message: isExperience ? 'قیمت هر نفر را وارد کن.' : 'قیمت را وارد کن.',
        };
      }
      if (isExperience && (!form.max_guests || form.max_guests < 1)) {
        return { ok: false, message: 'حداکثر مهمان هر جلسه را مشخص کن.' };
      }
      if (isExperience && !form.session_starts_at) {
        return { ok: false, message: 'حداقل یک جلسهٔ آینده (تاریخ و ساعت) اضافه کن.' };
      }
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
    if (act && city) return `${act}${cat ? ` — ${cat}` : ''} در ${city}`;
    if (act) return act;
  }

  if (offering === 'service') {
    const act = activityLabel(
      SERVICE_CATALOG,
      form.offering_profile.category,
      form.offering_profile.activity_preset,
      form.offering_profile.activity_custom,
    );
    if (act && city) return `${act} در ${city}`;
    if (act) return act;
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
              : form.property_type.replace(/_/g, ' ');
  const room =
    form.room_type === 'entire_place'
      ? 'کل'
      : form.room_type === 'private_room'
        ? 'اتاق خصوصی در'
        : 'اتاق مشترک در';
  if (!city) return '';
  return `${room} ${typeLabel} در ${city}`;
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
  if (p.extra_notes.trim()) parts.push(p.extra_notes.trim());

  return parts.join('\n\n');
}

export function wizardStepsFor(form: HostWizardForm) {
  return getWizardSteps(form.offering_type || 'home');
}
