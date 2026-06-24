/** Flow orchestrator key — unified Become a Host (3 branches). */
export const HOST_BECOME_FLOW_KEY = 'stays.host.become.v1';

export const HOST_BECOME_BRANCHES = {
  home: 'stays.listing.publish.v1',
  experience: 'stays.listing.experience.publish.v1',
  service: 'stays.listing.service.publish.v1',
} as const;
