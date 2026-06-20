/**
 * lookupهای batch برای سرویس‌های پشت Gateway (internship، gateway، SSO).
 * احراز: X-Internal-Secret — همان INTERNAL_API_SECRET سرویس base-entity.
 */
import { Router, Request, Response } from 'express'
import * as serviceLookup from '../actions/serviceLookup.actions.js'
import type { StudentProfileScope } from '../lib/studentProfileScope.js'

const INTERNAL_SECRET = process.env.INTERNAL_API_SECRET || 'change-me-internal'

function internalAuth(req: Request, res: Response, next: () => void) {
  const secret = req.headers['x-internal-secret']
  if (secret !== INTERNAL_SECRET) {
    res.status(403).json({ ok: false, message: 'Forbidden' })
    return
  }
  next()
}

function readStringArray(body: unknown, key: string): string[] {
  const raw = (body as Record<string, unknown> | null)?.[key]
  if (!Array.isArray(raw)) return []
  return raw.map((v) => String(v ?? '').trim()).filter(Boolean)
}

export const internalLookupRouter = Router()
internalLookupRouter.use(internalAuth)

internalLookupRouter.post('/cellphones-by-person-ids', async (req: Request, res: Response) => {
  try {
    const personIds = readStringArray(req.body, 'personIds')
    const phones = await serviceLookup.findCellphonesForPersonIds(personIds)
    res.json({ ok: true, data: { phones } })
  } catch (err) {
    console.error('POST /internal/lookup/cellphones-by-person-ids:', err)
    res.status(500).json({ ok: false, message: 'خطا در دریافت موبایل اشخاص' })
  }
})

internalLookupRouter.post('/person-briefs-by-ids', async (req: Request, res: Response) => {
  try {
    const personIds = readStringArray(req.body, 'personIds')
    const data = await serviceLookup.fetchPersonBriefsByRandIds(personIds)
    res.json({ ok: true, data })
  } catch (err) {
    console.error('POST /internal/lookup/person-briefs-by-ids:', err)
    res.status(500).json({ ok: false, message: 'خطا در دریافت مشخصات اشخاص' })
  }
})

internalLookupRouter.post('/school-paths-for-managers', async (req: Request, res: Response) => {
  try {
    const managerPersonIds = readStringArray(req.body, 'managerPersonIds')
    const data = await serviceLookup.resolveSchoolOrgPathsForManagers(managerPersonIds)
    res.json({ ok: true, data })
  } catch (err) {
    console.error('POST /internal/lookup/school-paths-for-managers:', err)
    res.status(500).json({ ok: false, message: 'خطا در resolve مسیر مدرسه مدیر' })
  }
})

internalLookupRouter.post('/expert-person-ids', async (req: Request, res: Response) => {
  try {
    const body = req.body as Record<string, unknown>
    const role = String(body.role ?? '').trim() as serviceLookup.ExpertLookupRole
    const schoolOrgPath = String(body.schoolOrgPath ?? '').trim()
    if (!role || !schoolOrgPath) {
      res.status(400).json({ ok: false, message: 'role و schoolOrgPath الزامی هستند' })
      return
    }
    const allowedRoles: serviceLookup.ExpertLookupRole[] = ['region_expert', 'province_expert', 'hq']
    if (!allowedRoles.includes(role)) {
      res.status(400).json({ ok: false, message: 'role نامعتبر است' })
      return
    }
    const personIds = await serviceLookup.findExpertPersonIds(role, schoolOrgPath)
    res.json({ ok: true, data: { personIds } })
  } catch (err) {
    console.error('POST /internal/lookup/expert-person-ids:', err)
    res.status(500).json({ ok: false, message: 'خطا در یافتن کارشناسان' })
  }
})

internalLookupRouter.post('/local-ids-by-paths', async (req: Request, res: Response) => {
  try {
    const paths = readStringArray(req.body, 'paths')
    const data = await serviceLookup.getLocalIdsByPaths(paths)
    res.json({ ok: true, data })
  } catch (err) {
    console.error('POST /internal/lookup/local-ids-by-paths:', err)
    res.status(500).json({ ok: false, message: 'خطا در دریافت local_id واحدها' })
  }
})

internalLookupRouter.post('/names-by-paths', async (req: Request, res: Response) => {
  try {
    const paths = readStringArray(req.body, 'paths')
    const data = await serviceLookup.getNamesByPaths(paths)
    res.json({ ok: true, data })
  } catch (err) {
    console.error('POST /internal/lookup/names-by-paths:', err)
    res.status(500).json({ ok: false, message: 'خطا در دریافت نام واحدها' })
  }
})

internalLookupRouter.post('/vocational-check', async (req: Request, res: Response) => {
  try {
    const body = req.body as Record<string, unknown>
    const paths = readStringArray(req.body, 'paths')
    const sida2 = Array.isArray(body.sida2) ? body.sida2 : undefined
    const data =
      sida2 && sida2.length > 0
        ? await serviceLookup.getOrganSida2ScopeCheckByPaths(paths, sida2 as never)
        : await serviceLookup.getVocationalCheckByPaths(paths)
    res.json({ ok: true, data })
  } catch (err) {
    console.error('POST /internal/lookup/vocational-check:', err)
    res.status(500).json({ ok: false, message: 'خطا در بررسی هنرستان' })
  }
})

