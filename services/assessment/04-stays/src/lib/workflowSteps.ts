export type WorkflowType = 'home' | 'experience' | 'service';
export type WorkflowStep =
  | 'offering'
  | 'category'
  | 'activity'
  | 'property'
  | 'placement'
  | 'location'
  | 'basics'
  | 'notes'
  | 'amenities'
  | 'photos'
  | 'title'
  | 'description'
  | 'pricing'
  | 'availability'
  | 'review'
  /** @deprecated */
  | 'details';

const LEGACY_ALIASES: Record<string, WorkflowStep> = {
  details: 'property',
};

export const HOME_STEPS: WorkflowStep[] = [
  'offering',
  'property',
  'placement',
  'location',
  'basics',
  'amenities',
  'photos',
  'title',
  'description',
  'pricing',
  'availability',
  'review',
];

export const EXPERIENCE_STEPS: WorkflowStep[] = [
  'offering',
  'category',
  'activity',
  'location',
  'notes',
  'photos',
  'pricing',
  'review',
];

export const SERVICE_STEPS: WorkflowStep[] = [
  'offering',
  'category',
  'activity',
  'location',
  'notes',
  'photos',
  'pricing',
  'review',
];

export function stepsForType(type: WorkflowType): WorkflowStep[] {
  if (type === 'experience') return EXPERIENCE_STEPS;
  if (type === 'service') return SERVICE_STEPS;
  return HOME_STEPS;
}

export function normalizeWorkflowStep(step: string): WorkflowStep {
  const aliased = LEGACY_ALIASES[step];
  if (aliased) return aliased;
  return step as WorkflowStep;
}

export function nextStep(type: WorkflowType, current: WorkflowStep): WorkflowStep | null {
  const steps = stepsForType(type);
  const normalized = normalizeWorkflowStep(current);
  const idx = steps.indexOf(normalized);
  if (idx < 0 || idx >= steps.length - 1) return null;
  return steps[idx + 1]!;
}

export function prevStep(type: WorkflowType, current: WorkflowStep): WorkflowStep | null {
  const steps = stepsForType(type);
  const normalized = normalizeWorkflowStep(current);
  const idx = steps.indexOf(normalized);
  if (idx <= 0) return null;
  return steps[idx - 1]!;
}

export function stepIndex(type: WorkflowType, step: WorkflowStep): number {
  return stepsForType(type).indexOf(normalizeWorkflowStep(step));
}

export function isStepAllowedForType(type: WorkflowType, step: WorkflowStep): boolean {
  return stepsForType(type).includes(normalizeWorkflowStep(step));
}

export function stepSuccessMessage(completed: WorkflowStep, next: WorkflowStep | null): string {
  const label = completed.replace(/_/g, ' ');
  if (!next) return `Step ${label} completed successfully. Ready to publish.`;
  return `Step ${label} completed successfully. Proceed to ${next.replace(/_/g, ' ')}.`;
}
