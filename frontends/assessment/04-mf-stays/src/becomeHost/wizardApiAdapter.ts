import { staysApi, type Listing } from '../api/client';
import { resolveWizardProvinceCityFromSession } from '../components/becomeHost/wizardLocation';
import type {
  BecomeExperienceSessionDraft,
  BecomeOffering,
  BecomePublishInput,
} from './publish';
import { normalizeServiceAvailability } from './publish';
import type { HostPhoto } from './uploadMedia';
import { wizardDiscountsFromSession } from './wizardDiscounts';

export type WizardFlowKind = 'stay' | 'service' | 'experience';

/** Map wizard price fields — omit when missing/invalid (no synthetic fallback). */
function positivePrice(value: unknown): number | undefined {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : undefined;
}

export type WizardSessionSnapshot = {
  flow: WizardFlowKind;
  flowId: string;
  step: string;
  session: Record<string, string>;
};

export type BecomeDraftRecordLike = {
  version: 1;
  kind: BecomeOffering;
  updatedAt: string;
  listingId: number | null;
  displayTitle: string;
  displaySubtitle?: string;
  displayPhoto: string | null;
  snapshot: unknown;
};

export type ServerWizardDraftSummary = {
  listingId: number;
  flow: WizardFlowKind;
  flowId: string;
  step: string;
  updatedAt: string;
  displayTitle: string;
  session: Record<string, string>;
};

/** Body shape expected by staysApi.saveListingDraft (see api/client.ts). */
export type SaveListingDraftBody = Partial<Listing> & {
  id?: number;
  blocked_dates?: string[];
  offering_type?: string;
  latitude?: number | null;
  longitude?: number | null;
  privacy_type?: string | null;
  metadata?: Record<string, unknown>;
  pricing_discounts?: Listing['pricing_discounts'];
};

