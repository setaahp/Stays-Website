import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { staysApi, type Listing, type Review } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useCurrency } from '../context/CurrencyContext';
import {
  AvailabilityCalendar,
  dualMonthBounds,
} from '../components/AvailabilityCalendar';
import { BookingWidget } from '../components/BookingWidget';
import { ExperienceBookingWidget } from '../components/ExperienceBookingWidget';
import { ExperienceUpcomingRow } from '../components/ExperienceUpcomingRow';
import { ExperienceHostCard } from '../components/ExperienceHostCard';
import { ExperienceWhatYoullDo } from '../components/ExperienceWhatYoullDo';
import { ServiceBookingWidget } from '../components/ServiceBookingWidget';
import { useListingSessions } from '../hooks/useListingSessions';
import { ListingGallery } from '../components/ListingGallery';
import { type GuestCounts, totalPayingGuests } from '../components/GuestCountsPicker';
import { useI18n } from '../i18n/LocaleContext';
import { ListingRow } from '../components/ListingRow';
import { DetailShareSave } from '../components/detail/DetailShareSave';
import { ListingHighlights } from '../components/detail/ListingHighlights';
import { ListingDescription } from '../components/detail/ListingDescription';
import { ListingSleeping } from '../components/detail/ListingSleeping';
import { ListingAmenitiesPanel } from '../components/detail/ListingAmenitiesPanel';
import { ListingReviewsSection } from '../components/detail/ListingReviewsSection';
import { DetailLocationMap } from '../components/detail/DetailLocationMap';
import { ListingHostSection } from '../components/detail/ListingHostSection';
import { ListingHouseRules } from '../components/detail/ListingHouseRules';
import { ListingCancellation } from '../components/detail/ListingCancellation';
import { ListingSafety } from '../components/detail/ListingSafety';
import {
  availabilityModelFromApi,
  calcStayPricing,
  emptyAvailabilityModel,
  selectDateRange,
  type AvailabilityModel,
} from '../bookingCalendar';
import { pushRecentListing } from '../utils/recentListings';
import { assertNotSelfBook } from '../utils/assertNotSelfBook';
import {
  hostShabaGuestBlockHint,
  hostShabaGuestBlockMessage,
} from '../utils/hostShabaGuestMessage';
import { isOfferingGuestBookable } from '../config/launchScope';
import { ensureVerifiedGuest, currentVerifiedUser } from '../utils/ensureVerifiedGuest';
import { guestNeedsEmailVerifyForBooking } from '../utils/guestEmailVerified';
import { ensureGalleryPhotos } from '../utils/ensureGalleryPhotos';
import { localizeStaySelectionError } from '../utils/localizeStaySelectionError';
import { listingInstantNightMarkers } from '../utils/instantBook';
import { todayJalali } from '../utils/jalaali';
import { useWishlistHeart } from '../hooks/useWishlistHeart';
import {
  deriveBedroomCards,
  deriveListingHighlights,
  hostYearsCount,
  isGuestFavorite,
  isSuperhost,
  propertyTypeLabel,
} from '../utils/listingDetail';
import {
  bookingSourceFromQuery,
  rememberBookingSource,
} from '../utils/bookingSource';

function GuestFavoriteLaurels() {
  return (
    <span className="zw-detail-gf-inline__laurels" aria-hidden>
      <svg viewBox="0 0 40 64" width="22" height="34">
        <path
          fill="currentColor"
          d="M20 60c-1.2-6.5-3.8-12-7.2-17.2-2.8-4.2-5.8-7.8-7.6-12.2C3.2 25.8 3 20.2 5.4 15.4c2-3.8 5.4-6.6 9.4-7.6-1.8 3.2-2.4 6.8-1.6 10.2.8 3.6 2.8 6.8 5.2 9.6 2.8 3.4 5.4 7 7 11.2 1.4 3.6 2 7.6 1.6 11.6-.2 3.2-.8 6.4-2 9.6h-5z"
        />
      </svg>
      <svg viewBox="0 0 40 64" width="22" height="34" className="is-flip">
        <path
          fill="currentColor"
          d="M20 60c-1.2-6.5-3.8-12-7.2-17.2-2.8-4.2-5.8-7.8-7.6-12.2C3.2 25.8 3 20.2 5.4 15.4c2-3.8 5.4-6.6 9.4-7.6-1.8 3.2-2.4 6.8-1.6 10.2.8 3.6 2.8 6.8 5.2 9.6 2.8 3.4 5.4 7 7 11.2 1.4 3.6 2 7.6 1.6 11.6-.2 3.2-.8 6.4-2 9.6h-5z"
        />
      </svg>
    </span>
  );
}

