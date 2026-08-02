import { pool } from '../db.js';
import { buildListingSearchWhere, type ListingSearchQuery } from './listingSearchFilters.js';

export type PriceHistogramBucket = {
  bucket: number;
  min: number;
  max: number;
  count: number;
};

export type PriceHistogramResult = {
  min_price: number;
  max_price: number;
  bucket_count: number;
  histogram: PriceHistogramBucket[];
};

const DEFAULT_BUCKET_COUNT = 24;

/** Listing density per price bucket for filter histogram UI. */
export async function fetchPriceHistogram(
  query: ListingSearchQuery,
  bucketCount = DEFAULT_BUCKET_COUNT,
): Promise<PriceHistogramResult> {
  const base = buildListingSearchWhere(query, { skipPrice: true });
  const bounds = await pool.query<{ min_price: number; max_price: number }>(
    `SELECT COALESCE(MIN(l.price_per_night), 0)::int AS min_price,
            COALESCE(MAX(l.price_per_night), 0)::int AS max_price
     FROM stays.listings l WHERE ${base.where}`,
    base.params,
  );

  const minPrice = Number(bounds.rows[0]?.min_price ?? 0);
  const rawMax = Number(bounds.rows[0]?.max_price ?? 0);
  const maxPrice = Math.max(rawMax, minPrice + 1);
  const buckets = Math.min(Math.max(bucketCount, 8), 30);

  // width_bucket upper bound is exclusive — nudge so listings at maxPrice land in the last bucket.
  const histUpper = maxPrice + 1;
  const histParams = [...base.params, minPrice, histUpper, buckets];
  const hist = await pool.query<{ bucket: number; count: number }>(
    `SELECT width_bucket(l.price_per_night, $${base.nextIndex}, $${base.nextIndex + 1}, $${base.nextIndex + 2}) AS bucket,
            COUNT(*)::int AS count
     FROM stays.listings l
     WHERE ${base.where}
     GROUP BY bucket
     ORDER BY bucket`,
    histParams,
  );

  const countByBucket = new Map<number, number>();
  for (const row of hist.rows) {
    const b = Number(row.bucket);
    if (b >= 1 && b <= buckets) countByBucket.set(b, Number(row.count));
  }

  const span = maxPrice - minPrice;
  const step = span / buckets;
  const histogram: PriceHistogramBucket[] = [];
  for (let i = 1; i <= buckets; i++) {
    const bucketMin = i === 1 ? minPrice : Math.round(minPrice + (i - 1) * step);
    const bucketMax = i === buckets ? maxPrice : Math.round(minPrice + i * step);
    histogram.push({
      bucket: i,
      min: bucketMin,
      max: bucketMax,
      count: countByBucket.get(i) ?? 0,
    });
  }

  return { min_price: minPrice, max_price: maxPrice, bucket_count: buckets, histogram };
}
