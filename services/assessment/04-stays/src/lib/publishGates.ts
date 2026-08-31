import type { Pool } from 'pg';
import { pool } from '../db.js';

export class PublishGateError extends Error {
  constructor(
    message: string,
    readonly code: string,
  ) {
    super(message);
    this.name = 'PublishGateError';
  }
}

export type PublishGateListing = {
  id?: number;
  offering_type?: string | null;
  listing_status?: string | null;
  title?: string | null;
  city?: string | null;
  price_per_night?: number | null;
  photos?: unknown;
  address?: string | null;
  offering_profile?: unknown;
  service_types?: unknown;
};

type OfferingProfile = {
  category?: string;
  activity_preset?: string;
  activity_custom?: string;
};

function offeringProfile(listing: PublishGateListing): OfferingProfile {
  return (listing.offering_profile ?? {}) as OfferingProfile;
}

/**
 * Shared publish gates for POST /listings/:id/publish and completeWorkflow.
 * Throws PublishGateError with stable English message + code (for UI localization).
 */
export async function assertListingPublishReady(
  listing: PublishGateListing,
  db: Pick<Pool, 'query'> = pool,
): Promise<void> {
  const listingId = listing.id;
  if (listingId == null || !Number.isFinite(listingId)) {
    throw new PublishGateError('Listing not found', 'NOT_FOUND');
  }

  if (String(listing.listing_status ?? '') === 'deleted') {
    throw new PublishGateError('Listing is deleted', 'LISTING_DELETED');
  }
  if (!listing.title?.trim() || !listing.city?.trim() || !listing.price_per_night) {
    throw new PublishGateError(
      'title, city, price_per_night required to publish',
      'PUBLISH_CORE_FIELDS',
    );
  }

  const offering = listing.offering_type ?? 'home';
  const photos = Array.isArray(listing.photos) ? listing.photos : [];
  if (photos.length === 0) {
    throw new PublishGateError('At least one photo required to publish', 'PHOTOS_REQUIRED');
  }
  if (offering === 'home' && photos.length < 5) {
    throw new PublishGateError(
      'Home listings need at least 5 photos to publish',
      'PHOTOS_MIN_HOME',
    );
  }
  if (offering === 'service' && photos.length < 5) {
    throw new PublishGateError(
      'Service listings need at least 5 photos to publish',
      'PHOTOS_MIN_SERVICE',
    );
  }
  if (offering === 'experience' && photos.length < 5) {
    throw new PublishGateError(
      'Experience listings need at least 5 photos to publish',
      'PHOTOS_MIN_EXPERIENCE',
    );
  }
  if (offering === 'home' && !listing.address?.trim()) {
    throw new PublishGateError('address required for home listings', 'ADDRESS_REQUIRED_HOME');
  }

  if (offering === 'experience') {
    const profile = offeringProfile(listing);
    if (!profile.category) {
      throw new PublishGateError('Experience category required', 'EXPERIENCE_CATEGORY_REQUIRED');
    }
    if (!profile.activity_preset && (profile.activity_custom?.trim().length ?? 0) < 3) {
      throw new PublishGateError('Experience activity required', 'EXPERIENCE_ACTIVITY_REQUIRED');
    }
    const sess = await db.query(
      `SELECT 1 FROM stays.listing_sessions WHERE listing_id = $1 AND starts_at > NOW() LIMIT 1`,
      [listingId],
    );
    if (!sess.rowCount) {
      throw new PublishGateError(
        'Add at least one future session before publishing',
        'FUTURE_SESSION_REQUIRED',
      );
    }
  }

  if (offering === 'service') {
    const profile = offeringProfile(listing);
    if (!profile.category) {
      throw new PublishGateError('Service category required', 'SERVICE_CATEGORY_REQUIRED');
    }
    if (!profile.activity_preset && (profile.activity_custom?.trim().length ?? 0) < 3) {
      throw new PublishGateError('Service type required', 'SERVICE_ACTIVITY_REQUIRED');
    }
    const types = Array.isArray(listing.service_types) ? listing.service_types : [];
    if (types.length === 0) {
      throw new PublishGateError('Define at least one service type', 'SERVICE_TYPES_REQUIRED');
    }
    const svcSess = await db.query(
      `SELECT 1 FROM stays.listing_sessions WHERE listing_id = $1 AND starts_at > NOW() LIMIT 1`,
      [listingId],
    );
    if (!svcSess.rowCount) {
      throw new PublishGateError(
        'Add at least one future session before publishing',
        'FUTURE_SESSION_REQUIRED',
      );
    }
  }
}
