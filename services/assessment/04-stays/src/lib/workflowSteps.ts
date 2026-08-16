export type WorkflowType = 'home' | 'experience' | 'service';
export type WorkflowStep =
  | 'offering'
  | 'category'
  | 'activity'
  | 'place'
  | 'capacity'
  | 'content'
  | 'pricing'
  | 'review'
  | 'location'
  | 'notes'
  | 'photos'
  /** @deprecated legacy — mapped via normalizeWorkflowStep */
  | 'property'
  | 'placement'
  | 'basics'
  | 'amenities'
  | 'title'
  | 'description'
  | 'availability'
  | 'details';

const LEGACY_ALIASES: Record<string, WorkflowStep> = {
  details: 'place',
  property: 'place',
  placement: 'place',
  location: 'place',
  basics: 'capacity',
  amenities: 'capacity',
  photos: 'content',
  title: 'content',
  description: 'content',
  availability: 'pricing',
  offering: 'place',
};

export const HOME_STEPS: WorkflowStep[] = [
  'place',
  'capacity',
  'content',
  'pricing',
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

export function normalizeWorkflowStep(step: string, type?: WorkflowType): WorkflowStep {
  // Experience/service still use `offering` and `location` / `photos` as real steps.
  if (type === 'experience' || type === 'service') {
    if (step === 'details') return 'offering';
    return step as WorkflowStep;
  }
  const aliased = LEGACY_ALIASES[step];
  if (aliased) return aliased;
  return step as WorkflowStep;
}

export function nextStep(type: WorkflowType, current: WorkflowStep): WorkflowStep | null {
  const steps = stepsForType(type);
  const normalized = normalizeWorkflowStep(current, type);
  const idx = steps.indexOf(normalized);
  if (idx < 0 || idx >= steps.length - 1) return null;
  return steps[idx + 1]!;
}

export function prevStep(type: WorkflowType, current: WorkflowStep): WorkflowStep | null {
  const steps = stepsForType(type);
  const normalized = normalizeWorkflowStep(current, type);
  const idx = steps.indexOf(normalized);
  if (idx <= 0) return null;
  return steps[idx - 1]!;
}

export function stepIndex(type: WorkflowType, step: WorkflowStep): number {
  return stepsForType(type).indexOf(normalizeWorkflowStep(step, type));
}

export function isStepAllowedForType(type: WorkflowType, step: WorkflowStep): boolean {
  return stepsForType(type).includes(normalizeWorkflowStep(step, type));
}

export function stepSuccessMessage(completed: WorkflowStep, next: WorkflowStep | null): string {
  const label = completed.replace(/_/g, ' ');
  if (!next) return `Step ${label} completed successfully. Ready to publish.`;
  return `Step ${label} completed successfully. Proceed to ${next.replace(/_/g, ' ')}.`;
}
