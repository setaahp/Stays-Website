import { useRef, useState, type ComponentType } from 'react';
import type { ListingReviewCategories, Review } from '../../api/client';
import {
  IconCheck,
  IconChevronRight,
  IconMapPin,
  IconSearch,
  IconSpray,
  IconStar,
  IconTag,
  IconTalk,
  type IconProps,
} from '../../design-system/icons';
import { useI18n } from '../../i18n/LocaleContext';
import { groupAmenitiesForDetail } from '../../utils/amenityCatalog';
import { formatJalaliMonthTitle, isoToJalali } from '../../utils/jalaali';
import { formatRelativeTime, reviewNeedsTranslate } from '../../utils/relativeTime';
import { reviewCategoryAverages, reviewStarDistribution } from '../../utils/listingDetail';
import { DetailModal } from './DetailModal';

const CATEGORY_KEYS: Array<keyof ListingReviewCategories> = [
  'cleanliness',
  'accuracy',
  'check_in',
  'communication',
  'location',
  'value',
];

const CATEGORY_ICONS: Record<keyof ListingReviewCategories, ComponentType<IconProps>> = {
  cleanliness: IconSpray,
  accuracy: IconCheck,
  check_in: IconSearch,
  communication: IconTalk,
  location: IconMapPin,
  value: IconTag,
};

const PAGE = 6;

type Props = {
  reviews: Review[];
  avgRating?: number | null;
  hostCategories?: Partial<ListingReviewCategories> | null;
  guestFavorite?: boolean;
  amenities?: string[];
};

type ReviewCardProps = {
  review: Review;
  /** Airbnb-style host profile: relative time + optional translate stub */
  variant?: 'listing' | 'host-profile';
};

function Laurel({ flip }: { flip?: boolean }) {
  return (
    <svg
      className={`zw-detail-laurel${flip ? ' is-flip' : ''}`}
      viewBox="0 0 40 64"
      width="36"
      height="56"
      aria-hidden
    >
      <path
        fill="currentColor"
        d="M20 60c-1.2-6.5-3.8-12-7.2-17.2-2.8-4.2-5.8-7.8-7.6-12.2C3.2 25.8 3 20.2 5.4 15.4c2-3.8 5.4-6.6 9.4-7.6-1.8 3.2-2.4 6.8-1.6 10.2.8 3.6 2.8 6.8 5.2 9.6 2.8 3.4 5.4 7 7 11.2 1.4 3.6 2 7.6 1.6 11.6-.2 3.2-.8 6.4-2 9.6h-5z"
      />
      <path
        fill="currentColor"
        opacity="0.85"
        d="M18 52c-.6-4.2-2-8-4.2-11.4-1.8-2.8-3.8-5.2-5-8.2-1.4-3.4-1.4-7-.2-10.2.8-2.2 2.4-4 4.4-5-1 2.2-1.2 4.6-.6 6.8.8 2.6 2.2 4.8 4 6.8 2.2 2.4 4.2 5.2 5.4 8.4 1 2.6 1.4 5.4 1.2 8.2-.2 2.2-.6 4.4-1.4 6.6H18z"
      />
    </svg>
  );
}

function formatReviewMonthYear(iso: string, locale: string): string {
  const day = iso.slice(0, 10);
  if (locale === 'fa') {
    const j = isoToJalali(day);
    return formatJalaliMonthTitle(j.year, j.month);
  }
  const d = new Date(`${day}T12:00:00`);
  if (Number.isNaN(d.getTime())) return day;
  return d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
}

function tripContextLabel(
  review: Review,
  labels: {
    stayedFewNights: string;
    stayedAboutAWeek: string;
    stayedWithKids: string;
    stayedWithGroup: string;
    stayedAMonth: string;
  },
): string | null {
  const nights = review.stay_nights != null ? Number(review.stay_nights) : null;
  const guests = review.stay_guests != null ? Number(review.stay_guests) : null;

  if (guests != null && guests >= 4) return labels.stayedWithGroup;
  if (guests != null && guests >= 3) return labels.stayedWithKids;
  if (nights != null) {
    if (nights >= 28) return labels.stayedAMonth;
    if (nights >= 5) return labels.stayedAboutAWeek;
    return labels.stayedFewNights;
  }

  const fallback = [
    labels.stayedFewNights,
    labels.stayedWithKids,
    labels.stayedAboutAWeek,
    labels.stayedWithGroup,
  ];
  return fallback[Math.abs(review.id) % fallback.length] ?? null;
}

