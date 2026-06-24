export const SATISFACTION_DIMENSIONS = [
  'cleanliness',
  'walkability',
  'comfort',
  'proximity',
  'hospitality',
  'interior',
  'responsiveness',
  'location',
] as const;

export type SatisfactionDimension = (typeof SATISFACTION_DIMENSIONS)[number];

export type SatisfactionScores = Record<SatisfactionDimension, number>;

/** Demo-friendly scores derived from host id + average rating (1–5). */
export function hostSatisfactionScores(hostId: number, avgRating: number): SatisfactionScores {
  const base = avgRating > 0 ? avgRating : 4.2;
  const scores = {} as SatisfactionScores;
  for (let i = 0; i < SATISFACTION_DIMENSIONS.length; i++) {
    const key = SATISFACTION_DIMENSIONS[i]!;
    const jitter = (((hostId * 7919 + i * 104729) % 11) - 5) / 10;
    const value = Math.min(5, Math.max(3.4, Math.round((base + jitter) * 10) / 10));
    scores[key] = value;
  }
  return scores;
}
