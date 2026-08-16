import type { ListingSession } from '../api/client';
import { useI18n } from '../i18n/LocaleContext';
import {
  formatSessionDayLabel,
  formatSessionTimeRange,
  isScarceSpots,
} from '../utils/experienceSessions';

type Props = {
  sessions: ListingSession[];
  onSelect?: (sessionId: number) => void;
};

/** Horizontal upcoming session cards — experience detail body only. */
export function ExperienceUpcomingRow({ sessions, onSelect }: Props) {
  const { m, t, locale } = useI18n();
  const cards = sessions.slice(0, 8);

  if (cards.length === 0) return null;

  return (
    <section className="detail-section exp-upcoming" id="upcoming">
      <h2>{m.detail.upcomingAvailability}</h2>
      <div className="exp-upcoming__scroller" role="list">
        {cards.map((s, i) => {
          const scarce = isScarceSpots(s.spots_left);
          const n = s.spots_left.toLocaleString(locale === 'fa' ? 'fa-IR' : 'en-US');
          const booked = Math.min(s.spots_booked, 3);
          const countryHint = i % 3 === 1 ? (locale === 'fa' ? 'تهران' : 'Tehran') : null;

          return (
            <button
              key={s.id}
              type="button"
              className="exp-upcoming__card"
              role="listitem"
              onClick={() => onSelect?.(s.id)}
            >
              <span className="exp-upcoming__date">{formatSessionDayLabel(s.starts_at, locale)}</span>
              <span className="exp-upcoming__time">
                {formatSessionTimeRange(s.starts_at, s.ends_at, locale)}
              </span>
              <span className={scarce ? 'exp-spots exp-spots--scarce' : 'exp-spots'}>
                {scarce ? t(m.detail.spotsLeft, { count: n }) : t(m.detail.spotsAvailable, { count: n })}
              </span>
              <div className="exp-upcoming__guests">
                {booked > 0 ? (
                  <div className="exp-upcoming__avatars" aria-hidden>
                    {Array.from({ length: booked }, (_, j) => (
                      <span key={j} className="exp-upcoming__avatar">
                        {String.fromCharCode(65 + ((s.id + j) % 26))}
                      </span>
                    ))}
                  </div>
                ) : null}
                <p className="exp-upcoming__hint muted">
                  {booked === 0
                    ? m.detail.beFirstToBook
                    : booked === 1 && countryHint
                      ? t(m.detail.joinGuestFrom, { country: countryHint })
                      : null}
                </p>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
