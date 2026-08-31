import { randomUUID } from 'node:crypto';
import { pool } from '../db.js';
import { mergedFormFromSessionData, syncListingDraft } from './workflowDraftSync.js';
import {
  isStepAllowedForType,
  nextStep,
  normalizeWorkflowStep,
  prevStep,
  stepIndex,
  stepSuccessMessage,
  stepsForType,
  type WorkflowStep,
  type WorkflowType,
} from './workflowSteps.js';
import {
  buildProgressView,
  markStepCompleted,
  type WorkflowProgressView,
  type WorkflowInstanceSummary,
} from './workflowProgress.js';
import {
  validateStepData,
  WorkflowValidationError,
  type WizardFormData,
} from './workflowValidation.js';
import { assertListingPublishReady, PublishGateError } from './publishGates.js';
import {
  awaitFlowMonitorSync,
  mapWorkflowStepToFlowNode,
  notifyFlowMonitor,
  registerFlowInstance,
  syncWorkflowToFlowMonitor,
} from './flowOrchestratorSync.js';
import { onListingPublished } from './processHooks.js';
import { ensureOwnerMembership } from './listingAuth.js';

export type WorkflowSessionRow = {
  workflow_id: string;
  user_id: number;
  type: WorkflowType;
  current_step: WorkflowStep;
  status: 'draft' | 'completed';
  data: Record<string, unknown>;
  listing_id: number | null;
  created_at: string;
  updated_at: string;
};

export type ProcessStepResult = {
  workflow_id: string;
  type: WorkflowType;
  status: 'draft' | 'completed';
  completed_step: WorkflowStep;
  next_step: WorkflowStep | null;
  current_step: WorkflowStep;
  message: string;
  data: Record<string, unknown>;
  listing_id: number | null;
  steps: WorkflowStep[];
  switched_workflow?: boolean;
  archived_workflow_id?: string;
};

function parseType(value: unknown): WorkflowType {
  if (value === 'experience' || value === 'service' || value === 'home') return value;
  return 'home';
}

function hasWorkflowProgress(data: Record<string, unknown>, currentStep: WorkflowStep): boolean {
  const keys = Object.keys(data).filter((k) => !k.startsWith('_'));
  if (keys.length === 0) return false;
  if (keys.length === 1 && keys[0] === 'offering' && currentStep === 'offering') return false;
  return true;
}

async function insertSession(
  client: import('pg').PoolClient,
  userId: number,
  type: WorkflowType,
  currentStep: WorkflowStep,
  data: Record<string, unknown>,
  listingId: number | null,
): Promise<WorkflowSessionRow> {
  const workflowId = randomUUID();
  const row = await client.query<WorkflowSessionRow>(
    `INSERT INTO stays.workflow_sessions (workflow_id, user_id, type, current_step, status, data, listing_id)
     VALUES ($1, $2, $3, $4, 'draft', $5::jsonb, $6)
     RETURNING workflow_id, user_id, type, current_step, status, data, listing_id, created_at, updated_at`,
    [workflowId, userId, type, currentStep, JSON.stringify(data), listingId],
  );
  return row.rows[0]!;
}

export async function startWorkflow(
  userId: number,
  type: WorkflowType = 'home',
): Promise<WorkflowSessionRow> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const firstStep = stepsForType(type)[0] ?? 'place';
    const session = await insertSession(client, userId, type, firstStep, {}, null);
    await client.query('COMMIT');
    await registerFlowInstance(session, userId);
    return session;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

export async function getWorkflow(
  workflowId: string,
  userId: number,
): Promise<WorkflowSessionRow | null> {
  const row = await pool.query<WorkflowSessionRow>(
    `SELECT workflow_id, user_id, type, current_step, status, data, listing_id, created_at, updated_at
     FROM stays.workflow_sessions WHERE workflow_id = $1 AND user_id = $2`,
    [workflowId, userId],
  );
  return row.rows[0] ?? null;
}

/**
 * Resume an open workflow for a draft listing, or create a new session attached to that draft.
 * Prevents orphaning drafts when Save & Exit cleared localStorage and the dashboard links with ?draftId=.
 */
