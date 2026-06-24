/** Wizard step → form spec key (mirrors 04-mf-stays formCatalog). */
const HOME: Record<string, string> = {
  offering: 'stays.listing.offering.form.v1',
  details: 'stays.listing.details.form.v1',
  location: 'stays.listing.location.form.v1',
  amenities: 'stays.listing.amenities.form.v1',
  photos: 'stays.listing.photos.form.v1',
  pricing: 'stays.listing.pricing.form.v1',
}

const EXPERIENCE: Record<string, string> = {
  offering: 'stays.listing.offering.form.v1',
  category: 'stays.listing.experience.category.form.v1',
  activity: 'stays.listing.experience.activity.form.v1',
  location: 'stays.listing.location.form.v1',
  notes: 'stays.listing.experience.notes.form.v1',
  photos: 'stays.listing.photos.form.v1',
  pricing: 'stays.listing.pricing.form.v1',
}

const SERVICE: Record<string, string> = {
  offering: 'stays.listing.offering.form.v1',
  category: 'stays.listing.service.category.form.v1',
  activity: 'stays.listing.service.activity.form.v1',
  location: 'stays.listing.location.form.v1',
  notes: 'stays.listing.service.notes.form.v1',
  photos: 'stays.listing.photos.form.v1',
  pricing: 'stays.listing.pricing.form.v1',
}

export function formKeyForWizardStep(branchKey: string, step: string): string | undefined {
  const map =
    branchKey === 'experience' ? EXPERIENCE : branchKey === 'service' ? SERVICE : HOME
  return map[step]
}

export const STAYS_ROUTER_TASK_KEY = 'stays.task.host.become.route-offering.v1'

export const STAYS_MF_DEV_URL =
  (import.meta.env.VITE_STAYS_MF_URL as string | undefined) ?? 'http://127.0.0.1:3024/stays'
