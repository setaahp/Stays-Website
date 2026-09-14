/**
 * Idempotent SQL migrations with a stays.schema_migrations journal.
 * Backfills journal rows on first boot when legacy DBs already have v1–v7 applied.
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type pg from 'pg';

const __dirname = dirname(fileURLToPath(import.meta.url));
const DB_DIR = join(__dirname, '../../database');

export type MigrationDef = {
  /** Primary key in stays.schema_migrations */
  name: string;
  file: string;
  detectAlreadyApplied: (client: pg.PoolClient) => Promise<boolean>;
};

async function tableExists(client: pg.PoolClient, table: string): Promise<boolean> {
  const r = await client.query(
    `SELECT 1 FROM information_schema.tables
     WHERE table_schema = 'stays' AND table_name = $1 LIMIT 1`,
    [table],
  );
  return (r.rowCount ?? 0) > 0;
}

async function columnExists(client: pg.PoolClient, table: string, column: string): Promise<boolean> {
  const r = await client.query(
    `SELECT 1 FROM information_schema.columns
     WHERE table_schema = 'stays' AND table_name = $1 AND column_name = $2 LIMIT 1`,
    [table, column],
  );
  return (r.rowCount ?? 0) > 0;
}

async function constraintExists(client: pg.PoolClient, table: string, constraint: string): Promise<boolean> {
  const r = await client.query(
    `SELECT 1 FROM pg_constraint c
     JOIN pg_namespace n ON n.oid = c.connamespace
     JOIN pg_class cl ON cl.oid = c.conrelid
     WHERE n.nspname = 'stays' AND cl.relname = $1 AND c.conname = $2 LIMIT 1`,
    [table, constraint],
  );
  return (r.rowCount ?? 0) > 0;
}

export const STAYS_MIGRATIONS: MigrationDef[] = [
  {
    name: 'schema',
    file: 'schema.sql',
    detectAlreadyApplied: (c) => tableExists(c, 'users'),
  },
  {
    name: 'reforms_v1',
    file: 'reforms_v1.sql',
    detectAlreadyApplied: (c) => tableExists(c, 'payments'),
  },
  {
    name: 'reforms_v2_iran',
    file: 'reforms_v2_iran.sql',
    detectAlreadyApplied: (c) => tableExists(c, 'wallets'),
  },
  {
    name: 'reforms_v3_auth_tokens',
    file: 'reforms_v3_auth_tokens.sql',
    detectAlreadyApplied: (c) => tableExists(c, 'auth_token_denylist'),
  },
  {
    name: 'reforms_v4_admin_privilege_review',
    file: 'reforms_v4_admin_privilege_review.sql',
    detectAlreadyApplied: (c) => tableExists(c, 'admin_privilege_review'),
  },
  {
    name: 'reforms_v5_listing_wizard_metadata',
    file: 'reforms_v5_listing_wizard_metadata.sql',
    detectAlreadyApplied: (c) => columnExists(c, 'listings', 'metadata'),
  },
  {
    name: 'reforms_v6_host_payout_shaba',
    file: 'reforms_v6_host_payout_shaba.sql',
    detectAlreadyApplied: (c) => constraintExists(c, 'users', 'users_shaba_number_format_chk'),
  },
  {
    name: 'reforms_v7_email_verification',
    file: 'reforms_v7_email_verification.sql',
    detectAlreadyApplied: (c) => tableExists(c, 'email_verification_tokens'),
  },
  {
    name: 'reforms_v8_email_otp',
    file: 'reforms_v8_email_otp.sql',
    detectAlreadyApplied: (c) => columnExists(c, 'otp_codes', 'email'),
  },
];

export async function ensureSchemaMigrationsTable(pool: pg.Pool): Promise<void> {
  await pool.query(`
    CREATE SCHEMA IF NOT EXISTS stays;
    CREATE TABLE IF NOT EXISTS stays.schema_migrations (
      name TEXT PRIMARY KEY,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);
}

async function isMigrationRecorded(pool: pg.Pool, name: string): Promise<boolean> {
  const r = await pool.query('SELECT 1 FROM stays.schema_migrations WHERE name = $1', [name]);
  return (r.rowCount ?? 0) > 0;
}

async function recordMigration(pool: pg.Pool, name: string): Promise<void> {
  await pool.query(
    'INSERT INTO stays.schema_migrations (name) VALUES ($1) ON CONFLICT (name) DO NOTHING',
    [name],
  );
}

/**
 * One-time backfill when journal is empty but legacy migrations already ran.
 */
async function backfillMigrationJournal(pool: pg.Pool): Promise<void> {
  const countRes = await pool.query<{ n: number }>(
    'SELECT COUNT(*)::int AS n FROM stays.schema_migrations',
  );
  if ((countRes.rows[0]?.n ?? 0) > 0) return;

  const client = await pool.connect();
  try {
    for (const migration of STAYS_MIGRATIONS) {
      const alreadyOnDisk = await migration.detectAlreadyApplied(client);
      if (!alreadyOnDisk) continue;
      await client.query(
        'INSERT INTO stays.schema_migrations (name) VALUES ($1) ON CONFLICT (name) DO NOTHING',
        [migration.name],
      );
      console.log(`[stays] migration journal backfill: recorded ${migration.name} (already on disk)`);
    }
  } finally {
    client.release();
  }
}

export async function runStaysMigrations(pool: pg.Pool): Promise<void> {
  await ensureSchemaMigrationsTable(pool);
  await backfillMigrationJournal(pool);

  for (const migration of STAYS_MIGRATIONS) {
    if (await isMigrationRecorded(pool, migration.name)) {
      console.log(`[stays] migration already applied: ${migration.name}`);
      continue;
    }

    const sql = readFileSync(join(DB_DIR, migration.file), 'utf8');
    console.log(`[stays] applying migration: ${migration.name}`);
    await pool.query(sql);
    await recordMigration(pool, migration.name);
    console.log(`[stays] migration applied: ${migration.name}`);
  }
}
