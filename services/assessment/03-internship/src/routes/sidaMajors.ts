import { Router, type IRouter } from 'express';
import type { AuthenticatedRequest } from '../middleware/auth.js';
import { asyncRoute } from '../middleware/auth.js';
import { getSidaMajorLabelsByIds, getSidaMajorRecordsByIds } from '../lib/sidaMajorsRepo.js';

const router: IRouter = Router();

function parseIdsParam(raw: unknown): string[] {
  const s = String(raw ?? '').trim();
  if (!s) return [];
  return [...new Set(s.split(/[,،\s]+/).map((x) => x.trim()).filter(Boolean))];
}

/**
 * GET /majors/labels?ids=35091,35101
 * برچسب فارسی رشته‌ها از دیتابیس internship.sida_majors
 */
router.get(
  '/labels',
  asyncRoute(async (req: AuthenticatedRequest, res) => {
    const ids = parseIdsParam(req.query.ids);
    if (!ids.length) {
      res.status(400).json({ ok: false, message: 'پارامتر ids الزامی است' });
      return;
    }
    if (ids.length > 500) {
      res.status(400).json({ ok: false, message: 'حداکثر ۵۰۰ شناسه در هر درخواست' });
      return;
    }
    const labels = await getSidaMajorLabelsByIds(ids);
    res.json({ ok: true, data: labels });
  }),
);

/**
 * GET /majors/by-ids?ids=35091 — متادیتای کامل (اختیاری برای UI پیشرفته)
 */
router.get(
  '/by-ids',
  asyncRoute(async (req: AuthenticatedRequest, res) => {
    const ids = parseIdsParam(req.query.ids);
    if (!ids.length) {
      res.status(400).json({ ok: false, message: 'پارامتر ids الزامی است' });
      return;
    }
    if (ids.length > 200) {
      res.status(400).json({ ok: false, message: 'حداکثر ۲۰۰ شناسه در هر درخواست' });
      return;
    }
    const records = await getSidaMajorRecordsByIds(ids);
    res.json({ ok: true, data: records });
  }),
);

export default router;
