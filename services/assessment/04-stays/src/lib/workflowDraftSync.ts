import type { PoolClient } from 'pg';
import type { WorkflowType } from './workflowSteps.js';
import type { WizardFormData } from './workflowValidation.js';
import { replaceManualBlockedDates } from './listingCalendar.js';

function activityLabel(data: WizardFormData): string {
  const p = data.offering_profile ?? {};
  if (p.activity_preset === 'custom' && p.activity_custom?.trim()) return p.activity_custom.trim();
  return p.activity_preset ?? 'Service';
}

function autoTitle(data: WizardFormData, type: WorkflowType): string {
  if (data.title?.trim()) return data.title.trim();
  const city = data.city?.trim() ?? '';
  if (type === 'experience' || type === 'service') {
    const act = activityLabel(data);
    if (act && city) return `${act} in ${city}`;
    if (act) return act;
  }
  const pt = (data.property_type ?? 'apartment').replace(/_/g, ' ');
  const room =
    data.room_type === 'entire_place'
      ? 'Entire'
      : data.room_type === 'private_room'
        ? 'Private room in'
        : 'Shared room in';
  if (!city) return 'Draft listing';
  return `${room} ${pt} in ${city}`;
}

function buildDescription(data: WizardFormData, type: WorkflowType): string {
  const parts: string[] = [];
  const p = data.offering_profile ?? {};
  if (type === 'experience' || type === 'service') {
    if (p.category) parts.push(`Category: ${p.category}`);
    const act = activityLabel(data);
    if (act) parts.push(`Activity: ${act}`);
  }
  if (data.description_space?.trim()) parts.push(data.description_space.trim());
  if (data.description_access?.trim()) parts.push(data.description_access.trim());
  if (data.description_other?.trim()) parts.push(data.description_other.trim());
  if (data.description?.trim()) parts.push(data.description.trim());
  if (p.extra_notes?.trim()) parts.push(p.extra_notes.trim());
  return parts.join('\n\n');
}

function serviceTypesFromForm(data: WizardFormData) {
  const p = data.offering_profile ?? {};
  const id = p.activity_preset === 'custom' ? 'custom' : p.activity_preset || 'service';
  return [{ id, label: activityLabel(data), price: data.price_per_night ?? 0 }];
}

function serviceAreaFromForm(data: WizardFormData) {
  const city = data.city?.trim() ?? '';
  if (!city) return { type: 'cities', cities: [] };
  return { type: 'cities', cities: [city, city.toLowerCase()] };
}

export function mergedFormFromSessionData(
  type: WorkflowType,
  data: Record<string, unknown>,
): WizardFormData {
  const merged: WizardFormData = {
    offering_type: type,
    offering_profile: {},
    property_type: 'apartment',
    room_type: 'entire_place',
    title: '',
    description: '',
    description_space: '',
    description_access: '',
    description_other: '',
    city: '',
    country: 'Iran',
    address: '',
    latitude: null,
    longitude: null,
    amenities: [],
    photos: [],
    max_guests: 2,
    bedrooms: 1,
    beds: 1,
    baths: 1,
    price_per_night: 50,
    cleaning_fee: 0,
    weekend_price: null,
    smart_pricing: false,
    smart_pricing_min: 0,
    smart_pricing_max: 0,
    min_nights: 1,
    max_nights: 365,
    instant_book: false,
    cancellation_policy: 'moderate',
    available_from: '',
    blocked_dates: [],
    session_starts_at: '',
    session_capacity: 8,
  };

  for (const stepData of Object.values(data)) {
    if (!stepData || typeof stepData !== 'object') continue;
    const s = stepData as WizardFormData;
    if (s.offering_type) merged.offering_type = s.offering_type;
    if (s.offering_profile) {
      merged.offering_profile = { ...merged.offering_profile, ...s.offering_profile };
    }
    Object.assign(merged, {
      ...s,
      offering_profile: merged.offering_profile,
    });
  }
  merged.offering_type = type;
  return merged;
}

