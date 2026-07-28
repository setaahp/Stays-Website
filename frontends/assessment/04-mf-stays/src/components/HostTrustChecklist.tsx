import type { HostProfile } from '../api/client';
import { useI18n } from '../i18n/LocaleContext';

type Props = {
  host: Pick<
    HostProfile,
    'email_verified' | 'phone_verified' | 'identity_verified' | 'response_rate' | 'avg_response_hours'
  >;
  compact?: boolean;
};

export function HostTrustChecklist({ host, compact }: Props) {
  const { m, t } = useI18n();
  const items = [
    {
      ok: host.email_verified,
      label: host.email_verified ? m.trust.emailVerified : `${m.trust.emailVerified} — ${m.trust.notVerified}`,
    },
    {
      ok: host.phone_verified,
      label: host.phone_verified ? m.trust.phoneVerified : `${m.trust.phoneVerified} — ${m.trust.notVerified}`,
    },
    {
      ok: host.identity_verified,
      label: host.identity_verified
        ? m.trust.identityVerified
        : `${m.trust.identityVerified} — ${m.trust.notVerified}`,
    },
    ...(host.response_rate != null
      ? [{ ok: true, label: t(m.trust.responseRate, { rate: host.response_rate }) }]
      : []),
    ...(host.avg_response_hours != null
      ? [{ ok: true, label: t(m.trust.responseTime, { hours: host.avg_response_hours }) }]
      : []),
  ];

  return (
    <ul className={`host-trust-checklist${compact ? ' host-trust-checklist--compact' : ''}`}>
      {items.map((item) => (
        <li key={item.label} className={item.ok ? 'is-ok' : 'is-pending'}>
          <span className="host-trust-checklist__icon" aria-hidden>
            {item.ok ? '✓' : '○'}
          </span>
          {item.label}
        </li>
      ))}
    </ul>
  );
}
