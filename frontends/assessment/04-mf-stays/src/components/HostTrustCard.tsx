import { Link } from 'react-router-dom';
import type { HostProfile, SatisfactionScores } from '../api/client';

const DIMENSION_LABELS: Record<string, string> = {
  cleanliness: 'نظافت',
  walkability: 'پیاده‌روی‌پذیری',
  comfort: 'آسایش',
  proximity: 'نزدیکی به جاذبه‌ها',
  hospitality: 'مهمان‌نوازی',
  interior: 'فضای داخلی',
  responsiveness: 'پاسخ‌گویی',
  location: 'موقعیت',
};

type Props = {
  host: HostProfile;
  reviewCount?: number;
};

export function HostTrustCard({ host, reviewCount }: Props) {
  const years = new Date().getFullYear() - host.member_since_year;
  const yearsLabel =
    years <= 0 ? 'میزبان تازه' : `${years.toLocaleString('fa-IR')}+ سال میزبانی`;
  const totalReviews = reviewCount ?? host.review_count;
  const scores: Partial<SatisfactionScores> = host.satisfaction_scores ?? {};
  const dimensions = (Object.keys(DIMENSION_LABELS) as Array<keyof SatisfactionScores>).filter(
    (k) => scores[k] != null,
  );

  return (
    <Link to={`/host/${host.id}`} className="host-trust-card">
      <div className="host-trust-card__top">
        <div className="host-trust-card__avatar host-trust-card__avatar--lg">
          {host.avatar_url ? (
            <img src={host.avatar_url} alt="" />
          ) : (
            <span>{host.full_name.charAt(0)}</span>
          )}
        </div>
        <div className="host-trust-card__meta">
          <strong className="host-trust-card__name">{host.full_name}</strong>
          <p className="muted host-trust-card__stats">
            {yearsLabel} · {totalReviews.toLocaleString('fa-IR')} نظر · ★{' '}
            {Number(host.avg_rating).toFixed(1)}
          </p>
          {host.bio && <p className="host-trust-card__bio">{host.bio}</p>}
        </div>
      </div>

      {dimensions.length > 0 && (
        <div className="host-trust-card__chart" aria-label="رضایت مهمان‌ها">
          <p className="host-trust-card__chart-title">رضایت مهمان‌ها</p>
          <ul className="host-trust-bars">
            {dimensions.map((key) => {
              const value = scores[key] ?? 0;
              const pct = Math.min(100, (value / 5) * 100);
              return (
                <li key={key} className="host-trust-bars__row">
                  <span className="host-trust-bars__label">{DIMENSION_LABELS[key]}</span>
                  <span className="host-trust-bars__track">
                    <span className="host-trust-bars__fill" style={{ width: `${pct}%` }} />
                  </span>
                  <span className="host-trust-bars__value">{Number(value).toFixed(1)}</span>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </Link>
  );
}
