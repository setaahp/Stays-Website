/**
 * Maps process / form keys → MF pages (stays assessment).
 * Keep in sync with becomeHost wizards + hostWizard draft path.
 * Studio seed: databases/sandbox-fresh/23-flow-stays-become-host-ui.sql
 */
export const FORM_CATALOG: Record<string, { page: string; label: string }> = {
  // ── Master become-host ─────────────────────────────────────
  'stays.host.become.v1': { page: '/host/become', label: 'Become a host (unified flow)' },
  'stays.host.become.chooser.form.v1': { page: '/host/become', label: 'Choose stay / experience / service' },
  'stays.listing.offering.form.v1': { page: '/host/become', label: 'Offering type' },

  // ── Stay branch ────────────────────────────────────────────
  'stays.listing.publish.v1': { page: '/host/become/stay', label: 'Publish stay listing' },
  'stays.listing.details.form.v1': { page: '/host/become/stay', label: 'Stay details (type, capacity, title)' },
  'stays.listing.location.form.v1': { page: '/host/become/stay', label: 'Stay location' },
  'stays.listing.amenities.form.v1': { page: '/host/become/stay', label: 'Stay amenities' },
  'stays.listing.photos.form.v1': { page: '/host/become/stay', label: 'Photos (stay ≥5 / other ≥1)' },
  'stays.listing.pricing.form.v1': { page: '/host/become/stay', label: 'Stay pricing & booking mode' },
  'stays.listing.stay.safety.form.v1': { page: '/host/become/stay', label: 'Stay safety' },
  'stays.listing.basics.form.v1': { page: '/host/become/stay', label: 'Stay basics (legacy alias)' },
  'stays.listing.calendar.form.v1': { page: '/host/become/stay', label: 'Calendar & cancellation' },

  // ── Experience branch ──────────────────────────────────────
  'stays.listing.experience.publish.v1': { page: '/host/become/experience', label: 'Publish experience' },
  'stays.listing.experience.category.form.v1': {
    page: '/host/become/experience',
    label: 'Experience category',
  },
  'stays.listing.experience.activity.form.v1': {
    page: '/host/become/experience',
    label: 'Experience subcategory / activity',
  },
  'stays.listing.experience.notes.form.v1': {
    page: '/host/become/experience',
    label: 'Experience about / itinerary / legal',
  },
  'stays.listing.experience.pricing.form.v1': {
    page: '/host/become/experience',
    label: 'Experience pricing',
  },

  // ── Service branch ─────────────────────────────────────────
  'stays.listing.service.publish.v1': { page: '/host/become/service', label: 'Publish service' },
  'stays.listing.service.category.form.v1': {
    page: '/host/become/service',
    label: 'Service category',
  },
  'stays.listing.service.activity.form.v1': {
    page: '/host/become/service',
    label: 'Service packages / offerings',
  },
  'stays.listing.service.notes.form.v1': {
    page: '/host/become/service',
    label: 'Service hours / title / legal',
  },
  'stays.listing.service.pricing.form.v1': {
    page: '/host/become/service',
    label: 'Service package pricing',
  },

  // ── Legacy HostListingWizard (draft / demo / step query) ───
  'stays.listing.intro.form.v1': { page: '/host/new-listing?step=intro', label: 'Onboarding intro (legacy)' },
  'stays.listing.place.form.v1': {
    page: '/host/new-listing?step=place',
    label: 'Type, environment & location (legacy)',
  },
  'stays.listing.capacity.form.v1': {
    page: '/host/new-listing?step=capacity',
    label: 'Capacity & amenities (legacy)',
  },
  'stays.listing.content.form.v1': {
    page: '/host/new-listing?step=content',
    label: 'Photos, title & description (legacy)',
  },
  'stays.listing.review.form.v1': { page: '/host/new-listing?step=review', label: 'Review & publish (legacy)' },
};
