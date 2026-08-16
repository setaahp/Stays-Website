export type ExperienceItineraryStep = {
  title: string;
  description: string;
  /** Optional host-provided image — timeline stays text-first without it. */
  photo_url?: string | null;
};

type ProfileLike = {
  what_youll_do?: unknown;
  extra_notes?: string | null;
  activity_custom?: string | null;
  activity_preset?: string | null;
} | null | undefined;

function isStep(v: unknown): v is ExperienceItineraryStep {
  if (!v || typeof v !== 'object') return false;
  const o = v as Record<string, unknown>;
  return typeof o.title === 'string' && o.title.trim().length > 0 && typeof o.description === 'string';
}

/** Prefer host-authored steps on offering_profile; otherwise derive a short text timeline. */
export function resolveExperienceItinerary(
  listing: {
    description?: string | null;
    duration_minutes?: number | null;
    offering_profile?: ProfileLike;
  },
  fallbacks: {
    meetTitle: string;
    meetBody: string;
    mainTitle: string;
    mainBody: string;
    wrapTitle: string;
    wrapBody: string;
  },
): ExperienceItineraryStep[] {
  const raw = listing.offering_profile?.what_youll_do;
  if (Array.isArray(raw)) {
    const steps = raw.filter(isStep).map((s) => ({
      title: s.title.trim(),
      description: s.description.trim(),
      photo_url: typeof s.photo_url === 'string' && s.photo_url.trim() ? s.photo_url.trim() : null,
    }));
    if (steps.length > 0) return steps;
  }

  const notes = listing.offering_profile?.extra_notes?.trim() || '';
  const desc = listing.description?.trim() || '';
  const mainBody = desc || notes || fallbacks.mainBody;

  return [
    { title: fallbacks.meetTitle, description: fallbacks.meetBody },
    { title: fallbacks.mainTitle, description: mainBody },
    {
      title: fallbacks.wrapTitle,
      description: notes && notes !== mainBody ? notes : fallbacks.wrapBody,
    },
  ];
}
