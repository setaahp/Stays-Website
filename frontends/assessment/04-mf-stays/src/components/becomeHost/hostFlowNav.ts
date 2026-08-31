/** Canonical step order for become-a-host wizards (next-step navigation). */

export const STAY_FLOW_STEPS = [
  'address',
  'about-your-place',
  'structure',
  'privacy-type',
  'location',
  'floor-plan',
  'bathrooms',
  'occupancy',
  'stand-out',
  'amenities',
  'photos',
  'title',
  'description',
  'finish-setup',
  'instant-book',
  'pricing',
  'discount',
  'legal',
  'know-your-customer',
] as const;

export const SERVICE_FLOW_STEPS = [
  'category',
  'location',
  'intro',
  'host-experience',
  'host-qualifications',
  'online-profiles',
  'business-type',
  'location-step2',
  'offerings-intro',
  'photos',
  'offerings',
  'availability',
  'discounts',
  'legal-questions',
  'description',
  'review',
] as const;

export const EXPERIENCE_FLOW_STEPS = [
  'category',
  'subcategory',
  'location',
  'intro',
  'host-experience',
  'host-qualifications',
  'online-profiles',
  'business-type',
  'location-step2',
  'agenda',
  'group-size',
  'pricing',
  'legal-questions',
  'included-items',
  'discounts',
  'photos',
  'description',
  'review',
] as const;

export type StayStep = (typeof STAY_FLOW_STEPS)[number];
export type ServiceStep = (typeof SERVICE_FLOW_STEPS)[number];
export type ExperienceStep = (typeof EXPERIENCE_FLOW_STEPS)[number];

export function stayPath(id: string, step: StayStep): string {
  if (step === 'address') return '/become-a-host/address';
  return `/become-a-host/${id}/${step}`;
}

export function servicePath(id: string, step: ServiceStep): string {
  return `/services/become-a-host/${id}/${step}`;
}

export function experiencePath(id: string, step: ExperienceStep): string {
  return `/experiences/become-a-host/${id}/${step}`;
}

export function nextStayStep(current: StayStep): StayStep | null {
  const i = STAY_FLOW_STEPS.indexOf(current);
  return i >= 0 && i < STAY_FLOW_STEPS.length - 1 ? STAY_FLOW_STEPS[i + 1]! : null;
}

export function prevStayStep(current: StayStep): StayStep | null {
  const i = STAY_FLOW_STEPS.indexOf(current);
  return i > 0 ? STAY_FLOW_STEPS[i - 1]! : null;
}

export function nextServiceStep(current: ServiceStep): ServiceStep | null {
  const i = SERVICE_FLOW_STEPS.indexOf(current);
  return i >= 0 && i < SERVICE_FLOW_STEPS.length - 1 ? SERVICE_FLOW_STEPS[i + 1]! : null;
}

export function prevServiceStep(current: ServiceStep): ServiceStep | null {
  const i = SERVICE_FLOW_STEPS.indexOf(current);
  return i > 0 ? SERVICE_FLOW_STEPS[i - 1]! : null;
}

export function nextExperienceStep(current: ExperienceStep): ExperienceStep | null {
  const i = EXPERIENCE_FLOW_STEPS.indexOf(current);
  return i >= 0 && i < EXPERIENCE_FLOW_STEPS.length - 1 ? EXPERIENCE_FLOW_STEPS[i + 1]! : null;
}

export function prevExperienceStep(current: ExperienceStep): ExperienceStep | null {
  const i = EXPERIENCE_FLOW_STEPS.indexOf(current);
  return i > 0 ? EXPERIENCE_FLOW_STEPS[i - 1]! : null;
}
