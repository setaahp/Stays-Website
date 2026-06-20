/**
 * بک‌آفیس مدیر سیستم کارورزی — تنظیمات زمان اجرا (هم‌تراز pre-reg /hq).
 */
import { Router } from 'express';
import type { NextFunction, Response } from 'express';
import type { AuthenticatedRequest } from '../middleware/auth.js';
import { requireInternshipAppManager } from '../lib/hqAccess.js';
import { assertModuleWriteAccess } from '../lib/internshipModuleAccess.js';
import { query } from '../db/index.js';
import { INTERNSHIP_FLOW_KEY } from '../lib/flowRuntime.js';
import {
  INTERNSHIP_PUBLISHED_FLOWS_DOMAIN,
  INTERNSHIP_RUNTIME_POLICIES_CONFIG_KEY,
  mergeInternshipRuntimePoliciesFromDb,
  parsePoliciesDocument,
} from '../lib/internshipRuntimePolicies.js';
import { validateInternshipRuntimePoliciesDocument } from '../lib/internshipPolicyWindow.js';
import {
  INTERNSHIP_BALE_MESSAGE_TEMPLATES_CONFIG_KEY,
  INTERNSHIP_BALE_MESSAGE_TEMPLATE_LABELS,
  INTERNSHIP_BALE_MESSAGE_TEMPLATE_VARIABLES,
  mergeInternshipBaleMessageTemplatesFromDb,
} from '../lib/internshipBaleMessageTemplates.js';
import {
  INTERNSHIP_GUIDES_CONFIG_KEY,
  mergeInternshipGuidesFromDb,
  validateInternshipGuidesDocument,
} from '../lib/internshipGuides.js';
import {
  INTERNSHIP_LAUNCH_PHASES_CONFIG_KEY,
  mergeInternshipLaunchPhasesFromDb,
  validateInternshipLaunchPhasesDocument,
} from '../lib/internshipLaunchPhases.js';

import {
  HQ_RESET_CANDIDATES_PAGE_SIZE_DEFAULT,
  HQ_RESET_CANDIDATES_PAGE_SIZE_MAX,
  listHqResetCandidates,
  repairOrphanInProgressCases,
  resetPermitInstance,
  resetTimingCase,
  resetTimingCasesBulk,
} from '../lib/hqInternshipReset.js';

const router = Router();

function str(v: unknown): string {
  return String(v ?? '').trim();
}

function requireModuleWrite(moduleId: string) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    void assertModuleWriteAccess(req, moduleId)
      .then((gate) => {
        if (!gate.ok) {
          res.status(gate.status).json({ ok: false, message: gate.message });
          return;
        }
        next();
      })
      .catch(next);
  };
}

router.get('/reset/candidates', requireInternshipAppManager, async (req, res) => {
  try {
    const academicYearId = str(req.query.academicYearId);
    const provincePath = str(req.query.provincePath);
    const regionPath = str(req.query.regionPath);
    const schoolCode = str(req.query.schoolCode);
    const kindRaw = str(req.query.kind) || 'permits';
    const kind = kindRaw === 'cases' ? 'cases' : 'permits';
    const limit = Math.min(
      HQ_RESET_CANDIDATES_PAGE_SIZE_MAX,
      Math.max(
        1,
        parseInt(str(req.query.limit) || String(HQ_RESET_CANDIDATES_PAGE_SIZE_DEFAULT), 10) ||
          HQ_RESET_CANDIDATES_PAGE_SIZE_DEFAULT,
      ),
    );
    const offset = Math.max(0, parseInt(str(req.query.offset) || '0', 10) || 0);

    const data = await listHqResetCandidates(req as AuthenticatedRequest, {
      academicYearId,
      provincePath,
      regionPath,
      schoolCode,
      kind,
      limit,
      offset,
    });
    res.json({ ok: true, data });
  } catch (e) {
    console.error('GET /hq/reset/candidates:', e);
    res.status(500).json({ ok: false, message: e instanceof Error ? e.message : 'خطا در فهرست' });
  }
});

