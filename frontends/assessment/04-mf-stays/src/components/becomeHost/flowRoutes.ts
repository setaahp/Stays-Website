/** Canonical entry point for all three become-a-host flows. */
export const BECOME_HOST_ENTRY = '/become-a-host/address';

export function stayFlowPath(id: string, step: string): string {
  return `/become-a-host/${id}/${step}`;
}

export function serviceFlowPath(id: string, step: string): string {
  return `/services/become-a-host/${id}/${step}`;
}

export function experienceFlowPath(id: string, step: string): string {
  return `/experiences/become-a-host/${id}/${step}`;
}
