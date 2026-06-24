import 'dotenv/config';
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
import { isFlowMonitorSyncEnabled } from './lib/flowOrchestratorSync.js';

const app = express();
const PORT = Number(process.env.STAYS_SERVICE_PORT || 4013);
const API = '/api/v1/stays';

const apiIndex = {
  ok: true,
  service: 'stays-assessment',
  message: 'Stays API is running. Use the paths below (not this URL alone in the browser for data).',
  health: '/health',
  listings: `${API}/listings`,
  auth: `${API}/auth`,
  bookings: `${API}/bookings`,
  notifications: `${API}/notifications`,
  demo: `${API}/demo/guide`,
  ui: 'http://localhost:3024/stays/',
};

app.use(cors({ origin: true, credentials: true }));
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

app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error('[stays]', err);
  if (!res.headersSent) res.status(500).json({ ok: false, error: 'Server error' });
});

async function start() {
  await ensureDatabaseReady();
  await seedDemoData();
  app.listen(PORT, () => {
    console.log(`Stays assessment API http://localhost:${PORT}`);
    console.log(`  Health: http://localhost:${PORT}/health`);
    console.log(`  API:    http://localhost:${PORT}${API}`);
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
