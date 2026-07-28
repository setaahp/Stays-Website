import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { staysApi } from '../api/client';
import { HostTrustChecklist } from '../components/HostTrustChecklist';
import { useI18n } from '../i18n/LocaleContext';
import { useCurrency } from '../context/CurrencyContext';

export function HostProfilePage() {
  const { m, t } = useI18n();
  const { formatPrice } = useCurrency();
  const { id } = useParams();
  const [host, setHost] = useState<Awaited<ReturnType<typeof staysApi.getHostProfile>>['data'] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    staysApi
      .getHostProfile(Number(id))
      .then((r) => setHost(r.data))
      .catch((e) => setError(e.message));
  }, [id]);

  if (error) {
    return (
      <div className="container page detail-page">
        <p className="error">{error}</p>
      </div>
    );
  }

  if (!host) {
    return (
      <div className="container page detail-page">
        <p className="muted">{m.detail.loading}</p>
      </div>
    );
  }

  return (
    <div className="page detail-page">
      <div className="container" style={{ maxWidth: 800 }}>
        <Link to="/" className="muted" style={{ display: 'inline-block', marginBottom: 16 }}>
          ← Back
        </Link>
        <div className="host-trust-card host-trust-card--profile">
          <div className="host-trust-card__avatar host-trust-card__avatar--lg">
            {host.avatar_url ? <img src={host.avatar_url} alt="" /> : <span>{host.full_name.charAt(0)}</span>}
          </div>
          <div className="host-trust-card__body">
            <h1 style={{ margin: '0 0 8px' }}>{host.full_name}</h1>
            <p className="muted">
              {t(m.detail.memberSince, { year: host.member_since_year })} · ★ {host.avg_rating} ·{' '}
              {t(m.detail.hostReviews, { count: host.review_count })} ·{' '}
              {t(m.detail.hostListings, { count: host.listing_count })}
            </p>
            <p className="host-trust-card__bio">{host.bio}</p>
            <HostTrustChecklist host={host} />
          </div>
        </div>

        <h2 style={{ marginTop: 40 }}>{m.host.listings}</h2>
        {host.listings.length === 0 ? (
          <p className="muted">{m.host.noListings}</p>
        ) : (
          <div className="card-grid">
            {host.listings.map((l) => (
              <Link key={l.id} to={`/listing/${l.id}`} className="listing-card">
                <div className="listing-card__media">
                  <img
                    src={l.photos?.[0] || 'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?w=800'}
                    alt={l.title}
                  />
                </div>
                <div className="listing-card__body">
                  <h3>{l.title}</h3>
                  <p className="muted">{l.city}</p>
                  <p>
                    <strong>{formatPrice(l.price_per_night)}</strong> / {m.detail.perNight}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
