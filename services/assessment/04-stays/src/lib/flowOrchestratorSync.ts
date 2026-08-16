import type { WorkflowSessionRow } from './workflowEngine.js';
import { getCompletedSteps } from './workflowProgress.js';
import {
  type WorkflowStep,
  type WorkflowType,
} from './workflowSteps.js';
import { STAYS_FLOWS } from './flowCatalog.js';
import {
  isProcessSyncEnabled,
  notifyProcessInstance,
  registerProcessInstance,
  syncProcessInstance,
} from './processInstanceService.js';

const SUBJECT_TYPE = 'stays.workflow';

const STEP_TO_NODE: Record<WorkflowType, Partial<Record<WorkflowStep, string>>> = {
  home: {
    place: 'home_place',
    property: 'home_place',
    placement: 'home_place',
    details: 'home_place',
    location: 'home_place',
    capacity: 'home_capacity',
    basics: 'home_capacity',
    amenities: 'home_capacity',
    content: 'home_content',
    photos: 'home_content',
    title: 'home_content',
    description: 'home_content',
    pricing: 'home_pricing',
    availability: 'home_pricing',
    review: 'home_review',
    offering: 'home_place',
  },
  experience: {
    offering: 'pick_offering',
    category: 'experience_category',
    activity: 'experience_activity',
    location: 'experience_location',
    notes: 'experience_notes',
    photos: 'experience_photos',
    pricing: 'experience_pricing',
    review: 'experience_review',
  },
  service: {
    offering: 'pick_offering',
    category: 'service_category',
    activity: 'service_activity',
    location: 'service_location',
    notes: 'service_notes',
    photos: 'service_photos',
    pricing: 'service_pricing',
    review: 'service_review',
  },
};

export function mapWorkflowStepToFlowNode(
  type: WorkflowType,
  step: WorkflowStep,
  status: 'draft' | 'completed',
): string {
  if (status === 'completed') return 'end_published';
  return STEP_TO_NODE[type][step] ?? step;
}

function buildRuntimeContext(session: WorkflowSessionRow): Record<string, unknown> {
  const completed = getCompletedSteps(session.type, session.data, session.current_step);
  const q = new URLSearchParams({
    workflowId: session.workflow_id,
    step: session.current_step,
  });
  if (session.listing_id) q.set('draftId', String(session.listing_id));

  return {
    workflowId: session.workflow_id,
    offeringType: session.type,
    currentStep: session.current_step,
    listingId: session.listing_id,
    completedSteps: completed,
    resumeUrl: `/stays/host/new-listing?${q.toString()}`,
    mfPages: ['/stays/host/new-listing', '/stays/host/listings'],
  };
}

export type FlowMonitorSyncEvent = {
  fromNode?: string | null;
  toNode?: string | null;
  action: string;
  actorUserId?: number;
  actorRole?: string;
};

function toProcessInput(session: WorkflowSessionRow, event: FlowMonitorSyncEvent) {
  const currentNode = mapWorkflowStepToFlowNode(
    session.type,
    session.current_step,
    session.status,
  );
  const instanceStatus = session.status === 'completed' ? 'COMPLETED' as const : 'ACTIVE' as const;
  return {
    flow: STAYS_FLOWS.HOST_BECOME,
    subjectType: SUBJECT_TYPE,
    subjectId: session.workflow_id,
    currentNode,
    instanceStatus,
    runtimeContext: buildRuntimeContext(session),
    formData: (session.data as Record<string, unknown>) ?? {},
    explicitInstanceId: session.workflow_id,
    createdBy: String(session.user_id),
    event: {
      action: event.action,
      fromNode: event.fromNode,
      toNode: event.toNode ?? currentNode,
      actorUserId: event.actorUserId,
      actorRole: event.actorRole ?? 'HOST',
    },
  };
}

export async function syncWorkflowToFlowMonitor(
  session: WorkflowSessionRow,
  event: FlowMonitorSyncEvent,
): Promise<boolean> {
  return syncProcessInstance(toProcessInput(session, event));
}

export async function registerFlowInstance(
  session: WorkflowSessionRow,
  actorUserId: number,
  actorRole = 'HOST',
): Promise<void> {
  if (!isFlowMonitorSyncEnabled()) {
    console.warn(
      '[stays] FLOW_ORCHESTRATOR_DATABASE_URL not set — workflow will NOT appear in process monitor',
    );
    return;
  }
  await registerProcessInstance({
    ...toProcessInput(session, {
      action: 'WORKFLOW_STARTED',
      toNode: mapWorkflowStepToFlowNode(session.type, session.current_step, session.status),
      actorUserId,
      actorRole,
    }),
  });
}

export function notifyFlowMonitor(
  session: WorkflowSessionRow,
  event: FlowMonitorSyncEvent,
): void {
  notifyProcessInstance(toProcessInput(session, event));
}

export async function awaitFlowMonitorSync(
  session: WorkflowSessionRow,
  event: FlowMonitorSyncEvent,
): Promise<void> {
  if (!isFlowMonitorSyncEnabled()) return;
  const ok = await syncWorkflowToFlowMonitor(session, event);
  if (!ok) {
    throw new Error(`flow-monitor sync failed for workflow ${session.workflow_id}`);
  }
}

export function isFlowMonitorSyncEnabled(): boolean {
  return isProcessSyncEnabled();
}
