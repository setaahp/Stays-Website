import { Link } from 'react-router-dom';
import type { HostProfile, Review } from '../api/client';
import { IconBadgeCheck } from '../design-system/icons';
import { useI18n } from '../i18n/LocaleContext';
import { VerificationBadges } from './VerificationBadges';

type Props = {
  host: HostProfile;
  city?: string | null;
  recentReview?: Review | null;
};

/** Compact experience host card with optional verified guest quote. */
export function ExperienceHostCard({ host, city, recentReview }: Props) {
  const { m, t } = useI18n();
  const role =
    host.bio?.trim().split(/[.\n]/)[0]?.trim().slice(0, 80) || m.detail.hostRoleFallback;

  return (
    <section className="detail-section exp-host-card">
      <div className="exp-host-card__row">
        <Link to={`/host/${host.id}`} className="exp-host-card__avatar-link">
          <div className="host-trust-card__avatar host-trust-card__avatar--lg">
            {host.avatar_url ? <img src={host.avatar_url} alt="" /> : <span>{host.full_name.charAt(0)}</span>}
          </div>
        </Link>
        <div className="exp-host-card__meta">
          <h2 className="exp-host-card__title">{t(m.detail.hostedBy, { name: host.full_name })}</h2>
          <p className="exp-host-card__role">{role}</p>
          {city ? <p className="muted exp-host-card__loc">{city}</p> : null}
          <VerificationBadges subject={host} showIdentity />
        </div>
      </div>

      {recentReview?.comment ? (
        <blockquote className="exp-host-card__quote">
          <header className="exp-host-card__quote-head">
            <IconBadgeCheck size={16} className="exp-host-card__verified" />
            <span>{m.detail.recentGuestReview}</span>
          </header>
          <p>“{recentReview.comment.trim()}”</p>
          {recentReview.reviewer_name ? (
            <footer className="muted">— {recentReview.reviewer_name}</footer>
          ) : null}
        </blockquote>
      ) : null}
    </section>
  );
}
