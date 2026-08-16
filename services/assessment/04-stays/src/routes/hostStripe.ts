import { Router } from 'express';
import { pool } from '../db.js';
import { requireAuth } from '../middleware/auth.js';
import {
  getStripe,
  staysPublicAppUrl,
  stripeConfigured,
} from '../lib/stripe.js';
import { getHostPayoutLedger } from '../lib/payouts.js';

const router = Router();

/**
 * GET /host/payouts — Stripe Connect transfer ledger for the signed-in host.
 */
async function userCanAccessPayouts(userId: number): Promise<boolean> {
  const row = await pool.query(
    `SELECT 1 FROM stays.listings WHERE host_id = $1
     UNION
     SELECT 1 FROM stays.listing_members WHERE user_id = $1
     LIMIT 1`,
    [userId],
  );
  return (row.rowCount ?? 0) > 0;
}

router.get('/payouts', requireAuth, async (req, res) => {
  const userId = req.authUser!.id;
  const userRow = await pool.query(
    `SELECT id, is_host, stripe_account_id, stripe_onboarding_status
     FROM stays.users WHERE id = $1`,
    [userId],
  );
  const user = userRow.rows[0];
  if (!user) return res.status(404).json({ ok: false, error: 'User not found' });
  if (!(await userCanAccessPayouts(userId))) {
    return res.status(403).json({ ok: false, error: 'Host account required' });
  }
  const data = await getHostPayoutLedger(userId);
  return res.json({
    ok: true,
    data: {
      ...data,
      stripe: {
        account_id: user.stripe_account_id ?? null,
        onboarding_status: user.stripe_onboarding_status ?? null,
      },
    },
  });
});

/**
 * POST /host/stripe/onboard
 * Creates a Stripe Connect Express account if needed, returns Account Link URL.
 * return_url / refresh_url → /host/earnings
 */
router.post('/stripe/onboard', requireAuth, async (req, res) => {
  if (!stripeConfigured()) {
    return res.status(503).json({
      ok: false,
      error: 'Stripe is not configured (set STRIPE_SECRET_KEY)',
    });
  }

  const userId = req.authUser!.id;
  try {
    const userRow = await pool.query(
      `SELECT id, email, full_name, is_host, stripe_account_id, stripe_onboarding_status
       FROM stays.users WHERE id = $1`,
      [userId],
    );
    const user = userRow.rows[0];
    if (!user) return res.status(404).json({ ok: false, error: 'User not found' });
    if (!(await userCanAccessPayouts(userId))) {
      return res.status(403).json({ ok: false, error: 'Host account required' });
    }

    const stripe = getStripe();
    let accountId = user.stripe_account_id as string | null;

    if (!accountId) {
      const account = await stripe.accounts.create({
        type: 'express',
        email: String(user.email),
        capabilities: {
          card_payments: { requested: true },
          transfers: { requested: true },
        },
        business_profile: {
          name: String(user.full_name || 'Stays host'),
        },
        metadata: {
          stays_user_id: String(userId),
        },
      });
      accountId = account.id;
      await pool.query(
        `UPDATE stays.users
         SET stripe_account_id = $2,
             stripe_onboarding_status = COALESCE(NULLIF(stripe_onboarding_status, ''), 'pending')
         WHERE id = $1`,
        [userId, accountId],
      );
    } else if (!user.stripe_onboarding_status) {
      await pool.query(
        `UPDATE stays.users SET stripe_onboarding_status = 'pending' WHERE id = $1`,
        [userId],
      );
    }

    const appBase = staysPublicAppUrl();
    const earningsUrl = `${appBase}/host/earnings`;

    const link = await stripe.accountLinks.create({
      account: accountId,
      refresh_url: earningsUrl,
      return_url: earningsUrl,
      type: 'account_onboarding',
    });

    return res.json({
      ok: true,
      data: {
        url: link.url,
        stripe_account_id: accountId,
        stripe_onboarding_status: user.stripe_onboarding_status || 'pending',
        expires_at: link.expires_at,
      },
    });
  } catch (err) {
    console.error('[host/stripe/onboard]', err);
    const message = err instanceof Error ? err.message : 'Stripe onboarding failed';
    return res.status(502).json({ ok: false, error: message });
  }
});

export default router;
