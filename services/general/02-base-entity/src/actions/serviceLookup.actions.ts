import { QueryTypes } from 'sequelize'
import { sequelize } from '../config/database.js'
import * as organActions from './organ.actions.js'
import * as personActions from './person.actions.js'
import * as studentProfileScopeActions from './studentProfileScope.actions.js'
import {
  vocationalOrganSida2Criteria,
  type StudentProfileScope,
} from '../lib/studentProfileScope.js'
import type { JsonFieldCriteria } from '../lib/jsonFieldCriteria.js'

const PERSONS_CONTACTS_TABLE = 'entity.persons_contacts'
const PERSONS_TABLE = 'entity.persons'
const UPRO_PROFILES_TABLE = 'upro.person_organ_profiles'

const EXPERT_BRANCH: Record<'region_expert' | 'province_expert' | 'hq', string> = {
  region_expert: 'roles.region-expert',
  province_expert: 'roles.province-expert',
  hq: 'roles.hq',
}

function normalizeIranMobileDigits(value: string): string {
  let digits = String(value ?? '').replace(/\D/g, '')
  if (digits.startsWith('98') && digits.length === 12) digits = `0${digits.slice(2)}`
  if (digits.startsWith('9') && digits.length === 10) digits = `0${digits}`
  return digits
}

function isValidIranMobileDigits(digits: string): boolean {
  return /^09\d{9}$/.test(digits)
}

function normalizeStoredCellphone(value: string): string {
  const digits = normalizeIranMobileDigits(value.replace(/\+98-/g, '0').replace(/\+98/g, '98'))
  return isValidIranMobileDigits(digits) ? digits : ''
}

function uniqueNonEmpty(values: string[]): string[] {
  return [...new Set(values.map((v) => String(v ?? '').trim()).filter(Boolean))]
}

/** موبایل‌های تأییدشده اشخاص — برای اعلان‌های سرویس-to-service */
export async function findCellphonesForPersonIds(personIds: string[]): Promise<string[]> {
  const ids = uniqueNonEmpty(personIds)
  if (!ids.length) return []

  const rows = await sequelize.query<{ value: string }>(
    `SELECT DISTINCT ON (pr_rand_id) value
     FROM ${PERSONS_CONTACTS_TABLE}
     WHERE pr_rand_id = ANY($1::text[])
       AND type = 'cellphone'
       AND COALESCE(status, 1) = 1
     ORDER BY pr_rand_id, isverif DESC NULLS LAST`,
    { bind: [ids], type: QueryTypes.SELECT },
  )

  const phones: string[] = []
  for (const row of rows) {
    const phone = normalizeStoredCellphone(String(row.value || ''))
    if (phone && !phones.includes(phone)) phones.push(phone)
  }
  return phones
}

export type PersonBrief = {
  displayName: string
  nationalCode: string
}

/** نام + کد ملی — batch */
export async function fetchPersonBriefsByRandIds(
  personIds: string[],
): Promise<Record<string, PersonBrief>> {
  const ids = uniqueNonEmpty(personIds)
  const out: Record<string, PersonBrief> = {}
  if (!ids.length) return out

  const { data } = await personActions.getDisplayNamesByRandIds(ids)
  for (const row of data) {
    const id = String(row.randId || '').trim()
    if (!id) continue
    out[id] = {
      displayName: String(row.displayName || id).trim() || id,
      nationalCode: String(row.nationalCode || '').trim(),
    }
  }
  return out
}

