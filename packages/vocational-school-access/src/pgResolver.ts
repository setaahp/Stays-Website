import { VOCATIONAL_STAGETYPE_IDS } from './roleNotation.js';
import type { VocationalPathResolver } from './filter.js';

export type PgQueryFn = <T extends Record<string, unknown>>(
  sql: string,
  options: { replacements?: unknown[] },
) => Promise<T[]>;

const SQL_VOCATIONAL_SCHOOL = `NULLIF(TRIM(COALESCE(sida2->>'stagetype_id', '')), '')::int IN (${VOCATIONAL_STAGETYPE_IDS.join(', ')})`;

/** پرس‌وجوی batch روی entity.ir_organs — همان منطق base-entity / SSO. */
export function createPgVocationalPathResolver(query: PgQueryFn): VocationalPathResolver {
  return async (paths: string[]) => {
    const unique = [...new Set(paths.map((p) => String(p ?? '').trim()).filter(Boolean))];
    const out = new Set<string>();
    if (unique.length === 0) return out;

    const chunkSize = 64;
    for (let i = 0; i < unique.length; i += chunkSize) {
      const chunk = unique.slice(i, i + chunkSize);
      const placeholders = chunk.map(() => '?').join(', ');
      const rows = await query<{ path: string }>(
        `SELECT path[1] AS path FROM entity.ir_organs
         WHERE path IS NOT NULL AND array_length(path, 1) > 0
           AND path[1] IN (${placeholders})
           AND ${SQL_VOCATIONAL_SCHOOL}`,
        { replacements: chunk },
      );
      for (const r of rows) {
        if (r?.path) out.add(String(r.path));
      }

      const missing = chunk.filter((p) => !out.has(p));
      if (missing.length === 0) continue;
      const placeholders2 = missing.map(() => '?').join(', ');
      const rowsByConcat = await query<{ path_key: string }>(
        `SELECT array_to_string(path, '') AS path_key FROM entity.ir_organs
         WHERE path IS NOT NULL AND array_length(path, 1) > 0
           AND array_to_string(path, '') IN (${placeholders2})
           AND ${SQL_VOCATIONAL_SCHOOL}`,
        { replacements: missing },
      );
      for (const r of rowsByConcat) {
        if (r?.path_key) out.add(String(r.path_key));
      }
    }

    return out;
  };
}
