import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import {
  completeWorkflow,
  getWorkflow,
  getWorkflowProgress,
  listUserWorkflows,
  processBackStep,
  processNextStep,
  resumeWorkflowForListing,
  startWorkflow,
  syncWorkflowProgress,
  updateWorkflowStep,
} from '../lib/workflowEngine.js';
import type { WorkflowStep, WorkflowType } from '../lib/workflowSteps.js';
import { WorkflowValidationError } from '../lib/workflowValidation.js';
import { PublishGateError } from '../lib/publishGates.js';

const router = Router();

function mapError(err: unknown, res: import('express').Response): boolean {
  if (err instanceof PublishGateError) {
    res.status(400).json({ ok: false, error: err.message, code: err.code });
    return true;
  }
  if (err instanceof WorkflowValidationError) {
    const status =
      err.code === 'WRONG_STEP' ? 403
      : err.code === 'TYPE_MISMATCH' ? 400
      : err.code === 'STEP_DATA' ? 400
      : 400;
    res.status(status).json({
      ok: false,
      error: err.message,
      expected_step: err.expectedStep,
    });
    return true;
  }
  return false;
}

function parseStep(value: unknown): WorkflowStep | null {
  if (typeof value !== 'string') return null;
  const steps: WorkflowStep[] = [
    'offering',
    'category',
    'activity',
    'details',
    'location',
    'notes',
    'amenities',
    'photos',
    'pricing',
  ];
  return steps.includes(value as WorkflowStep) ? (value as WorkflowStep) : null;
}

router.post('/start', requireAuth, async (req, res) => {
  const body = req.body as { type?: WorkflowType };
  const type = body.type ?? 'home';
  if (!['home', 'experience', 'service'].includes(type)) {
    return res.status(400).json({ ok: false, error: 'Invalid workflow type' });
  }
  const session = await startWorkflow(req.authUser!.id, type);
  return res.status(201).json({
    ok: true,
    data: session,
    message: 'Workflow started. Complete step offering first.',
    current_step: session.current_step,
  });
});

/** Resume the open session for a draft listing (or attach a new session to it). */
router.post('/resume', requireAuth, async (req, res) => {
  const listingId = Number((req.body as { listing_id?: number }).listing_id);
  if (!Number.isFinite(listingId) || listingId <= 0) {
    return res.status(400).json({ ok: false, error: 'listing_id required' });
  }
  try {
    const session = await resumeWorkflowForListing(req.authUser!.id, listingId);
    return res.json({
      ok: true,
      data: session,
      current_step: session.current_step,
    });
  } catch (err) {
    if (err instanceof WorkflowValidationError && err.message === 'Forbidden') {
      return res.status(403).json({ ok: false, error: 'Forbidden' });
    }
    if (mapError(err, res)) return;
    throw err;
  }
});

router.get('/mine', requireAuth, async (req, res) => {
  const items = await listUserWorkflows(req.authUser!.id);
  return res.json({ ok: true, data: items });
});

router.get('/:workflowId/progress', requireAuth, async (req, res) => {
  const requested = parseStep(req.query.step);
  const progress = await getWorkflowProgress(
    req.params.workflowId,
    req.authUser!.id,
    requested,
  );
  if (!progress) return res.status(404).json({ ok: false, error: 'Workflow not found' });
  return res.json({ ok: true, data: progress });
});

router.get('/:workflowId', requireAuth, async (req, res) => {
  const session = await getWorkflow(req.params.workflowId, req.authUser!.id);
  if (!session) return res.status(404).json({ ok: false, error: 'Workflow not found' });
  return res.json({ ok: true, data: session });
});

router.post('/:workflowId/step', requireAuth, async (req, res) => {
  const body = req.body as { step?: WorkflowStep; data?: Record<string, unknown> };
  if (!body.step) {
    return res.status(400).json({ ok: false, error: 'step is required' });
  }
  try {
    const result = await updateWorkflowStep(
      req.params.workflowId,
      req.authUser!.id,
      body.step,
      body.data ?? {},
    );
    return res.json({ ok: true, ...result });
  } catch (err) {
    if (mapError(err, res)) return;
    throw err;
  }
});

router.post('/:workflowId/next', requireAuth, async (req, res) => {
  const body = req.body as { step?: WorkflowStep; data?: Record<string, unknown> };
  if (!body.step) {
    return res.status(400).json({ ok: false, error: 'step is required' });
  }
  try {
    const result = await processNextStep(
      req.params.workflowId,
      req.authUser!.id,
      body.step,
      body.data ?? {},
    );
    return res.json({ ok: true, ...result });
  } catch (err) {
    if (mapError(err, res)) return;
    throw err;
  }
});

router.post('/:workflowId/back', requireAuth, async (req, res) => {
  try {
    const result = await processBackStep(req.params.workflowId, req.authUser!.id);
    return res.json({ ok: true, data: result });
  } catch (err) {
    if (mapError(err, res)) return;
    throw err;
  }
});

router.post('/:workflowId/sync', requireAuth, async (req, res) => {
  const body = req.body as { step?: WorkflowStep; data?: Record<string, unknown> };
  if (!body.step) return res.status(400).json({ ok: false, error: 'step is required' });
  try {
    const result = await syncWorkflowProgress(
      req.params.workflowId,
      req.authUser!.id,
      body.step,
      body.data ?? {},
    );
    return res.json({ ok: true, data: result });
  } catch (err) {
    if (mapError(err, res)) return;
    throw err;
  }
});

router.post('/:workflowId/complete', requireAuth, async (req, res) => {
  try {
    const result = await completeWorkflow(req.params.workflowId, req.authUser!.id);
    return res.json({
      ok: true,
      data: result,
      message: 'Workflow completed — listing published.',
    });
  } catch (err) {
    if (mapError(err, res)) return;
    throw err;
  }
});

export default router;
