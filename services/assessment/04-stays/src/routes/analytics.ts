import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import {
  getHostAnalytics,
  getHostTransactionsCsv,
  resolvePeriod,
  type AnalyticsPeriod,
} from '../lib/hostAnalytics.js';

const router = Router();

router.get('/host', requireAuth, async (req, res) => {
  const presetRaw = String(req.query.period || '30d').toLowerCase();
  const preset = (['7d', '30d', 'ytd', 'custom'].includes(presetRaw)
    ? presetRaw
    : '30d') as AnalyticsPeriod;
  const period = resolvePeriod(
    preset,
    typeof req.query.from === 'string' ? req.query.from : undefined,
    typeof req.query.to === 'string' ? req.query.to : undefined,
  );
  const data = await getHostAnalytics(req.authUser!.id, period);
  return res.json({ ok: true, data });
});

router.get('/host/transactions.csv', requireAuth, async (req, res) => {
  const presetRaw = String(req.query.period || '30d').toLowerCase();
  const preset = (['7d', '30d', 'ytd', 'custom'].includes(presetRaw)
    ? presetRaw
    : '30d') as AnalyticsPeriod;
  const period = resolvePeriod(
    preset,
    typeof req.query.from === 'string' ? req.query.from : undefined,
    typeof req.query.to === 'string' ? req.query.to : undefined,
  );
  const csv = await getHostTransactionsCsv(req.authUser!.id, period.from, period.to);
  const filename = `sabat-transactions-${period.from}_${period.to}.csv`;
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  return res.send(csv);
});

export default router;
