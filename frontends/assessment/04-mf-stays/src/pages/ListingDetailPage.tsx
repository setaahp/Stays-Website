import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { staysApi, type Listing, type Review } from '../api/client';
import { useAuth } from '../context/AuthContext';
import {
  AvailabilityCalendar,
  dualMonthBounds,
  type AvailabilityMap,
} from '../components/AvailabilityCalendar';
import { BookingWidget } from '../components/BookingWidget';
import { ExperienceBookingWidget } from '../components/ExperienceBookingWidget';
import { ServiceBookingWidget } from '../components/ServiceBookingWidget';
import { ListingGallery } from '../components/ListingGallery';
import { type GuestCounts, totalPayingGuests } from '../components/GuestCountsPicker';
import { AmenitiesSection } from '../components/AmenitiesSection';
import { HostTrustCard } from '../components/HostTrustCard';
import { en, t } from '../i18n/en';
import { fa } from '../i18n/fa';
import { ListingRow } from '../components/ListingRow';
import { selectDateRange } from '../utils/dateSelection';
import { calendarDaysFromServer, isDateAvailableForCheckout, isDateAvailableForSelection, type AvailabilitySnapshot } from '../utils/availability';
import type { DayStatus } from '../components/AvailabilityCalendar';
import { pushRecentListing } from '../utils/recentListings';
import { compareIso, nightsBetween } from '../utils/dates';
import { ensureGuestBooker } from '../utils/ensureGuestBooker';
import { todayJalali } from '../utils/jalaali';

const AMENITY_PREVIEW = 8;

