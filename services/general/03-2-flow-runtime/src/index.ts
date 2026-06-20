import 'dotenv/config'
import express from 'express';
import cors from 'cors';
import { initSequelize } from './db/sequelize.js';
import { initDB } from './db/index.js';

// Sequelize-based routes
import businessRouter from './routes/business.routes.js';
import internalFlowRouter from './routes/internal-flow.routes.js';

import { userFromGatewayHeaders } from './middleware/userFromGateway.js';
import './models/index.js';

const app = express();
const PORT = process.env.FLOW_RUNTIME_PORT || 4021;
const API_PREFIX = '/api/v1/flow-runtime';
app.use(cors());
app.use(express.json());

// Health check (بدون نیاز به کاربر)
app.get('/health', (_req, res) => {
  res.json({ ok: true, service: 'flow-runtime' });
});

/** فقط با X-Internal-Secret — قبل از middleware کاربر */
app.use(`${API_PREFIX}/internal-flow`, internalFlowRouter);

// کاربر از هدرهای Gateway (X-User-Id, X-User-Roles) — سرویس پارامتریک است
app.use(API_PREFIX, userFromGatewayHeaders);

// =============================================================================
// Business/Runtime Routes - API های عمومی برای همه بیزینس‌ها
// =============================================================================
app.use(`${API_PREFIX}/business`, businessRouter);

async function startServer() {
  try {
    await initSequelize();
    await initDB();

    app.listen(PORT, () => {
      console.log(`🚀 Flow Runtime Service is running on http://localhost:${PORT}`);
      console.log(`   Routes: /business/forms, /business/flows, /business/instances, /business/tasks`);
    });
  } catch (error) {
    console.error('Failed to initialize database:', error);
    process.exit(1);
  }
}

startServer();
