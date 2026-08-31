/** Flow orchestrator key — unified Become a Host (3 branches). */
export const HOST_BECOME_FLOW_KEY = 'stays.host.become.v1';

export const HOST_BECOME_BRANCHES = {
  home: 'stays.listing.publish.v1',
  experience: 'stays.listing.experience.publish.v1',
  service: 'stays.listing.service.publish.v1',
} as const;

/** MF entry pages — keep in sync with App routes + Studio domain config. */
export const HOST_BECOME_MF_PAGES = {
  chooser: '/host/become',
  entry: '/become-a-host/address',
  home: '/become-a-host/address',
  experience: '/experiences/become-a-host',
  service: '/services/become-a-host',
  legacyDraft: '/host/new-listing',
} as const;

