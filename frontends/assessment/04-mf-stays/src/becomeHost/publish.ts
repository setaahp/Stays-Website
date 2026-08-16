import { staysApi, type Listing } from '../api/client';
import type { HostPhoto } from './uploadMedia';

export type BecomeOffering = 'home' | 'experience' | 'service';

export type BecomePublishInput = {
  offering: BecomeOffering;
  title: string;
  description?: string;
  city?: string;
  country?: string;
  address?: string;
  property_type?: string;
  room_type?: string;
  max_guests?: number;
  bedrooms?: number;
  beds?: number;
  baths?: number;
  price_per_night?: number;
  instant_book?: boolean;
  amenities?: string[];
  photos: HostPhoto[];
  category?: string;
  subcategory?: string;
  extra_notes?: string;
};

function roomTypeFromSpace(space?: string): string {
  if (space === 'entire') return 'entire_place';
  if (space === 'room' || space === 'private') return 'private_room';
  if (space === 'shared') return 'shared_room';
  return 'entire_place';
}

/** Save draft then publish — best-effort mapping from become-host wizards. */
export async function publishBecomeListing(input: BecomePublishInput): Promise<Listing> {
  const photos = input.photos.map((p) => p.url).filter(Boolean);
  const body: Partial<Listing> & Record<string, unknown> = {
    offering_type: input.offering,
    title: input.title.trim() || 'آگهی جدید',
    description: input.description?.trim() || '',
    city: input.city?.trim() || '',
    country: input.country?.trim() || 'ایران',
    address: input.address?.trim() || '',
    property_type: input.property_type || (input.offering === 'home' ? 'apartment' : 'other'),
    room_type: roomTypeFromSpace(input.room_type),
    max_guests: input.max_guests ?? 2,
    bedrooms: input.bedrooms ?? 1,
    beds: input.beds ?? 1,
    baths: input.baths ?? 1,
    price_per_night: Number(input.price_per_night) > 0 ? Number(input.price_per_night) : 100000,
    instant_book: Boolean(input.instant_book),
    amenities: input.amenities ?? [],
    photos,
    offering_profile: {
      category: input.category || '',
      activity_preset: input.subcategory || '',
      activity_custom: '',
      extra_notes: input.extra_notes || '',
    },
  };

  const draft = await staysApi.saveListingDraft(body);
  const listing = draft.data;
  if (!listing?.id) throw new Error('ثبت پیش‌نویس ناموفق بود');
  const published = await staysApi.publishListing(listing.id);
  return published.data;
}
