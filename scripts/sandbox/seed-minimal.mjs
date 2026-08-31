#!/usr/bin/env node
/**
 * seed حداقلی: IAM کارورزی + گردش‌کار، فلو، سازمان/شخص دمو، یک کاربر SSO چندنقشی
 */
import { createRequire } from 'node:module';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import {
  loadSandboxConfig,
  REPO_ROOT,
  runPsqlFile,
  pgUrl,
  waitForPostgres,
} from './lib.mjs';

const require = createRequire(join(REPO_ROOT, 'services/general/00-sso/package.json'));
const bcrypt = require('bcrypt');
const { Client } = require('pg');

const SQL_ORDER = [
  ['flow_orchestrator', 'databases/sandbox-fresh/01-flow-workspace.sql'],
  ['flow_orchestrator', 'databases/sandbox-fresh/02-flow-internship-workflow.sql'],
  ['flow_orchestrator', 'databases/sandbox-fresh/03-flow-stays-workflow.sql'],
  ['flow_orchestrator', 'databases/sandbox-fresh/04-flow-stays-tasks-rules.sql'],
  ['flow_orchestrator', 'databases/sandbox-fresh/05-flow-stays-enhancements.sql'],
  ['flow_orchestrator', 'databases/sandbox-fresh/06-flow-stays-coverage-gaps.sql'],
  ['flow_orchestrator', 'databases/sandbox-fresh/07-flow-stays-airbnb-parity.sql'],
  ['flow_orchestrator', 'databases/sandbox-fresh/08-flow-stays-airbnb-ux.sql'],
  ['flow_orchestrator', 'databases/sandbox-fresh/09-flow-stays-feature-complete.sql'],
  ['flow_orchestrator', 'databases/sandbox-fresh/10-flow-stays-calendar-engine.sql'],
  ['flow_orchestrator', 'databases/sandbox-fresh/11-flow-stays-cancel-notify.sql'],
  ['flow_orchestrator', 'databases/sandbox-fresh/12-flow-stays-booking-fsm.sql'],
  ['flow_orchestrator', 'databases/sandbox-fresh/13-flow-stays-booking-lifecycle-finish.sql'],
  ['flow_orchestrator', 'databases/sandbox-fresh/14-flow-stays-listing-manage.sql'],
  ['flow_orchestrator', 'databases/sandbox-fresh/15-flow-stays-listing-booking-rules.sql'],
  ['flow_orchestrator', 'databases/sandbox-fresh/16-flow-stays-trip-change.sql'],
  ['flow_orchestrator', 'databases/sandbox-fresh/17-flow-stays-listing-discounts.sql'],
  ['flow_orchestrator', 'databases/sandbox-fresh/18-flow-stays-inquiry.sql'],
  ['flow_orchestrator', 'databases/sandbox-fresh/19-flow-stays-verification.sql'],
  ['flow_orchestrator', 'databases/sandbox-fresh/20-flow-stays-reviews-complete.sql'],
  ['flow_orchestrator', 'databases/sandbox-fresh/21-flow-stays-instant-book-dates.sql'],
  ['flow_orchestrator', 'databases/sandbox-fresh/22-flow-stays-zarinpal-payment.sql'],
  ['flow_orchestrator', 'databases/sandbox-fresh/23-flow-stays-become-host-ui.sql'],
  ['flow_orchestrator', 'databases/sandbox-fresh/24-flow-stays-publish-rules-draft.sql'],
  ['stays_assessment', 'databases/sandbox-fresh/22-stays-zarinpal-registry.sql'],
  ['sso_runtime', 'databases/sandbox-fresh/04-sso-internship-iam-app.sql'],
  ['sso_runtime', 'databases/sandbox-fresh/10-sso-workflow-iam-api.sql'],
  ['sso_runtime', 'databases/sandbox-fresh/11-sso-iam-base-entity-api.sql'],
  ['sso_runtime', 'databases/sandbox-fresh/12-sso-iam-roles.sql'],
  ['sso_runtime', 'databases/sandbox-fresh/13-sso-iam-frontend-sections.sql'],
  ['sso_runtime', 'databases/sandbox-fresh/14-sso-iam-api-gateway.sql'],
  ['sso_runtime', 'databases/sandbox-fresh/15-sso-iam-ref-data.sql'],
  ['base_entity_runtime', 'databases/sandbox-fresh/07-base-entity-demo-organs.sql'],
  ['base_entity_runtime', 'databases/sandbox-fresh/08-base-entity-demo-persons.sql'],
  ['base_entity_runtime', 'databases/sandbox-fresh/09-base-entity-demo-upro.sql'],
];

