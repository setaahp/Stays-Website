#!/usr/bin/env node
/**
 * Resets the Stays assessment database to a clean final-test state.
 * Driver: PostgreSQL (`pg`) — this project does not use MongoDB/Mongoose.
 *
 * Usage: node scripts/db-reset.js
 * Requires: STAYS_DATABASE_URL in .env (see .env.example)
 */
import 'dotenv/config';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import bcrypt from 'bcrypt';
import pg from 'pg';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');

const DEMO_PASSWORD = 'stays-demo';

const TEST_USERS = [
  {
    username: 'user_host_01',
    email: 'host@test.stays.sandbox',
    full_name: 'Test Host',
    is_host: true,
  },
  {
    username: 'user_guest_01',
    email: 'guest@test.stays.sandbox',
    full_name: 'Test Guest',
    is_host: false,
  },
];

const PHOTOS = [
  'https://upload.wikimedia.org/wikipedia/commons/thumb/0/0f/Tabiat-Bridge-by-DIBA-group.jpg/1280px-Tabiat-Bridge-by-DIBA-group.jpg',
  'https://upload.wikimedia.org/wikipedia/commons/thumb/8/87/2018-09-26_Iran%2C_Tehran%2C_Azadi_Tower_%281%29.jpg/1280px-2018-09-26_Iran%2C_Tehran%2C_Azadi_Tower_%281%29.jpg',
];

function getDatabaseUrl() {
  const url = process.env.STAYS_DATABASE_URL?.trim();
  if (!url) {
    throw new Error('STAYS_DATABASE_URL is required (copy from .env.example)');
  }
  return url;
}