function readJson<T>(session: Record<string, string>, key: string): T | null {
  try {
    const raw = session[key];
    if (raw == null || raw === '') return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

/** Uploaded wizard photos: sessionStorage `{prefix}_photos` → saveListingDraft `photos` (URL strings). */
function readPhotos(session: Record<string, string>, prefix: 'bh' | 'svc' | 'exp'): HostPhoto[] {
  const photos = readJson<HostPhoto[]>(session, `${prefix}_photos`);
  if (!Array.isArray(photos)) return [];
  return photos.filter((p) => Boolean(p?.url));
}

function mergePhotoUrls(
  primary: HostPhoto[],
  extraUrls: Array<string | null | undefined>,
): HostPhoto[] {
  const seen = new Set(primary.map((p) => p.url).filter(Boolean));
  const merged = [...primary];
  for (const raw of extraUrls) {
    const url = raw?.trim();
    if (!url || seen.has(url)) continue;
    seen.add(url);
    merged.push({ url, name: 'wizard' });
  }
  return merged;
}

type ExpAgendaActivity = {
  title?: string;
  description?: string;
  photoUrl?: string;
  durationMinutes?: number;
};

function whatYoullDoFromAgenda(
  activities: ExpAgendaActivity[] | undefined,
): BecomePublishInput['what_youll_do'] {
  if (!Array.isArray(activities)) return undefined;
  const steps = activities
    .filter((a) => a.title?.trim())
    .map((a) => ({
      title: a.title!.trim(),
      description: (a.description || '').trim(),
      photo_url: a.photoUrl?.trim() || null,
    }));
  return steps.length ? steps : undefined;
}

function readPropertyTypeId(session: Record<string, string>): string {
  const propertyRaw = session['bh_property_type'];
  if (!propertyRaw) return 'apartment';
  try {
    const parsed = JSON.parse(propertyRaw) as { id?: string };
    return parsed.id || propertyRaw;
  } catch {
    return propertyRaw;
  }
}

function readPrivacyType(session: Record<string, string>): string | null {
  const privacy = session['bh_privacy_type']?.trim();
  if (privacy === 'entire' || privacy === 'room' || privacy === 'shared') return privacy;
  return null;
}

function roomTypeFromPrivacy(session: Record<string, string>): string {
  const privacy = readPrivacyType(session);
  if (privacy === 'entire') return 'entire_place';
  if (privacy === 'room' || privacy === 'private') return 'private_room';
  if (privacy === 'shared') return 'shared_room';
  return 'entire_place';
}

function countBathrooms(raw: Record<string, number> | null): number {
  if (!raw) return 1;
  const total = Object.values(raw).reduce((sum, n) => sum + (Number(n) || 0), 0);
  return total > 0 ? total : 1;
}

function readLatLng(session: Record<string, string>): { latitude: number | null; longitude: number | null } {
  const loc = readJson<unknown>(session, 'bh_location');
  if (!loc) return { latitude: null, longitude: null };

  // LocationPage historically saved a tuple `[lat, lng]`; prefer `{ lat, lng }`.
  if (Array.isArray(loc) && loc.length >= 2) {
    const lat = Number(loc[0]);
    const lng = Number(loc[1]);
    if (Number.isFinite(lat) && Number.isFinite(lng)) return { latitude: lat, longitude: lng };
    return { latitude: null, longitude: null };
  }

  if (typeof loc === 'object') {
    const o = loc as { lat?: unknown; lng?: unknown; latitude?: unknown; longitude?: unknown };
    const lat = Number(o.lat ?? o.latitude);
    const lng = Number(o.lng ?? o.longitude);
    if (Number.isFinite(lat) && Number.isFinite(lng)) return { latitude: lat, longitude: lng };
  }

  return { latitude: null, longitude: null };
}

function defaultExperienceSessions(
  session: Record<string, string>,
): BecomeExperienceSessionDraft[] {
  const agenda = readJson<{ activities?: Array<{ title?: string; durationMinutes?: number }> }>(
    session,
    'exp_agenda',
  );
  const activities = agenda?.activities ?? [];
  const label =
    activities
      .map((a) => a.title?.trim())
      .filter(Boolean)
      .join(' · ') || session['exp_listing_title'] || 'Session';
  const durationMinutes =
    activities.reduce((sum, a) => sum + (Number(a.durationMinutes) || 0), 0) || 120;
  const startsAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  startsAt.setHours(10, 0, 0, 0);
  return [{ startsAt: startsAt.toISOString(), durationMinutes, label }];
}

/** Collect wizard-only session fields into listings.metadata JSONB. */
function buildWizardMetadata(
  flow: WizardFlowKind,
  session: Record<string, string>,
): Record<string, unknown> {
  const meta: Record<string, unknown> = {};

  if (flow === 'stay') {
    const occupancy = readJson<string[]>(session, 'bh_occupancy');
    const discounts = readJson<unknown>(session, 'bh_discounts');
    if (occupancy != null) meta.occupancy = occupancy;
    if (discounts != null) meta.discounts = discounts;
  }

  if (flow === 'service') {
    const yearsExperience = session['svc_years_experience'];
    if (yearsExperience) meta.years_experience = yearsExperience;
    if (session['svc_legal_agreed']) meta.legal_agreed = session['svc_legal_agreed'];
    const onlineProfiles = readJson<unknown>(session, 'svc_online_profiles');
    if (onlineProfiles != null) meta.online_profiles = onlineProfiles;
    const businessType = readJson<unknown>(session, 'svc_business_type');
    if (businessType != null) meta.business_type = businessType;
    const discounts = readJson<unknown>(session, 'svc_discounts');
    if (discounts != null) meta.discounts = discounts;
  }

  if (flow === 'experience') {
    const yearsExperience = session['exp_years_experience'];
    if (yearsExperience) meta.years_experience = yearsExperience;
    const qualifications = readJson<unknown>(session, 'exp_qualifications');
    if (qualifications != null) meta.qualifications = qualifications;
    const onlineProfiles = readJson<unknown>(session, 'exp_online_profiles');
    if (onlineProfiles != null) meta.online_profiles = onlineProfiles;
    const discounts = readJson<unknown>(session, 'exp_discounts');
    if (discounts != null) meta.discounts = discounts;
  }

  return meta;
}

function mapStaySession(session: Record<string, string>): BecomePublishInput {
  const addressDetail = readJson<{
    city?: string;
    province?: string;
    street?: string;
    postalCode?: string;
  }>(session, 'bh_address_detail');
  const floorPlan = readJson<{ guests?: number; bedrooms?: number; beds?: number }>(
    session,
    'bh_floor_plan',
  );
  const pricing = readJson<{ basePrice?: number }>(session, 'bh_pricing');
  const basePrice = positivePrice(pricing?.basePrice);

  return {
    offering: 'home',
    title:
      session['bh_listing_title']?.trim() ||
      addressDetail?.city ||
      session['bh_address']?.split('،')[0]?.trim() ||
      'اقامتگاه جدید',
    description: session['bh_listing_description']?.trim() || '',
    city: addressDetail?.city || session['bh_address']?.split('،')[0]?.trim() || '',
    country: 'ایران',
    address: session['bh_address'] || addressDetail?.street || '',
    property_type: readPropertyTypeId(session),
    room_type: roomTypeFromPrivacy(session),
    max_guests: floorPlan?.guests ?? 2,
    bedrooms: floorPlan?.bedrooms ?? 1,
    beds: floorPlan?.beds ?? 1,
    baths: countBathrooms(readJson<Record<string, number>>(session, 'bh_bathrooms')),
    ...(basePrice != null ? { price_per_night: basePrice } : {}),
    instant_book: session['bh_booking_mode'] === 'instant',
    amenities: readJson<string[]>(session, 'bh_amenities') ?? [],
    photos: readPhotos(session, 'bh'),
    extra_notes: JSON.stringify({
      legal_safety: readJson<unknown>(session, 'bh_legal_safety') ?? {},
    }),
  };
}

/** Session shape from ServiceOfferingsPage → listings.service_types JSONB. */
type SvcOfferingSession = {
  title?: string;
  photoUrl?: string;
  price?: number;
  description?: string;
  priceType?: string;
  guestLimit?: number | null;
  durationMinutes?: number | null;
};

/** Map page-wizard offerings to API service_types ({ id, label, price }). */
function serviceTypesFromOfferings(
  offerings: SvcOfferingSession[] | null | undefined,
): Array<{ id: string; label: string; price: number }> {
  if (!Array.isArray(offerings)) return [];
  return offerings
    .map((o, i) => {
      const label = (o?.title ?? '').trim();
      if (!label) return null;
      const price = Number(o.price);
      return {
        id: `svc-${i + 1}`,
        label,
        price: Number.isFinite(price) && price > 0 ? price : 0,
      };
    })
    .filter((t): t is { id: string; label: string; price: number } => Boolean(t));
}

function mapServiceSession(session: Record<string, string>): BecomePublishInput {
  const category = readJson<{ id?: string; label?: string }>(session, 'svc_category');
  const locationStep2 = readJson<{
    travelToGuests?: { locationLabel?: string };
    guestsComeToYou?: { addressLabel?: string };
  }>(session, 'svc_location_step2');
  const listingTitle = readJson<{ title?: string; description?: string }>(session, 'svc_listing_title');
  const offerings = readJson<SvcOfferingSession[]>(session, 'svc_offerings');
  const serviceTypes = serviceTypesFromOfferings(offerings);
  const priceFromOffering = positivePrice(serviceTypes.find((o) => o.price > 0)?.price);
  const maxFromOfferings = (offerings ?? [])
    .map((o) => Number(o.guestLimit))
    .filter((n) => Number.isFinite(n) && n > 0);
  const maxGuests = maxFromOfferings.length ? Math.max(...maxFromOfferings) : 1;

  void session['svc_host_name'];

  // activity_preset must be non-empty for POST /:id/publish (service); first offering id.
  const activityPreset = serviceTypes[0]?.id || category?.id || category?.label || 'service';
  const availability = normalizeServiceAvailability(readJson(session, 'svc_availability'));

  const businessType = readJson<{ streetAddress?: string; city?: string; province?: string }>(
    session,
    'svc_business_type',
  );
  const { city: resolvedCity } = resolveWizardProvinceCityFromSession(session, 'service', businessType);

  return {
    offering: 'service',
    title: listingTitle?.title?.trim() || category?.label || 'سرویس جدید',
    description: listingTitle?.description?.trim() || '',
    city: resolvedCity || '',
    country: 'ایران',
    address:
      businessType?.streetAddress?.trim() ||
      locationStep2?.guestsComeToYou?.addressLabel ||
      locationStep2?.travelToGuests?.locationLabel ||
      '',
    max_guests: maxGuests,
    ...(priceFromOffering != null ? { price_per_night: priceFromOffering } : {}),
    photos: mergePhotoUrls(
      readPhotos(session, 'svc'),
      (offerings ?? []).map((o) => o.photoUrl),
    ),
    category: category?.id || category?.label || '',
    subcategory: activityPreset,
    serviceAvailability: availability,
    extra_notes: JSON.stringify({
      offerings,
      availability,
      discounts: readJson(session, 'svc_discounts'),
      qualifications: readJson(session, 'svc_qualifications'),
    }),
  };
}

function mapExperienceSession(session: Record<string, string>): BecomePublishInput {
  const category = readJson<{ id?: string; label?: string }>(session, 'exp_category');
  const subcategory = readJson<{ id?: string; label?: string }>(session, 'exp_subcategory');
  const locationStep2 = readJson<{
    confirmAddress?: { streetAddress?: string; city?: string; province?: string };
    meetingPlace?: { label?: string; city?: string };
  }>(session, 'exp_location_step2');
  const businessType = readJson<{ streetAddress?: string; city?: string; province?: string }>(
    session,
    'exp_business_type',
  );
  const { city: resolvedCity } = resolveWizardProvinceCityFromSession(
    session,
    'experience',
    businessType,
  );
  const listingTitle = readJson<{ title?: string; description?: string }>(session, 'exp_listing_title');
  const pricing = readJson<{ pricePerGuest?: number }>(session, 'exp_pricing');
  const pricePerGuest = positivePrice(pricing?.pricePerGuest);
  const groupSize = readJson<number>(session, 'exp_group_size');
  const maxGuests =
    typeof groupSize === 'number' && groupSize > 0
      ? groupSize
      : Number(session['exp_group_size']) || 8;

  const city = resolvedCity || '';
  const address =
    locationStep2?.confirmAddress?.streetAddress?.trim() ||
    businessType?.streetAddress?.trim() ||
    locationStep2?.meetingPlace?.label?.trim() ||
    '';

  const titleRaw = session['exp_listing_title'];
  let title = listingTitle?.title?.trim() || subcategory?.label || category?.label || 'تجربه جدید';
  if (!listingTitle?.title && titleRaw) {
    try {
      const parsed = JSON.parse(titleRaw) as { title?: string };
      title = parsed.title?.trim() || title;
    } catch {
      title = titleRaw.trim() || title;
    }
  }

  const agenda = readJson<{ activities?: ExpAgendaActivity[] }>(session, 'exp_agenda');
  const activities = agenda?.activities ?? [];
  const what_youll_do = whatYoullDoFromAgenda(activities);
  const description =
    listingTitle?.description?.trim() ||
    activities
      .map((a) => a.description || a.title)
      .filter(Boolean)
      .join(' · ') ||
    '';

  void session['exp_host_name'];

  return {
    offering: 'experience',
    title,
    description,
    city,
    country: 'ایران',
    address,
    max_guests: maxGuests,
    ...(pricePerGuest != null ? { price_per_night: pricePerGuest } : {}),
    photos: mergePhotoUrls(
      readPhotos(session, 'exp'),
      activities.map((a) => a.photoUrl),
    ),
    category: category?.id || category?.label || '',
    subcategory: subcategory?.id || subcategory?.label || '',
    what_youll_do,
    extra_notes: JSON.stringify({
      included: readJson(session, 'exp_included_items'),
      discounts: readJson(session, 'exp_discounts'),
      legal: readJson(session, 'exp_legal_questions'),
    }),
    sessions: defaultExperienceSessions(session),
  };
}

/** Map page-wizard sessionStorage keys → publish payload. */
export function sessionToBecomePublishInput(
  flow: WizardFlowKind,
  session: Record<string, string>,
): BecomePublishInput {
  if (flow === 'stay') return mapStaySession(session);
  if (flow === 'service') return mapServiceSession(session);
  return mapExperienceSession(session);
}

/** Convert publish input to saveListingDraft / publish body (shared with legacy host wizard). */
export function becomePublishInputToListingBody(
  input: BecomePublishInput,
): Partial<Listing> & Record<string, unknown> {
  const photos = input.photos.map((p) => p.url).filter(Boolean);
  const roomType =
    input.room_type === 'entire'
      ? 'entire_place'
      : input.room_type === 'room' || input.room_type === 'private'
        ? 'private_room'
        : input.room_type === 'shared'
          ? 'shared_room'
          : input.room_type || 'entire_place';

  let serviceTypes: Array<{ id: string; label: string; price: number }> | undefined;
  let activityPreset = input.subcategory || '';
  if (input.offering === 'service') {
    try {
      const notes = JSON.parse(input.extra_notes || '{}') as { offerings?: SvcOfferingSession[] };
      serviceTypes = serviceTypesFromOfferings(notes.offerings);
    } catch {
      serviceTypes = [];
    }
    if (!activityPreset && serviceTypes[0]) {
      activityPreset = serviceTypes[0].id;
    }
    if (!activityPreset) {
      activityPreset = input.category || 'service';
    }
  }

  const pricePerNight = positivePrice(input.price_per_night);

  return {
    offering_type: input.offering,
    title: input.title.trim() || 'آگهی جدید',
    description: input.description?.trim() || '',
    city: input.city?.trim() || '',
    country: input.country?.trim() || 'ایران',
    address: input.address?.trim() || '',
    property_type: input.property_type || (input.offering === 'home' ? 'apartment' : 'other'),
    room_type: roomType,
    max_guests: input.max_guests ?? 2,
    bedrooms: input.bedrooms ?? 1,
    beds: input.beds ?? 1,
    baths: input.baths ?? 1,
    ...(pricePerNight != null ? { price_per_night: pricePerNight } : {}),
    instant_book: Boolean(input.instant_book),
    amenities: input.amenities ?? [],
    photos,
    ...(input.offering === 'service' ? { service_types: serviceTypes ?? [] } : {}),
    offering_profile: {
      category: input.category || '',
      activity_preset: activityPreset,
      activity_custom: '',
      extra_notes: input.extra_notes || '',
      ...(input.what_youll_do?.length ? { what_youll_do: input.what_youll_do } : {}),
    },
  };
}

/** Full saveListingDraft body including wizard snapshot, geo, privacy_type, and metadata. */
export function sessionToSaveDraftBody(
  flow: WizardFlowKind,
  session: Record<string, string>,
  options?: {
    listingId?: number | null;
    wizardRecord?: BecomeDraftRecordLike;
  },
): SaveListingDraftBody {
  const input = sessionToBecomePublishInput(flow, session);
  const body = becomePublishInputToListingBody(input);
  const { latitude, longitude } = readLatLng(session);
  const metadata = buildWizardMetadata(flow, session);
  const privacyType = flow === 'stay' ? readPrivacyType(session) : null;

  if (flow === 'stay') {
    body.property_type = readPropertyTypeId(session);
  }

  if (options?.listingId) {
    body.id = options.listingId;
  }

  if (latitude != null && longitude != null) {
    body.latitude = latitude;
    body.longitude = longitude;
  }

  if (privacyType) {
    body.privacy_type = privacyType;
  }

  if (Object.keys(metadata).length > 0) {
    body.metadata = metadata;
  }

  const pricingDiscounts = wizardDiscountsFromSession(flow, session);
  if (pricingDiscounts) {
    body.pricing_discounts = pricingDiscounts;
  }

  if (options?.wizardRecord) {
    const profile = body.offering_profile as Listing['offering_profile'] & {
      activity_preset?: string;
    };
    body.offering_profile = {
      ...profile,
      become_wizard: options.wizardRecord,
      category: input.category,
      activity_preset: input.subcategory || profile?.activity_preset || '',
      extra_notes: input.extra_notes,
    } as Listing['offering_profile'];
  }

  return body as SaveListingDraftBody;
}

function extractWizard(listing: Listing): BecomeDraftRecordLike | null {
  const profile = listing.offering_profile as
    | (Listing['offering_profile'] & { become_wizard?: BecomeDraftRecordLike })
    | undefined;
  const wiz = profile?.become_wizard;
  if (!wiz || wiz.version !== 1 || !wiz.snapshot) return null;
  return {
    ...wiz,
    listingId: listing.id,
    kind: (listing.offering_type as BecomeOffering) || wiz.kind,
  };
}

function extractWizardSessionSnapshot(record: BecomeDraftRecordLike): WizardSessionSnapshot | null {
  const snap = record.snapshot;
  if (!snap || typeof snap !== 'object') return null;
  const s = snap as Partial<WizardSessionSnapshot>;
  if (!s.flow || !s.flowId || !s.step || !s.session) return null;
  return s as WizardSessionSnapshot;
}

/** Parse myDrafts() listings into page-wizard resume summaries. */
export function parseWizardDraftsFromListings(
  flow: WizardFlowKind,
  listings: Listing[],
): ServerWizardDraftSummary[] {
  return listings
    .map((listing) => {
      const record = extractWizard(listing);
      if (!record) return null;
      const snap = extractWizardSessionSnapshot(record);
      if (!snap || snap.flow !== flow) return null;
      return {
        listingId: listing.id,
        flow: snap.flow,
        flowId: snap.flowId,
        step: snap.step,
        updatedAt: record.updatedAt,
        displayTitle: record.displayTitle || listing.title || 'پیش‌نویس',
        session: snap.session,
      } satisfies ServerWizardDraftSummary;
    })
    .filter((d): d is ServerWizardDraftSummary => Boolean(d))
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
}

/** Thin wrappers — same API surface used by legacy /host/new-listing wizard. */
export async function saveListingDraft(body: SaveListingDraftBody) {
  return staysApi.saveListingDraft(body);
}

export async function publishListing(id: number) {
  return staysApi.publishListing(id);
}

export async function createListingSession(
  listingId: number,
  body: { starts_at: string; ends_at: string; capacity?: number; label?: string },
) {
  return staysApi.createListingSession(listingId, body);
}

export async function myDrafts() {
  return staysApi.myDrafts();
}

/** Fetch resume-ready drafts for a page-wizard flow via myDrafts(). */
export async function fetchWizardDraftsForFlow(
  flow: WizardFlowKind,
): Promise<ServerWizardDraftSummary[]> {
  const res = await myDrafts();
  return parseWizardDraftsFromListings(flow, res.data || []);
}

/** Session keys without a Listing API mapping in this adapter pass. */
export const WIZARD_UNMAPPED_SESSION_FIELDS = [
  /** intentionally excluded — payouts disabled until real KYC */
  'bh_kyc',
] as const;
