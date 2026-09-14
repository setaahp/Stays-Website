import './bootstrap.js';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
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
import giftCardsRouter from './routes/giftCards.js';
import mediaRouter from './routes/media.js';
import preapprovalsRouter from './routes/preapprovals.js';
import analyticsRouter from './routes/analytics.js';
import hostStripeRouter from './routes/hostStripe.js';
import zarinpalPaymentsRouter from './routes/zarinpalPayments.js';
import geoRouter from './routes/geo.js';
import devRouter from './routes/dev.js';
import { isFlowMonitorSyncEnabled } from './lib/flowOrchestratorSync.js';
import { demoSandboxAllowed, isProductionNodeEnv } from './lib/demoSandbox.js';
import { resolveStaysCorsOrigins, staysCorsOriginDelegate } from './lib/corsOrigins.js';

const app = express();
const PORT = Number(process.env.STAYS_SERVICE_PORT || 4013);
const API = '/api/v1/stays';

/**
 * When behind a reverse proxy / load balancer, set STAYS_TRUST_PROXY=1 (or hop count)
 * so req.ip (and rate limits) use the real client address from X-Forwarded-For.
 * Leave unset locally to avoid forged X-Forwarded-For spoofing.
 */
{
  const raw = String(process.env.STAYS_TRUST_PROXY ?? '').trim().toLowerCase();
  if (raw === '1' || raw === 'true') {
    app.set('trust proxy', 1);
  } else if (/^\d+$/.test(raw)) {
    app.set('trust proxy', Number(raw));
  }
}

const apiIndex: Record<string, unknown> = {
  ok: true,
  service: 'stays-assessment',
  message: 'Stays API is running. Use the paths below (not this URL alone in the browser for data).',
  health: '/health',
  listings: `${API}/listings`,
  auth: `${API}/auth`,
  geo: `${API}/geo`,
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

/**
 * Security headers (helmet defaults keep X-Frame-Options, X-Content-Type-Options,
 * Referrer-Policy). CORP is cross-origin so mf-stays (:3024) can load media from this API (:4013).
 * CSP allowlists match FE externals: Vazirmatn fonts, OSM/Carto tiles, Mapbox geocoding, Unsplash.
 */
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    contentSecurityPolicy: {
      useDefaults: true,
      directives: {
        'default-src': ["'self'"],
        'base-uri': ["'self'"],
        'object-src': ["'none'"],
        'frame-ancestors': ["'self'"],
        'form-action': ["'self'"],
        'script-src': ["'self'"],
        'style-src': ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
        'font-src': ["'self'", 'https://fonts.gstatic.com', 'data:'],
        'img-src': [
          "'self'",
          'data:',
          'blob:',
          'https://images.unsplash.com',
          'https://*.tile.openstreetmap.org',
          'https://*.basemaps.cartocdn.com',
        ],
        'connect-src': [
          "'self'",
          ...corsOrigins,
          'https://api.mapbox.com',
          'https://events.mapbox.com',
        ],
        // Local HTTP / sandbox must not force HTTPS upgrades
        'upgrade-insecure-requests': null,
      },
    },
  }),
);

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

/** JSON body limit raised for media data_url uploads (up to ~10MB binary ≈ 14MB base64). */
app.use(express.json({ limit: '15mb' }));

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
app.use(`${API}/geo`, geoRouter);
app.use(`${API}/listings`, listingsRouter);
app.use(`${API}/bookings`, bookingsRouter);
app.use(`${API}/reviews`, reviewsRouter);
app.use(`${API}/wishlist`, wishlistRouter);
app.use(`${API}/messages`, messagesRouter);
app.use(`${API}/hosts`, hostsRouter);
app.use(`${API}/workflows`, workflowsRouter);
app.use(`${API}/notifications`, notificationsRouter);
// Demo/debug HTTP surfaces — never mount under NODE_ENV=production
if (!isProductionNodeEnv()) {
  app.use(`${API}/demo`, demoRouter);
}
app.use(`${API}/extras`, extrasRouter);
if (!isProductionNodeEnv()) {
  app.use(`${API}/extras/gift-cards`, giftCardsRouter);
}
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
  const { warnIfMediaStoreMismatched } = await import('./lib/mediaStore.js');
  await warnIfMediaStoreMismatched(pool);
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

  const logReady = () => {
    console.log(`Stays assessment API http://localhost:${PORT}`);
    console.log(`  Health: http://localhost:${PORT}/health`);
    console.log(`  API:    http://localhost:${PORT}${API}`);
    console.log(`  CORS allowlist (${corsOrigins.length}): ${corsOrigins.join(', ') || '(empty — browser Origins rejected)'}`);
    console.log('  Booking FSM timeout sweep: every 60s');
    console.log('  iCal import sync: every 1h');
    const stripeKeyConfigured = Boolean(process.env.STRIPE_SECRET_KEY?.trim());
    const stripeWebhookConfigured = Boolean(process.env.STRIPE_WEBHOOK_SECRET?.trim());
    console.log(`  STRIPE_SECRET_KEY: ${stripeKeyConfigured ? 'configured' : 'MISSING'}`);
    console.log(`  STRIPE_WEBHOOK_SECRET: ${stripeWebhookConfigured ? 'configured' : 'MISSING'}`);
    if (isFlowMonitorSyncEnabled()) {
      console.log('  Flow monitor sync: ON → instances in workspace (http://localhost:3020/workflow/)');
    } else {
      console.log('  Flow monitor sync: OFF (set FLOW_ORCHESTRATOR_DATABASE_URL)');
    }
  };

  // tsx watch / dual-boot races briefly leave :4013 bound — retry instead of crashing
  // (crash → Vite proxy ECONNREFUSED → UI "خطای سرور").
  const listenWithRetry = (attempt = 0) => {
    const server = app.listen(PORT, logReady);
    server.on('error', (err: NodeJS.ErrnoException) => {
      if (err.code === 'EADDRINUSE' && attempt < 15) {
        console.warn(`[stays] port ${PORT} busy — retry ${attempt + 1}/15…`);
        setTimeout(() => listenWithRetry(attempt + 1), 400);
        return;
      }
      console.error('[stays] listen failed:', err);
      process.exit(1);
    });
  };
  listenWithRetry();
}

start().catch((err) => {
  console.error('Startup failed:', err);
  process.exit(1);
});