router.post('/reset/repair-orphans', requireModuleWrite('hq_internship_reset'), async (_req, res) => {
  try {
    const data = await repairOrphanInProgressCases();
    res.json({ ok: true, data });
  } catch (e) {
    console.error('POST /hq/reset/repair-orphans:', e);
    res.status(500).json({ ok: false, message: e instanceof Error ? e.message : 'خطا در تعمیر پرونده‌ها' });
  }
});

router.post('/reset/cases-bulk', requireModuleWrite('hq_internship_reset'), async (req, res) => {
  try {
    const raw = req.body?.caseIds;
    const caseIds = Array.isArray(raw) ? raw.map((v) => str(v)).filter(Boolean) : [];
    const data = await resetTimingCasesBulk(caseIds);
    res.json({ ok: true, data });
  } catch (e) {
    console.error('POST /hq/reset/cases-bulk:', e);
    const msg = e instanceof Error ? e.message : 'خطا در ریست گروهی پرونده‌ها';
    res.status(500).json({ ok: false, message: msg });
  }
});

router.post('/reset/permit-instance', requireModuleWrite('hq_internship_reset'), async (req, res) => {
  try {
    const instanceId = str(req.body?.instanceId);
    if (!instanceId) {
      res.status(400).json({ ok: false, message: 'instanceId الزامی است' });
      return;
    }
    await resetPermitInstance(instanceId);
    res.json({ ok: true, data: { instanceId } });
  } catch (e) {
    console.error('POST /hq/reset/permit-instance:', e);
    const msg = e instanceof Error ? e.message : 'خطا در ریست مجوز';
    const status = msg.includes('یافت نشد') ? 404 : msg.includes('فلو') ? 502 : 500;
    res.status(status).json({ ok: false, message: msg });
  }
});

router.post('/reset/case', requireModuleWrite('hq_internship_reset'), async (req, res) => {
  try {
    const caseId = str(req.body?.caseId);
    if (!caseId) {
      res.status(400).json({ ok: false, message: 'caseId الزامی است' });
      return;
    }
    const data = await resetTimingCase(caseId);
    res.json({ ok: true, data: { caseId, ...data } });
  } catch (e) {
    console.error('POST /hq/reset/case:', e);
    const msg = e instanceof Error ? e.message : 'خطا در ریست پرونده';
    const status = msg.includes('یافت نشد') ? 404 : msg.includes('فلو') ? 502 : 500;
    res.status(status).json({ ok: false, message: msg });
  }
});

const FLOW_RUNTIME_BASE = (process.env.FLOW_RUNTIME_URL || 'http://localhost:4021').replace(/\/+$/, '');

async function upsertAppConfig(key: string, data: unknown, description: string): Promise<void> {
  await query(
    `INSERT INTO internship.app_config (config_key, config_data, description, is_active)
     VALUES ($1, $2::jsonb, $3, true)
     ON CONFLICT (config_key)
     DO UPDATE SET config_data = EXCLUDED.config_data, updated_at = NOW(), is_active = true`,
    [key, JSON.stringify(data), description],
  );
}

router.get('/runtime-policies', async (_req, res) => {
  try {
    const r = await query<{ config_data: unknown }>(
      `SELECT config_data FROM internship.app_config
       WHERE config_key = $1 AND is_active = true LIMIT 1`,
      [INTERNSHIP_RUNTIME_POLICIES_CONFIG_KEY],
    );
    const data = mergeInternshipRuntimePoliciesFromDb(r.rows[0]?.config_data);
    res.json({ ok: true, data, serverNowIso: new Date().toISOString() });
  } catch (e) {
    console.error('GET /hq/runtime-policies:', e);
    res.status(500).json({ ok: false, message: 'خطا در خواندن سیاست‌های زمان اجرا' });
  }
});