export function ListingDetailPage() {
  const { m, t, locale } = useI18n();
  const { formatPrice } = useCurrency();
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const { user } = useAuth();
  const nav = useNavigate();

  useEffect(() => {
    const from = bookingSourceFromQuery(searchParams.get('from'));
    if (from) rememberBookingSource(from);
  }, [searchParams]);
  const [listing, setListing] = useState<Listing | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [checkIn, setCheckIn] = useState('');
  const [checkOut, setCheckOut] = useState('');
  const [guestCounts, setGuestCounts] = useState<GuestCounts>({
    adults: 1,
    children: 0,
    infants: 0,
    pets: 0,
  });
  const [error, setError] = useState<string | null>(null);
  const [booking, setBooking] = useState(false);
  const todayJ = todayJalali();
  const [calYear, setCalYear] = useState(todayJ.year);
  const [calMonth, setCalMonth] = useState(todayJ.month);
  const [availModel, setAvailModel] = useState<AvailabilityModel>(() => emptyAvailabilityModel());
  const [datesHeld, setDatesHeld] = useState(false);
  const [nearby, setNearby] = useState<Listing[]>([]);
  const lockIdRef = useRef<number | null>(null);
  const [expSessionId, setExpSessionId] = useState<number | null>(null);
  const [expDatesOpenReq, setExpDatesOpenReq] = useState(0);

  const expListingId =
    listing && (listing.offering_type ?? 'home') === 'experience' ? listing.id : null;
  const { sessions: expSessions, error: expSessionsError } = useListingSessions(expListingId);

  const { toggleWishlist, wishlistModal } = useWishlistHeart((id, wishlisted) => {
    setListing((prev) => (prev && prev.id === id ? { ...prev, is_wishlisted: wishlisted } : prev));
  });

  useEffect(() => {
    if (!id) return;
    const from = bookingSourceFromQuery(searchParams.get('from')) ?? undefined;
    staysApi
      .getListing(Number(id), from ? { from } : undefined)
      .then((r) => {
        setListing(r.data);
        setReviews(r.reviews);
        pushRecentListing(Number(id));
        if (r.data.city) {
          staysApi
            .searchListings({ city: r.data.city, guests: '1' })
            .then((near) =>
              setNearby(
                near.data
                  .filter((l) => l.id !== r.data.id && (l.offering_type === 'experience' || l.offering_type === 'home'))
                  .slice(0, 8),
              ),
            )
            .catch(() => setNearby([]));
        }
      })
      .catch((e) => setError(e.message));
  }, [id]);

  const refreshCalendar = () => {
    if (!id) return;
    const { from, to } = dualMonthBounds(calYear, calMonth);
    return staysApi
      .getAvailability(Number(id), from, to)
      .then((r) => {
        setAvailModel(availabilityModelFromApi(r.data));
      })
      .catch(() => {
        setAvailModel(emptyAvailabilityModel());
      });
  };

  useEffect(() => {
    if (!id || !listing) return;
    const kind = listing.offering_type ?? 'home';
    if (kind !== 'home') return;
    void refreshCalendar();
  }, [id, calYear, calMonth, listing?.offering_type, user?.id]);

  useEffect(() => {
    if (!id || !listing || (listing.offering_type ?? 'home') !== 'home') return;
    const onFocus = () => {
      void refreshCalendar();
    };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [id, listing?.id, listing?.offering_type, calYear, calMonth, user?.id]);

  useEffect(() => {
    if (!listing || (listing.offering_type ?? 'home') !== 'home') return;
    if (!checkIn || !checkOut || !user) {
      setDatesHeld(false);
      return;
    }

    let cancelled = false;
    staysApi
      .createSoftLock({ listing_id: listing.id, check_in: checkIn, check_out: checkOut })
      .then((r) => {
        if (cancelled) return;
        lockIdRef.current = r.data.id;
        setDatesHeld(true);
        void refreshCalendar();
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setDatesHeld(false);
        setError(err instanceof Error ? err.message : m.detail.holdDatesError);
      });

    return () => {
      cancelled = true;
      setDatesHeld(false);
      const lockId = lockIdRef.current;
      lockIdRef.current = null;
      if (lockId) staysApi.releaseSoftLock(lockId).catch(() => {});
    };
  }, [listing?.id, listing?.offering_type, checkIn, checkOut, user?.id]);

  const onSelectDate = (date: string) => {
    const next = selectDateRange(date, { checkIn, checkOut }, availModel);
    if (next.error || next.errorCode) {
      setError(localizeStaySelectionError(next, m, t));
      return;
    }
    setError(null);
    setCheckIn(next.checkIn);
    setCheckOut(next.checkOut);
  };

  const clearDateSelection = () => {
    const lockId = lockIdRef.current;
    lockIdRef.current = null;
    if (lockId) void staysApi.releaseSoftLock(lockId);
    setCheckIn('');
    setCheckOut('');
    setError(null);
    setDatesHeld(false);
    void refreshCalendar();
  };

  const onBookExperience = async (payload: { session_id: number; guests: number }) => {
    if (!isOfferingGuestBookable('experience')) return;
    if (!user) {
      nav('/login');
      return;
    }
    if (!listing) return;
    setBooking(true);
    setError(null);
    try {
      const selfBookOk = assertNotSelfBook(listing.host_id, user.id, m.detail.cannotBookOwnListing);
      if (!selfBookOk.ok) {
        setError(selfBookOk.error);
        return;
      }
      const booker = await currentVerifiedUser(user);
      if (guestNeedsEmailVerifyForBooking(booker)) {
        setError(m.detail.guestEmailVerifyRequired);
        return;
      }
      const verifiedOk = ensureVerifiedGuest(listing.require_verified_guest, booker, {
        required: m.detail.verifiedGuestRequired,
      });
      if (!verifiedOk.ok) {
        setError(verifiedOk.error);
        return;
      }
      await staysApi.book({
        listing_id: listing.id,
        session_id: payload.session_id,
        guests: payload.guests,
        booking_kind: 'experience',
      });
      nav('/trips');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : m.detail.bookingTaken);
    } finally {
      setBooking(false);
    }
  };

  const onBookService = async (payload: {
    session_id: number;
    service_address: string;
    service_type: string;
    guests: number;
  }) => {
    if (!isOfferingGuestBookable('service')) return;
    if (!user) {
      nav('/login');
      return;
    }
    if (!listing) return;
    setBooking(true);
    setError(null);
    try {
      const selfBookOk = assertNotSelfBook(listing.host_id, user.id, m.detail.cannotBookOwnListing);
      if (!selfBookOk.ok) {
        setError(selfBookOk.error);
        return;
      }
      const booker = await currentVerifiedUser(user);
      if (guestNeedsEmailVerifyForBooking(booker)) {
        setError(m.detail.guestEmailVerifyRequired);
        return;
      }
      const verifiedOk = ensureVerifiedGuest(listing.require_verified_guest, booker, {
        required: m.detail.verifiedGuestRequired,
      });
      if (!verifiedOk.ok) {
        setError(verifiedOk.error);
        return;
      }
      await staysApi.book({
        listing_id: listing.id,
        session_id: payload.session_id,
        service_address: payload.service_address,
        service_type: payload.service_type,
        guests: payload.guests,
        booking_kind: 'service',
      });
      nav('/trips', { state: { awaitingHost: true } });
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : m.detail.bookingTaken,
      );
    } finally {
      setBooking(false);
    }
  };

  const onBook = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) {
      nav('/login');
      return;
    }
    if (!listing || !checkIn || !checkOut) return;
    if (guestNeedsEmailVerifyForBooking(user)) {
      setError(m.detail.guestEmailVerifyRequired);
      return;
    }
    if (listing.host_payouts_ready === false) {
      setError(
        hostShabaGuestBlockMessage(listing, m.detail) ?? m.detail.hostShabaNotRegistered,
      );
      return;
    }
    setBooking(true);
    setError(null);
    try {
      const selfBookOk = assertNotSelfBook(listing.host_id, user.id, m.detail.cannotBookOwnListing);
      if (!selfBookOk.ok) {
        setError(selfBookOk.error);
        return;
      }
      const q = new URLSearchParams({
        listingId: String(listing.id),
        checkIn,
        checkOut,
        adults: String(guestCounts.adults),
        children: String(guestCounts.children),
        infants: String(guestCounts.infants),
        pets: String(guestCounts.pets),
      });
      // Soft lock cleanup on unmount; checkout recreates the hold.
      nav(`/checkout?${q}`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : m.detail.bookingTaken);
    } finally {
      setBooking(false);
    }
  };

  if (!listing) {
    return (
      <div className="container page detail-page">
        {error ? <p className="error">{error}</p> : <p className="muted">{m.detail.loading}</p>}
      </div>
    );
  }

  const offering = listing.offering_type ?? 'home';
  const isHome = offering === 'home';
  const isExperience = offering === 'experience';
  const isService = offering === 'service';
  const instantNightMarkers = listingInstantNightMarkers(listing);
  const photos = ensureGalleryPhotos(listing.photos);
  const cityLine = `${listing.city}، ${listing.country}`;
  const host = listing.host_profile;
  const highlights = deriveListingHighlights(listing);
  const bedroomCards = isHome ? deriveBedroomCards(listing) : [];
  const superhost = isSuperhost(host);
  const hostYears = host ? hostYearsCount(host) : 0;
  const guestFavorite = isGuestFavorite({
    avg_rating: listing.avg_rating,
    review_count: listing.review_count ?? reviews.length,
  });
  const entireTitle = isHome
    ? t(m.detail.entirePlaceIn, {
        type: propertyTypeLabel(listing.property_type || 'house', locale),
        city: listing.city,
        country: listing.country,
      })
    : listing.title;
  const capacityLine = isHome
    ? [
        `${listing.max_guests} ${m.detail.guests}`,
        `${listing.bedrooms} ${m.detail.bedrooms}`,
        `${listing.beds} ${m.detail.beds}`,
        `${listing.baths} ${m.detail.baths}`,
      ].join(' · ')
    : null;

  const priceUnit = isExperience
    ? m.detail.perPerson
    : isService
      ? m.detail.perSession
      : m.detail.perNight;
  const priceAmount = listing.price_per_night;
  const stayPricing =
    checkIn && checkOut
      ? calcStayPricing({
          checkIn,
          checkOut,
          pricePerNight: priceAmount,
          cleaningFee: listing.cleaning_fee ?? 0,
          priceOverrides: listing.price_overrides ?? undefined,
          discounts: listing.pricing_discounts ?? undefined,
        })
      : null;
  const nights = stayPricing?.nights ?? 0;
  const staySubtotal = stayPricing?.subtotal ?? 0;
  const stayServiceFee = stayPricing?.serviceFee ?? 0;
  const stayTotal = stayPricing?.total ?? 0;
  const hostName = listing.host_name ?? host?.full_name ?? 'میزبان';
  const hostPayoutsReady = listing.host_payouts_ready !== false;
  const hostShabaBlockMsg = hostShabaGuestBlockMessage(listing, m.detail);
  const hostShabaBlockHint = hostShabaGuestBlockHint(listing.host_shaba_verification_status, m.detail);

  const bookingPanel = (
    <>
      {listing.require_verified_guest && (
        <p className="zw-verified-guest-note muted">
          {m.detail.requireVerifiedGuestNote}{' '}
          <Link to="/profile">{m.detail.goVerify}</Link>
        </p>
      )}
      {isExperience && isOfferingGuestBookable('experience') ? (
        <div className="booking-sticky zw-booking-card" id="exp-booking">
          <ExperienceBookingWidget
            listingId={listing.id}
            pricePerPerson={listing.price_per_night}
            maxGuests={listing.max_guests}
            guestCounts={guestCounts}
            onGuestCountsChange={setGuestCounts}
            onBook={onBookExperience}
            booking={booking}
            error={error}
            sessions={expSessions}
            sessionsError={expSessionsError}
            cancellationPolicy={listing.cancellation_policy}
            selectedSessionId={expSessionId}
            onSelectedSessionIdChange={setExpSessionId}
            datesOpenRequest={expDatesOpenReq}
          />
        </div>
      ) : isService && isOfferingGuestBookable('service') ? (
        <div className="booking-sticky zw-booking-card">
          <ServiceBookingWidget
            listing={listing}
            guestCounts={guestCounts}
            onGuestCountsChange={setGuestCounts}
            onBook={onBookService}
            booking={booking}
            error={error}
          />
        </div>
      ) : isExperience || isService ? (
        <div className="booking-sticky zw-booking-card" id="exp-booking">
          <p className="zw-booking-card__title">{m.detail.bookingComingSoon}</p>
          <p className="muted">{m.detail.bookingComingSoonHint}</p>
        </div>
      ) : (
        <BookingWidget
          listingId={listing.id}
          pricePerNight={listing.price_per_night}
          cleaningFee={listing.cleaning_fee ?? 0}
          maxGuests={listing.max_guests}
          avgRating={listing.avg_rating}
          reviewCount={listing.review_count ?? reviews.length}
          cancellationPolicy={listing.cancellation_policy}
          checkIn={checkIn}
          checkOut={checkOut}
          guestCounts={guestCounts}
          priceOverrides={listing.price_overrides ?? undefined}
          discounts={listing.pricing_discounts ?? undefined}
          availModel={availModel}
          instantDates={instantNightMarkers}
          calYear={calYear}
          calMonth={calMonth}
          onMonthChange={(y, m) => {
            setCalYear(y);
            setCalMonth(m);
          }}
          onCheckInChange={setCheckIn}
          onCheckOutChange={setCheckOut}
          onGuestCountsChange={setGuestCounts}
          onBook={onBook}
          booking={booking}
          error={error}
          hostPayoutsReady={hostPayoutsReady}
          hostPayoutBlockedMessage={hostShabaBlockMsg ?? undefined}
          hostPayoutBlockedHint={hostShabaBlockHint}
          onSelectDate={onSelectDate}
          onClearDates={clearDateSelection}
        />
      )}
    </>
  );

  return (
    <div className="page detail-page zw-detail">
      <div className="zw-detail__shell">
        <header className="zw-detail__header">
          <div className="zw-detail__header-main">
            {!isHome && <h1 className="zw-detail__title">{listing.title}</h1>}
            {isHome && <h1 className="zw-detail__title zw-detail__title--listing-name">{listing.title}</h1>}
            {!isHome && (
              <div className="zw-detail__meta">
                {listing.avg_rating ? (
                  <a href="#reviews" className="zw-detail__meta-link">
                    ★ {Number(listing.avg_rating).toFixed(1)}
                    {reviews.length > 0 && (
                      <>
                        {' '}
                        · <span className="zw-detail__reviews-link">{t(m.detail.reviewsCount, { count: reviews.length })}</span>
                      </>
                    )}
                  </a>
                ) : (
                  <span className="muted">{m.card.noRating}</span>
                )}
                <span aria-hidden>·</span>
                <a href="#location" className="zw-detail__meta-link">
                  {cityLine}
                </a>
              </div>
            )}
          </div>
          <DetailShareSave
            listingId={listing.id}
            title={listing.title}
            wishlisted={Boolean(listing.is_wishlisted)}
            onToggleWishlist={toggleWishlist}
          />
        </header>

        <div className="zw-detail__gallery">
          <ListingGallery listingId={listing.id} title={listing.title} photos={photos} />
        </div>

        <div className="zw-detail__body">
          <main className="detail-main">
            {isHome && (
              <section className="detail-section zw-detail__summary">
                <h2 className="zw-detail__summary-title">{entireTitle}</h2>
                {capacityLine ? <p className="zw-detail__capacity muted">{capacityLine}</p> : null}

                {guestFavorite && listing.avg_rating != null && (
                  <div className="zw-detail-gf-banner">
                    <div className="zw-detail-gf-banner__fav">
                      <GuestFavoriteLaurels />
                      <div>
                        <strong>{m.filtersModal.guestFavorite}</strong>
                        <p className="muted">{m.detail.guestFavoriteBannerHint}</p>
                      </div>
                    </div>
                    <a href="#reviews" className="zw-detail-gf-banner__rating">
                      <span className="zw-detail-gf-banner__score">{Number(listing.avg_rating).toFixed(2)}</span>
                      <span className="zw-detail-gf-banner__stars" aria-hidden>
                        {'★★★★★'}
                      </span>
                      <span className="zw-detail-gf-banner__count">
                        {t(m.detail.reviewsCount, { count: listing.review_count ?? reviews.length })}
                      </span>
                    </a>
                  </div>
                )}

                {host && (
                  <div className="zw-detail__host-intro">
                    <Link to={`/host/${host.id}`} className="zw-detail__host-avatar" aria-hidden>
                      {host.avatar_url ? (
                        <img src={host.avatar_url} alt="" />
                      ) : (
                        <span>{host.full_name.charAt(0)}</span>
                      )}
                    </Link>
                    <div>
                      <p className="zw-detail__host-name">{t(m.detail.hostedBy, { name: hostName })}</p>
                      <p className="zw-detail__host-sub muted">
                        {superhost && `${m.card.badgeSuperhost} · `}
                        {hostYears > 0 ? t(m.detail.yearsHosting, { count: hostYears }) : m.detail.newHost}
                      </p>
                    </div>
                  </div>
                )}
              </section>
            )}

            {!isHome && (
              <section className="detail-section zw-detail__host-intro">
                {host && (
                  <Link to={`/host/${host.id}`} className="zw-detail__host-avatar" aria-hidden>
                    {host.avatar_url ? (
                      <img src={host.avatar_url} alt="" />
                    ) : (
                      <span>{host.full_name.charAt(0)}</span>
                    )}
                  </Link>
                )}
                <div>
                  <h2 className="zw-detail__summary-title">{t(m.detail.hostedBy, { name: hostName })}</h2>
                  <p className="zw-detail__host-sub muted">
                    {superhost && `${m.card.badgeSuperhost} · `}
                    {hostYears > 0 ? t(m.detail.yearsHosting, { count: hostYears }) : m.detail.newHost}
                  </p>
                  <p className="zw-detail__stats">
                    {isExperience ? (
                      <>
                        تا {listing.max_guests} مهمان
                        {listing.duration_minutes ? ` · ${listing.duration_minutes} دقیقه` : ''}
                      </>
                    ) : (
                      <>خدمت در محل · از {formatPrice(priceAmount)}</>
                    )}
                  </p>
                </div>
              </section>
            )}

            {isHome && highlights.length > 0 && (
              <section className="detail-section zw-detail__highlights-section">
                <ListingHighlights highlights={highlights} />
              </section>
            )}

            {isHome && <ListingDescription text={listing.description} />}

            {isExperience && <ExperienceWhatYoullDo listing={listing} />}

            {isHome && bedroomCards.length > 0 && <ListingSleeping bedrooms={bedroomCards} />}

            <ListingAmenitiesPanel amenities={listing.amenities} />

            {isHome && (
              <section className="detail-section zw-detail__inline-calendar" id="calendar">
                <h2 className="zw-detail__calendar-heading">
                  {checkIn && checkOut
                    ? t(m.detail.nightsSelected, { count: nights })
                    : checkIn
                      ? m.detail.selectCheckOut
                      : m.detail.selectCheckIn}
                </h2>
                <div className="detail-calendar-wrap">
                  <AvailabilityCalendar
                    year={calYear}
                    month={calMonth}
                    months={2}
                    model={availModel}
                    variant="guest"
                    selectable
                    instantDates={instantNightMarkers}
                    onMonthChange={(y, mo) => {
                      setCalYear(y);
                      setCalMonth(mo);
                    }}
                    checkIn={checkIn}
                    checkOut={checkOut}
                    onSelectDate={onSelectDate}
                  />
                </div>
                {(checkIn || checkOut) && (
                  <div className="zw-detail__calendar-clear">
                    <button type="button" className="zw-detail-link-btn" onClick={clearDateSelection}>
                      {m.detail.clearDates}
                    </button>
                  </div>
                )}
                {/* Sticky booking card stops once this marker leaves the sticky zone */}
                <div className="zw-detail__sticky-end" id="booking-sticky-end" aria-hidden />
              </section>
            )}

            {isExperience && (
              <>
                <section className="detail-section" id="location">
                  <h2>{m.detail.whereWeMeet}</h2>
                  <p className="detail-body zw-detail__loc-line">
                    {[listing.address, listing.city, listing.country].filter(Boolean).join(' · ') || cityLine}
                  </p>
                  {listing.latitude != null && listing.longitude != null ? (
                    <div className="zw-detail-map">
                      <DetailLocationMap
                        latitude={Number(listing.latitude)}
                        longitude={Number(listing.longitude)}
                        variant="meeting"
                        markerLabel={m.detail.meetingPoint}
                      />
                    </div>
                  ) : (
                    <div className="location-blur">
                      <div className="location-blur__map" />
                    </div>
                  )}
                </section>

                <ExperienceUpcomingRow
                  sessions={expSessions}
                  onSelect={(sessionId) => {
                    setExpSessionId(sessionId);
                    setExpDatesOpenReq((n) => n + 1);
                  }}
                />
              </>
            )}

            {isService && (
              <section className="detail-section">
                <h2>محدودهٔ خدمت</h2>
                <p className="detail-body">
                  خدمت در محل تو انجام می‌شود. آدرس را هنگام درخواست وارد کن.
                </p>
              </section>
            )}

            {!isHome && (
              <>
                <ListingReviewsSection
                  reviews={reviews}
                  avgRating={listing.avg_rating}
                  hostCategories={host?.category_averages}
                  guestFavorite={guestFavorite}
                  amenities={listing.amenities}
                />

                {isExperience && host ? (
                  <ExperienceHostCard
                    host={host}
                    city={listing.city}
                    recentReview={reviews.find((r) => r.comment?.trim()) ?? null}
                  />
                ) : null}

                {isService && (
                  <>
                    <section className="detail-section" id="location">
                      <h2>{m.detail.location}</h2>
                      <p className="muted zw-detail__loc-line">{cityLine}</p>
                      <p className="muted zw-detail__loc-hint">{m.detail.locationHidden}</p>
                      {listing.latitude != null && listing.longitude != null ? (
                        <div className="zw-detail-map">
                          <DetailLocationMap
                            latitude={Number(listing.latitude)}
                            longitude={Number(listing.longitude)}
                          />
                        </div>
                      ) : (
                        <div className="location-blur">
                          <div className="location-blur__map" />
                        </div>
                      )}
                    </section>

                    {host && (
                      <ListingHostSection
                        host={host}
                        listingId={listing.id}
                        hostId={listing.host_id}
                        reviewCount={reviews.length}
                      />
                    )}
                  </>
                )}

                <ListingCancellation listing={listing} />

                <ListingSafety amenities={listing.amenities} />
              </>
            )}
          </main>

          <aside className="zw-detail__aside">
            <div className="zw-detail__aside-stick">{bookingPanel}</div>
          </aside>
        </div>

        {isHome && (
          <div className="zw-detail__body zw-detail__body--continue">
            <main className="detail-main">
              <ListingReviewsSection
                reviews={reviews}
                avgRating={listing.avg_rating}
                hostCategories={host?.category_averages}
                guestFavorite={guestFavorite}
                amenities={listing.amenities}
              />

              <section className="detail-section" id="location">
                <h2>{m.detail.location}</h2>
                <p className="muted zw-detail__loc-line">{cityLine}</p>
                <p className="muted zw-detail__loc-hint">{m.detail.locationHidden}</p>
                {listing.latitude != null && listing.longitude != null ? (
                  <div className="zw-detail-map">
                    <DetailLocationMap latitude={Number(listing.latitude)} longitude={Number(listing.longitude)} />
                  </div>
                ) : (
                  <div className="location-blur">
                    <div className="location-blur__map" />
                  </div>
                )}
                <p className="zw-detail-neighborhood">
                  <strong>{m.detail.neighborhood}</strong>
                  {listing.description && (
                    <span className="detail-body">{listing.description.split('.')[0]}.</span>
                  )}
                </p>
              </section>

              {host && (
                <ListingHostSection
                  host={host}
                  listingId={listing.id}
                  hostId={listing.host_id}
                  reviewCount={reviews.length}
                />
              )}

              <ListingHouseRules listing={listing} />

              <ListingCancellation listing={listing} />

              <ListingSafety amenities={listing.amenities} />
            </main>
          </div>
        )}

        {nearby.length > 0 && (
          <section className="zw-detail__nearby">
            <ListingRow
              title={m.detail.nearbyExperiences}
              listings={nearby}
              href={`/search?city=${encodeURIComponent(listing.city)}`}
            />
          </section>
        )}
      </div>

      <div className="booking-mobile-bar" aria-hidden={false}>
        <div className="booking-mobile-bar__price">
          <strong>{formatPrice(isHome && nights > 0 ? stayTotal : priceAmount)}</strong>
          <span className="muted">
            {isHome && nights > 0
              ? ` · ${t(m.detail.nights, { count: nights })}`
              : ` / ${priceUnit}`}
          </span>
        </div>
        <button
          type="button"
          className="btn btn-primary btn-reserve"
          onClick={() => {
            document.querySelector('.booking-sticky')?.scrollIntoView({ behavior: 'smooth' });
          }}
        >
          {isExperience
            ? m.detail.reserveExperience
            : isService
              ? m.detail.requestService
              : listing.instant_book
                ? m.detail.reserve
                : m.detail.requestBook}
        </button>
      </div>

      {wishlistModal}
    </div>
  );
}
