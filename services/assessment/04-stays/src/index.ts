import './bootstrap.js';
import cors from 'cors';
import express from 'express';
import { ensureDatabaseReady, pool } from './db.js';
import { seedDemoData } from './scripts/seed.js';
import authRouter from './routes/auth.js';
import listingsRouter from './routes/listings.js';
import bookingsRouter from './routes/bookings.js';
import reviewsRouter from './routes/reviews.js';
import wishlistRouter from './routes/wishlist.js';
import messagesRouter from './routes/messages.js';
import hostsRouter from './routes/hosts.js';
import workflowsRouter from './routes/workflows.js';
import notificationsRouter from './routes/notifications.js';
import demoRouter from './routes/demo.js';
import extrasRouter from './routes/extras.js';
import mediaRouter from './routes/media.js';
import preapprovalsRouter from './routes/preapprovals.js';
import analyticsRouter from './routes/analytics.js';
import hostStripeRouter from './routes/hostStripe.js';
import zarinpalPaymentsRouter from './routes/zarinpalPayments.js';
import devRouter from './routes/dev.js';
import { isFlowMonitorSyncEnabled } from './lib/flowOrchestratorSync.js';
import { demoSandboxAllowed } from './lib/demoSandbox.js';
import { resolveStaysCorsOrigins, staysCorsOriginDelegate } from './lib/corsOrigins.js';

const app = express();
const PORT = Number(process.env.STAYS_SERVICE_PORT || 4013);
const API = '/api/v1/stays';

const apiIndex: Record<string, unknown> = {
  ok: true,
  service: 'stays-assessment',
  message: 'Stays API is running. Use the paths below (not this URL alone in the browser for data).',
  health: '/health',
  listings: `${API}/listings`,
  auth: `${API}/auth`,
  bookings: `${API}/bookings`,
  notifications: `${API}/notifications`,
  media: `${API}/media`,
  ui: 'http://localhost:3024/stays/',
};
if (demoSandboxAllowed()) {
  apiIndex.demo = `${API}/demo/guide`;
  apiIndex.dev = `${API}/dev`;
}

const corsOrigins = resolveStaysCorsOrigins();
app.use(
  cors({
    origin: staysCorsOriginDelegate,
    credentials: true,
  }),
);
/** Stripe webhooks need the raw body for signature verification — before json parser. */
app.post(
  `${API}/webhooks/stripe`,
  express.raw({ type: 'application/json' }),
  (req, res, next) => {
    void import('./routes/stripeWebhook.js')
      .then(({ stripeWebhookHandler }) => stripeWebhookHandler(req, res))
      .catch(next);
  },
);

app.use(express.json({ limit: '4mb' }));

app.get('/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ ok: true, service: 'stays-assessment' });
  } catch {
    res.status(503).json({ ok: false, service: 'stays-assessment' });
  }
});

app.get('/', (_req, res) => {
  res.json(apiIndex);
});

app.get(API, (_req, res) => {
  res.json(apiIndex);
});

app.use(`${API}/auth`, authRouter);
app.use(`${API}/listings`, listingsRouter);
app.use(`${API}/bookings`, bookingsRouter);
app.use(`${API}/reviews`, reviewsRouter);
app.use(`${API}/wishlist`, wishlistRouter);
app.use(`${API}/messages`, messagesRouter);
app.use(`${API}/hosts`, hostsRouter);
app.use(`${API}/workflows`, workflowsRouter);
app.use(`${API}/notifications`, notificationsRouter);
app.use(`${API}/demo`, demoRouter);
app.use(`${API}/extras`, extrasRouter);
app.use(`${API}/media`, mediaRouter);
app.use(`${API}/preapprovals`, preapprovalsRouter);
app.use(`${API}/analytics`, analyticsRouter);
app.use(`${API}/host`, hostStripeRouter);
app.use(`${API}/payments/zarinpal`, zarinpalPaymentsRouter);
if (demoSandboxAllowed()) {
  app.use(`${API}/dev`, devRouter);
}

app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error('[stays]', err);
  if (!res.headersSent) res.status(500).json({ ok: false, error: 'Server error' });
});