export async function resumeWorkflowForListing(
  userId: number,
  listingId: number,
): Promise<WorkflowSessionRow> {
  const listing = await pool.query<{
    id: number;
    host_id: number;
    listing_status: string;
    offering_type: string | null;
  }>(
    `SELECT id, host_id, listing_status, offering_type FROM stays.listings WHERE id = $1`,
    [listingId],
  );
  const row = listing.rows[0];
  if (!row) throw new WorkflowValidationError('Draft listing not found', 'INVALID_STEP');
  if (Number(row.host_id) !== userId) {
    throw new WorkflowValidationError('Forbidden', 'INVALID_STEP');
  }
  const status = String(row.listing_status ?? '');
  if (status === 'deleted' || status === 'published') {
    throw new WorkflowValidationError('Listing is not an editable draft', 'INVALID_STEP');
  }

  const existing = await pool.query<WorkflowSessionRow>(
    `SELECT workflow_id, user_id, type, current_step, status, data, listing_id, created_at, updated_at
     FROM stays.workflow_sessions
     WHERE user_id = $1 AND listing_id = $2 AND status <> 'completed'
     ORDER BY updated_at DESC
     LIMIT 1`,
    [userId, listingId],
  );
  if (existing.rows[0]) return existing.rows[0];

  const type: WorkflowType =
    row.offering_type === 'experience' || row.offering_type === 'service'
      ? row.offering_type
      : 'home';

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const session = await insertSession(client, userId, type, stepsForType(type)[0] ?? 'place', {}, listingId);
    await client.query('COMMIT');
    await registerFlowInstance(session, userId);
    return session;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

export async function processNextStep(
  workflowId: string,
  userId: number,
  step: WorkflowStep,
  stepData: WizardFormData,
): Promise<ProcessStepResult> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const loaded = await client.query<WorkflowSessionRow>(
      `SELECT workflow_id, user_id, type, current_step, status, data, listing_id, created_at, updated_at
       FROM stays.workflow_sessions WHERE workflow_id = $1 AND user_id = $2 FOR UPDATE`,
      [workflowId, userId],
    );
    const session = loaded.rows[0];
    if (!session) {
      throw new WorkflowValidationError('Workflow not found', 'INVALID_STEP');
    }
    if (session.status === 'completed') {
      throw new WorkflowValidationError('Workflow already completed', 'INVALID_STEP');
    }

    const currentNormalized = normalizeWorkflowStep(session.current_step, session.type);
    const stepNormalized = normalizeWorkflowStep(step, session.type);

    if (stepNormalized !== currentNormalized) {
      throw new WorkflowValidationError(
        `Cannot skip to step "${step}". Complete "${currentNormalized}" first.`,
        'WRONG_STEP',
        currentNormalized,
      );
    }

    if (!isStepAllowedForType(session.type, stepNormalized)) {
      throw new WorkflowValidationError(
        `Step "${step}" is not part of the ${session.type} workflow`,
        'INVALID_STEP',
        currentNormalized,
      );
    }

    let activeId = workflowId;
    let activeType = session.type;
    let activeData = { ...(session.data as Record<string, unknown>) };
    let activeListingId = session.listing_id;
    let switched = false;
    let archivedId: string | undefined;

    if (step === 'offering') {
      const newType = parseType(stepData.offering_type);
      if (newType !== session.type) {
        const progress = hasWorkflowProgress(activeData, session.current_step);
        if (progress || stepIndex(session.type, session.current_step) > 0) {
          await client.query(
            `UPDATE stays.workflow_sessions SET status = 'draft', data = $2::jsonb, updated_at = NOW()
             WHERE workflow_id = $1`,
            [workflowId, JSON.stringify(activeData)],
          );
          const fresh = await insertSession(
            client,
            userId,
            newType,
            stepsForType(newType)[0] ?? 'place',
            {},
            null,
          );
          activeId = fresh.workflow_id;
          activeType = newType;
          activeData = {};
          activeListingId = null;
          switched = true;
          archivedId = workflowId;
        } else {
          activeType = newType;
        }
      }
      stepData = { ...stepData, offering_type: activeType };
    }

    validateStepData(stepNormalized, activeType, stepData);

    activeData[stepNormalized] = stepData;
    activeData = markStepCompleted(activeData, activeType, stepNormalized);
    const following = nextStep(activeType, stepNormalized);

    const listingId = await syncListingDraft(
      client,
      userId,
      activeType,
      activeData,
      activeListingId,
    );

    await client.query(
      `UPDATE stays.workflow_sessions SET
         type = $2, current_step = $3, data = $4::jsonb, listing_id = $5, updated_at = NOW()
       WHERE workflow_id = $1`,
      [activeId, activeType, following ?? stepNormalized, JSON.stringify(activeData), listingId],
    );

    await client.query('COMMIT');

    const synced = await getWorkflow(activeId, userId);
    if (synced) {
      if (switched) {
        await registerFlowInstance(synced, userId);
      }
      const fromNode = mapWorkflowStepToFlowNode(activeType, stepNormalized, 'draft');
      const toNode = mapWorkflowStepToFlowNode(activeType, following ?? stepNormalized, 'draft');
      await awaitFlowMonitorSync(synced, {
        action: 'STEP_COMPLETED',
        fromNode,
        toNode,
        actorUserId: userId,
        actorRole: 'HOST',
      });
      if (archivedId) {
        const archived = await getWorkflow(archivedId, userId);
        if (archived) {
          await awaitFlowMonitorSync(archived, {
            action: 'WORKFLOW_SUPERSEDED',
            fromNode: mapWorkflowStepToFlowNode(archived.type, archived.current_step, 'draft'),
            toNode: 'pick_offering',
            actorUserId: userId,
            actorRole: 'HOST',
          }).catch(() => undefined);
        }
      }
    }

    return {
      workflow_id: activeId,
      type: activeType,
      status: 'draft',
      completed_step: stepNormalized,
      next_step: following,
      current_step: following ?? stepNormalized,
      message: stepSuccessMessage(stepNormalized, following),
      data: activeData,
      listing_id: listingId,
      steps: stepsForType(activeType),
      switched_workflow: switched,
      archived_workflow_id: archivedId,
    };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

export async function processBackStep(
  workflowId: string,
  userId: number,
): Promise<{ current_step: WorkflowStep; workflow_id: string; type: WorkflowType }> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const loaded = await client.query<WorkflowSessionRow>(
      `SELECT workflow_id, user_id, type, current_step, status
       FROM stays.workflow_sessions WHERE workflow_id = $1 AND user_id = $2 FOR UPDATE`,
      [workflowId, userId],
    );
    const session = loaded.rows[0];
    if (!session) throw new WorkflowValidationError('Workflow not found', 'INVALID_STEP');
    if (session.status === 'completed') {
      throw new WorkflowValidationError('Workflow already completed', 'INVALID_STEP');
    }

    const previous = prevStep(session.type, session.current_step);
    if (!previous) {
      throw new WorkflowValidationError('Already at first step', 'WRONG_STEP', session.current_step);
    }

    await client.query(
      `UPDATE stays.workflow_sessions SET current_step = $2, updated_at = NOW() WHERE workflow_id = $1`,
      [workflowId, previous],
    );
    await client.query('COMMIT');
    const synced = await getWorkflow(workflowId, userId);
    if (synced) {
      await awaitFlowMonitorSync(synced, {
        action: 'STEP_BACK',
        fromNode: mapWorkflowStepToFlowNode(session.type, session.current_step, 'draft'),
        toNode: mapWorkflowStepToFlowNode(session.type, previous, 'draft'),
        actorUserId: userId,
        actorRole: 'HOST',
      }).catch(() => notifyFlowMonitor(synced, {
        action: 'STEP_BACK',
        fromNode: mapWorkflowStepToFlowNode(session.type, session.current_step, 'draft'),
        toNode: mapWorkflowStepToFlowNode(session.type, previous, 'draft'),
        actorUserId: userId,
        actorRole: 'HOST',
      }));
    }
    return { workflow_id: workflowId, type: session.type, current_step: previous };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

export async function syncWorkflowProgress(
  workflowId: string,
  userId: number,
  step: WorkflowStep,
  stepData: WizardFormData,
): Promise<{ workflow_id: string; listing_id: number | null; current_step: WorkflowStep }> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const loaded = await client.query<WorkflowSessionRow>(
      `SELECT workflow_id, user_id, type, current_step, status, data, listing_id
       FROM stays.workflow_sessions WHERE workflow_id = $1 AND user_id = $2 FOR UPDATE`,
      [workflowId, userId],
    );
    const session = loaded.rows[0];
    if (!session) throw new WorkflowValidationError('Workflow not found', 'INVALID_STEP');
    if (session.status === 'completed') {
      throw new WorkflowValidationError('Workflow already completed', 'INVALID_STEP');
    }
    const currentNormalized = normalizeWorkflowStep(session.current_step, session.type);
    const stepNormalized = normalizeWorkflowStep(step, session.type);
    if (stepNormalized !== currentNormalized) {
      throw new WorkflowValidationError(
        `Cannot save step "${step}" while on "${currentNormalized}"`,
        'WRONG_STEP',
        currentNormalized,
      );
    }

    const activeData = {
      ...(session.data as Record<string, unknown>),
      [stepNormalized]: stepData,
    };
    const listingId = await syncListingDraft(
      client,
      userId,
      session.type,
      activeData,
      session.listing_id,
    );

    await client.query(
      `UPDATE stays.workflow_sessions SET data = $2::jsonb, listing_id = $3, updated_at = NOW()
       WHERE workflow_id = $1`,
      [workflowId, JSON.stringify(activeData), listingId],
    );
    await client.query('COMMIT');
    const synced = await getWorkflow(workflowId, userId);
    if (synced) {
      await syncWorkflowToFlowMonitor(synced, {
        action: 'FORM_SYNC',
        actorUserId: userId,
        actorRole: 'HOST',
      }).catch(() => undefined);
    }
    return { workflow_id: workflowId, listing_id: listingId, current_step: session.current_step };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

/** Persists step data, marks the step completed, and advances current_step in the database. */
export const updateWorkflowStep = processNextStep;

export async function getWorkflowProgress(
  workflowId: string,
  userId: number,
  requestedStep?: WorkflowStep | null,
): Promise<WorkflowProgressView | null> {
  const session = await getWorkflow(workflowId, userId);
  if (!session) return null;
  return buildProgressView(session, requestedStep ?? null);
}

export async function listUserWorkflows(userId: number): Promise<WorkflowInstanceSummary[]> {
  const row = await pool.query<WorkflowInstanceSummary>(
    `SELECT workflow_id, type, current_step, status, listing_id, created_at, updated_at
     FROM stays.workflow_sessions
     WHERE user_id = $1
     ORDER BY updated_at DESC`,
    [userId],
  );
  return row.rows;
}

export async function completeWorkflow(
  workflowId: string,
  userId: number,
): Promise<{ workflow_id: string; listing_id: number; status: 'completed' }> {
  const session = await getWorkflow(workflowId, userId);
  if (!session) throw new WorkflowValidationError('Workflow not found', 'INVALID_STEP');
  if (session.status === 'completed') {
    return { workflow_id: workflowId, listing_id: session.listing_id!, status: 'completed' };
  }

  const steps = stepsForType(session.type);
  const last = steps[steps.length - 1]!;
  const currentNormalized = normalizeWorkflowStep(session.current_step, session.type);
  if (currentNormalized !== last) {
    throw new WorkflowValidationError(
      `Complete step "${currentNormalized}" before publishing`,
      'WRONG_STEP',
      currentNormalized,
    );
  }

  const form = mergedFormFromSessionData(session.type, session.data as Record<string, unknown>);
  // Final gate: pricing must be present for all offering types
  validateStepData('pricing', session.type, form);
  if (session.type === 'home') {
    validateStepData('availability', session.type, form);
    validateStepData('photos', session.type, form);
  }

  if (!session.listing_id) {
    throw new WorkflowValidationError('No draft listing linked to workflow', 'INVALID_STEP');
  }

  const listingRow = await pool.query(
    'SELECT * FROM stays.listings WHERE id = $1 AND host_id = $2',
    [session.listing_id, userId],
  );
  const listing = listingRow.rows[0];
  if (!listing) {
    throw new WorkflowValidationError('No draft listing linked to workflow', 'INVALID_STEP');
  }

  try {
    await assertListingPublishReady(listing);
  } catch (e) {
    if (e instanceof PublishGateError) throw e;
    throw e;
  }

  await pool.query(
    `UPDATE stays.listings SET listing_status = 'published', is_active = true, updated_at = NOW()
     WHERE id = $1 AND host_id = $2`,
    [session.listing_id, userId],
  );

  await ensureOwnerMembership(session.listing_id, userId);

  // Same as POST /listings/:id/publish — first-time publishers must become hosts
  // so RequireHost does not lock them out of /host/* after publish.
  await pool.query('UPDATE stays.users SET is_host = true WHERE id = $1', [userId]);

  await pool.query(
    `UPDATE stays.workflow_sessions SET status = 'completed', updated_at = NOW() WHERE workflow_id = $1`,
    [workflowId],
  );

  const completed = await getWorkflow(workflowId, userId);
  if (completed) {
    await awaitFlowMonitorSync(completed, {
      action: 'WORKFLOW_COMPLETED',
      fromNode: mapWorkflowStepToFlowNode(session.type, session.current_step, 'draft'),
      toNode: 'end_published',
      actorUserId: userId,
      actorRole: 'HOST',
    }).catch(() => notifyFlowMonitor(completed, {
      action: 'WORKFLOW_COMPLETED',
      fromNode: mapWorkflowStepToFlowNode(session.type, session.current_step, 'draft'),
      toNode: 'end_published',
      actorUserId: userId,
      actorRole: 'HOST',
    }));
    onListingPublished(session.listing_id, session.type, userId, workflowId);
  }

  return { workflow_id: workflowId, listing_id: session.listing_id, status: 'completed' };
}