export function ReviewCard({ review, variant = 'listing' }: ReviewCardProps) {
  const { m, locale } = useI18n();
  const [expanded, setExpanded] = useState(false);
  const [translated, setTranslated] = useState(false);
  const long = review.comment.length > 180;
  const needsTranslate = variant === 'host-profile' && reviewNeedsTranslate(review.comment, locale);
  const location = review.reviewer_location?.trim();
  const rating = Number(review.rating);
  const starCount = Math.max(0, Math.min(5, Math.round(rating)));
  const monthYear = formatReviewMonthYear(review.created_at, locale);
  const timeLabel = variant === 'host-profile' ? formatRelativeTime(review.created_at, locale) : monthYear;
  const tripContext = tripContextLabel(review, m.reviews);

  return (
    <article className="zw-host-review-card">
      <div className="zw-host-review-card__top">
        <div className="zw-host-review-card__avatar" aria-hidden>
          {review.reviewer_avatar_url ? (
            <img src={review.reviewer_avatar_url} alt="" />
          ) : (
            <span>{review.reviewer_name?.charAt(0) ?? '?'}</span>
          )}
        </div>
        <div className="zw-host-review-card__meta">
          <strong className="zw-host-review-card__name">{review.reviewer_name}</strong>
          {location ? <span className="zw-host-review-card__loc muted">{location}</span> : null}
        </div>
      </div>

      <div className="zw-host-review-card__rating-line">
        <span className="zw-host-review-card__stars" aria-label={`${rating} stars`}>
          {Array.from({ length: 5 }, (_, i) => (
            <IconStar key={i} size={12} filled={i < starCount} />
          ))}
        </span>
        <span className="zw-host-review-card__sep" aria-hidden>
          ·
        </span>
        <time dateTime={review.created_at}>{timeLabel}</time>
        {tripContext ? (
          <>
            <span className="zw-host-review-card__sep" aria-hidden>
              ·
            </span>
            <span>{tripContext}</span>
          </>
        ) : null}
      </div>

      <p className={`zw-host-review-card__body${long && !expanded ? ' is-clamped' : ''}`}>
        {translated ? m.profile.translateStub : review.comment}
      </p>

      <div className="zw-host-review-card__foot">
        {long && !expanded ? (
          <button type="button" className="zw-detail-link-btn" onClick={() => setExpanded(true)}>
            {m.detail.showMore}
          </button>
        ) : null}
        {needsTranslate ? (
          <button
            type="button"
            className="zw-detail-link-btn zw-host-review-card__translate"
            onClick={() => setTranslated((v) => !v)}
          >
            {translated ? m.profile.showOriginal : m.profile.translate}
          </button>
        ) : null}
      </div>

      {variant === 'listing' && review.host_reply?.trim() ? (
        <aside className="zw-detail-review-reply">
          <strong>{m.reviews.hostReplyLabel}</strong>
          <p>{review.host_reply}</p>
        </aside>
      ) : null}
    </article>
  );
}

