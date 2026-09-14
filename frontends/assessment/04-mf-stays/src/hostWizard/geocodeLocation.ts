import { CITY_COORDS } from './constants';
import type { HostWizardForm } from './types';
import { geocodeListingLocation } from '../utils/mapboxGeocoding';

/** Fill latitude/longitude from catalog or Neshan (via stays proxy) before wizard step submit. */
export async function ensureFormGeocoded(form: HostWizardForm): Promise<HostWizardForm> {
  if (form.latitude != null && form.longitude != null) return form;

  const catalog = CITY_COORDS[form.city.trim()];
  if (catalog) {
    return { ...form, latitude: catalog.lat, longitude: catalog.lng };
  }

  try {
    const coords = await geocodeListingLocation({
      address: form.address,
      city: form.city,
      province: form.province,
      neighborhood: form.neighborhood,
      country: 'ایران',
    });
    if (!coords) return form;
    return { ...form, latitude: coords.latitude, longitude: coords.longitude };
  } catch {
    // geocodeListingLocation already console.error'd; keep form unchanged.
    return form;
  }
}