/** نقش‌های roles.student@ موجود در UPRO برای یک شخص (بدون فیلتر نقش‌های SSO) */
internalLookupRouter.post('/student-profile-scope/find-roles', async (req: Request, res: Response) => {
  try {
    const body = req.body as Record<string, unknown>
    const personId = String(body.personId ?? '').trim()
    const scope = body.scope as StudentProfileScope
    if (!personId) {
      res.status(400).json({ ok: false, message: 'personId الزامی است' })
      return
    }
    if (!scope?.academicYear) {
      res.status(400).json({ ok: false, message: 'scope.academicYear الزامی است' })
      return
    }
    const matched = await serviceLookup.findRoleNotationsMatchingStudentProfileScope(personId, scope)
    res.json({ ok: true, data: { roles: [...matched] } })
  } catch (err) {
    console.error('POST /internal/lookup/student-profile-scope/find-roles:', err)
    res.status(500).json({ ok: false, message: 'خطا در یافتن نقش دانش‌آموز UPRO' })
  }
})

/** فیلتر داینامیک roles.student@ بر اساس meta سال UPRO + sida2 مدرسه */
internalLookupRouter.post('/student-profile-scope/filter-roles', async (req: Request, res: Response) => {
  try {
    const body = req.body as Record<string, unknown>
    const personId = String(body.personId ?? '').trim()
    const roles = readStringArray(req.body, 'roles')
    const scope = body.scope as StudentProfileScope
    if (!personId) {
      res.status(400).json({ ok: false, message: 'personId الزامی است' })
      return
    }
    if (!scope?.academicYear) {
      res.status(400).json({ ok: false, message: 'scope.academicYear الزامی است' })
      return
    }
    const filtered = await serviceLookup.filterRolesByStudentProfileScope(personId, roles, scope)
    res.json({ ok: true, data: { roles: filtered } })
  } catch (err) {
    console.error('POST /internal/lookup/student-profile-scope/filter-roles:', err)
    res.status(500).json({ ok: false, message: 'خطا در فیلتر scope پروفایل دانش‌آموز' })
  }
})

/**
 * resolve ثبت‌نام دانش‌آموز از UPRO — isStudent + (اختیاری) grade/major/stage/term
 * POST body: { personId, academicYear?, includeDetails?, schoolOrgPath? }
 */
internalLookupRouter.post('/student-enrollment/resolve', async (req: Request, res: Response) => {
  try {
    const body = req.body as Record<string, unknown>
    const personId = String(body.personId ?? '').trim()
    if (!personId) {
      res.status(400).json({ ok: false, message: 'personId الزامی است' })
      return
    }
    const data = await serviceLookup.resolveStudentEnrollment({
      personId,
      academicYear: body.academicYear != null ? String(body.academicYear) : undefined,
      includeDetails: body.includeDetails === true,
      schoolOrgPath: body.schoolOrgPath != null ? String(body.schoolOrgPath) : null,
    })
    res.json({ ok: true, data })
  } catch (err) {
    console.error('POST /internal/lookup/student-enrollment/resolve:', err)
    res.status(500).json({ ok: false, message: 'خطا در resolve ثبت‌نام دانش‌آموز UPRO' })
  }
})

/** فیلتر داینامیک مسیر مدرسه بر اساس sida2 (هنرستان، شاهد، غیردولتی، …) */
internalLookupRouter.post('/organ-sida2-scope/filter-paths', async (req: Request, res: Response) => {
  try {
    const body = req.body as Record<string, unknown>
    const paths = readStringArray(req.body, 'paths')
    const sida2 = Array.isArray(body.sida2) ? body.sida2 : []
    const matched = await serviceLookup.filterOrganPathsBySida2Criteria(paths, sida2 as never)
    res.json({ ok: true, data: { paths: [...matched] } })
  } catch (err) {
    console.error('POST /internal/lookup/organ-sida2-scope/filter-paths:', err)
    res.status(500).json({ ok: false, message: 'خطا در فیلتر sida2 مدرسه' })
  }
})

internalLookupRouter.post('/organ-sida2-scope/check-paths', async (req: Request, res: Response) => {
  try {
    const body = req.body as Record<string, unknown>
    const paths = readStringArray(req.body, 'paths')
    const sida2 = Array.isArray(body.sida2) ? body.sida2 : []
    const data = await serviceLookup.getOrganSida2ScopeCheckByPaths(paths, sida2 as never)
    res.json({ ok: true, data })
  } catch (err) {
    console.error('POST /internal/lookup/organ-sida2-scope/check-paths:', err)
    res.status(500).json({ ok: false, message: 'خطا در بررسی sida2 مدرسه' })
  }
})