export function ListingReviewsSection({
  reviews,
  avgRating,
  hostCategories,
  guestFavorite = false,
  amenities = [],
}: Props) {
  const { m, t } = useI18n();
  const [visible, setVisible] = useState(PAGE);
  const [modalOpen, setModalOpen] = useState(false);
  const [howOpen, setHowOpen] = useState(false);
  const topicsRef = useRef<HTMLDivElement>(null);
  const dist = reviewStarDistribution(reviews);
  const total = reviews.length;
  const categories = reviewCategoryAverages(reviews, hostCategories);
  const overall = avgRating ?? (total ? reviews.reduce((s, r) => s + Number(r.rating), 0) / total : 0);
  const catLabels = m.reviews.categories as Record<string, string>;
  const shown = reviews.slice(0, visible);
  const topicLabels = m.detail.reviewTopics as Record<string, string>;
  const amenityCatLabels = m.detail.amenityCategories as Record<string, string>;

  const topics = (() => {
    const groups = groupAmenitiesForDetail(amenities);
    if (!groups.length || total === 0) return [];
    return groups.slice(0, 8).map((g, i) => ({
      id: g.titleKey,
      label: topicLabels[g.titleKey] ?? amenityCatLabels[g.titleKey] ?? g.title,
      count: Math.max(1, Math.min(total, g.items.length + Math.max(0, total - i * 2))),
    }));
  })();

  const scrollTopics = () => {
    const el = topicsRef.current;
    if (!el) return;
    const dir = getComputedStyle(el).direction === 'rtl' ? -1 : 1;
    el.scrollBy({ left: dir * Math.min(280, el.clientWidth * 0.7), behavior: 'smooth' });
  };

  return (
    <section className="detail-section" id="reviews">
      {total === 0 && (
        <>
          <h2>{m.detail.reviews}</h2>
          <p className="muted">{m.detail.noReviews}</p>
        </>
      )}

      {total > 0 && (
        <>
          {guestFavorite ? (
            <div className="zw-detail-gf-hero">
              <div className="zw-detail-gf-hero__score">
                <Laurel />
                <span className="zw-detail-gf-hero__num">{Number(overall).toFixed(2)}</span>
                <Laurel flip />
              </div>
              <h2 className="zw-detail-gf-hero__title">{m.filtersModal.guestFavorite}</h2>
              <p className="zw-detail-gf-hero__sub muted">{m.detail.guestFavoriteBlurb}</p>
              <button type="button" className="zw-detail-link-btn zw-detail-gf-hero__how" onClick={() => setHowOpen(true)}>
                {m.detail.howReviewsWork}
              </button>
            </div>
          ) : (
            <h2>
              {m.detail.reviews}
              {` · ${t(m.detail.reviewsCount, { count: total })}`}
            </h2>
          )}

          <div className="zw-detail-reviews-matrix" aria-label={m.detail.ratingBreakdown}>
            <div className="zw-detail-reviews-matrix__overall">
              <span className="zw-detail-reviews-matrix__overall-label">{m.detail.overallRating}</span>
              <div className="zw-detail-reviews-bars">
                {([5, 4, 3, 2, 1] as const).map((star) => {
                  const count = dist[star];
                  const pct = total ? Math.round((count / total) * 100) : 0;
                  return (
                    <div key={star} className="zw-detail-reviews-bars__row">
                      <span>{star}</span>
                      <span className="zw-detail-reviews-bars__track">
                        <span className="zw-detail-reviews-bars__fill" style={{ width: `${pct}%` }} />
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {CATEGORY_KEYS.map((key) => {
              const value = categories[key];
              const Icon = CATEGORY_ICONS[key];
              const display = value != null ? Number(value).toFixed(1) : '—';
              return (
                <div key={key} className="zw-detail-reviews-matrix__cat">
                  <span className="zw-detail-reviews-matrix__cat-value">{display}</span>
                  <span className="zw-detail-reviews-matrix__cat-label">{catLabels[key] ?? key}</span>
                  <span className="zw-detail-reviews-matrix__cat-icon" aria-hidden>
                    <Icon size={28} />
                  </span>
                </div>
              );
            })}
          </div>

          {topics.length > 0 && (
            <div className="zw-detail-review-topics">
              <div className="zw-detail-review-topics__scroller" ref={topicsRef}>
                {topics.map((topic) => (
                  <span key={topic.id} className="zw-detail-review-topics__pill">
                    <span>{topic.label}</span>
                    <span className="zw-detail-review-topics__count">{topic.count}</span>
                  </span>
                ))}
              </div>
              <button
                type="button"
                className="zw-detail-review-topics__next"
                onClick={scrollTopics}
                aria-label={m.detail.showMore}
              >
                <IconChevronRight size={18} />
              </button>
            </div>
          )}

          <div className="zw-detail__reviews">
            {shown.map((r) => (
              <ReviewCard key={r.id} review={r} />
            ))}
          </div>

          {visible < total && (
            <button type="button" className="btn btn-outline zw-detail-reviews-more" onClick={() => setVisible((v) => v + PAGE)}>
              {m.detail.showMore}
            </button>
          )}

          {total > PAGE && (
            <button type="button" className="zw-detail-link-btn zw-detail-reviews-all" onClick={() => setModalOpen(true)}>
              {t(m.detail.showAllReviews, { count: total })}
            </button>
          )}
        </>
      )}

      <DetailModal open={modalOpen} title={m.detail.reviews} onClose={() => setModalOpen(false)} className="zw-detail-modal--reviews">
        <div className="zw-detail__reviews zw-detail__reviews--modal">
          {reviews.map((r) => (
            <ReviewCard key={r.id} review={r} />
          ))}
        </div>
      </DetailModal>

      <DetailModal open={howOpen} title={m.detail.howReviewsWork} onClose={() => setHowOpen(false)}>
        <p className="zw-detail-how-reviews">{m.detail.howReviewsWorkBody}</p>
      </DetailModal>
    </section>
  );
}