router.put('/runtime-policies', requireModuleWrite('hq_runtime'), async (req: AuthenticatedRequest, res) => {
  try {
    const parsed = parsePoliciesDocument(req.body);
    if (!parsed) {
      res.status(400).json({ ok: false, message: 'بدنهٔ نامعتبر؛ شیء policies الزامی است.' });
      return;
    }
    const r = await query<{ config_data: unknown }>(
      `SELECT config_data FROM internship.app_config
       WHERE config_key = $1 AND is_active = true LIMIT 1`,
      [INTERNSHIP_RUNTIME_POLICIES_CONFIG_KEY],
    );
    const merged = mergeInternshipRuntimePoliciesFromDb(
      { ...mergeInternshipRuntimePoliciesFromDb(r.rows[0]?.config_data), ...parsed },
    );
    validateInternshipRuntimePoliciesDocument(merged);
    await upsertAppConfig(
      INTERNSHIP_RUNTIME_POLICIES_CONFIG_KEY,
      merged,
      'سیاست‌های زمان اجرای کارورزی: بازه، کارتابل تایید',
    );
    res.json({ ok: true, data: merged, serverNowIso: new Date().toISOString() });
  } catch (e) {
    console.error('PUT /hq/runtime-policies:', e);
    res.status(400).json({ ok: false, message: e instanceof Error ? e.message : 'خطا در ذخیره' });
  }
});

router.get('/launch-phases', async (_req, res) => {
  try {
    const r = await query<{ config_data: unknown }>(
      `SELECT config_data FROM internship.app_config
       WHERE config_key = $1 AND is_active = true LIMIT 1`,
      [INTERNSHIP_LAUNCH_PHASES_CONFIG_KEY],
    );
    const data = mergeInternshipLaunchPhasesFromDb(r.rows[0]?.config_data);
    res.json({ ok: true, data });
  } catch (e) {
    console.error('GET /hq/launch-phases:', e);
    res.status(500).json({ ok: false, message: 'خطا در خواندن فاز لانچ' });
  }
});

router.put('/launch-phases', requireModuleWrite('hq_runtime'), async (req: AuthenticatedRequest, res) => {
  try {
    const parsed = mergeInternshipLaunchPhasesFromDb(req.body?.data ?? req.body);
    validateInternshipLaunchPhasesDocument(parsed);
    await upsertAppConfig(
      INTERNSHIP_LAUNCH_PHASES_CONFIG_KEY,
      parsed,
      'فازبندی لانچ تدریجی سامانه کارورزی',
    );
    res.json({ ok: true, data: parsed });
  } catch (e) {
    console.error('PUT /hq/launch-phases:', e);
    res.status(400).json({ ok: false, message: e instanceof Error ? e.message : 'خطا در ذخیره فاز لانچ' });
  }
});

router.get('/guides', async (_req, res) => {
  try {
    const r = await query<{ config_data: unknown }>(
      `SELECT config_data FROM internship.app_config
       WHERE config_key = $1 AND is_active = true LIMIT 1`,
      [INTERNSHIP_GUIDES_CONFIG_KEY],
    );
    const data = mergeInternshipGuidesFromDb(r.rows[0]?.config_data);
    res.json({ ok: true, data });
  } catch (e) {
    console.error('GET /hq/guides:', e);
    res.status(500).json({ ok: false, message: 'خطا در خواندن راهنماها' });
  }
});

router.put('/guides', requireModuleWrite('hq_runtime'), async (req: AuthenticatedRequest, res) => {
  try {
    const parsed = mergeInternshipGuidesFromDb(req.body?.guides ? req.body : req.body?.data ?? req.body);
    validateInternshipGuidesDocument(parsed);
    await upsertAppConfig(INTERNSHIP_GUIDES_CONFIG_KEY, parsed, 'راهنماهای داینامیک کارورزی');
    res.json({ ok: true, data: parsed });
  } catch (e) {
    console.error('PUT /hq/guides:', e);
    res.status(400).json({ ok: false, message: e instanceof Error ? e.message : 'خطا در ذخیره راهنماها' });
  }
});

