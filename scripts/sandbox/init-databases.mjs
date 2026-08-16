#!/usr/bin/env node
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import {
  loadSandboxConfig,
  REPO_ROOT,
  runPsqlFile,
  waitForPostgres,
  ensureDatabase,
} from './lib.mjs';

const DBS = [
  'sso_runtime',
  'base_entity_runtime',
  'flow_orchestrator',
  'internship',
  'stays_assessment',
];

const cfg = loadSandboxConfig();

const SCHEMA_FILES = [
  ['sso_runtime', 'databases/sso_runtime-schema.sql'],
  ['base_entity_runtime', 'databases/base_entity_runtime-schema.sql'],
  ['flow_orchestrator', 'databases/flow_orchestrator-schema.sql'],
  ['internship', 'databases/internship-schema.sql'],
  // منبع حقیقت اسکیمای Stays — همان فایل‌های سرویس (idempotent ALTERها)
  ['stays_assessment', 'services/assessment/04-stays/database/schema.sql'],
  ['stays_assessment', 'services/assessment/04-stays/database/reforms_v1.sql'],
  ['stays_assessment', 'services/assessment/04-stays/database/reforms_v2_iran.sql'],
];

async function main() {
  console.log('▶ انتظار برای PostgreSQL sandbox…');
  await waitForPostgres(cfg);

  console.log('▶ ایجاد دیتابیس‌ها (در صورت نبود)…');
  for (const db of DBS) {
    ensureDatabase(cfg, db);
  }

  for (const [db, rel] of SCHEMA_FILES) {
    const path = join(REPO_ROOT, rel);
    if (!existsSync(path)) {
      console.warn(`⚠ رد شد — فایل اسکیما وجود ندارد: ${rel}`);
      continue;
    }
    console.log(`▶ بارگذاری اسکیما ${db} ← ${rel}`);
    runPsqlFile(cfg, db, path);
  }

  console.log('✓ init-databases تمام شد.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
