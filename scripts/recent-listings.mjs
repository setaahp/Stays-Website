#!/usr/bin/env node
/**
 * Soft-launch helper: list recently published Stays listings (CLI only).
 *
 * Why not GET /listings?
 * Public search returns published+active listings for guests, but has no
 * "published in last N hours + host + detail URL" admin filter.
 *
 * Usage (repo root):
 *   node scripts/recent-listings.mjs
 *   node scripts/recent-listings.mjs --hours=48
 *   HOURS=12 node scripts/recent-listings.mjs
 *
 * Env:
 *   STAYS_DATABASE_URL  (default sandbox)
 *   STAYS_FRONTEND_ORIGIN  (default http://localhost:3024)
 */
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = join(__dirname, '..');
const require = createRequire(join(REPO_ROOT, 'services/assessment/04-stays/package.json'));
const { Client } = require('pg');

function argHours() {
  const fromEnv = process.env.HOURS;
  const flag = process.argv.find((a) => a.startsWith('--hours='));
  const raw = flag ? flag.slice('--hours='.length) : fromEnv;
  const n = Number(raw ?? 24);
  return Number.isFinite(n) && n > 0 ? n : 24;
}

const hours = argHours();
const dbUrl =
  process.env.STAYS_DATABASE_URL ||
  'postgresql://postgres:sandbox-dev@127.0.0.1:5433/stays_assessment';
const origin = (process.env.STAYS_FRONTEND_ORIGIN || 'http://localhost:3024').replace(/\/$/, '');

const client = new Client({ connectionString: dbUrl });
await client.connect();

try {
  // Publish bumps updated_at; there is no published_at column.
  const { rows } = await client.query(
    `SELECT
       l.id,
       l.title,
       l.offering_type,
       l.city,
       u.full_name AS host_name,
       u.username AS host_username,
       l.created_at,
       l.updated_at
     FROM stays.listings l
     JOIN stays.users u ON u.id = l.host_id
     WHERE l.listing_status = 'published'
       AND l.is_active = true
       AND l.updated_at >= NOW() - make_interval(hours => $1::int)
     ORDER BY l.updated_at DESC`,
    [hours],
  );

  console.log(`Published listings touched in the last ${hours}h — ${rows.length} row(s)`);
  console.log(`DB: ${dbUrl.replace(/:[^:@/]+@/, ':***@')}`);
  console.log('');

  if (!rows.length) {
    console.log('(none)');
    process.exit(0);
  }

  for (const r of rows) {
    const url = `${origin}/listing/${r.id}`;
    const updated = new Date(r.updated_at).toISOString();
    const created = new Date(r.created_at).toISOString();
    const host = r.host_username || r.host_name || '?';
    console.log(`#${r.id}  [${r.offering_type}]  ${r.title}`);
    console.log(`      city=${r.city || '—'}  host=${host}  updated=${updated}  created=${created}`);
    console.log(`      ${url}`);
    console.log('');
  }
} finally {
  await client.end();
}
