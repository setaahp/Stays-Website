import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { pool } from '../db.js';
import type { FlowDef } from './flowCatalog.js';

export type ProcessSyncEvent = {
  action: string;
  fromNode?: string | null;
  toNode?: string | null;
  actorUserId?: number;
  actorRole?: string;
};

export type ProcessInstanceInput = {
  flow: FlowDef;
  subjectType: string;
  subjectId: string;
  currentNode: string;
  instanceStatus: 'ACTIVE' | 'COMPLETED' | 'CANCELLED';
  runtimeContext?: Record<string, unknown>;
  formData?: Record<string, unknown>;
  createdBy?: string;
  /** When set (e.g. host workflow_id), use this UUID for flow_instances.id */
  explicitInstanceId?: string;
  event: ProcessSyncEvent;
  /** If true, failure throws (workflow start). Otherwise logs warning. */
  required?: boolean;
};

let orchestratorPool: pg.Pool | null = null;
let workspaceIdCache: string | null = null;

function getOrchestratorPool(): pg.Pool | null {
  const url = process.env.FLOW_ORCHESTRATOR_DATABASE_URL?.trim();
  if (!url) return null;
  orchestratorPool ??= new pg.Pool({ connectionString: url, max: 5 });
  return orchestratorPool;
}

export function isProcessSyncEnabled(): boolean {
  return Boolean(process.env.FLOW_ORCHESTRATOR_DATABASE_URL?.trim());
}

async function resolveWorkspaceId(client: pg.PoolClient): Promise<string | null> {
  if (workspaceIdCache) return workspaceIdCache;
  const fromEnv = process.env.FLOW_ORCHESTRATOR_WORKSPACE_ID?.trim();
  if (fromEnv) {
    workspaceIdCache = fromEnv;
    return fromEnv;
  }
  const key = process.env.FLOW_ORCHESTRATOR_WORKSPACE_KEY?.trim() || 'ministry-of-education';
  const row = await client.query<{ id: string }>(
    'SELECT id FROM workspaces WHERE key = $1 LIMIT 1',
    [key],
  );
  workspaceIdCache = row.rows[0]?.id ?? null;
  return workspaceIdCache;
}

async function resolveInstanceId(
  flow: FlowDef,
  subjectType: string,
  subjectId: string,
  explicitInstanceId?: string,
): Promise<string> {
  if (explicitInstanceId) {
    await pool.query(
      `INSERT INTO stays.flow_process_registry (flow_instance_id, flow_key, flow_version, subject_type, subject_id)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (flow_key, subject_type, subject_id) DO UPDATE SET
         flow_instance_id = EXCLUDED.flow_instance_id,
         flow_version = EXCLUDED.flow_version,
         updated_at = NOW()`,
      [explicitInstanceId, flow.key, flow.version, subjectType, subjectId],
    );
    return explicitInstanceId;
  }

  const existing = await pool.query<{ flow_instance_id: string }>(
    `SELECT flow_instance_id FROM stays.flow_process_registry
     WHERE flow_key = $1 AND subject_type = $2 AND subject_id = $3`,
    [flow.key, subjectType, subjectId],
  );
  if (existing.rows[0]) return existing.rows[0].flow_instance_id;

  const instanceId = randomUUID();
  await pool.query(
    `INSERT INTO stays.flow_process_registry (flow_instance_id, flow_key, flow_version, subject_type, subject_id)
     VALUES ($1, $2, $3, $4, $5)`,
    [instanceId, flow.key, flow.version, subjectType, subjectId],
  );
  return instanceId;
}

function mapInstanceStatus(status: 'ACTIVE' | 'COMPLETED' | 'CANCELLED'): string {
  if (status === 'COMPLETED') return 'COMPLETED';
  if (status === 'CANCELLED') return 'CANCELLED';
  return 'ACTIVE';
}

