import { useState } from 'react';
import type { Listing } from '../../api/client';
import { useI18n } from '../../i18n/LocaleContext';
import { DetailModal } from './DetailModal';

type Props = {
  listing: Listing;
};

function policyName(policy: string | undefined, labels: Record<string, string>) {
  if (policy === 'flexible') return labels.flexible ?? 'Flexible';
  if (policy === 'strict') return labels.strict ?? 'Strict';
  return labels.moderate ?? 'Moderate';
}

function policySummary(policy: string | undefined, m: ReturnType<typeof useI18n>['m']) {
  if (policy === 'flexible') return m.detail.policyFlexibleShort;
  if (policy === 'strict') return m.detail.policyStrictShort;
  return m.detail.policyModerateShort;
}

function policyFull(policy: string | undefined, m: ReturnType<typeof useI18n>['m']) {
  if (policy === 'flexible') return m.detail.policyFlexibleFull;
  if (policy === 'strict') return m.detail.policyStrictFull;
  return m.detail.policyModerateFull;
}

export function ListingCancellation({ listing }: Props) {
  const { m } = useI18n();
  const [open, setOpen] = useState(false);
  const labels = m.detail.policyNames as Record<string, string>;
  const name = policyName(listing.cancellation_policy, labels);
  const summary = policySummary(listing.cancellation_policy, m);

  return (
    <section className="detail-section">
      <h2>{m.detail.cancellationPolicy}</h2>
      <div className="zw-detail-info-card zw-detail-info-card--block">
        <span className="zw-detail-info-card__icon" aria-hidden>
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.75">
            <rect x="3" y="5" width="18" height="16" rx="2" />
            <path d="M3 10h18M8 3v4M16 3v4" />
          </svg>
        </span>
        <div>
          <strong>{name}</strong>
          <p>{summary}</p>
          <button type="button" className="zw-detail-link-btn" onClick={() => setOpen(true)}>
            {m.detail.showMore}
          </button>
        </div>
      </div>

      <DetailModal open={open} title={m.detail.cancellationPolicy} onClose={() => setOpen(false)}>
        <p className="detail-body">{policyFull(listing.cancellation_policy, m)}</p>
      </DetailModal>
    </section>
  );
}
