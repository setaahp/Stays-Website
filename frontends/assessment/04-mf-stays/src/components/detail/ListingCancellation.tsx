import { useState } from 'react';
import type { Listing } from '../../api/client';
import { useI18n } from '../../i18n/LocaleContext';
import {
  cancellationPolicyLines,
  cancellationPolicyName,
} from '../../utils/cancellationCopy';
import { DetailModal } from './DetailModal';

type Props = {
  listing: Listing;
};

export function ListingCancellation({ listing }: Props) {
  const { m } = useI18n();
  const [open, setOpen] = useState(false);
  const labels = m.detail.policyNames as Record<string, string>;
  const name = cancellationPolicyName(listing.cancellation_policy, labels);
  const lines = cancellationPolicyLines(listing.cancellation_policy, m);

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
        <div className="zw-cancel-policy">
          <strong className="zw-cancel-policy__name">{name}</strong>
          <p className="zw-cancel-policy__rules-label">{m.detail.policyRulesTitle}</p>
          <ul className="zw-cancel-policy__lines">
            {lines.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
          <button type="button" className="zw-detail-link-btn" onClick={() => setOpen(true)}>
            {m.detail.showMore}
          </button>
        </div>
      </div>

      <DetailModal open={open} title={`${m.detail.cancellationPolicy} · ${name}`} onClose={() => setOpen(false)}>
        <ul className="zw-cancel-policy__lines zw-cancel-policy__lines--modal">
          {lines.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </DetailModal>
    </section>
  );
}
