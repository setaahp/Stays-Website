#!/usr/bin/env node
/**
 * Verifies: POST /workflows/start → row in flow_orchestrator.flow_instances
 * Run: npm run test:workflow-sync  (API + FLOW_ORCHESTRATOR_DATABASE_URL required)
 */
import 'dotenv/config';
import pg from 'pg';

const BASE = `http://127.0.0.1:${process.env.STAYS_SERVICE_PORT || 4013}`;
const API = `${BASE}/api/v1/stays`;
const DEMO_PASSWORD = 'stays-demo1';
const FLOW_KEY = 'stays.host.become.v1';
const ORCH_URL = process.env.FLOW_ORCHESTRATOR_DATABASE_URL?.trim();

function fail(message) {
  console.error(`[workflowSyncTest] FAIL: ${message}`);
  process.exit(1);
}

function ok(message) {
  console.log(`[workflowSyncTest] OK: ${message}`);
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

async function main() {
  if (!ORCH_URL) {
    fail('FLOW_ORCHESTRATOR_DATABASE_URL is not set');
  }

  const health = await fetch(`${BASE}/health`).catch(() => null);
  if (!health?.ok) fail(`Stays API not reachable at ${BASE}/health`);

  const loginRes = await api('/auth/login', {
    method: 'POST',
    body: { login: 'demo_host', password: DEMO_PASSWORD },
  });
  if (loginRes.status !== 200 || !loginRes.json.token) {
    fail(`demo_host login failed (HTTP ${loginRes.status})`);
  }
  const token = loginRes.json.token;

  const started = await api('/workflows/start', {
    method: 'POST',
    token,
    body: { type: 'home' },
  });
  if (started.status !== 201 || !started.json.data?.workflow_id) {
    fail(`workflows/start failed (HTTP ${started.status}): ${started.json.error || 'no workflow_id'}`);
  }

  const workflowId = started.json.data.workflow_id;
  ok(`workflow started: ${workflowId}`);

  const orch = new pg.Client({ connectionString: ORCH_URL });
  await orch.connect();
  try {
    const row = await orch.query(
      `SELECT id, flow_key, status, current_node, subject_type
       FROM flow_instances WHERE id = $1`,
      [workflowId],
    );
    if (row.rowCount !== 1) {
      fail(`flow_instances row missing for workflow ${workflowId}`);
    }
    const inst = row.rows[0];
    if (inst.flow_key !== FLOW_KEY) {
      fail(`flow_key mismatch: ${inst.flow_key} (expected ${FLOW_KEY})`);
    }
    if (inst.status !== 'ACTIVE') {
      fail(`status mismatch: ${inst.status} (expected ACTIVE)`);
    }
    if (inst.current_node !== 'pick_offering') {
      fail(`current_node mismatch: ${inst.current_node} (expected pick_offering)`);
    }
    ok(`flow_instances registered — ${FLOW_KEY} @ ${inst.current_node} (${inst.status})`);
  } finally {
    await orch.end();
  }

  console.log('[workflowSyncTest] All checks passed.');
}

main().catch((e) => fail(e instanceof Error ? e.message : String(e)));