/** مسیر مدرسه (roles.admin) برای هر مدیر — جدیدترین start_date */
export async function resolveSchoolOrgPathsForManagers(
  managerPersonIds: string[],
): Promise<Record<string, string>> {
  const ids = uniqueNonEmpty(managerPersonIds)
  const out: Record<string, string> = {}
  if (!ids.length) return out

  const rows = await sequelize.query<{ pr_rand_id: string; path: string | null }>(
    `SELECT DISTINCT ON (pr_rand_id) pr_rand_id, (or_path)[1] AS path
     FROM ${UPRO_PROFILES_TABLE}
     WHERE pr_rand_id = ANY($1::text[])
       AND branch = 'roles.admin'
       AND COALESCE(status, 1) = 1
       AND (start_date IS NULL OR start_date <= CURRENT_DATE)
       AND (end_date IS NULL OR end_date >= CURRENT_DATE)
     ORDER BY pr_rand_id, start_date DESC NULLS LAST`,
    { bind: [ids], type: QueryTypes.SELECT },
  )

  for (const row of rows) {
    const id = String(row.pr_rand_id || '').trim()
    const path = String(row.path || '').trim()
    if (id && path) out[id] = path
  }
  return out
}

export type ExpertLookupRole = keyof typeof EXPERT_BRANCH

/** کارشناسان دارای نقش اپ در محدودهٔ مسیر مدرسه */
export async function findExpertPersonIds(
  role: ExpertLookupRole,
  schoolOrgPath: string,
): Promise<string[]> {
  const path = String(schoolOrgPath || '').trim()
  const branch = EXPERT_BRANCH[role]
  if (!path || !branch) return []

  const rows = await sequelize.query<{ pr_rand_id: string }>(
    `SELECT DISTINCT pop.pr_rand_id
     FROM ${UPRO_PROFILES_TABLE} pop
     CROSS JOIN LATERAL unnest(pop.or_path) AS op(path)
     WHERE pop.branch = $1
       AND COALESCE(pop.status, 1) = 1
       AND (pop.start_date IS NULL OR pop.start_date <= CURRENT_DATE)
       AND (pop.end_date IS NULL OR pop.end_date >= CURRENT_DATE)
       AND $2 LIKE op.path || '%'
     LIMIT 20`,
    { bind: [branch, path], type: QueryTypes.SELECT },
  )

  return rows.map((row) => String(row.pr_rand_id || '').trim()).filter(Boolean)
}

export async function getLocalIdsByPaths(paths: string[]): Promise<Record<string, string>> {
  return organActions.getOrganLocalIdsByPaths(uniqueNonEmpty(paths))
}

export async function getNamesByPaths(paths: string[]): Promise<Record<string, string>> {
  return organActions.getOrganNamesByPaths(uniqueNonEmpty(paths))
}

export async function getVocationalCheckByPaths(paths: string[]): Promise<Record<string, boolean>> {
  return getOrganSida2ScopeCheckByPaths(paths, vocationalOrganSida2Criteria())
}

export async function getOrganSida2ScopeCheckByPaths(
  paths: string[],
  sida2Criteria: JsonFieldCriteria,
): Promise<Record<string, boolean>> {
  return studentProfileScopeActions.getOrganSida2ScopeCheckByPaths(paths, sida2Criteria)
}

export async function filterOrganPathsBySida2Criteria(
  paths: string[],
  sida2Criteria: JsonFieldCriteria,
): Promise<Set<string>> {
  return studentProfileScopeActions.filterOrganPathsBySida2Criteria(paths, sida2Criteria)
}

export async function findRoleNotationsMatchingStudentProfileScope(
  personId: string,
  scope: StudentProfileScope,
): Promise<Set<string>> {
  return studentProfileScopeActions.findRoleNotationsMatchingStudentProfileScope(personId, scope)
}

export async function filterRolesByStudentProfileScope(
  personId: string,
  roles: string[],
  scope: StudentProfileScope,
): Promise<string[]> {
  return studentProfileScopeActions.filterRolesByStudentProfileScope(personId, roles, scope)
}

export type { StudentProfileScope } from '../lib/studentProfileScope.js'
export type { JsonFieldCriteria, JsonFieldCriterion } from '../lib/jsonFieldCriteria.js'
export type {
  ResolveStudentEnrollmentInput,
  ResolveStudentEnrollmentResult,
  StudentEnrollmentSnapshot,
} from './studentEnrollment.actions.js'
export { resolveStudentEnrollment } from './studentEnrollment.actions.js'
