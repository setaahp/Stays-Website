import type { WorkflowSessionRow } from './workflowEngine.js';
import {
  stepIndex,
  stepsForType,
  normalizeWorkflowStep,
  type WorkflowStep,
  type WorkflowType,
} from './workflowSteps.js';

export type StepVisualStatus = 'completed' | 'active' | 'locked';

export type WorkflowStepProgress = {
  step: WorkflowStep;
  label: string;
  status: StepVisualStatus;
};

export type WorkflowProgressView = {
  workflow_id: string;
  type: WorkflowType;
  current_step: WorkflowStep;
  status: 'draft' | 'completed';
  listing_id: number | null;
  requested_step: WorkflowStep | null;
  allowed_step: WorkflowStep;
  step_access_denied: boolean;
  completed_steps: WorkflowStep[];
  steps: WorkflowStepProgress[];
  created_at?: string;
  updated_at?: string;
};

export type WorkflowInstanceSummary = {
  workflow_id: string;
  type: WorkflowType;
  current_step: WorkflowStep;
  status: 'draft' | 'completed';
  listing_id: number | null;
  created_at: string;
  updated_at: string;
};

const STEP_LABELS: Record<WorkflowStep, string> = {
  offering: 'نوع پیشنهاد',
  category: 'دسته‌بندی',
  activity: 'فعالیت',
  place: 'نوع و موقعیت',
  capacity: 'ظرفیت و امکانات',
  content: 'عکس و متن',
  pricing: 'قیمت و قوانین',
  review: 'بازبینی',
  property: 'نوع ملک',
  placement: 'نوع اقامت',
  details: 'جزئیات ملک',
  location: 'موقعیت',
  basics: 'ظرفیت',
  notes: 'توضیحات',
  amenities: 'امکانات',
  photos: 'عکس‌ها',
  title: 'عنوان',
  description: 'توضیحات',
  availability: 'دسترس‌پذیری',
};

type WorkflowMeta = {
  completed_steps?: WorkflowStep[];
};

export function getCompletedSteps(
  type: WorkflowType,
  data: Record<string, unknown>,
  currentStep: WorkflowStep,
): WorkflowStep[] {
  const meta = data._meta as WorkflowMeta | undefined;
  if (meta?.completed_steps?.length) {
    return meta.completed_steps.filter((s) => stepsForType(type).includes(s));
  }

  const steps = stepsForType(type);
  const curIdx = steps.indexOf(currentStep);
  const inferred: WorkflowStep[] = [];
  for (const key of Object.keys(data)) {
    if (key === '_meta') continue;
    const step = key as WorkflowStep;
    if (!steps.includes(step)) continue;
    if (stepIndex(type, step) < curIdx) inferred.push(step);
  }
  return inferred;
}

export function markStepCompleted(
  data: Record<string, unknown>,
  type: WorkflowType,
  step: WorkflowStep,
): Record<string, unknown> {
  const meta = (data._meta as WorkflowMeta | undefined) ?? {};
  const completed = new Set(getCompletedSteps(type, data, step));
  completed.add(step);
  return {
    ...data,
    _meta: {
      ...meta,
      completed_steps: stepsForType(type).filter((s) => completed.has(s)),
    },
  };
}

export function validateStepAccess(
  session: WorkflowSessionRow,
  requestedStep: WorkflowStep | null,
): { allowed_step: WorkflowStep; step_access_denied: boolean } {
  const steps = stepsForType(session.type);
  const current = normalizeWorkflowStep(session.current_step, session.type);

  if (!requestedStep || !steps.includes(normalizeWorkflowStep(requestedStep, session.type))) {
    return { allowed_step: current, step_access_denied: false };
  }

  const normalizedRequest = normalizeWorkflowStep(requestedStep, session.type);

  if (session.status === 'completed') {
    const last = steps[steps.length - 1]!;
    const allowed = normalizedRequest === last ? last : last;
    return {
      allowed_step: allowed,
      step_access_denied: normalizedRequest !== last,
    };
  }

  const reqIdx = stepIndex(session.type, normalizedRequest);
  const curIdx = stepIndex(session.type, current);

  if (reqIdx > curIdx) {
    return { allowed_step: current, step_access_denied: true };
  }

  const completed = getCompletedSteps(session.type, session.data, current);
  for (let i = 0; i < reqIdx; i++) {
    const prior = steps[i]!;
    if (!completed.includes(prior)) {
      return { allowed_step: current, step_access_denied: true };
    }
  }

  return { allowed_step: normalizedRequest, step_access_denied: false };
}

export function buildProgressView(
  session: WorkflowSessionRow,
  requestedStep: WorkflowStep | null = null,
): WorkflowProgressView {
  const steps = stepsForType(session.type);
  const completed = getCompletedSteps(session.type, session.data, session.current_step);
  const access = validateStepAccess(session, requestedStep);

  const stepItems: WorkflowStepProgress[] = steps.map((step) => {
    const idx = stepIndex(session.type, step);
    const curIdx = stepIndex(session.type, session.current_step);

    let status: StepVisualStatus;
    if (session.status === 'completed') {
      status = 'completed';
    } else if (idx < curIdx || completed.includes(step)) {
      status = 'completed';
    } else if (step === session.current_step) {
      status = 'active';
    } else {
      status = 'locked';
    }

    return { step, label: STEP_LABELS[step], status };
  });

  return {
    workflow_id: session.workflow_id,
    type: session.type,
    current_step: session.current_step,
    status: session.status,
    listing_id: session.listing_id,
    requested_step: requestedStep,
    allowed_step: access.allowed_step,
    step_access_denied: access.step_access_denied,
    completed_steps: completed,
    steps: stepItems,
    created_at: session.created_at,
    updated_at: session.updated_at,
  };
}
