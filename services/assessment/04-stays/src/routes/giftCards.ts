import { Router } from 'express';
import { pool } from '../db.js';
import { requireAuth } from '../middleware/auth.js';

/** Demo gift cards — mounted only when NODE_ENV !== production. */
const router = Router();

router.post('/', requireAuth, async (req, res) => {
  const amount = Number((req.body as { amount?: number }).amount);
  if (!amount || amount < 100000) {
    return res.status(400).json({ ok: false, error: 'مبلغ نامعتبر است' });
  }
  const code = `SABAT-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
  const row = await pool.query(
    `INSERT INTO stays.gift_cards (user_id, code, amount, demo)
     VALUES ($1, $2, $3, true) RETURNING id, code, amount, demo, created_at`,
    [req.authUser!.id, code, amount],
  );
  return res.status(201).json({ ok: true, data: row.rows[0] });
});

router.get('/mine', requireAuth, async (req, res) => {
  const rows = await pool.query(
    `SELECT id, code, amount, demo, created_at FROM stays.gift_cards
     WHERE user_id = $1 ORDER BY created_at DESC LIMIT 20`,
    [req.authUser!.id],
  );
  return res.json({ ok: true, data: rows.rows });
});

export default router;
