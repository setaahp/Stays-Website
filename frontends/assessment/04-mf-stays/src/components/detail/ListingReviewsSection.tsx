import { useEffect, useMemo, useRef, useState, type ComponentType } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { ListingReviewCategories, Review } from '../../api/client';
import {
  IconCheck,
  IconChevronDown,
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

type ReviewSort = 'relevant' | 'newest' | 'highest' | 'lowest';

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
  /** Deep-link from host-reply notification — expand this card */
  focused?: boolean;
  /** Brief visual highlight after scroll */
  highlight?: boolean;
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

function relevantScore(r: Review): number {
  return Number(r.rating) * 20 + Math.min((r.comment?.length ?? 0), 400) / 20;
}

function sortReviews(list: Review[], sort: ReviewSort): Review[] {
  const arr = [...list];
  const byDate = (a: Review, b: Review) => +new Date(b.created_at) - +new Date(a.created_at);
  switch (sort) {
    case 'newest':
      return arr.sort(byDate);
    case 'highest':
      return arr.sort((a, b) => Number(b.rating) - Number(a.rating) || byDate(a, b));
    case 'lowest':
      return arr.sort((a, b) => Number(a.rating) - Number(b.rating) || byDate(a, b));
    case 'relevant':
    default:
      return arr.sort((a, b) => relevantScore(b) - relevantScore(a) || byDate(a, b));
  }
}

/** Shared rating bars + 6 category icons (listing page + show-all modal). */
function ReviewsRatingMatrix({
  reviews,
  hostCategories,
  ariaLabel,
  overallLabel,
  catLabels,
}: {
  reviews: Review[];
  hostCategories?: Partial<ListingReviewCategories> | null;
  ariaLabel: string;
  overallLabel: string;
  catLabels: Record<string, string>;
}) {
  const dist = reviewStarDistribution(reviews);
  const total = reviews.length;
  const categories = reviewCategoryAverages(reviews, hostCategories);

  return (
    <div className="zw-detail-reviews-matrix" aria-label={ariaLabel}>
      <div className="zw-detail-reviews-matrix__overall">
        <span className="zw-detail-reviews-matrix__overall-label">{overallLabel}</span>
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
  );
}

export function ReviewCard({
  review,
  variant = 'listing',
  focused = false,
  highlight = false,
}: ReviewCardProps) {
  const { m, locale, t } = useI18n();
  const [expanded, setExpanded] = useState(focused);
  const [translated, setTranslated] = useState(false);
  const long = review.comment.length > 180;
  const needsTranslate = variant === 'host-profile' && reviewNeedsTranslate(review.comment, locale);
  const location = review.reviewer_location?.trim();
  const memberYear =
    review.reviewer_member_since_year != null ? Number(review.reviewer_member_since_year) : null;
  const memberYears =
    memberYear != null && Number.isFinite(memberYear)
      ? Math.max(0, new Date().getFullYear() - memberYear)
      : null;
  const rating = Number(review.rating);
  const starCount = Math.max(0, Math.min(5, Math.round(rating)));
  const monthYear = formatReviewMonthYear(review.created_at, locale);
  const timeLabel = variant === 'host-profile' ? formatRelativeTime(review.created_at, locale) : monthYear;
  const tripContext = tripContextLabel(review, m.reviews);

  useEffect(() => {
    if (focused) setExpanded(true);
  }, [focused]);

  return (
    <article
      id={`review-${review.id}`}
      className={`zw-host-review-card${highlight ? ' is-focus' : ''}`}
    >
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
          {memberYears != null ? (
            <span className="zw-host-review-card__loc muted">
              {memberYears <= 0
                ? m.detail.reviewerNew
                : t(m.detail.reviewerYears, { count: memberYears })}
            </span>
          ) : location ? (
            <span className="zw-host-review-card__loc muted">{location}</span>
          ) : null}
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
  const [searchParams] = useSearchParams();
  const focusReviewId = Number(searchParams.get('review') || 0) || null;
  const [visible, setVisible] = useState(PAGE);
  const [modalOpen, setModalOpen] = useState(false);
  const [howOpen, setHowOpen] = useState(false);
  const [focusActive, setFocusActive] = useState(false);
  const [sort, setSort] = useState<ReviewSort>('relevant');
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const topicsRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const scrolledRef = useRef(false);
  const total = reviews.length;
  const overall = avgRating ?? (total ? reviews.reduce((s, r) => s + Number(r.rating), 0) / total : 0);
  const catLabels = m.reviews.categories as Record<string, string>;
  const shown = reviews.slice(0, visible);
  const topicLabels = m.detail.reviewTopics as Record<string, string>;
  const amenityCatLabels = m.detail.amenityCategories as Record<string, string>;

  const modalReviews = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = q
      ? reviews.filter((r) => {
          const hay = `${r.comment ?? ''} ${r.host_reply ?? ''} ${r.reviewer_name ?? ''}`.toLowerCase();
          return hay.includes(q);
        })
      : reviews;
    return sortReviews(filtered, sort);
  }, [reviews, searchQuery, sort]);

  // Ensure the deep-linked review is in the visible slice (no modal, no reorder).
  useEffect(() => {
    if (!focusReviewId || !reviews.length) return;
    const idx = reviews.findIndex((r) => Number(r.id) === focusReviewId);
    if (idx < 0) return;
    setVisible((v) => Math.max(v, idx + 1));
  }, [focusReviewId, reviews]);

  // Scroll once to the card + brief highlight (lightweight; no polling / extra fetch).
  useEffect(() => {
    if (!focusReviewId || scrolledRef.current || !reviews.length) return;
    const idx = reviews.findIndex((r) => Number(r.id) === focusReviewId);
    if (idx < 0 || idx >= visible) return;

    let cancelled = false;
    let clearFocus = 0;
    const timer = window.setTimeout(() => {
      if (cancelled) return;
      const el = document.getElementById(`review-${focusReviewId}`);
      if (!el) return;
      scrolledRef.current = true;
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setFocusActive(true);
      clearFocus = window.setTimeout(() => {
        if (!cancelled) setFocusActive(false);
      }, 2600);
    }, 80);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      window.clearTimeout(clearFocus);
    };
  }, [focusReviewId, reviews, visible]);

  useEffect(() => {
    if (!modalOpen) {
      setSort('relevant');
      setSearchOpen(false);
      setSearchQuery('');
      return;
    }
    if (searchOpen) {
      window.setTimeout(() => searchInputRef.current?.focus(), 0);
    }
  }, [modalOpen, searchOpen]);

  // Page-only amenity chips — not real keyword extraction; modal skips this section.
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

  const closeModal = () => setModalOpen(false);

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

          <ReviewsRatingMatrix
            reviews={reviews}
            hostCategories={hostCategories}
            ariaLabel={m.detail.ratingBreakdown}
            overallLabel={m.detail.overallRating}
            catLabels={catLabels}
          />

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
            {shown.map((r) => {
              const isTarget = focusReviewId != null && Number(r.id) === focusReviewId;
              return (
                <ReviewCard
                  key={r.id}
                  review={r}
                  focused={isTarget}
                  highlight={focusActive && isTarget}
                />
              );
            })}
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

      <DetailModal
        open={modalOpen}
        title={m.detail.reviews}
        onClose={closeModal}
        className="zw-detail-modal--reviews"
      >
        <div className="zw-reviews-modal">
          <ReviewsRatingMatrix
            reviews={reviews}
            hostCategories={hostCategories}
            ariaLabel={m.detail.ratingBreakdown}
            overallLabel={m.detail.overallRating}
            catLabels={catLabels}
          />

          <div className="zw-reviews-modal__toolbar">
            <h3 className="zw-reviews-modal__count">
              {t(m.detail.reviewsCountHeading, { count: total })}
            </h3>
            <div className="zw-reviews-modal__actions">
              <label className="zw-reviews-modal__sort">
                <span className="visually-hidden">{m.detail.reviewSortLabel}</span>
                <select
                  value={sort}
                  onChange={(e) => setSort(e.target.value as ReviewSort)}
                  aria-label={m.detail.reviewSortLabel}
                >
                  <option value="relevant">{m.detail.reviewSortRelevant}</option>
                  <option value="newest">{m.detail.reviewSortNewest}</option>
                  <option value="highest">{m.detail.reviewSortHighest}</option>
                  <option value="lowest">{m.detail.reviewSortLowest}</option>
                </select>
                <IconChevronDown size={14} className="zw-reviews-modal__sort-icon" aria-hidden />
              </label>
              <button
                type="button"
                className={`zw-reviews-modal__search-btn${searchOpen ? ' is-active' : ''}`}
                aria-label={m.detail.reviewSearch}
                aria-pressed={searchOpen}
                onClick={() => setSearchOpen((v) => !v)}
              >
                <IconSearch size={18} />
              </button>
            </div>
          </div>

          {searchOpen ? (
            <div className="zw-reviews-modal__search">
              <IconSearch size={16} aria-hidden />
              <input
                ref={searchInputRef}
                type="search"
                className="input"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={m.detail.reviewSearchPlaceholder}
                aria-label={m.detail.reviewSearch}
              />
            </div>
          ) : null}

          {modalReviews.length === 0 ? (
            <p className="muted zw-reviews-modal__empty">{m.detail.reviewSearchEmpty}</p>
          ) : (
            <div className="zw-detail__reviews zw-detail__reviews--modal">
              {modalReviews.map((r) => (
                <ReviewCard key={r.id} review={r} />
              ))}
            </div>
          )}
        </div>
      </DetailModal>

      <DetailModal open={howOpen} title={m.detail.howReviewsWork} onClose={() => setHowOpen(false)}>
        <p className="zw-detail-how-reviews">{m.detail.howReviewsWorkBody}</p>
      </DetailModal>
    </section>
  );
}
