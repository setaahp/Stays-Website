import type { LocaleKey } from '../i18n/fa';

export function cancellationPolicyName(
  policy: string | undefined,
  labels: Record<string, string>,
): string {
  if (policy === 'flexible') return labels.flexible ?? 'Flexible';
  if (policy === 'strict') return labels.strict ?? 'Strict';
  return labels.moderate ?? 'Moderate';
}

/** Line-by-line cancellation rules for the listing's policy. */
export function cancellationPolicyLines(
  policy: string | undefined,
  m: LocaleKey,
): string[] {
  if (policy === 'flexible') return [...m.detail.policyFlexibleLines];
  if (policy === 'strict') return [...m.detail.policyStrictLines];
  return [...m.detail.policyModerateLines];
}

/** One-line summary for compact booking widget. */
export function cancellationPolicyShort(
  policy: string | undefined,
  m: LocaleKey,
): string {
  if (policy === 'flexible') return m.detail.policyFlexibleShort;
  if (policy === 'strict') return m.detail.policyStrictShort;
  return m.detail.policyModerateShort;
}
