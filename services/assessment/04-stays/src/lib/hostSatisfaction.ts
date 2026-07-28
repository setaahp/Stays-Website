import { LISTING_REVIEW_CATEGORIES } from './reviewPolicy.js';

export const SATISFACTION_DIMENSIONS = LISTING_REVIEW_CATEGORIES;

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

/** Prefer real category averages from published reviews when present. */
export function mergeSatisfactionFromCategories(
  fallback: SatisfactionScores,
  categoryAverages: Partial<Record<string, number>> | null | undefined,
): SatisfactionScores {
  if (!categoryAverages) return fallback;
  const out = { ...fallback };
  for (const key of SATISFACTION_DIMENSIONS) {
    const n = Number(categoryAverages[key]);
    if (Number.isFinite(n) && n >= 1 && n <= 5) {
      out[key] = Math.round(n * 10) / 10;
    }
  }
  return out;
}

export function averageCategoriesFromReviews(
  rows: Array<{ categories?: unknown }>,
): Partial<Record<string, number>> | null {
  const sums: Record<string, { total: number; n: number }> = {};
  for (const row of rows) {
    const cats = row.categories;
    if (!cats || typeof cats !== 'object' || Array.isArray(cats)) continue;
    for (const [k, v] of Object.entries(cats as Record<string, unknown>)) {
      const n = Number(v);
      if (!Number.isFinite(n)) continue;
      if (!sums[k]) sums[k] = { total: 0, n: 0 };
      sums[k]!.total += n;
      sums[k]!.n += 1;
    }
  }
  const keys = Object.keys(sums);
  if (!keys.length) return null;
  const out: Record<string, number> = {};
  for (const k of keys) {
    const s = sums[k]!;
    out[k] = Math.round((s.total / s.n) * 10) / 10;
  }
  return out;
}
