import './loadEnv.js';
import cors from 'cors';
import express from 'express';
import { asyncRoute, userFromGatewayHeaders } from './middleware/auth.js';
import { enforceVocationalSchoolRoles } from './middleware/vocationalSchoolRoles.js';
import timingPermissionsRouter from './routes/timingPermissions.js';
import schoolCapacityRouter from './routes/schoolCapacity.js';
import sidaMajorsRouter from './routes/sidaMajors.js';
import flowCallbacksRouter from './routes/flowCallbacks.js';
import hqAdminRouter from './routes/hqAdmin.js';
import hqAnalyticsRouter from './routes/hqAnalytics.js';
import monitoringRouter from './routes/monitoring.js';
import permitVerificationRouter from './routes/permitVerification.js';
import configRouter from './routes/config.js';
import { getInternshipFlowCatalog } from './lib/flowSpecCatalog.js';
import { ensureTargetDatabaseExists } from './db/ensureDatabase.js';
import { ensureTimingPermissionTables } from './db/index.js';
import { seedSidaMajorsFromCsv } from './lib/sidaMajorsRepo.js';
import { seedMajorInternshipCatalogFromCsv } from './lib/majorInternshipCatalogRepo.js';

const app = express();
const PORT = process.env.INTERNSHIP_SERVICE_PORT || 4012;
const API_PREFIX = '/api/v1/internship';

app.use(cors());
app.use(express.json({ limit: '8mb' }));

app.get('/health', (_req, res) => {
  res.json({ ok: true, service: 'internship', timestamp: new Date().toISOString() });
});

// callbackهای task.send پیش از احراز هویت (فراخوانی server-to-server از flow-runtime)
app.use(API_PREFIX, flowCallbacksRouter);

app.use(API_PREFIX, userFromGatewayHeaders);
app.use(API_PREFIX, asyncRoute(enforceVocationalSchoolRoles));
app.get(
  `${API_PREFIX}/flow-catalog`,
  asyncRoute(async (req, res) => {
    const catalog = await getInternshipFlowCatalog(req);
    res.setHeader('Cache-Control', 'private, max-age=60, stale-while-revalidate=300');
    return res.json({ ok: true, data: catalog });
  }),
);
app.use(`${API_PREFIX}/hq`, hqAdminRouter);
app.use(`${API_PREFIX}/hq`, hqAnalyticsRouter);
app.use(`${API_PREFIX}/hq/monitoring`, monitoringRouter);
app.use(`${API_PREFIX}/permits`, permitVerificationRouter);
app.use(`${API_PREFIX}/config`, configRouter);
app.use(`${API_PREFIX}/timing-permissions`, timingPermissionsRouter);
app.use(`${API_PREFIX}/school-capacity`, schoolCapacityRouter);
app.use(`${API_PREFIX}/majors`, sidaMajorsRouter);

app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error('Internship service error:', err);
  if (res.headersSent) return;
  res.status(503).json({
    ok: false,
    message: 'سرویس کارورزی موقتاً در دسترس نیست. لطفاً چند لحظه بعد دوباره تلاش کنید.',
  });
});

ensureTargetDatabaseExists()
  .then(() => ensureTimingPermissionTables())
  .then(() => seedSidaMajorsFromCsv())
  .then((seed) => {
    if (!seed.skipped) {
      console.log(`[internship] seeded ${seed.inserted} sida_majors from CSV`);
    }
  })
  .then(() => seedMajorInternshipCatalogFromCsv())
  .then((seed) => {
    if (!seed.skipped) {
      console.log(`[internship] seeded ${seed.inserted} major_internship_catalog rows from CSV`);
    }
  })
  .then(() => {
    const port = Number(PORT);
    const server = app.listen(port, () => {
      console.log(`Internship service running on http://localhost:${port}`);
    });
    server.on('error', (err: NodeJS.ErrnoException) => {
      console.error(`Failed to start Internship service on port ${port}:`, err.message);
      if (err.code === 'EADDRINUSE') {
        console.error('Port already in use. Run: npm run dev:kill-ports');
      }
      process.exit(1);
    });
  })
  .catch((error) => {
    console.error('Failed to init Internship service:', error);
    process.exit(1);
  });
