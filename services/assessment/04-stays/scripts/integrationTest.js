#!/usr/bin/env node
/**
 * Integration test: guest books → pending in DB → host approves → confirmed in DB.
 * Run: npm run test:integration  (API must be up on STAYS_SERVICE_PORT)
 */
import 'dotenv/config';
import pg from 'pg';

const BASE = `http://127.0.0.1:${process.env.STAYS_SERVICE_PORT || 4013}`;
const API = `${BASE}/api/v1/stays`;
const DEMO_PASSWORD = 'stays-demo1';

function fail(step, message) {
  console.error(`[integrationTest] FAIL at step ${step}: ${message}`);
  process.exit(1);
}

function ok(step, message) {
  console.log(`[integrationTest] OK step ${step}: ${message}`);
}

async function api(path, { method = 'GET', token, body } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${API}${path}`, {
    method,
    headers,
    body: body != null ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => ({}));
  return { status: res.status, json };
}

async function login(login) {
  const { status, json } = await api('/auth/login', {
    method: 'POST',
    body: { login, password: DEMO_PASSWORD },
  });
  if (status !== 200 || !json.token) {
    fail('login', `Could not log in as ${login} (HTTP ${status})`);
  }
  return json.token;
}

function addDays(isoDate, days) {
  const d = new Date(isoDate);
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

async function findBookableListing() {
  const { status, json } = await api('/listings?limit=50');
  if (status !== 200 || !json.data?.length) {
    fail('find-listing', 'No published listings returned from API');
  }
  const listing = json.data.find(
    (l) =>
      (l.offering_type ?? 'home') === 'home' &&
      !l.instant_book &&
      l.listing_status === 'published',
  );
  if (!listing) {
    fail('find-listing', 'No non-instant home listing found for pending flow test');
  }
  return listing;
}

async function hostTokenForListing(listingId, dbUrl) {
  const client = new pg.Client({ connectionString: dbUrl });
  await client.connect();
  const row = await client.query(
    `SELECT u.username, u.email FROM stays.listings l
     JOIN stays.users u ON u.id = l.host_id WHERE l.id = $1`,
    [listingId],
  );
  await client.end();
  const host = row.rows[0];
  if (!host) fail('host-login', `No host found for listing #${listingId}`);
  return login(host.username || host.email);
}

async function findFreeDates(client, listingId) {
  for (let offset = 120; offset <= 400; offset += 7) {
    const checkIn = addDays(new Date().toISOString().slice(0, 10), offset);
    const checkOut = addDays(checkIn, 3);
    const conflict = await client.query(
      `SELECT 1 FROM stays.bookings
       WHERE listing_id = $1 AND status = ANY($2::text[])
         AND check_in < $4::date AND check_out > $3::date
       LIMIT 1`,
      [listingId, ['pending', 'pending_approval', 'confirmed', 'paid', 'in_stay'], checkIn, checkOut],
    );
    const lock = await client.query(
      `SELECT 1 FROM stays.booking_locks
       WHERE listing_id = $1 AND expires_at > NOW()
         AND check_in < $3::date AND check_out > $2::date
       LIMIT 1`,
      [listingId, checkIn, checkOut],
    );
    if ((conflict.rowCount ?? 0) === 0 && (lock.rowCount ?? 0) === 0) {
      return { checkIn, checkOut };
    }
  }
  fail('dates', 'Could not find free date range for test listing');
}

async function testWorkflowRegistersFlowInstance(hostToken, orchestratorUrl) {
  if (!orchestratorUrl) {
    console.log('[integrationTest] SKIP workflow-sync: FLOW_ORCHESTRATOR_DATABASE_URL not set');
    return;
  }

  const start = await api('/workflows/start', {
    method: 'POST',
    token: hostToken,
    body: { type: 'home' },
  });
  if (start.status !== 201 || !start.json.data?.workflow_id) {
    fail('wf-start', start.json.error || `HTTP ${start.status}`);
  }
  const workflowId = start.json.data.workflow_id;

  const orch = new pg.Client({ connectionString: orchestratorUrl });
  await orch.connect();
  const row = await orch.query(
    `SELECT id, flow_key, status, current_node FROM flow_instances WHERE id = $1`,
    [workflowId],
  );
  await orch.end();

  if (!row.rows[0]) {
    fail('wf-instance', `No flow_instances row for workflow ${workflowId}`);
  }
  const inst = row.rows[0];
  if (inst.flow_key !== 'stays.host.become.v1') {
    fail('wf-instance', `Expected flow_key stays.host.become.v1, got ${inst.flow_key}`);
  }
  if (inst.status !== 'ACTIVE') {
    fail('wf-instance', `Expected ACTIVE, got ${inst.status}`);
  }
  ok('wf', `Workflow ${workflowId.slice(0, 8)}… registered as flow instance (${inst.current_node})`);
}

