import { Link } from 'react-router-dom';
import type { HostProfile } from '../../api/client';
import { VerificationBadges } from '../VerificationBadges';
import { ListingInquiry } from '../ListingInquiry';
import { useI18n } from '../../i18n/LocaleContext';
import { formatResponseTime, hostYearsCount, isSuperhost } from '../../utils/listingDetail';

type Props = {
  host: HostProfile;
  listingId: number;
  hostId: number;
  reviewCount: number;
};

export function ListingHostSection({ host, listingId, hostId, reviewCount }: Props) {
  const { m, locale, t } = useI18n();
  const years = hostYearsCount(host);
  const superhost = isSuperhost(host);

  return (
    <section className="detail-section zw-detail-host">
      <h2>{m.detail.hostTrust}</h2>
      <div className="zw-detail-host__card">
        <div className="zw-detail-host__top">
          <Link to={`/host/${host.id}`} className="zw-detail-host__avatar-link">
            <div className="host-trust-card__avatar host-trust-card__avatar--lg">
              {host.avatar_url ? <img src={host.avatar_url} alt="" /> : <span>{host.full_name.charAt(0)}</span>}
            </div>
          </Link>
          <div className="zw-detail-host__meta">
            <h3 className="zw-detail-host__name">
              {t(m.detail.hostedBy, { name: host.full_name })}
              {superhost && <span className="zw-detail-host__badge">{m.card.badgeSuperhost}</span>}
            </h3>
            <p className="muted zw-detail-host__sub">
              {superhost && `${m.card.badgeSuperhost} · `}
              {years > 0
                ? t(m.detail.yearsHosting, { count: years })
                : m.detail.newHost}
            </p>
            <VerificationBadges subject={host} showIdentity />
          </div>
        </div>

        <ul className="zw-detail-host__stats" aria-label={m.detail.hostStats}>
          <li>
            <strong>{reviewCount.toLocaleString(locale === 'fa' ? 'fa-IR' : 'en-US')}</strong>
            <span>{m.detail.hostReviewsLabel}</span>
          </li>
          <li>
            <strong>{years > 0 ? years.toLocaleString(locale === 'fa' ? 'fa-IR' : 'en-US') : '—'}</strong>
            <span>{m.detail.yearsHostingLabel}</span>
          </li>
          <li>
            <strong>
              {host.response_rate != null
                ? `${Math.round(host.response_rate)}%`
                : '—'}
            </strong>
            <span>{m.detail.responseRate}</span>
          </li>
          <li>
            <strong>{formatResponseTime(host.avg_response_hours, locale)}</strong>
            <span>{m.detail.responseTime}</span>
          </li>
        </ul>

        {host.bio && <p className="zw-detail-host__bio">{host.bio}</p>}

        <ListingInquiry listingId={listingId} hostId={hostId} />
      </div>
    </section>
  );
}
