import type { HostProfile, User } from '../api/client';
import { useI18n } from '../i18n/LocaleContext';

export type VerificationFlags = {
  email_verified?: boolean;
  phone_verified?: boolean;
  identity_verified?: boolean;
};

type Props = {
  subject: VerificationFlags | Pick<User, 'email_verified' | 'phone_verified' | 'identity_verified' | 'is_host'> | HostProfile;
  /** Show host identity badge when true (default: if identity_verified or is_host). */
  showIdentity?: boolean;
  compact?: boolean;
  className?: string;
};

/** Compact verification badges for profile, host cards, and listing chrome. */
export function VerificationBadges({ subject, showIdentity, compact, className = '' }: Props) {
  const { m } = useI18n();
  const emailOk = Boolean(subject.email_verified);
  const phoneOk = Boolean(subject.phone_verified);
  const identityOk = Boolean(subject.identity_verified);
  const isHost = 'is_host' in subject ? Boolean(subject.is_host) : showIdentity === true;
  const includeIdentity = showIdentity ?? (isHost || identityOk);

  const items: Array<{ key: string; ok: boolean; label: string }> = [
    {
      key: 'email',
      ok: emailOk,
      label: emailOk ? m.trust.badgeEmail : m.trust.badgeEmailOff,
    },
    {
      key: 'phone',
      ok: phoneOk,
      label: phoneOk ? m.trust.badgePhone : m.trust.badgePhoneOff,
    },
  ];
  if (includeIdentity) {
    items.push({
      key: 'identity',
      ok: identityOk,
      label: identityOk ? m.trust.badgeIdentity : m.trust.badgeIdentityOff,
    });
  }

  return (
    <ul
      className={`zw-verify-badges${compact ? ' zw-verify-badges--compact' : ''} ${className}`.trim()}
      aria-label={m.trust.title}
    >
      {items.map((item) => (
        <li
          key={item.key}
          className={`zw-verify-badge${item.ok ? ' is-ok' : ' is-off'}`}
          title={item.label}
        >
          <span className="zw-verify-badge__mark" aria-hidden>
            {item.ok ? '✓' : '○'}
          </span>
          <span className="zw-verify-badge__label">{item.label}</span>
        </li>
      ))}
    </ul>
  );
}

export function isContactVerified(user: VerificationFlags | null | undefined): boolean {
  return Boolean(user?.email_verified && user?.phone_verified);
}

export function isHostIdentityVerified(host: VerificationFlags | null | undefined): boolean {
  return Boolean(host?.identity_verified);
}

export function isVerifiedHost(host: VerificationFlags | null | undefined): boolean {
  return Boolean(host?.email_verified && host?.phone_verified && host?.identity_verified);
}
