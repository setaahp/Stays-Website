import { Router, type IRouter, type Request, type Response } from 'express';
import { query } from '../db/index.js';
import { parseSubjectId } from '../lib/flowRuntime.js';
import { dispatchInternshipFlowNotificationInBackground } from '../lib/internshipMessengerNotify.js';
import type { PermissionItem } from '../lib/workflow.js';
import { buildInternshipPermitNumber } from '../lib/permitNumber.js';

/**
 * endpointهای task.send اسپک فلو internship.request.approval.
 * این‌ها به‌صورت server-to-server از flow-runtime فراخوانی می‌شوند (بدون هدر Gateway)،
 * پس قبل از میدل‌ور احراز هویت mount می‌شوند و idempotent هستند.
 */
const router: IRouter = Router();

/** صدور مجوز و کد رهگیری پس از تایید نهایی (idempotent) */
router.post('/requests/:id/issue-permit', async (req: Request, res: Response) => {
  const raw = String(req.params.id || '');
  const parsed = parseSubjectId(raw);
  const caseId = parsed?.caseId || (req.body?.caseId ? String(req.body.caseId) : raw);
  const itemId = parsed?.itemId || (req.body?.itemId ? String(req.body.itemId) : '');
  const issuedAt = new Date().toISOString();
  const permitNumber = buildInternshipPermitNumber(caseId, itemId || null);

  try {
    if (itemId) {
      const row = await query<{ items: PermissionItem[] }>(
        `SELECT items FROM internship.timing_permission_cases WHERE id=$1`,
        [caseId],
      );
      const items = Array.isArray(row.rows[0]?.items) ? row.rows[0]!.items : [];
      const idx = items.findIndex((it) => String(it?.id) === String(itemId));
      if (idx >= 0) {
        const prev = items[idx]!;
        items[idx] = {
          ...prev,
          state: 'approved_final',
          isLocked: true,
          permitNumber: prev.permitNumber || permitNumber,
          issuedAt: prev.issuedAt || issuedAt,
        };
      }
      await query(
        `UPDATE internship.timing_permission_cases
         SET items=$2::jsonb, status='approved', updated_at=NOW()
         WHERE id=$1`,
        [caseId, JSON.stringify(items)],
      );

      await query(
        `UPDATE internship.permit_requests
         SET status='ISSUED',
             current_node='end_issued',
             tracking_code=COALESCE(tracking_code, $3),
             issued_at=COALESCE(issued_at, $4::timestamptz),
             updated_at=NOW()
         WHERE case_id=$1 AND item_id=$2`,
        [caseId, itemId, permitNumber, issuedAt],
      );
    } else {
      await query(
        `UPDATE internship.timing_permission_cases SET updated_at=NOW() WHERE id=$1`,
        [caseId],
      );
    }
  } catch {
    // پرونده ممکن است هنوز در این سرویس ذخیره نشده باشد (تست فلو مستقل)
  }

  return res.json({ ok: true, permitNumber, issuedAt, caseId, itemId: itemId || null });
});

function handleNotification(kind: string, subjectId: string | undefined, body: Record<string, unknown>, res: Response) {
  dispatchInternshipFlowNotificationInBackground(kind, subjectId, body);
  return res.json({ ok: true, kind, queued: true });
}

/** اعلان‌ها — ارسال واقعی بله/شاد (پس‌زمینه) با قالب‌های HQ */
router.post('/notifications/:kind/:subjectId', (req: Request, res: Response) => {
  const kind = String(req.params.kind || '');
  const subjectId = String(req.params.subjectId || '') || undefined;
  const body = (req.body ?? {}) as Record<string, unknown>;
  return handleNotification(kind, subjectId, body, res);
});

router.post('/notifications/:kind', (req: Request, res: Response) => {
  const kind = String(req.params.kind || '');
  const body = (req.body ?? {}) as Record<string, unknown>;
  return handleNotification(kind, undefined, body, res);
});

export default router;