async function ensureDatabase(pool) {
  const url = new URL(getDatabaseUrl());
  const dbName = url.pathname.replace(/^\//, '');
  const adminUrl = new URL(url.toString());
  adminUrl.pathname = '/postgres';

  const admin = new pg.Client({ connectionString: adminUrl.toString() });
  await admin.connect();
  try {
    const exists = await admin.query('SELECT 1 FROM pg_database WHERE datname = $1', [dbName]);
    if (exists.rowCount === 0) {
      await admin.query(`CREATE DATABASE ${dbName}`);
      console.log(`[db-reset] created database ${dbName}`);
    }
  } finally {
    await admin.end();
  }

  for (const file of ['database/schema.sql', 'database/reforms_v1.sql', 'database/reforms_v2_iran.sql']) {
    const sql = readFileSync(join(ROOT, file), 'utf8');
    await pool.query(sql);
    console.log(`[db-reset] applied ${file}`);
  }
}

async function cleanupOrchestratorFlows(staysPool) {
  const orchUrl = process.env.FLOW_ORCHESTRATOR_DATABASE_URL?.trim();
  if (!orchUrl) {
    console.log('[db-reset] FLOW_ORCHESTRATOR_DATABASE_URL not set — skipping flow orchestrator cleanup');
    return;
  }

  const ids = await staysPool.query(`SELECT flow_instance_id::text AS id FROM stays.flow_process_registry`);
  const instanceIds = ids.rows.map((r) => r.id);
  if (instanceIds.length === 0) {
    console.log('[db-reset] no flow_process_registry rows — orchestrator unchanged');
    return;
  }

  const orch = new pg.Pool({ connectionString: orchUrl, max: 3 });
  try {
    await orch.query(
      `DELETE FROM flow_instance_history WHERE instance_id = ANY($1::uuid[])`,
      [instanceIds],
    );
    await orch.query(`DELETE FROM state_history WHERE instance_id = ANY($1::uuid[])`, [instanceIds]);
    await orch.query(`DELETE FROM flow_instances WHERE id = ANY($1::uuid[])`, [instanceIds]);
    console.log(`[db-reset] removed ${instanceIds.length} flow instance(s) from orchestrator`);
  } finally {
    await orch.end();
  }
}

async function hardCleanup(pool) {
  await pool.query(`
    TRUNCATE TABLE
      stays.sms_log,
      stays.otp_codes,
      stays.referral_rewards,
      stays.wallet_transactions,
      stays.wallets,
      stays.cohosts,
      stays.gift_cards,
      stays.booking_locks,
      stays.notifications,
      stays.messages,
      stays.reviews,
      stays.guest_reviews,
      stays.refunds,
      stays.payments,
      stays.payouts,
      stays.bookings,
      stays.listing_sessions,
      stays.listing_calendar_days,
      stays.listing_members,
      stays.workflow_sessions,
      stays.flow_process_registry,
      stays.wishlist_collection_items,
      stays.wishlist_collections,
      stays.listings,
      stays.users
    RESTART IDENTITY CASCADE
  `);
  console.log('[db-reset] truncated bookings, workflows, notifications, listings, users');
}

async function seedTestUsers(pool) {
  const hash = await bcrypt.hash(DEMO_PASSWORD, 10);
  const ids = new Map();

  for (const u of TEST_USERS) {
    const row = await pool.query(
      `INSERT INTO stays.users (email, password_hash, full_name, username, is_host, email_verified, phone_verified, identity_verified)
       VALUES ($1, $2, $3, $4, $5, true, true, $5)
       RETURNING id`,
      [u.email, hash, u.full_name, u.username, u.is_host],
    );
    ids.set(u.username, row.rows[0].id);
    console.log(`[db-reset] user ${u.username} (id ${row.rows[0].id})`);
  }

  return ids;
}

async function seedListings(pool, hostId) {
  const home = await pool.query(
    `INSERT INTO stays.listings (
      host_id, title, description, property_type, room_type, city, country, address,
      latitude, longitude, price_per_night, cleaning_fee, max_guests, bedrooms, beds, baths,
      amenities, photos, listing_status, is_active, instant_book, cancellation_policy, offering_type
    ) VALUES (
      $1, $2, $3, 'apartment', 'entire_place', 'Tehran', 'Iran', 'Vanak, Tehran',
      35.7575, 51.41, 95, 15, 4, 2, 2, 1,
      $4::jsonb, $5::jsonb, 'published', true, false, 'moderate', 'home'
    ) RETURNING id`,
    [
      hostId,
      'Test Home — Tehran',
      'Sandbox home listing for final tests. Requires host approval before payment.',
      JSON.stringify(['wifi', 'kitchen', 'washer']),
      JSON.stringify(PHOTOS),
    ],
  );

  const experience = await pool.query(
    `INSERT INTO stays.listings (
      host_id, title, description, property_type, room_type, city, country, address,
      price_per_night, max_guests, amenities, photos,
      listing_status, is_active, instant_book, offering_type, pricing_model, duration_minutes,
      offering_profile
    ) VALUES (
      $1, $2, $3, 'experience', 'entire_place', 'Tehran', 'Iran', 'Darband trail',
      40, 10, '[]'::jsonb, $4::jsonb,
      'published', true, true, 'experience', 'per_person', 180,
      $5::jsonb
    ) RETURNING id`,
    [
      hostId,
      'Test Experience — Mountain hike',
      'Sandbox experience for final tests.',
      JSON.stringify(PHOTOS),
      JSON.stringify({
        category: 'outdoor',
        activity_preset: 'mountain_hike',
        activity_custom: '',
        extra_notes: 'Test session only.',
      }),
    ],
  );

  const service = await pool.query(
    `INSERT INTO stays.listings (
      host_id, title, description, property_type, room_type, city, country, address,
      price_per_night, max_guests, amenities, photos,
      listing_status, is_active, instant_book, offering_type, pricing_model,
      service_area, service_types, offering_profile
    ) VALUES (
      $1, $2, $3, 'service', 'entire_place', 'Tehran', 'Iran', 'Tehran service hub',
      85, 6, '[]'::jsonb, $4::jsonb,
      'published', true, false, 'service', 'flat_session',
      $5::jsonb, $6::jsonb, $7::jsonb
    ) RETURNING id`,
    [
      hostId,
      'Test Service — Home cleaning',
      'Sandbox on-demand service for final tests.',
      JSON.stringify([PHOTOS[0]]),
      JSON.stringify({ type: 'cities', cities: ['Tehran', 'tehran'] }),
      JSON.stringify([{ id: 'standard', label: 'Standard clean', price: 85 }]),
      JSON.stringify({
        category: 'cleaning',
        activity_preset: '2br_clean',
        activity_custom: '',
        extra_notes: 'Supplies included.',
      }),
    ],
  );

  const expId = experience.rows[0].id;
  const svcId = service.rows[0].id;
  const now = new Date();

  const expStart = new Date(now);
  expStart.setDate(expStart.getDate() + 3);
  expStart.setHours(10, 0, 0, 0);
  const expEnd = new Date(expStart);
  expEnd.setHours(expStart.getHours() + 3);

  const svcStart = new Date(now);
  svcStart.setDate(svcStart.getDate() + 2);
  svcStart.setHours(9, 0, 0, 0);
  const svcEnd = new Date(svcStart);
  svcEnd.setHours(svcStart.getHours() + 2);

  await pool.query(
    `INSERT INTO stays.listing_sessions (listing_id, starts_at, ends_at, capacity, label)
     VALUES ($1, $2, $3, 8, 'Morning hike')`,
    [expId, expStart.toISOString(), expEnd.toISOString()],
  );
  await pool.query(
    `INSERT INTO stays.listing_sessions (listing_id, starts_at, ends_at, capacity, label)
     VALUES ($1, $2, $3, 1, '9:00 AM slot')`,
    [svcId, svcStart.toISOString(), svcEnd.toISOString()],
  );

  console.log(`[db-reset] listings: home #${home.rows[0].id}, experience #${expId}, service #${svcId}`);
}

async function assertClean(pool) {
  const counts = await pool.query(`
    SELECT
      (SELECT COUNT(*)::int FROM stays.users) AS users,
      (SELECT COUNT(*)::int FROM stays.listings) AS listings,
      (SELECT COUNT(*)::int FROM stays.bookings) AS bookings,
      (SELECT COUNT(*)::int FROM stays.notifications) AS notifications,
      (SELECT COUNT(*)::int FROM stays.workflow_sessions) AS workflows
  `);
  const c = counts.rows[0];
  if (c.bookings !== 0 || c.notifications !== 0 || c.workflows !== 0) {
    throw new Error(`Expected empty transactional data, got: ${JSON.stringify(c)}`);
  }
  if (c.users !== 2 || c.listings !== 3) {
    throw new Error(`Expected 2 users and 3 listings, got: ${JSON.stringify(c)}`);
  }
}

async function main() {
  const pool = new pg.Pool({ connectionString: getDatabaseUrl() });
  try {
    console.log('[db-reset] preparing database…');
    await ensureDatabase(pool);
    await cleanupOrchestratorFlows(pool);
    await hardCleanup(pool);
    const ids = await seedTestUsers(pool);
    const hostId = ids.get('user_host_01');
    if (!hostId) throw new Error('host user missing after seed');
    await seedListings(pool, hostId);
    await assertClean(pool);

    console.log('');
    console.log('[db-reset] done — clean final-test state');
    console.log('  Host:  user_host_01  /  host@test.stays.sandbox');
    console.log('  Guest: user_guest_01 /  guest@test.stays.sandbox');
    console.log(`  Password: ${DEMO_PASSWORD}`);
    console.log('  Bookings: 0 | Notifications: 0 | Workflows: 0');
  } catch (err) {
    console.error('[db-reset] failed:', err instanceof Error ? err.message : err);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

main();
