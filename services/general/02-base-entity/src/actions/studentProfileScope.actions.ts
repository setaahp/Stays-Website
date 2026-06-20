import { QueryTypes } from 'sequelize';
import { sequelize } from '../config/database.js';
import {
  buildSqlAndBindForJsonCriteria,
  type JsonFieldCriteria,
} from '../lib/jsonFieldCriteria.js';
import {
  normalizeStudentProfileScope,
  type StudentProfileScope,
} from '../lib/studentProfileScope.js';

const UPRO_PROFILES_TABLE = 'upro.person_organ_profiles';
const IR_ORGANS_TABLE = 'entity.ir_organs';

const ACTIVE_PROFILE_SQL = `
  COALESCE(pop.status, 1) = 1
  AND (pop.start_date IS NULL OR pop.start_date <= CURRENT_DATE)
  AND (pop.end_date IS NULL OR pop.end_date >= CURRENT_DATE)
`;

const ORGAN_JOIN_SQL = `
  INNER JOIN ${IR_ORGANS_TABLE} o ON (
    o.path IS NOT NULL
    AND array_length(o.path, 1) > 0
    AND (
      o.path[1] = (pop.or_path)[1]
      OR array_to_string(o.path, '') = (pop.or_path)[1]
    )
  )
`;

function isGeneralStudentRoleNotation(role: string): boolean {
  const full = String(role || '').trim();
  if (!full.includes('@')) return false;
  return full.split('@')[0]?.trim().toLowerCase() === 'roles.student';
}

function roleNotation(branch: string, path: string): string {
  return `${branch}@${path}`;
}

/** مسیرهای مدرسه که sida2 آن‌ها با criteria مطابقت دارد */
export async function filterOrganPathsBySida2Criteria(
  paths: string[],
  sida2Criteria: JsonFieldCriteria,
): Promise<Set<string>> {
  const unique = [...new Set(paths.map((p) => String(p ?? '').trim()).filter(Boolean))];
  const out = new Set<string>();
  if (unique.length === 0 || !sida2Criteria.length) {
    return unique.length === 0 ? out : new Set(unique);
  }

  const sida2Frag = buildSqlAndBindForJsonCriteria('o.sida2', [], sida2Criteria, 2);
  const chunkSize = 64;

  for (let i = 0; i < unique.length; i += chunkSize) {
    const chunk = unique.slice(i, i + chunkSize);
    const bind: unknown[] = [chunk, ...sida2Frag.bind];
    const rows = await sequelize.query<{ path: string }>(
      `SELECT path[1] AS path FROM ${IR_ORGANS_TABLE} o
       WHERE path IS NOT NULL AND array_length(path, 1) > 0
         AND path[1] = ANY($1::text[])
         AND (${sida2Frag.sql})`,
      { bind, type: QueryTypes.SELECT },
    );
    for (const r of rows) if (r?.path) out.add(String(r.path));

    const missing = chunk.filter((p) => !out.has(p));
    if (missing.length === 0) continue;
    const bind2: unknown[] = [missing, ...sida2Frag.bind];
    const rows2 = await sequelize.query<{ path_key: string }>(
      `SELECT array_to_string(path, '') AS path_key FROM ${IR_ORGANS_TABLE} o
       WHERE path IS NOT NULL AND array_length(path, 1) > 0
         AND array_to_string(path, '') = ANY($1::text[])
         AND (${sida2Frag.sql})`,
      { bind: bind2, type: QueryTypes.SELECT },
    );
    for (const r of rows2) if (r?.path_key) out.add(String(r.path_key));
  }

  return out;
}

/** نقش‌های branch@path که با scope (meta سال + sida2) برای یک شخص match می‌شوند */
export async function findRoleNotationsMatchingStudentProfileScope(
  personId: string,
  scopeInput: StudentProfileScope,
): Promise<Set<string>> {
  const scope = normalizeStudentProfileScope(scopeInput);
  const id = String(personId || '').trim();
  const out = new Set<string>();
  if (!id) return out;

  const metaCriteria = scope.meta ?? [];
  const sida2Criteria = scope.organ?.sida2 ?? [];
  const metaFrag =
    metaCriteria.length > 0
      ? buildSqlAndBindForJsonCriteria('pop.meta', [scope.academicYear], metaCriteria, 3)
      : { sql: 'TRUE', bind: [] as unknown[] };
  const sida2Frag =
    sida2Criteria.length > 0
      ? buildSqlAndBindForJsonCriteria('o.sida2', [], sida2Criteria, 3 + metaFrag.bind.length)
      : { sql: 'TRUE', bind: [] as unknown[] };

  const bind: unknown[] = [id, scope.branch, ...metaFrag.bind, ...sida2Frag.bind];
  const joinOrgan = sida2Criteria.length > 0 ? ORGAN_JOIN_SQL : '';

  const rows = await sequelize.query<{ path: string | null; branch: string | null }>(
    `SELECT (pop.or_path)[1] AS path, pop.branch
     FROM ${UPRO_PROFILES_TABLE} pop
     ${joinOrgan}
     WHERE pop.pr_rand_id = $1
       AND pop.branch = $2
       AND ${ACTIVE_PROFILE_SQL}
       AND (${metaFrag.sql})
       AND (${sida2Frag.sql})`,
    { bind, type: QueryTypes.SELECT },
  );

  for (const row of rows) {
    const path = String(row.path || '').trim();
    const branch = String(row.branch || scope.branch || '').trim();
    if (path && branch) out.add(roleNotation(branch, path));
  }

  return out;
}

/** roles.student@ را با scope فیلتر می‌کند؛ سایر نقش‌ها بدون تغییر */
export async function filterRolesByStudentProfileScope(
  personId: string,
  roles: string[],
  scopeInput: StudentProfileScope,
): Promise<string[]> {
  const list = roles.map((r) => String(r || '').trim()).filter(Boolean);
  const studentRoles = list.filter(isGeneralStudentRoleNotation);
  if (studentRoles.length === 0) return list;

  const eligible = await findRoleNotationsMatchingStudentProfileScope(personId, scopeInput);
  return list.filter((r) => !isGeneralStudentRoleNotation(r) || eligible.has(r));
}

/** paths + sida2 criteria → map path→bool (سازگار با vocational-check) */
export async function getOrganSida2ScopeCheckByPaths(
  paths: string[],
  sida2Criteria: JsonFieldCriteria,
): Promise<Record<string, boolean>> {
  const unique = [...new Set(paths.map((p) => String(p ?? '').trim()).filter(Boolean))];
  const matched =
    sida2Criteria.length > 0
      ? await filterOrganPathsBySida2Criteria(unique, sida2Criteria)
      : new Set(unique);
  return Object.fromEntries(unique.map((p) => [p, matched.has(p)]));
}