export async function syncListingDraft(
  client: PoolClient,
  hostId: number,
  type: WorkflowType,
  sessionData: Record<string, unknown>,
  listingId: number | null,
): Promise<number> {
  const form = mergedFormFromSessionData(type, sessionData);
  const title = autoTitle(form, type);
  const description = buildDescription(form, type);
  const offering = type;

  const payload = {
    title,
    description,
    property_type: offering === 'experience' ? form.offering_profile?.category : form.property_type,
    room_type: form.room_type,
    city: form.city,
    country: form.country,
    address: form.address,
    latitude: form.latitude,
    longitude: form.longitude,
    price_per_night: form.price_per_night,
    cleaning_fee: form.cleaning_fee,
    weekend_price: form.weekend_price,
    smart_pricing: Boolean(form.smart_pricing),
    smart_pricing_min: form.smart_pricing_min || null,
    smart_pricing_max: form.smart_pricing_max || null,
    max_guests: form.max_guests,
    bedrooms: form.bedrooms,
    beds: form.beds,
    baths: form.baths,
    amenities: JSON.stringify(form.amenities ?? []),
    photos: JSON.stringify(form.photos ?? []),
    instant_book: offering === 'experience' ? true : Boolean(form.instant_book),
    cancellation_policy: form.cancellation_policy,
    available_from: form.available_from || null,
    minimum_stay: form.min_nights ?? 1,
    maximum_stay: form.max_nights ?? null,
    offering_type: offering,
    offering_profile: JSON.stringify({
      ...(form.offering_profile ?? {}),
      environment_type: form.environment_type || form.offering_profile?.environment_type || '',
      requires_marriage_certificate:
        form.requires_marriage_certificate ??
        form.offering_profile?.requires_marriage_certificate ??
        false,
      party_policy: form.party_policy || form.offering_profile?.party_policy || '',
      pets_policy: form.pets_policy || form.offering_profile?.pets_policy || '',
      province: form.province || form.offering_profile?.province || '',
      neighborhood: form.neighborhood || form.offering_profile?.neighborhood || '',
      plaque: form.plaque || form.offering_profile?.plaque || '',
      unit: form.unit || form.offering_profile?.unit || '',
      landline_phone: form.landline_phone || form.offering_profile?.landline_phone || '',
      postal_code: form.postal_code || form.offering_profile?.postal_code || '',
    }),
    pricing_model: offering === 'experience' ? 'per_person' : offering === 'service' ? 'flat_session' : 'per_night',
    service_area: JSON.stringify(offering === 'service' ? serviceAreaFromForm(form) : {}),
    service_types: JSON.stringify(offering === 'service' ? serviceTypesFromForm(form) : []),
    duration_minutes: offering === 'experience' ? 180 : null,
    check_in_time: String(form.check_in_time ?? '15:00'),
    check_out_time: String(form.check_out_time ?? '11:00'),
    access_instructions: String(
      form.access_instructions?.trim() || form.description_access?.trim() || '',
    ),
  };

  if (listingId) {
    const owner = await client.query(
      'SELECT host_id FROM stays.listings WHERE id = $1 AND listing_status = $2',
      [listingId, 'draft'],
    );
    if (!owner.rows[0] || owner.rows[0].host_id !== hostId) {
      listingId = null;
    }
  }

  if (listingId) {
    await client.query(
      `UPDATE stays.listings SET
        title = $2, description = $3, property_type = $4, room_type = $5,
        city = $6, country = $7, address = $8, latitude = $9, longitude = $10,
        price_per_night = $11, cleaning_fee = $12, max_guests = $13, bedrooms = $14,
        beds = $15, baths = $16, amenities = $17::jsonb, photos = $18::jsonb,
        instant_book = $19, cancellation_policy = $20,
        available_from = $21::date, offering_type = $22, offering_profile = $23::jsonb,
        pricing_model = $24, service_area = $25::jsonb, service_types = $26::jsonb,
        duration_minutes = $27,
        weekend_price = $28, smart_pricing = $29,
        smart_pricing_min = $30, smart_pricing_max = $31,
        minimum_stay = $32, maximum_stay = $33,
        check_in_time = $34::time, check_out_time = $35::time,
        access_instructions = $36,
        updated_at = NOW()
      WHERE id = $1`,
      [
        listingId,
        payload.title,
        payload.description,
        payload.property_type,
        payload.room_type,
        payload.city,
        payload.country,
        payload.address,
        payload.latitude,
        payload.longitude,
        payload.price_per_night,
        payload.cleaning_fee,
        payload.max_guests,
        payload.bedrooms,
        payload.beds,
        payload.baths,
        payload.amenities,
        payload.photos,
        payload.instant_book,
        payload.cancellation_policy,
        payload.available_from,
        payload.offering_type,
        payload.offering_profile,
        payload.pricing_model,
        payload.service_area,
        payload.service_types,
        payload.duration_minutes,
        payload.weekend_price,
        payload.smart_pricing,
        payload.smart_pricing_min,
        payload.smart_pricing_max,
        payload.minimum_stay,
        payload.maximum_stay,
        payload.check_in_time,
        payload.check_out_time,
        payload.access_instructions,
      ],
    );
    if (Array.isArray(form.blocked_dates)) {
      await replaceManualBlockedDates(listingId, form.blocked_dates.map(String), client);
    }
    return listingId;
  }

  const row = await client.query<{ id: number }>(
    `INSERT INTO stays.listings (
      host_id, title, description, property_type, room_type, city, country, address,
      latitude, longitude, price_per_night, cleaning_fee, max_guests, bedrooms, beds, baths,
      amenities, photos, listing_status, is_active, instant_book, cancellation_policy,
      available_from, offering_type, offering_profile, pricing_model,
      service_area, service_types, duration_minutes,
      weekend_price, smart_pricing, smart_pricing_min, smart_pricing_max,
      minimum_stay, maximum_stay, check_in_time, check_out_time, access_instructions
    ) VALUES (
      $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17::jsonb,$18::jsonb,'draft',false,$19,$20,$21::date,$22,$23::jsonb,$24,$25::jsonb,$26::jsonb,$27,
      $28,$29,$30,$31,$32,$33,$34::time,$35::time,$36
    )
    RETURNING id`,
    [
      hostId,
      payload.title,
      payload.description,
      payload.property_type ?? 'apartment',
      payload.room_type ?? 'entire_place',
      payload.city ?? '',
      payload.country ?? 'Iran',
      payload.address ?? null,
      payload.latitude,
      payload.longitude,
      payload.price_per_night ?? 0,
      payload.cleaning_fee ?? 0,
      payload.max_guests ?? 2,
      payload.bedrooms ?? 1,
      payload.beds ?? 1,
      payload.baths ?? 1,
      payload.amenities,
      payload.photos,
      payload.instant_book,
      payload.cancellation_policy ?? 'moderate',
      payload.available_from,
      payload.offering_type,
      payload.offering_profile,
      payload.pricing_model,
      payload.service_area,
      payload.service_types,
      payload.duration_minutes,
      payload.weekend_price,
      payload.smart_pricing,
      payload.smart_pricing_min,
      payload.smart_pricing_max,
      payload.minimum_stay,
      payload.maximum_stay,
      payload.check_in_time,
      payload.check_out_time,
      payload.access_instructions,
    ],
  );
  const newId = row.rows[0]!.id;
  if (Array.isArray(form.blocked_dates) && form.blocked_dates.length) {
    await replaceManualBlockedDates(newId, form.blocked_dates.map(String), client);
  }
  return newId;
}