router.get('/bale-message-templates', requireInternshipAppManager, async (_req, res) => {
  try {
    const r = await query<{ config_data: unknown }>(
      `SELECT config_data FROM internship.app_config
       WHERE config_key = $1 AND is_active = true LIMIT 1`,
      [INTERNSHIP_BALE_MESSAGE_TEMPLATES_CONFIG_KEY],
    );
    const data = mergeInternshipBaleMessageTemplatesFromDb(r.rows[0]?.config_data);
    res.json({
      ok: true,
      data: {
        ...data,
        labels: INTERNSHIP_BALE_MESSAGE_TEMPLATE_LABELS,
        variables: INTERNSHIP_BALE_MESSAGE_TEMPLATE_VARIABLES,
        shaadNoteFa: 'پیام‌های شاد (Shaad) از همین قالب‌ها استفاده می‌کنند؛ ارسال واقعی با env سرویس کنترل می‌شود.',
      },
    });
  } catch (e) {
    console.error('GET /hq/bale-message-templates:', e);
    res.status(500).json({ ok: false, message: 'خطا در خواندن قالب پیام‌ها' });
  }
});

router.put('/bale-message-templates', requireModuleWrite('hq_runtime'), async (req: AuthenticatedRequest, res) => {
  try {
    const parsed = mergeInternshipBaleMessageTemplatesFromDb(req.body?.data ?? req.body);
    await upsertAppConfig(
      INTERNSHIP_BALE_MESSAGE_TEMPLATES_CONFIG_KEY,
      parsed,
      'قالب پیام‌های بله/شاد کارورزی',
    );
    res.json({
      ok: true,
      data: {
        ...parsed,
        labels: INTERNSHIP_BALE_MESSAGE_TEMPLATE_LABELS,
        variables: INTERNSHIP_BALE_MESSAGE_TEMPLATE_VARIABLES,
      },
    });
  } catch (e) {
    console.error('PUT /hq/bale-message-templates:', e);
    res.status(500).json({ ok: false, message: e instanceof Error ? e.message : 'خطا در ذخیره قالب پیام‌ها' });
  }
});

/** فلوهای منتشرشده در دامنه internship — برای UI بک‌آفیس */
router.get('/published-flows', requireInternshipAppManager, async (_req, res) => {
  try {
    const q = new URLSearchParams({
      status: 'PUBLISHED',
      domain: INTERNSHIP_PUBLISHED_FLOWS_DOMAIN,
      limit: '50',
    });
    const url = `${FLOW_RUNTIME_BASE}/api/v1/flow-runtime/api/flowspecs?${q.toString()}`;
    const fr = await fetch(url, { headers: { Accept: 'application/json' } });
    const json = (await fr.json().catch(() => ({}))) as {
      data?: Array<{ key?: string; name?: string; spec?: unknown }>;
      items?: Array<{ key?: string; name?: string; spec?: unknown }>;
    };
    const rows = Array.isArray(json.data) ? json.data : Array.isArray(json.items) ? json.items : [];
    const flows = rows
      .map((f) => ({
        key: String(f.key || '').trim(),
        name: String(f.name || f.key || '').trim(),
        spec: f.spec ?? null,
      }))
      .filter((f) => f.key);
    if (!flows.some((f) => f.key === INTERNSHIP_FLOW_KEY)) {
      flows.unshift({ key: INTERNSHIP_FLOW_KEY, name: 'فرآیند کسب مجوز زمان‌بندی', spec: null });
    }
    res.json({ ok: true, data: flows, domain: INTERNSHIP_PUBLISHED_FLOWS_DOMAIN });
  } catch (e) {
    console.error('GET /hq/published-flows:', e);
    res.status(500).json({
      ok: false,
      message: 'خطا در خواندن فلوها از flow-runtime',
      data: [{ key: INTERNSHIP_FLOW_KEY, name: 'فرآیند کسب مجوز زمان‌بندی', spec: null }],
    });
  }
});

export default router;
