export type WorkflowType = 'home' | 'experience' | 'service';
export type WorkflowStep =
  | 'offering'
  | 'category'
  | 'activity'
  | 'details'
  | 'location'
  | 'notes'
  | 'amenities'
  | 'photos'
  | 'pricing';

export const HOME_STEPS: WorkflowStep[] = [
  'offering',
  'details',
  'location',
  'amenities',
  'photos',
  'pricing',
];

export const EXPERIENCE_STEPS: WorkflowStep[] = [
  'offering',
  'category',
  'activity',
  'location',
  'notes',
  'photos',
  'pricing',
];

export const SERVICE_STEPS: WorkflowStep[] = [
  'offering',
  'category',
  'activity',
  'location',
  'notes',
  'photos',
  'pricing',
];

export function stepsForType(type: WorkflowType): WorkflowStep[] {
  if (type === 'experience') return EXPERIENCE_STEPS;
  if (type === 'service') return SERVICE_STEPS;
  return HOME_STEPS;
}

export function nextStep(type: WorkflowType, current: WorkflowStep): WorkflowStep | null {
  const steps = stepsForType(type);
  const idx = steps.indexOf(current);
  if (idx < 0 || idx >= steps.length - 1) return null;
  return steps[idx + 1]!;
}

export function prevStep(type: WorkflowType, current: WorkflowStep): WorkflowStep | null {
  const steps = stepsForType(type);
  const idx = steps.indexOf(current);
  if (idx <= 0) return null;
  return steps[idx - 1]!;
}

export function stepIndex(type: WorkflowType, step: WorkflowStep): number {
  return stepsForType(type).indexOf(step);
}

export function isStepAllowedForType(type: WorkflowType, step: WorkflowStep): boolean {
  return stepsForType(type).includes(step);
}

export function stepSuccessMessage(completed: WorkflowStep, next: WorkflowStep | null): string {
  const label = completed.replace(/_/g, ' ');
  if (!next) return `Step ${label} completed successfully. Ready to publish.`;
  return `Step ${label} completed successfully. Proceed to ${next.replace(/_/g, ' ')}.`;
}
