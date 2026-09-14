#!/usr/bin/env node
/**
 * تولید فایل‌های .env سرویس‌ها برای پورت sandbox (پشتیبان از .env قبلی)
 */
import { copyFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';
import { loadSandboxConfig, REPO_ROOT } from './lib.mjs';

const cfg = loadSandboxConfig();
const host = cfg.SANDBOX_PG_HOST || '127.0.0.1';
const port = cfg.SANDBOX_PG_PORT || '5433';
const user = cfg.SANDBOX_PG_USER || 'postgres';
const pass = cfg.SANDBOX_PG_PASSWORD || 'sandbox-dev';
const redisPort = cfg.SANDBOX_REDIS_PORT || '6380';
const sessionSecret = cfg.SANDBOX_SESSION_SECRET || 'sandbox-session-secret';
const jwtSecret = cfg.SANDBOX_JWT_SECRET || 'sandbox-jwt-secret';
const internalSecret = cfg.SANDBOX_INTERNAL_API_SECRET || 'sandbox-internal-secret';
const flowSecret = cfg.SANDBOX_FLOW_RUNTIME_SECRET || 'sandbox-flow-runtime-secret';
/** Stays refuses known placeholders — always generate unique local secrets. */
const staysJwtSecret = randomBytes(32).toString('hex');
const staysUploadSecret = randomBytes(32).toString('hex');

const pgBase = `postgresql://${user}:${pass}@${host}:${port}`;

const targets = [
  {
    path: 'apps/gateway/.env',
    content: `GATEWAY_PORT=4000
SSO_URL=http://localhost:3002
IAM_URL=http://localhost:3003
BASE_ENTITY_URL=http://localhost:4001
BASE_ENTITY_INTERNAL_SECRET=${internalSecret}
INTERNSHIP_URL=http://localhost:4012
STAYS_URL=http://localhost:4013
FLOW_RUNTIME_URL=http://localhost:4021
FLOW_ADMIN_URL=http://localhost:4020
FLOW_MONITOR_URL=http://localhost:4022
JWT_SECRET=${jwtSecret}
GATEWAY_DATABASE_URL=${pgBase}/sso_runtime
SESSION_SECRET=${sessionSecret}
SESSION_REDIS_URL=redis://${host}:${redisPort}
`,
  },
  {
    path: 'services/general/00-sso/.env',
    content: `PORT=3002
SSO_DATABASE_URL=${pgBase}/sso_runtime
BASE_ENTITY_DATABASE_URL=${pgBase}/base_entity_runtime
BASE_ENTITY_URL=http://localhost:4001
BASE_ENTITY_INTERNAL_SECRET=${internalSecret}
JWT_SECRET=${jwtSecret}
JWT_EXPIRES_IN=7d
SESSION_SECRET=${sessionSecret}
SESSION_REDIS_URL=redis://${host}:${redisPort}
SSO_PASSWORD_LOGIN_ENABLED=true
`,
  },
  {
    path: 'services/general/00-iam/.env',
    content: `PORT=3003
DATABASE_URL=${pgBase}/sso_runtime
JWT_SECRET=${jwtSecret}
`,
  },
  {
    path: 'services/general/02-base-entity/.env',
    content: `BASE_ENTITY_DB_HOST=${host}
BASE_ENTITY_DB_PORT=${port}
BASE_ENTITY_DB_NAME=base_entity_runtime
BASE_ENTITY_DB_USER=${user}
BASE_ENTITY_DB_PASSWORD=${pass}
BASE_ENTITY_SERVICE_PORT=4001
JWT_SECRET=${jwtSecret}
INTERNAL_API_SECRET=${internalSecret}
INTERNSHIP_CURRENT_ACADEMIC_YEAR=1404
`,
  },
  {
    path: 'services/general/03-1-flow-admin/.env',
    content: `FLOW_ADMIN_PORT=4020
FLOW_ORCHESTRATOR_DB_HOST=${host}
FLOW_ORCHESTRATOR_DB_PORT=${port}
FLOW_ORCHESTRATOR_DB_NAME=flow_orchestrator
FLOW_ORCHESTRATOR_DB_USER=${user}
FLOW_ORCHESTRATOR_DB_PASSWORD=${pass}
JWT_SECRET=${jwtSecret}
`,
  },
  {
    path: 'services/general/03-2-flow-runtime/.env',
    content: `FLOW_RUNTIME_PORT=4021
FLOW_ORCHESTRATOR_DB_HOST=${host}
FLOW_ORCHESTRATOR_DB_PORT=${port}
FLOW_ORCHESTRATOR_DB_NAME=flow_orchestrator
FLOW_ORCHESTRATOR_DB_USER=${user}
FLOW_ORCHESTRATOR_DB_PASSWORD=${pass}
FLOW_RUNTIME_INTERNAL_SECRET=${flowSecret}
JWT_SECRET=${jwtSecret}
`,
  },
  {
    path: 'services/general/04-flow-monitor/.env',
    content: `FLOW_MONITOR_PORT=4022
FLOW_ORCHESTRATOR_DB_HOST=${host}
FLOW_ORCHESTRATOR_DB_PORT=${port}
FLOW_ORCHESTRATOR_DB_NAME=flow_orchestrator
FLOW_ORCHESTRATOR_DB_USER=${user}
FLOW_ORCHESTRATOR_DB_PASSWORD=${pass}
JWT_SECRET=${jwtSecret}
`,
  },
  {
    path: 'services/assessment/03-internship/.env',
    content: `INTERNSHIP_SERVICE_PORT=4012
INTERNSHIP_AUTO_CREATE_DATABASE=0
INTERNSHIP_DB_HOST=${host}
INTERNSHIP_DB_PORT=${port}
INTERNSHIP_DB_NAME=internship
INTERNSHIP_DB_USER=${user}
INTERNSHIP_DB_PASSWORD=${pass}
INTERNSHIP_ACADEMIC_YEAR=1404-1405
INTERNSHIP_CURRENT_ACADEMIC_YEAR=1404
INTERNSHIP_SIDA_CAPACITY_MODE=mock
FLOW_RUNTIME_URL=http://127.0.0.1:4021
FLOW_RUNTIME_INTERNAL_SECRET=${flowSecret}
BASE_ENTITY_URL=http://localhost:4001
BASE_ENTITY_INTERNAL_SECRET=${internalSecret}
INTERNSHIP_REDIS_URL=redis://${host}:${redisPort}
`,
  },
  {
    path: 'services/assessment/04-stays/.env',
    content: `STAYS_SERVICE_PORT=4013
STAYS_DATABASE_URL=${pgBase}/stays_assessment
STAYS_JWT_SECRET=${staysJwtSecret}
STAYS_UPLOAD_SECRET=${staysUploadSecret}
NODE_ENV=development
PAYMENT_MODE=demo
FLOW_ORCHESTRATOR_DATABASE_URL=${pgBase}/flow_orchestrator
FLOW_ORCHESTRATOR_WORKSPACE_KEY=ministry-of-education

# Zarinpal (empty merchant → demo fallback, same idea as Stripe)
ZARINPAL_MERCHANT_ID=
ZARINPAL_SANDBOX=true
ZARINPAL_CALLBACK_URL=http://localhost:4013/api/v1/stays/payments/zarinpal/callback

SMS_PROVIDER=kavenegar
SMS_API_KEY=
SMS_SENDER_LINE=
OTP_EXPIRY_SECONDS=120
OTP_MAX_ATTEMPTS=5

PAYOUT_MODE=manual
PAYOUT_MIN_AMOUNT=500000

SHABA_VERIFICATION_PROVIDER=
SHABA_VERIFICATION_API_KEY=

SMTP_HOST=
SMTP_PORT=587
SMTP_USER=
SMTP_PASSWORD=
SMTP_FROM=no-reply@stays.example
EMAIL_VERIFICATION_TOKEN_EXPIRY_HOURS=24
REQUIRE_EMAIL_VERIFIED_FOR_BOOKING=false
`,
  },
];

function backupIfExists(absPath) {
  if (!existsSync(absPath)) return;
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backup = `${absPath}.backup-${stamp}`;
  copyFileSync(absPath, backup);
  console.log(`  پشتیبان: ${backup}`);
}

console.log('▶ نوشتن .env سرویس‌ها برای sandbox…');
for (const t of targets) {
  const abs = join(REPO_ROOT, t.path);
  mkdirSync(join(abs, '..'), { recursive: true });
  backupIfExists(abs);
  writeFileSync(abs, t.content, 'utf8');
  console.log(`  ✓ ${t.path}`);
}
console.log('✓ apply-env تمام شد.');
