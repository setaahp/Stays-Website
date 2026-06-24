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
      if (!form.offering_type) return { ok: false, message: 'Choose what you want to offer.' };
      return { ok: true };

    case 'category':
      if (!form.offering_profile.category) {
        return { ok: false, message: isService ? 'Select a service category.' : 'Select an experience type.' };
      }
      return { ok: true };

    case 'activity':
      if (!profileActivityOk(form)) {
        return {
          ok: false,
          message: 'Pick a specific activity or describe what guests will do (at least 3 characters).',
        };
      }
      return { ok: true };

    case 'details':
      if (!form.property_type) return { ok: false, message: 'Select a property type.' };
      if (!form.room_type) return { ok: false, message: 'Select how much of the place guests will have.' };
      return { ok: true };

    case 'location':
      if (!form.city.trim()) return { ok: false, message: 'City is required.' };
      if (!form.address.trim()) return { ok: false, message: 'Address or meeting point is required.' };
      if (form.latitude == null || form.longitude == null) {
        return { ok: false, message: 'Set your location on the map.' };
      }
      return { ok: true };

    case 'notes':
      return { ok: true };

    case 'amenities':
      if (form.amenities.length === 0) {
        return { ok: false, message: 'Select at least one amenity.' };
      }
      return { ok: true };

    case 'photos':
      if (form.photos.length === 0) {
        return { ok: false, message: 'Add at least one photo.' };
      }
      return { ok: true };

    case 'pricing':
      if (!form.price_per_night || form.price_per_night < 1) {
        return { ok: false, message: isExperience ? 'Set a price per person.' : 'Set a price.' };
      }
      if (isExperience && (!form.max_guests || form.max_guests < 1)) {
        return { ok: false, message: 'Set maximum guests per session.' };
      }
      if (isExperience && !form.session_starts_at) {
        return { ok: false, message: 'Add at least one upcoming session (date & time).' };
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
    if (act && city) return `${act}${cat ? ` — ${cat}` : ''} in ${city}`;
    if (act) return act;
  }

  if (offering === 'service') {
    const act = activityLabel(
      SERVICE_CATALOG,
      form.offering_profile.category,
      form.offering_profile.activity_preset,
      form.offering_profile.activity_custom,
    );
    if (act && city) return `${act} in ${city}`;
    if (act) return act;
  }

  const type = form.property_type.replace(/_/g, ' ');
  const room =
    form.room_type === 'entire_place'
      ? 'Entire'
      : form.room_type === 'private_room'
        ? 'Private room in'
        : 'Shared room in';
  if (!city) return '';
  return `${room} ${type} in ${city}`;
}

export function buildDescription(form: HostWizardForm): string {
  const parts: string[] = [];
  const offering = form.offering_type || 'home';
  const p = form.offering_profile;

  if (offering === 'experience' || offering === 'service') {
    const catalog = offering === 'experience' ? EXPERIENCE_CATALOG : SERVICE_CATALOG;
    const cat = findCategory(catalog, p.category);
    const act = activityLabel(catalog, p.category, p.activity_preset, p.activity_custom);
    if (cat) parts.push(`Category: ${cat.label}`);
    if (act) parts.push(`Activity: ${act}`);
  }

  if (form.description.trim()) parts.push(form.description.trim());
  if (p.extra_notes.trim()) parts.push(p.extra_notes.trim());

  return parts.join('\n\n');
}

export function wizardStepsFor(form: HostWizardForm) {
  return getWizardSteps(form.offering_type || 'home');
}
