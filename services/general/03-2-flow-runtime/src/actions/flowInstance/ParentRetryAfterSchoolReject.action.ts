import {
  flowInstanceHistoryRepository,
  flowInstanceRepository,
  flowSpecRepository,
  taskInstanceRepository,
} from '../../repositories/index.js';

const SCHOOL_SELECTION_FORM_KEY = 'pre_registration.wizard_04_school_selection';

const CLEAR_FORM_DATA_KEYS = [
  'selectedSchoolId',
  'selectedSchoolOrgPath',
  'selectedSchoolName',
  'schoolProvinceName',
  'schoolDistrictName',
  'schoolLocationType',
  'schoolRemainingCapacityNote',
  'schoolSelectionConfirmed',
  'selectedSchoolAddressLine',
  'selectedSchoolPhone',
  'schoolPrincipalName',
  'schoolLocalId',
  'selectedSchoolCapacityRemaining',
];

export type ParentRetryAfterSchoolRejectInput = {
  instanceId: string;
  expectedWorkspaceId: string;
  userId?: string;
};

export type ParentRetryAfterSchoolRejectResult = {
  success: boolean;
  currentNode?: string;
  error?: string;
  code?: string;
};

export async function parentRetryAfterSchoolReject(
  input: ParentRetryAfterSchoolRejectInput,
): Promise<ParentRetryAfterSchoolRejectResult> {
  const instance = await flowInstanceRepository.findById(input.instanceId);
  if (!instance) {
    return { success: false, error: 'فرایند یافت نشد', code: 'INSTANCE_NOT_FOUND' };
  }
  if (instance.workspaceId !== input.expectedWorkspaceId) {
    return { success: false, error: 'فرایند یافت نشد', code: 'INSTANCE_NOT_FOUND' };
  }
  if (instance.status !== 'ACTIVE') {
    return { success: false, error: 'فرایند فعال نیست', code: 'INSTANCE_NOT_ACTIVE' };
  }

  const flowSpec = await flowSpecRepository.findByKeyAndVersion(
    instance.workspaceId,
    instance.flowKey,
    instance.flowVersion,
  );
  if (!flowSpec) {
    return { success: false, error: 'تعریف فلو یافت نشد', code: 'FLOW_SPEC_NOT_FOUND' };
  }

  const nodes = (flowSpec.spec as { nodes?: Record<string, any> }).nodes ?? {};
  let targetNodeId: string | null = null;
  for (const [nid, def] of Object.entries(nodes)) {
    if (!def || def.type !== 'task.form') continue;
    const fk = def.formKey ?? def.config?.formKey;
    if (fk === SCHOOL_SELECTION_FORM_KEY) {
      targetNodeId = nid;
      break;
    }
  }
  if (!targetNodeId) {
    return { success: false, error: 'نود انتخاب مدرسه در فلو یافت نشد', code: 'SCHOOL_NODE_NOT_FOUND' };
  }

  const ctx = (instance.runtimeContext || {}) as Record<string, any>;
  const prevFd =
    ctx.formData && typeof ctx.formData === 'object' ? (ctx.formData as Record<string, unknown>) : {};
  const fd = { ...prevFd };
  for (const k of CLEAR_FORM_DATA_KEYS) {
    delete fd[k];
  }

  const newCtx = {
    ...ctx,
    formData: fd,
    parentRetryAfterSchoolRejectAt: new Date().toISOString(),
  };

  await flowInstanceRepository.updateCurrentNode(instance.id, targetNodeId, newCtx);

  await flowInstanceHistoryRepository.create({
    instanceId: instance.id,
    fromNode: instance.currentNode,
    toNode: targetNodeId,
    action: 'PARENT_RETRY_SCHOOL',
    actorId: input.userId || 'parent',
    actorRole: 'PARENT',
    data: {},
  });

  const nodeDef = nodes[targetNodeId];
  const taskKey = nodeDef?.formKey ?? SCHOOL_SELECTION_FORM_KEY;
  const assignedRole = nodeDef?.assignedRole ?? nodeDef?.config?.assignedRole ?? 'PARENT';
  await taskInstanceRepository.upsert({
    instanceId: instance.id,
    nodeId: targetNodeId,
    taskKey,
    assignedRole: assignedRole || 'PARENT',
    status: 'OPEN',
  });

  return { success: true, currentNode: targetNodeId };
}
