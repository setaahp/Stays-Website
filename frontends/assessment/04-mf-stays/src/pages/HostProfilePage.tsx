import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { staysApi, type Listing, type Review } from '../api/client';
import { ListingCard } from '../components/ListingCard';
import { ReviewCard } from '../components/detail/ListingReviewsSection';
import { TravelStampsRow } from '../components/TravelStampsRow';
import { IconChevronLeft, IconStar } from '../design-system/icons';
import { useI18n } from '../i18n/LocaleContext';
import { hostYearsCount, isSuperhost } from '../utils/listingDetail';

const REVIEWS_PER_PAGE = 2;

function asListing(row: Listing, hostId: number): Listing {
  return {
    ...row,
    host_id: row.host_id ?? hostId,
    description: row.description ?? '',
    property_type: row.property_type || 'apartment',
    room_type: row.room_type || 'entire_place',
    country: row.country || '',
    cleaning_fee: row.cleaning_fee ?? 0,
    max_guests: row.max_guests ?? 2,
    bedrooms: row.bedrooms ?? 1,
    beds: row.beds ?? 1,
    baths: row.baths ?? 1,
    amenities: row.amenities ?? [],
    photos: row.photos?.length
      ? row.photos
      : ['https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?w=800'],
    avg_rating: row.avg_rating ?? null,
    review_count: row.review_count ?? 0,
  };
}

export function HostProfilePage() {
  const { m, t } = useI18n();
  const { id } = useParams();
  const [host, setHost] = useState<Awaited<ReturnType<typeof staysApi.getHostProfile>>['data'] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reviewPage, setReviewPage] = useState(0);

  useEffect(() => {
    if (!id) return;
    setReviewPage(0);
    staysApi
      .getHostProfile(Number(id))
      .then((r) => setHost(r.data))
      .catch((e) => setError(e.message));
  }, [id]);

  const reviews = host?.reviews ?? [];
  const reviewPages = Math.max(1, Math.ceil(reviews.length / REVIEWS_PER_PAGE));
  const reviewSlice = useMemo(() => {
    const start = reviewPage * REVIEWS_PER_PAGE;
    return reviews.slice(start, start + REVIEWS_PER_PAGE);
  }, [reviews, reviewPage]);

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

  const firstName = host.full_name.split(/\s+/)[0] || host.full_name;
  const superhost = isSuperhost(host);
  const years = hostYearsCount(host);
  const listings = (host.listings ?? []).map((l) => asListing(l, host.id));
  const travelPlaces = host.travel_places ?? [];
  const showStamps = host.travel_stamps_public !== false && travelPlaces.length > 0;

  return (
    <div className="page detail-page zw-host-profile">
      <div className="container zw-host-profile__wrap">
        <Link to="/" className="detail-back zw-host-profile__back">
          <span className="detail-back__icon" aria-hidden>
            <IconChevronLeft size={16} />
          </span>
          {m.detail.back}
        </Link>

        <header className="zw-host-profile__summary">
          <div className="zw-host-profile__identity">
            <div className="zw-host-profile__avatar" aria-hidden>
              {host.avatar_url ? <img src={host.avatar_url} alt="" /> : <span>{host.full_name.charAt(0)}</span>}
            </div>
            <div className="zw-host-profile__id-text">
              <h1 className="zw-host-profile__name">{host.full_name}</h1>
              <div className="zw-host-profile__badges">
                {superhost ? <span className="zw-host-profile__badge">{m.card.badgeSuperhost}</span> : null}
                {host.identity_verified || host.email_verified ? (
                  <span className="zw-host-profile__badge zw-host-profile__badge--soft">
                    {m.profile.identityVerified}
                  </span>
                ) : null}
              </div>
              {host.profile_intro ? <p className="zw-host-profile__intro">{host.profile_intro}</p> : null}
            </div>
          </div>

            <div className="zw-host-profile__stats">
              <div className="zw-host-profile__stat">
                <strong>
                  {Number(host.avg_rating).toFixed(2)}
                  <IconStar size={14} filled className="zw-host-profile__stat-star" />
                </strong>
                <span>{m.profile.ratingStat}</span>
              </div>
              <div className="zw-host-profile__stat">
                <strong>{years > 0 ? years : '—'}</strong>
                <span>{years > 0 ? m.detail.yearsHostingLabel : m.detail.newHost}</span>
              </div>
            </div>
        </header>

        <section className="zw-host-profile__section">
          <h2 className="zw-host-profile__heading">{t(m.profile.hostReviewsHeading, { name: firstName })}</h2>

          {reviews.length === 0 ? (
            <p className="muted">{m.detail.noReviews}</p>
          ) : (
            <>
              <div className="zw-host-profile__reviews">
                {reviewSlice.map((r: Review) => (
                  <ReviewCard key={r.id} review={r} variant="host-profile" />
                ))}
              </div>
              <div className="zw-host-profile__pager">
                {reviewPages > 1 ? (
                  <button
                    type="button"
                    className="zw-stamps__arrow"
                    disabled={reviewPage <= 0}
                    onClick={() => setReviewPage((p) => Math.max(0, p - 1))}
                    aria-label={m.search.back}
                  >
                    ‹
                  </button>
                ) : null}
                <span className="muted">
                  {t(m.profile.reviewPager, {
                    showing: String(reviewSlice.length),
                    total: String(reviews.length),
                    page: String(reviewPage + 1),
                    pages: String(reviewPages),
                  })}
                </span>
                {reviewPages > 1 ? (
                  <button
                    type="button"
                    className="zw-stamps__arrow"
                    disabled={reviewPage >= reviewPages - 1}
                    onClick={() => setReviewPage((p) => Math.min(reviewPages - 1, p + 1))}
                    aria-label={m.search.next}
                  >
                    ›
                  </button>
                ) : null}
              </div>
            </>
          )}
        </section>

        {showStamps ? (
          <section className="zw-host-profile__section">
            <h2 className="zw-host-profile__heading">{t(m.profile.whereNameBeen, { name: firstName.toUpperCase() })}</h2>
            <TravelStampsRow places={travelPlaces} pageSize={4} showPager variant="public" />
          </section>
        ) : null}

        <section className="zw-host-profile__section">
          <h2 className="zw-host-profile__heading">{t(m.profile.hostListingsHeading, { name: firstName })}</h2>
          {listings.length === 0 ? (
            <p className="muted">{m.host.noListings}</p>
          ) : (
            <div className="card-grid zw-host-profile__listings">
              {listings.map((l) => (
                <ListingCard key={l.id} listing={l} staticPhoto attribution="direct" />
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