async function main() {
  const dbUrl = process.env.STAYS_DATABASE_URL;
  if (!dbUrl) fail('env', 'STAYS_DATABASE_URL is required');
  const orchestratorUrl = process.env.FLOW_ORCHESTRATOR_DATABASE_URL?.trim() || '';

  const health = await fetch(`${BASE}/health`);
  if (!health.ok) fail('health', 'Stays API is not running — start with npm run dev:stack');

  ok('0', 'API health check passed');

  const demoHostToken = await login('demo_host');
  await testWorkflowRegistersFlowInstance(demoHostToken, orchestratorUrl);

  const guestToken = await login('demo_guest');
  ok('1', 'Guest authenticated');

  const listing = await findBookableListing();
  const hostToken = await hostTokenForListing(listing.id, dbUrl);
  ok('1b', 'Host for listing authenticated');

  const client = new pg.Client({ connectionString: dbUrl });
  await client.connect();
  const { checkIn, checkOut } = await findFreeDates(client, listing.id);
  ok('2', `Using listing #${listing.id} (${listing.title}) ${checkIn} → ${checkOut}`);

  const bookRes = await api('/bookings', {
    method: 'POST',
    token: guestToken,
    body: {
      listing_id: listing.id,
      check_in: checkIn,
      check_out: checkOut,
      guests: 2,
      message_to_host: 'integration test',
    },
  });

  if (bookRes.status !== 201 || !bookRes.json.ok || !bookRes.json.data?.id) {
    fail('3-create', bookRes.json.error || `HTTP ${bookRes.status}`);
  }

  const bookingId = bookRes.json.data.id;
  if (bookRes.json.data.status !== 'pending_approval') {
    fail('3-create', `Expected API status pending_approval, got ${bookRes.json.data.status}`);
  }
  if (bookRes.json.data.host_response_status !== 'pending') {
    fail('3-create', `Expected host_response_status pending, got ${bookRes.json.data.host_response_status}`);
  }
  ok('3', `Booking #${bookingId} created with status pending_approval`);

  if (orchestratorUrl) {
    const orch = new pg.Client({ connectionString: orchestratorUrl });
    await orch.connect();
    const inst = await orch.query(
      `SELECT id, flow_key, status, current_node FROM flow_instances
       WHERE subject_type = 'stays.booking' AND subject_id = $1`,
      [String(bookingId)],
    );
    await orch.end();
    if (!inst.rows[0]) {
      fail('3b-instance', `No flow_instances row for booking ${bookingId}`);
    }
    if (inst.rows[0].flow_key !== 'stays.booking.lifecycle.v1') {
      fail('3b-instance', `Expected stays.booking.lifecycle.v1, got ${inst.rows[0].flow_key}`);
    }
    if (inst.rows[0].current_node !== 'host_review') {
      fail('3b-instance', `Expected host_review node, got ${inst.rows[0].current_node}`);
    }
    ok('3b', `Booking registered as flow instance (${inst.rows[0].current_node})`);
  }

  const pendingRow = await client.query(
    'SELECT status FROM stays.bookings WHERE id = $1',
    [bookingId],
  );
  if (!pendingRow.rows[0]) {
    await client.end();
    fail('4-db-pending', 'Database Update Failed — booking row missing');
  }
  if (pendingRow.rows[0].status !== 'pending_approval') {
    await client.end();
    fail('4-db-pending', `Expected DB status pending_approval, got ${pendingRow.rows[0].status}`);
  }
  ok('4', 'Database shows status pending_approval');

  const approveRes = await api(`/bookings/${bookingId}/approve`, {
    method: 'POST',
    token: hostToken,
    body: {},
  });

  if (approveRes.status !== 200 || !approveRes.json.ok || !approveRes.json.data) {
    await client.end();
    fail('5-approve', approveRes.json.error || 'Database Update Failed');
  }
  if (approveRes.json.data.status !== 'confirmed') {
    await client.end();
    fail('5-approve', `Expected API status confirmed, got ${approveRes.json.data.status}`);
  }
  ok('5', 'Host approve returned confirmed');

  if (orchestratorUrl) {
    const orch = new pg.Client({ connectionString: orchestratorUrl });
    await orch.connect();
    const inst = await orch.query(
      `SELECT current_node, status FROM flow_instances
       WHERE subject_type = 'stays.booking' AND subject_id = $1`,
      [String(bookingId)],
    );
    await orch.end();
    if (inst.rows[0]?.current_node !== 'host_confirm') {
      fail('5b-instance', `Expected host_confirm after approve, got ${inst.rows[0]?.current_node}`);
    }
    ok('5b', 'Booking flow advanced to host_confirm');
  }

  const confirmedRow = await client.query(
    'SELECT status FROM stays.bookings WHERE id = $1',
    [bookingId],
  );
  await client.end();

  if (!confirmedRow.rows[0]) {
    fail('6-db-confirmed', 'Database Update Failed — booking row missing after approve');
  }
  if (confirmedRow.rows[0].status !== 'confirmed') {
    fail('6-db-confirmed', `Expected DB status confirmed, got ${confirmedRow.rows[0].status}`);
  }
  ok('6', 'Database shows status confirmed');

  console.log('[integrationTest] All steps passed.');
}

main().catch((err) => {
  console.error('[integrationTest] FAIL:', err.message || err);
  process.exit(1);
});
