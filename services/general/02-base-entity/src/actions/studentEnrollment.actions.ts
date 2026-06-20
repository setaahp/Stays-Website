import { QueryTypes } from 'sequelize';
import { sequelize } from '../config/database.js';
import { assertSafeAcademicYearKey } from '../lib/jsonFieldCriteria.js';
import { parseUproYearMetaBlock, type UproYearMetaBlock } from '../lib/uproYearMeta.js';
import { findRoleNotationsMatchingStudentProfileScope } from './studentProfileScope.actions.js';

const UPRO_PROFILES_TABLE = 'upro.person_organ_profiles';

const ACTIVE_PROFILE_SQL = `
  COALESCE(pop.status, 1) = 1
  AND (pop.start_date IS NULL OR pop.start_date <= CURRENT_DATE)
  AND (pop.end_date IS NULL OR pop.end_date >= CURRENT_DATE)
`;

export type StudentEnrollmentSnapshot = UproYearMetaBlock & {
  academicYear: string;
};

export type ResolveStudentEnrollmentInput = {
  personId: string;
  academicYear?: string;
  /** وقتی true → grade/major/stage/term/status از meta سال جاری */
  includeDetails?: boolean;
  /** محدود کردن به یک مدرسه — مسیر org (بعد از @ در roles.student@…) */
  schoolOrgPath?: string | null;
};

export type ResolveStudentEnrollmentResult = {
  isStudent: boolean;
  roles: string[];
  primaryRole: string | null;
  schoolOrgPath: string | null;
  enrollment: StudentEnrollmentSnapshot | null;
};

function normalizeOrgPath(raw: string | null | undefined): string {
  return String(raw ?? '')
    .trim()
    .replace(/\u200c/g, '')
    .replace(/\s+/g, '')
    .replace(/^ir2o2/i, 'IR2O2');
}

function orgPathFromRole(role: string | null | undefined): string | null {
  const full = String(role ?? '').trim();
  if (!full.includes('@')) return null;
  return normalizeOrgPath(full.split('@').slice(1).join('@')) || null;
}

async function fetchStudentProfileMeta(
  personId: string,
  academicYear: string,
  schoolOrgPath: string | null,
): Promise<{ meta: unknown; schoolOrgPath: string | null } | null> {
  const id = String(personId ?? '').trim();
  if (!id) return null;

  const path = schoolOrgPath ? normalizeOrgPath(schoolOrgPath) : null;
  const yearMetaFilter = `
    pop.meta ? $2
    AND jsonb_typeof(pop.meta->($2::text)) = 'object'
    AND pop.meta->($2::text)->'grade' IS NOT NULL
    AND jsonb_typeof(pop.meta->($2::text)->'grade') = 'array'
    AND jsonb_array_length(pop.meta->($2::text)->'grade') > 0
  `;

  if (path) {
    const scoped = await sequelize.query<{ meta: unknown; path: string | null }>(
      `SELECT pop.meta, (pop.or_path)[1] AS path
       FROM ${UPRO_PROFILES_TABLE} pop
       WHERE pop.pr_rand_id = $1
         AND pop.branch = 'roles.student'
         AND ${ACTIVE_PROFILE_SQL}
         AND ${yearMetaFilter}
         AND (
           (pop.or_path)[1] = $3
           OR array_to_string(pop.or_path, '') = $3
         )
       ORDER BY pop.row_id DESC
       LIMIT 1`,
      { bind: [id, academicYear, path], type: QueryTypes.SELECT },
    );
    const row = scoped[0];
    if (row?.meta != null) {
      return { meta: row.meta, schoolOrgPath: row.path ? normalizeOrgPath(row.path) : path };
    }
  }

  const rows = await sequelize.query<{ meta: unknown; path: string | null }>(
    `SELECT pop.meta, (pop.or_path)[1] AS path
     FROM ${UPRO_PROFILES_TABLE} pop
     WHERE pop.pr_rand_id = $1
       AND pop.branch = 'roles.student'
       AND ${ACTIVE_PROFILE_SQL}
       AND ${yearMetaFilter}
     ORDER BY pop.row_id DESC
     LIMIT 1`,
    { bind: [id, academicYear], type: QueryTypes.SELECT },
  );
  const row = rows[0];
  if (!row?.meta) return null;
  return {
    meta: row.meta,
    schoolOrgPath: row.path ? normalizeOrgPath(row.path) : null,
  };
}

/**
 * آیا شخص در UPRO roles.student برای سال جاری دارد؟
 * با includeDetails=true → snapshot پایه/رشته/stage/term از meta.
 */
export async function resolveStudentEnrollment(
  input: ResolveStudentEnrollmentInput,
): Promise<ResolveStudentEnrollmentResult> {
  const personId = String(input.personId ?? '').trim();
  const academicYear = assertSafeAcademicYearKey(
    String(input.academicYear ?? process.env.CURRENT_ACADEMIC_YEAR ?? '1404').trim() || '1404',
  );

  const empty: ResolveStudentEnrollmentResult = {
    isStudent: false,
    roles: [],
    primaryRole: null,
    schoolOrgPath: null,
    enrollment: null,
  };
  if (!personId) return empty;

  const roles = [
    ...(
      await findRoleNotationsMatchingStudentProfileScope(personId, {
        academicYear,
        branch: 'roles.student',
        meta: [{ field: 'grade', op: 'exists' }],
      })
    ),
  ];

  if (!roles.length) return empty;

  const preferredPath = input.schoolOrgPath
    ? normalizeOrgPath(input.schoolOrgPath)
    : orgPathFromRole(roles[0]);
  const primaryRole =
    (preferredPath ? roles.find((r) => orgPathFromRole(r) === preferredPath) : null) ??
    roles[0] ??
    null;

  if (!input.includeDetails) {
    return {
      isStudent: true,
      roles,
      primaryRole,
      schoolOrgPath: orgPathFromRole(primaryRole),
      enrollment: null,
    };
  }

  const profile = await fetchStudentProfileMeta(personId, academicYear, orgPathFromRole(primaryRole));
  if (!profile) {
    return {
      isStudent: true,
      roles,
      primaryRole,
      schoolOrgPath: orgPathFromRole(primaryRole),
      enrollment: { academicYear, grade: null, major: null, stage: null, term: null, status: null },
    };
  }

  const block = parseUproYearMetaBlock(profile.meta, academicYear);
  return {
    isStudent: true,
    roles,
    primaryRole,
    schoolOrgPath: profile.schoolOrgPath ?? orgPathFromRole(primaryRole),
    enrollment: { academicYear, ...block },
  };
}