export async function syncProcessInstance(input: ProcessInstanceInput): Promise<boolean> {
  const orch = getOrchestratorPool();
  if (!orch) return false;

  const client = await orch.connect();
  try {
    const workspaceId = await resolveWorkspaceId(client);
    if (!workspaceId) {
      console.warn('[stays] process sync skipped: workspace not found');
      return false;
    }

    const instanceId = await resolveInstanceId(
      input.flow,
      input.subjectType,
      input.subjectId,
      input.explicitInstanceId,
    );

    const runtimeContext = {
      source: 'stays-service',
      flowKey: input.flow.key,
      subjectType: input.subjectType,
      subjectId: input.subjectId,
      ...input.runtimeContext,
    };

    await client.query(
      `INSERT INTO flow_instances (
         id, flow_key, flow_version, subject_type, subject_id,
         current_node, status, runtime_context, form_data, workspace_id,
         created_by, created_at, updated_at
       ) VALUES (
         $1, $2, $3, $4, $5,
         $6, $7, $8::jsonb, $9::jsonb, $10,
         $11, COALESCE((SELECT created_at FROM flow_instances WHERE id = $1), NOW()), NOW()
       )
       ON CONFLICT (id) DO UPDATE SET
         flow_key = EXCLUDED.flow_key,
         flow_version = EXCLUDED.flow_version,
         subject_type = EXCLUDED.subject_type,
         subject_id = EXCLUDED.subject_id,
         current_node = EXCLUDED.current_node,
         status = EXCLUDED.status,
         runtime_context = EXCLUDED.runtime_context,
         form_data = EXCLUDED.form_data,
         workspace_id = EXCLUDED.workspace_id,
         updated_at = NOW()`,
      [
        instanceId,
        input.flow.key,
        input.flow.version,
        input.subjectType,
        input.subjectId,
        input.currentNode,
        mapInstanceStatus(input.instanceStatus),
        JSON.stringify(runtimeContext),
        JSON.stringify(input.formData ?? {}),
        workspaceId,
        input.createdBy ?? (input.event.actorUserId != null ? String(input.event.actorUserId) : null),
      ],
    );

    const toNode = input.event.toNode ?? input.currentNode;
    const writeHistory = Boolean(
      input.event.action && toNode && input.event.action !== 'FORM_SYNC',
    );
    if (writeHistory) {
      const meta = JSON.stringify({
        subjectType: input.subjectType,
        subjectId: input.subjectId,
        flowKey: input.flow.key,
      });
      await client.query(
        `INSERT INTO flow_instance_history (
           instance_id, from_node, to_node, action, actor_id, actor_role, data
         ) VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb)`,
        [
          instanceId,
          input.event.fromNode ?? null,
          toNode,
          input.event.action,
          input.event.actorUserId != null ? String(input.event.actorUserId) : null,
          input.event.actorRole ?? 'SYSTEM',
          meta,
        ],
      );
      await client.query(
        `INSERT INTO state_history (
           instance_id, from_node, to_node, action, actor_user_id, actor_role, meta
         ) VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb)`,
        [
          instanceId,
          input.event.fromNode ?? null,
          toNode,
          input.event.action,
          input.event.actorUserId != null ? String(input.event.actorUserId) : null,
          input.event.actorRole ?? 'SYSTEM',
          meta,
        ],
      );
    }

    return true;
  } finally {
    client.release();
  }
}

export async function registerProcessInstance(input: ProcessInstanceInput): Promise<void> {
  if (!isProcessSyncEnabled()) {
    console.warn('[stays] FLOW_ORCHESTRATOR_DATABASE_URL not set — process will NOT appear in monitor');
    return;
  }
  const ok = await syncProcessInstance({ ...input, required: true });
  if (!ok) {
    throw new Error(
      `Failed to register process instance (${input.flow.key} / ${input.subjectType}:${input.subjectId})`,
    );
  }
}

export function notifyProcessInstance(input: ProcessInstanceInput): void {
  void syncProcessInstance(input).catch((err) => {
    console.warn(
      '[stays] process sync failed:',
      err instanceof Error ? err.message : err,
      input.flow.key,
      input.subjectType,
      input.subjectId,
    );
  });
}
