import { useState } from 'react';
import type { ListingReviewCategories, Review } from '../../api/client';
import { IconStar } from '../../design-system/icons';
import { useI18n } from '../../i18n/LocaleContext';
import { formatJalaliShort } from '../../utils/jalaali';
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

const PAGE = 6;

type Props = {
  reviews: Review[];
  avgRating?: number | null;
  hostCategories?: Partial<ListingReviewCategories> | null;
};

function ReviewCard({ review }: { review: Review }) {
  const { m } = useI18n();
  const [expanded, setExpanded] = useState(false);
  const long = review.comment.length > 180;

  return (
    <article className="review-card zw-detail-review-card">
      <div className="review-card__head">
        <div className="review-card__who">
          <div className="review-card__avatar">
            {review.reviewer_avatar_url ? (
              <img src={review.reviewer_avatar_url} alt="" />
            ) : (
              <span>{review.reviewer_name?.charAt(0) ?? '?'}</span>
            )}
          </div>
          <div>
            <strong className="review-card__name">{review.reviewer_name}</strong>
            <span className="review-card__date muted">{formatJalaliShort(review.created_at.slice(0, 10))}</span>
          </div>
        </div>
        <span className="review-card__stars" aria-label={`${review.rating} stars`}>
          <IconStar size={14} filled /> {Number(review.rating).toFixed(1)}
        </span>
      </div>
      <p className={`review-card__body${long && !expanded ? ' is-clamped' : ''}`}>{review.comment}</p>
      {long && !expanded && (
        <button type="button" className="zw-detail-link-btn" onClick={() => setExpanded(true)}>
          {m.detail.showMore}
        </button>
      )}
    </article>
  );
}

export function ListingReviewsSection({ reviews, avgRating, hostCategories }: Props) {
  const { m, t } = useI18n();
  const [visible, setVisible] = useState(PAGE);
  const [modalOpen, setModalOpen] = useState(false);
  const dist = reviewStarDistribution(reviews);
  const total = reviews.length;
  const categories = reviewCategoryAverages(reviews, hostCategories);
  const overall = avgRating ?? (total ? reviews.reduce((s, r) => s + Number(r.rating), 0) / total : 0);
  const catLabels = m.reviews.categories as Record<string, string>;
  const shown = reviews.slice(0, visible);

  return (
    <section className="detail-section" id="reviews">
      <h2>
        {m.detail.reviews}
        {total > 0 && ` · ${t(m.detail.reviewsCount, { count: total })}`}
      </h2>

      {total === 0 && <p className="muted">{m.detail.noReviews}</p>}

      {total > 0 && (
        <>
          <div className="zw-detail-reviews-summary">
            <div className="zw-detail-reviews-score">
              <span className="zw-detail-reviews-score__num">{Number(overall).toFixed(1)}</span>
              <span className="zw-detail-reviews-score__star" aria-hidden>
                <IconStar size={20} filled />
              </span>
            </div>

            <div className="zw-detail-reviews-bars" aria-label={m.detail.ratingBreakdown}>
              {([5, 4, 3, 2, 1] as const).map((star) => {
                const count = dist[star];
                const pct = total ? Math.round((count / total) * 100) : 0;
                return (
                  <div key={star} className="zw-detail-reviews-bars__row">
                    <span>{star}</span>
                    <span className="zw-detail-reviews-bars__track">
                      <span className="zw-detail-reviews-bars__fill" style={{ width: `${pct}%` }} />
                    </span>
                    <span className="muted">{pct}%</span>
                  </div>
                );
              })}
            </div>
          </div>

          {Object.keys(categories).length > 0 && (
            <ul className="zw-detail-reviews-cats">
              {CATEGORY_KEYS.filter((k) => categories[k] != null).map((key) => {
                const value = categories[key] ?? 0;
                const pct = Math.min(100, (value / 5) * 100);
                return (
                  <li key={key} className="zw-detail-reviews-cats__item">
                    <span className="zw-detail-reviews-cats__label">{catLabels[key] ?? key}</span>
                    <span className="zw-detail-reviews-cats__value">{Number(value).toFixed(1)}</span>
                    <span className="zw-detail-reviews-cats__track">
                      <span className="zw-detail-reviews-cats__fill" style={{ width: `${pct}%` }} />
                    </span>
                  </li>
                );
              })}
            </ul>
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
    </section>
  );
}