export function ListingDetailPage() {
  const { id } = useParams();
  const { user, switchDemoRole } = useAuth();
  const nav = useNavigate();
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
  const [messageToHost, setMessageToHost] = useState('');
  const [showAllAmenities, setShowAllAmenities] = useState(false);
  const todayJ = todayJalali();
  const [calYear, setCalYear] = useState(todayJ.year);
  const [calMonth, setCalMonth] = useState(todayJ.month);
  const [availDays, setAvailDays] = useState<AvailabilityMap>({});
  const [availSnapshot, setAvailSnapshot] = useState<AvailabilitySnapshot>({
    days: {},
    all_confirmed_bookings: [],
    my_pending_requests: [],
  });
  const [datesHeld, setDatesHeld] = useState(false);
  const [nearby, setNearby] = useState<Listing[]>([]);
  const lockIdRef = useRef<number | null>(null);

  useEffect(() => {
    if (!id) return;
    staysApi
      .getListing(Number(id))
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
        const days = calendarDaysFromServer(r.data);
        setAvailDays(days);
        setAvailSnapshot({
          days,
          all_confirmed_bookings: r.data.all_confirmed_bookings ?? [],
          my_pending_requests: r.data.my_pending_requests ?? [],
        });
      })
      .catch(() => {
        setAvailDays({});
        setAvailSnapshot({ days: {}, all_confirmed_bookings: [], my_pending_requests: [] });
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
        setError(err instanceof Error ? err.message : 'Could not hold these dates');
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
    const next = selectDateRange(date, checkIn, checkOut, availSnapshot);
    if (next.error) {
      setError(next.error);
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

  const canSelectCalendarDate = (iso: string, status: DayStatus) => {
    if (status === 'past' || status === 'blocked') return false;
    if (checkIn && checkOut) return isDateAvailableForSelection(iso, availSnapshot);
    if (checkIn && !checkOut) {
      if (compareIso(iso, checkIn) <= 0) return isDateAvailableForSelection(iso, availSnapshot);
      return isDateAvailableForCheckout(iso, checkIn, availSnapshot);
    }
    return isDateAvailableForSelection(iso, availSnapshot);
  };

  const onBookExperience = async (payload: { session_id: number; guests: number }) => {
    if (!user) {
      nav('/login');
      return;
    }
    if (!listing) return;
    setBooking(true);
    setError(null);
    try {
      const guestOk = await ensureGuestBooker(listing.host_id, user, switchDemoRole);
      if (!guestOk.ok) {
        setError(guestOk.error);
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
      setError(err instanceof Error ? err.message : fa.detail.bookingTaken);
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
    if (!user) {
      nav('/login');
      return;
    }
    if (!listing) return;
    setBooking(true);
    setError(null);
    try {
      const guestOk = await ensureGuestBooker(listing.host_id, user, switchDemoRole);
      if (!guestOk.ok) {
        setError(guestOk.error);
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
        err instanceof Error ? err.message : fa.detail.bookingTaken,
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
    if (!listing) return;
    setBooking(true);
    setError(null);
    try {
      const guestOk = await ensureGuestBooker(listing.host_id, user, switchDemoRole);
      if (!guestOk.ok) {
        setError(guestOk.error);
        return;
      }
      const res = await staysApi.book({
        listing_id: listing.id,
        check_in: checkIn,
        check_out: checkOut,
        guests: totalPayingGuests(guestCounts),
        message_to_host: messageToHost.trim() || undefined,
      });
      lockIdRef.current = null;
      if (!['pending', 'pending_approval', 'confirmed'].includes(res.data.status)) {
        setError(`Unexpected booking status: ${res.data.status}`);
        return;
      }
      setCheckIn('');
      setCheckOut('');
      setMessageToHost('');
      await refreshCalendar();
      const awaiting =
        res.data.status === 'pending' || res.data.status === 'pending_approval';
      nav('/trips', awaiting ? { state: { awaitingHost: true } } : undefined);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : fa.detail.bookingTaken);
    } finally {
      setBooking(false);
    }
  };

  if (!listing) {
    return (
      <div className="container page detail-page">
        {error ? <p className="error">{error}</p> : <p className="muted">{en.detail.loading}</p>}
      </div>
    );
  }

  const offering = listing.offering_type ?? 'home';
  const isHome = offering === 'home';
  const isExperience = offering === 'experience';
  const isService = offering === 'service';
  const photos = listing.photos?.length
    ? listing.photos
    : ['https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?w=1200'];
  const cityLine = `${listing.city}، ${listing.country}`;
  const host = listing.host_profile;
  const visibleAmenities = showAllAmenities
    ? listing.amenities
    : listing.amenities.slice(0, AMENITY_PREVIEW);
  const policyLabel =
    listing.cancellation_policy === 'flexible'
      ? 'لغو رایگان تا ۲۴ ساعت قبل از ورود.'
      : listing.cancellation_policy === 'strict'
        ? 'تا ۱۴ روز قبل از ورود می‌توانی با ۵۰٪ بازگشت وجه لغو کنی.'
        : 'تا ۵ روز قبل از ورود می‌توانی با ۵۰٪ بازگشت وجه لغو کنی.';

  const priceUnit = isExperience ? 'نفر' : isService ? 'جلسه' : en.detail.perNight;
  const priceAmount = listing.price_per_night;
  const nights = checkIn && checkOut ? nightsBetween(checkIn, checkOut) : 0;
  const staySubtotal = nights * priceAmount;
  const stayServiceFee = Math.round(staySubtotal * 0.12);
  const stayTotal = staySubtotal + (listing.cleaning_fee ?? 0) + stayServiceFee;
  const hostName = listing.host_name ?? host?.full_name ?? 'میزبان';

  const bookingPanel = (
    <div className="booking-sticky">
      <header className="booking-sticky__intro">
        <h1 className="booking-sticky__title">{listing.title}</h1>
        <div className="booking-sticky__meta">
          {listing.avg_rating ? (
            <a href="#reviews" className="detail-rating-link">
              ★ {Number(listing.avg_rating).toFixed(1)} ·{' '}
              {t(en.detail.reviewsCount, { count: reviews.length })}
            </a>
          ) : (
            <span className="muted">هنوز امتیازی ثبت نشده</span>
          )}
          <span className="muted">{cityLine}</span>
        </div>
        <p className="booking-sticky__price-line">
          <strong>{priceAmount.toLocaleString('fa-IR')}</strong>
          <span className="muted"> / {priceUnit}</span>
          {listing.instant_book && <span className="listing-card__badge">{en.detail.instantBook}</span>}
        </p>
        <p className="booking-sticky__host muted">
          {t(en.detail.hostedBy, { name: hostName })}
        </p>
        <p className="booking-sticky__stats muted">
          {isHome ? (
            <>
              {listing.max_guests} {en.detail.guests} · {listing.bedrooms} {en.detail.bedrooms} ·{' '}
              {listing.beds} {en.detail.beds} · {listing.baths} {en.detail.baths}
            </>
          ) : isExperience ? (
            <>
              تا {listing.max_guests} مهمان در هر نشست
              {listing.duration_minutes ? ` · ${listing.duration_minutes} دقیقه` : ''}
            </>
          ) : (
            <>خدمت در محل · از {priceAmount.toLocaleString('fa-IR')}</>
          )}
        </p>
      </header>
      {isExperience ? (
        <ExperienceBookingWidget
          listingId={listing.id}
          pricePerPerson={listing.price_per_night}
          maxGuests={listing.max_guests}
          guestCounts={guestCounts}
          onGuestCountsChange={setGuestCounts}
          onBook={onBookExperience}
          booking={booking}
          error={error}
        />
      ) : isService ? (
        <ServiceBookingWidget
          listing={listing}
          guestCounts={guestCounts}
          onGuestCountsChange={setGuestCounts}
          onBook={onBookService}
          booking={booking}
          error={error}
        />
      ) : (
        <BookingWidget
          pricePerNight={listing.price_per_night}
          cleaningFee={listing.cleaning_fee ?? 0}
          maxGuests={listing.max_guests}
          instantBook={!!listing.instant_book}
          checkIn={checkIn}
          checkOut={checkOut}
          guestCounts={guestCounts}
          availDays={availDays}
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
          messageToHost={messageToHost}
          onMessageToHostChange={setMessageToHost}
          booking={booking}
          error={error}
          onSelectDate={onSelectDate}
          onClearDates={clearDateSelection}
          canSelectDate={canSelectCalendarDate}
        />
      )}
    </div>
  );

  return (
    <div className="page detail-page">
      <div className="container">
        <button type="button" className="detail-back btn btn-ghost" onClick={() => nav(-1)}>
          {en.detail.back}
        </button>
      </div>

      <div className="container detail-split">
        <div className="detail-split__gallery">
          <ListingGallery listingId={listing.id} title={listing.title} photos={photos} />
        </div>
        <aside className="detail-split__book">{bookingPanel}</aside>
      </div>

      <div className="container detail-layout detail-layout--single">
        <main className="detail-main">
          <section className="detail-section">
            <h2>{en.detail.about}</h2>
            <p className="detail-body">{listing.description}</p>
          </section>

          <section className="detail-section">
            <h2>{en.detail.amenities}</h2>
            <AmenitiesSection amenities={visibleAmenities} />
            {listing.amenities.length > AMENITY_PREVIEW && (
              <button
                type="button"
                className="btn btn-outline btn-sm detail-amenities-more"
                onClick={() => setShowAllAmenities((v) => !v)}
              >
                {showAllAmenities
                  ? 'نمایش کمتر'
                  : t(en.detail.showAllAmenities, { count: listing.amenities.length })}
              </button>
            )}
          </section>

          {isHome && (
            <section className="detail-section detail-section--loose" id="calendar">
              <h2>{en.detail.calendar}</h2>
              <p className="muted detail-calendar-hint">{en.detail.calendarHint}</p>
              <div className="detail-calendar-wrap">
                <AvailabilityCalendar
                  year={calYear}
                  month={calMonth}
                  months={2}
                  days={availDays}
                  variant="guest"
                  showLegend
                  selectable
                  compact
                  mini
                  onMonthChange={(y, m) => {
                    setCalYear(y);
                    setCalMonth(m);
                  }}
                  checkIn={checkIn}
                  checkOut={checkOut}
                  onSelectDate={onSelectDate}
                  canSelectDate={canSelectCalendarDate}
                />
              </div>
              {nights > 0 && (
                <div className="detail-calendar-price" aria-live="polite">
                  <div className="detail-calendar-price__row">
                    <span>
                      ${priceAmount} × {t(en.detail.nights, { count: nights })}
                    </span>
                    <span>${staySubtotal}</span>
                  </div>
                  {(listing.cleaning_fee ?? 0) > 0 && (
                    <div className="detail-calendar-price__row muted">
                      <span>{en.detail.cleaningFee}</span>
                      <span>${listing.cleaning_fee}</span>
                    </div>
                  )}
                  <div className="detail-calendar-price__row muted">
                    <span>{en.detail.serviceFee}</span>
                    <span>${stayServiceFee}</span>
                  </div>
                  <div className="detail-calendar-price__total">
                    <span>{en.detail.total}</span>
                    <strong>${stayTotal}</strong>
                  </div>
                </div>
              )}
              {datesHeld && user && (
                <p className="detail-calendar-held muted">{en.detail.datesHeld}</p>
              )}
            </section>
          )}

          {isExperience && (
            <section className="detail-section detail-section--loose">
              <h2>زمان‌های جلسه</h2>
              <p className="muted">
                موقع رزرو یک بازهٔ زمانی انتخاب کن — نشست‌های پر از فهرست پنهان می‌شوند.
              </p>
            </section>
          )}

          {isService && (
            <section className="detail-section detail-section--loose">
              <h2>محدودهٔ خدمت</h2>
              <p className="detail-body">
                خدمت در محل تو انجام می‌شود. آدرس را هنگام درخواست وارد کن؛ بیرون از محدوده ممکن
                است پذیرفته نشود.
              </p>
            </section>
          )}

          <section className="detail-section detail-section--loose" id="reviews">
            <h2>
              {en.detail.reviews} ({reviews.length})
            </h2>
            {reviews.length === 0 && <p className="muted">{en.detail.noReviews}</p>}
            {reviews.map((r) => (
              <article key={r.id} className="review-card">
                <div className="review-card__head">
                  <div className="review-card__who">
                    <div className="review-card__avatar">
                      {r.reviewer_avatar_url ? (
                        <img src={r.reviewer_avatar_url} alt="" />
                      ) : (
                        <span>{r.reviewer_name.charAt(0)}</span>
                      )}
                    </div>
                    <div>
                      <strong className="review-card__name">{r.reviewer_name}</strong>
                      <span className="review-card__stars">★ {r.rating}</span>
                    </div>
                  </div>
                </div>
                <p>{r.comment}</p>
                {r.host_reply && (
                  <p className="muted review-card__reply">میزبان: {r.host_reply}</p>
                )}
              </article>
            ))}
          </section>

          <section className="detail-section detail-section--loose">
            <h2>{en.detail.location}</h2>
            <div className="location-blur">
              <div className="location-blur__map" />
              <p className="location-blur__text">{en.detail.locationHidden}</p>
              <p className="location-blur__hint muted">{cityLine}</p>
            </div>
          </section>

          <section className="detail-section detail-section--loose">
            <h2>{en.detail.houseRules}</h2>
            <p className="detail-body">
              لطفاً آرامش همسایه‌ها را رعایت کن، سیگار نکش، و حیوانات خانگی را فقط در صورت تأیید
              میزبان همراه بیاور.
            </p>
          </section>

          <section className="detail-section detail-section--loose">
            <h2>{en.detail.cancellationPolicy}</h2>
            <p className="detail-body">{policyLabel}</p>
          </section>

          {host && (
            <section className="detail-section detail-section--loose">
              <h2>{en.detail.hostTrust}</h2>
              <HostTrustCard host={host} reviewCount={reviews.length} />
            </section>
          )}

          {nearby.length > 0 && (
            <section className="detail-section detail-section--loose detail-section--last">
              <ListingRow
                title={fa.detail.nearbyExperiences}
                subtitle="نزدیک همین مسیر، برای کامل‌تر شدن سفرت"
                listings={nearby}
              />
            </section>
          )}
        </main>
      </div>

      <div className="booking-mobile-bar" aria-hidden={false}>
        <div className="booking-mobile-bar__price">
          <strong>${isHome && nights > 0 ? stayTotal : priceAmount}</strong>
          <span className="muted">
            {isHome && nights > 0
              ? ` · ${t(en.detail.nights, { count: nights })}`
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
            ? en.detail.reserve
            : isService
              ? en.detail.requestBook
              : listing.instant_book
                ? en.detail.reserve
                : en.detail.requestBook}
        </button>
      </div>
    </div>
  );
}
