/** Read city/province picked earlier in a become-a-host wizard flow. */

export type WizardCityHit = { city: string; province: string };

type StoreReader = (key: string) => string | null;

export function readSessionJson<T>(key: string): T | null {
  return readJsonFromStore((k) => sessionStorage.getItem(k), key);
}

function readJsonFromStore<T>(getItem: StoreReader, key: string): T | null {
  try {
    const raw = getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function readFlowLocationFromStore(getItem: StoreReader, flow: 'experience' | 'service' | 'stay'): WizardCityHit {
  if (flow === 'experience') {
    const hit = readJsonFromStore<{ city?: string; province?: string }>(getItem, 'exp_location');
    return { city: hit?.city?.trim() ?? '', province: hit?.province?.trim() ?? '' };
  }
  if (flow === 'service') {
    const hit = readJsonFromStore<{ city?: string; province?: string }>(getItem, 'svc_location');
    return { city: hit?.city?.trim() ?? '', province: hit?.province?.trim() ?? '' };
  }
  const detail = readJsonFromStore<{ city?: string; province?: string }>(getItem, 'bh_address_detail');
  if (detail?.city?.trim()) {
    return { city: detail.city.trim(), province: detail.province?.trim() ?? '' };
  }
  const addr = getItem('bh_address');
  if (addr?.trim()) {
    const parts = addr.split('،').map((p) => p.trim());
    return { city: parts[0] ?? '', province: parts[1] ?? '' };
  }
  return { city: '', province: '' };
}

/** City chosen on the flow location step (`exp_location` / `svc_location` / stay address). */
export function readFlowLocation(flow: 'experience' | 'service' | 'stay'): WizardCityHit {
  return readFlowLocationFromStore((k) => sessionStorage.getItem(k), flow);
}

/** Same as readFlowLocation but reads from a wizard session snapshot (publish adapter). */
export function readFlowLocationFromSession(
  session: Record<string, string>,
  flow: 'experience' | 'service' | 'stay',
): WizardCityHit {
  return readFlowLocationFromStore((k) => session[k] ?? null, flow);
}

/**
 * Province/city for forms and publish: flow location page wins, then saved step data.
 * Street-level fields stay on the saved business-type / step2 records.
 */
export function resolveWizardProvinceCity(opts: {
  flow: 'experience' | 'service' | 'stay';
  saved?: { city?: string; province?: string } | null;
}): WizardCityHit {
  const flowLoc = readFlowLocation(opts.flow);
  if (flowLoc.city || flowLoc.province) {
    return flowLoc;
  }
  return {
    city: opts.saved?.city?.trim() ?? '',
    province: opts.saved?.province?.trim() ?? '',
  };
}

export function resolveWizardProvinceCityFromSession(
  session: Record<string, string>,
  flow: 'experience' | 'service' | 'stay',
  saved?: { city?: string; province?: string } | null,
): WizardCityHit {
  const flowLoc = readFlowLocationFromSession(session, flow);
  if (flowLoc.city || flowLoc.province) {
    return flowLoc;
  }
  return {
    city: saved?.city?.trim() ?? '',
    province: saved?.province?.trim() ?? '',
  };
}

export function formatWizardCityLabel(hit: WizardCityHit): string {
  if (!hit.city) return '';
  return hit.province ? `${hit.city}، ${hit.province}` : hit.city;
}

/** Label for location picker UI after refresh (experience / service flows). */
export function loadFlowLocationLabel(flow: 'experience' | 'service'): string {
  return formatWizardCityLabel(readFlowLocation(flow));
}

/** Stay flow address string from session (`bh_address`). */
export function loadStayAddressLabel(): string {
  return sessionStorage.getItem('bh_address')?.trim() ?? '';
}

/** Review-page location line — flow city wins over step2 / business-type city fields. */
export function resolveExperienceLocationDisplay(): string {
  const businessType = readSessionJson<{
    streetAddress?: string;
    unit?: string;
    postalCode?: string;
    city?: string;
    province?: string;
  }>('exp_business_type');
  const { city, province } = resolveWizardProvinceCity({ flow: 'experience', saved: businessType });

  const step2 = readSessionJson<{
    confirmAddress?: { streetAddress?: string; unit?: string; postalCode?: string };
    meetingPlace?: { label?: string };
  }>('exp_location_step2');

  const street = step2?.confirmAddress?.streetAddress?.trim() || businessType?.streetAddress?.trim() || '';
  const unit = step2?.confirmAddress?.unit?.trim() || businessType?.unit?.trim() || '';
  const postalCode = step2?.confirmAddress?.postalCode || businessType?.postalCode || '';

  if (street && city) {
    return [street, unit, city, province, postalCode ? `کد پستی ${postalCode}` : '']
      .filter(Boolean)
      .join('، ');
  }

  const flowLabel = formatWizardCityLabel({ city, province });
  if (flowLabel) return flowLabel;

  if (step2?.meetingPlace?.label?.trim()) return step2.meetingPlace.label.trim();
  if (street) return street;

  return '';
}

/** Review-page location line for service flow. */
export function resolveServiceLocationDisplay(): string {
  const businessType = readSessionJson<{
    streetAddress?: string;
    city?: string;
    province?: string;
  }>('svc_business_type');
  const { city, province } = resolveWizardProvinceCity({ flow: 'service', saved: businessType });

  const flowLabel = formatWizardCityLabel({ city, province });
  const street = businessType?.streetAddress?.trim() || '';

  if (street && flowLabel) return `${street}، ${flowLabel}`;
  if (flowLabel) return flowLabel;

  const step2 = readSessionJson<{
    travelToGuests?: { locationLabel?: string };
    guestsComeToYou?: { addressLabel?: string };
  }>('svc_location_step2');

  if (step2?.travelToGuests?.locationLabel?.trim()) return step2.travelToGuests.locationLabel.trim();
  if (step2?.guestsComeToYou?.addressLabel?.trim()) return step2.guestsComeToYou.addressLabel.trim();
  if (street) return street;

  return '';
}
