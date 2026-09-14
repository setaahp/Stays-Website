import { Router } from 'express';
import { pool } from '../db.js';
import { requireDemoSandbox } from '../middleware/requireDemoSandbox.js';
import { DEMO_PASSWORD } from '../scripts/seed.js';
import { DEMO_LISTING_TITLE_EXPORT } from '../scripts/seedDemoApproval.js';

const router = Router();

router.use(requireDemoSandbox);

/** Single demo path: guest request → host approval → guest payment */
router.get('/guide', async (_req, res) => {
  const listing = await pool.query<{ id: number; title: string; city: string }>(
    `SELECT l.id, l.title, l.city FROM stays.listings l
     JOIN stays.users u ON u.id = l.host_id
     WHERE u.email = 'host@stays.demo' AND l.title = $1
     LIMIT 1`,
    [DEMO_LISTING_TITLE_EXPORT],
  );
  const row = listing.rows[0];
  return res.json({
    ok: true,
    data: {
      password: DEMO_PASSWORD,
      guest: { login: 'demo_guest', email: 'guest@stays.demo' },
      host: { login: 'demo_host', email: 'host@stays.demo' },
      demo_listing_id: row?.id ?? null,
      demo_listing_title: row?.title ?? DEMO_LISTING_TITLE_EXPORT,
      demo_listing_city: row?.city ?? 'Shiraz',
      steps: [
        { role: 'guest', action: 'Log in as demo_guest (or use Guest switch in header)' },
        { role: 'guest', action: 'Open the demo listing and click Request to book' },
        { role: 'guest', action: 'On Trips, status stays pending_approval — Pay is hidden until host approves' },
        { role: 'host', action: 'Switch to Host → Reservations → Requests queue → Approve' },
        { role: 'guest', action: 'Switch back to Guest → Trips → Pay (demo)' },
      ],
    },
  });
});

export default router;