async function start() {
  await ensureDatabaseReady();
  await seedDemoData();
  const { processBookingTimeouts, processStayLifecycleSweep } = await import('./bookingEngine/actions.js');
  const { processMessageReminders } = await import('./lib/messageService.js');
  const { processReviewReveals, processStayCompletionForReviews } = await import('./lib/reviewService.js');
  const { expirePreapprovals } = await import('./lib/preapprovalService.js');
  const runTimeouts = () => {
    void processBookingTimeouts()
      .then((r) => {
        if (r.approval || r.payment) {
          console.log(`[bookingEngine] timeouts expired approval=${r.approval} payment=${r.payment}`);
        }
      })
      .catch((err) => console.warn('[bookingEngine] timeout sweep failed:', err));
    void processStayLifecycleSweep()
      .then((r) => {
        if (r.checkedIn || r.completed) {
          console.log(
            `[bookingEngine] stay-lifecycle checked_in=${r.checkedIn} completed=${r.completed}`,
          );
        }
      })
      .catch((err) => console.warn('[bookingEngine] stay-lifecycle sweep failed:', err));
    void expirePreapprovals()
      .then((n) => {
        if (n) console.log(`[preapprovals] expired ${n}`);
      })
      .catch((err) => console.warn('[preapprovals] expire sweep failed:', err));
    void processMessageReminders()
      .then((r) => {
        if (r.checkout || r.review) {
          console.log(`[messages] reminders checkout=${r.checkout} review=${r.review}`);
        }
      })
      .catch((err) => console.warn('[messages] reminder sweep failed:', err));
    void processStayCompletionForReviews()
      .then((r) => {
        if (r.completed || r.notified) {
          console.log(`[reviews] stay-complete=${r.completed} leave-review-notifs=${r.notified}`);
        }
      })
      .catch((err) => console.warn('[reviews] stay-complete sweep failed:', err));
    void processReviewReveals()
      .then((n) => {
        if (n) console.log(`[reviews] revealed ${n} booking thread(s)`);
      })
      .catch((err) => console.warn('[reviews] reveal sweep failed:', err));
  };
  runTimeouts();
  setInterval(runTimeouts, 60_000);

  const { syncAllIcalImports } = await import('./lib/icalSync.js');
  const runIcal = () => {
    void syncAllIcalImports()
      .then((r) => {
        if (r.synced || r.failed) {
          console.log(`[ical] sync done synced=${r.synced} failed=${r.failed}`);
        }
      })
      .catch((err) => console.warn('[ical] sync sweep failed:', err));
  };
  // Hourly external calendar pull to prevent double-booking
  setInterval(runIcal, 60 * 60 * 1000);
  // First sync shortly after boot (demo-friendly)
  setTimeout(runIcal, 15_000);

  app.listen(PORT, () => {
    console.log(`Stays assessment API http://localhost:${PORT}`);
    console.log(`  Health: http://localhost:${PORT}/health`);
    console.log(`  API:    http://localhost:${PORT}${API}`);
    console.log(`  CORS allowlist (${corsOrigins.length}): ${corsOrigins.join(', ') || '(empty — browser Origins rejected)'}`);
    console.log('  Booking FSM timeout sweep: every 60s');
    console.log('  iCal import sync: every 1h');
    // DEBUG: remove after Stripe env diagnosis
    const sk = process.env.STRIPE_SECRET_KEY?.trim();
    const wh = process.env.STRIPE_WEBHOOK_SECRET?.trim();
    console.log(
      `[stripe debug] cwd=${process.cwd()} STRIPE_SECRET_KEY=${sk ? `set (${sk.slice(0, 7)}…${sk.slice(-4)}, len=${sk.length})` : 'MISSING'} STRIPE_WEBHOOK_SECRET=${wh ? `set (whsec_…, len=${wh.length})` : 'MISSING'}`,
    );
    if (isFlowMonitorSyncEnabled()) {
      console.log('  Flow monitor sync: ON → instances in workspace (http://localhost:3020/workflow/)');
    } else {
      console.log('  Flow monitor sync: OFF (set FLOW_ORCHESTRATOR_DATABASE_URL)');
    }
  });
}

start().catch((err) => {
  console.error('Startup failed:', err);
  process.exit(1);
});