/** کاربر قبلی seed (۴ حساب جدا) — پس از مهاجرت به یک کاربر حذف می‌شوند */
const LEGACY_DEMO_PERSON_IDS = [
  'demo:person:manager.0001',
  'demo:person:student.0001',
  'demo:person:hq.0001',
  'demo:person:region.0001',
];

/** یک کاربر با چند نقش UPRO — موبایل 09120000001 */
const DEMO_USER = {
  personsUcid: 'demo:person:super.0001',
  displayName: 'کاربر دمو (چندنقشی)',
  phone: '09120000001',
};

async function cleanupLegacySsoUsers(cfg) {
  const client = new Client({ connectionString: pgUrl(cfg, 'sso_runtime') });
  await client.connect();
  try {
    await client.query('DELETE FROM users WHERE persons_ucid = ANY($1::text[])', [LEGACY_DEMO_PERSON_IDS]);
  } finally {
    await client.end();
  }
}

async function seedSsoUser(cfg) {
  const password = cfg.SANDBOX_DEMO_PASSWORD || 'sandbox-dev';
  const hash = await bcrypt.hash(password, 10);
  const client = new Client({ connectionString: pgUrl(cfg, 'sso_runtime') });
  await client.connect();
  try {
    const existing = await client.query(
      'SELECT id FROM users WHERE persons_ucid = $1 LIMIT 1',
      [DEMO_USER.personsUcid],
    );
    if (existing.rows.length > 0) {
      await client.query(
        `UPDATE users SET password_hash = $2, display_name = $3, status = 1, updated_at = NOW()
         WHERE persons_ucid = $1`,
        [DEMO_USER.personsUcid, hash, DEMO_USER.displayName],
      );
      return;
    }
    await client.query(
      `INSERT INTO users (status, persons_ucid, password_hash, display_name, created_at, updated_at)
       VALUES (1, $1, $2, $3, NOW(), NOW())`,
      [DEMO_USER.personsUcid, hash, DEMO_USER.displayName],
    );
  } finally {
    await client.end();
  }
}

async function main() {
  const cfg = loadSandboxConfig();
  await waitForPostgres(cfg);

  for (const [db, rel] of SQL_ORDER) {
    const path = join(REPO_ROOT, rel);
    if (!existsSync(path)) {
      console.warn(`⚠ رد شد — ${rel}`);
      continue;
    }
    console.log(`▶ seed SQL ${db} ← ${rel}`);
    runPsqlFile(cfg, db, path);
  }

  console.log('▶ حذف کاربران دمو قدیمی (۴ حساب جدا)…');
  await cleanupLegacySsoUsers(cfg);

  console.log('▶ ایجاد/به‌روزرسانی کاربر SSO (bcrypt)…');
  await seedSsoUser(cfg);

  console.log('✓ seed-minimal تمام شد.');
  console.log('');
  console.log('ورود (یک حساب — چند نقش قابل سوئیچ در اپ):');
  console.log(`  • ${DEMO_USER.displayName}: ${DEMO_USER.phone} / ${cfg.SANDBOX_DEMO_PASSWORD || 'sandbox-dev'}`);
  console.log('');
  console.log('نقش‌های نمونه: workflow-admin، app-manager کارورزی، hq، region، admin مدرسه، student، …');
  console.log('');
  console.log('فرم «درخواست مجوز دوره کارآموزی»:');
  console.log('  • در سوییچر نقش، «مدیر هنرستان — هنرستان …» (roles.admin@…School) را انتخاب کنید.');
  console.log('  • سپس /internship/#/timing-permission-create — پایه/رشته از mock سیدا (کد مدرسه 12502310) بارگذاری می‌شود.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
