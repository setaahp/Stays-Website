import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { staysApi, type Booking, type BookingProcess } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useCurrency } from '../context/CurrencyContext';
import { ProcessTracker } from '../components/ProcessTracker';
import { BookingPendingNotice } from '../components/BookingPendingNotice';
import { DemoPaymentModal } from '../components/DemoPaymentModal';
import { useI18n } from '../i18n/LocaleContext';
import {
  bookingStatusLabel,
  bookingStatusTone,
  canLeaveReview,
  checkoutDatePassed,
  isCancellableStatus,
  isPendingHostDecision,
} from '../utils/bookingStatusLabel';
import { canGuestPayBooking } from '../utils/canGuestPay';
import { formatJalaliDateTime, formatJalaliRange } from '../utils/jalaali';
import { localizeBookingProcessSteps } from '../utils/localizeBookingProcess';
import { ListingPhoto } from '../components/ListingPhoto';
import { CancelReservationModal } from '../components/CancelReservationModal';
import { ensureGalleryPhotos } from '../utils/ensureGalleryPhotos';

type TripTab = 'upcoming' | 'past' | 'cancelled';

function tripTab(b: Booking): TripTab {
  const s = b.status.toLowerCase();
  if (
    [
      'cancelled',
      'cancelled_by_guest',
      'cancelled_by_host',
      'rejected',
      'declined_by_host',
      'expired_approval',
      'expired_payment',
      'refunded',
    ].includes(s)
  ) {
    return 'cancelled';
  }
  if (s === 'completed' || s === 'checked_out') return 'past';
  // Same calendar-day rule as review eligibility (checkout day counts as past).
  if (
    checkoutDatePassed(b.check_out) &&
    ['paid', 'confirmed', 'in_stay', 'checked_in'].includes(s)
  ) {
    return 'past';
  }
  return 'upcoming';
}

/** Spec badge: pending=yellow, confirmed=green, cancelled=grey */
function tripBadgeTone(status: string): 'pending' | 'confirmed' | 'cancelled' | 'payment' | 'neutral' {
  const base = bookingStatusTone(status);
  if (base === 'pending') return 'pending';
  if (base === 'payment') return 'payment';
  if (base === 'ok') return 'confirmed';
  if (base === 'bad') return 'cancelled';
  return 'neutral';
}

function formatTripDates(checkIn: string, checkOut: string, locale: string) {
  if (locale === 'fa') return formatJalaliRange(checkIn, checkOut);
  const fmt = (iso: string) => {
    const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
    if (!y || !m || !d) return iso;
    return new Date(y, m - 1, d).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  };
  return `${fmt(checkIn)} – ${fmt(checkOut)}`;
}

function TripsEmptyIllustration({ tab }: { tab: TripTab }) {
  const label =
    tab === 'upcoming' ? 'upcoming trips' : tab === 'past' ? 'past trips' : 'cancelled trips';
  return (
    <svg
      className="zw-trips-empty__art"
      viewBox="0 0 160 120"
      width="160"
      height="120"
      aria-hidden
      role="img"
    >
      <title>{label}</title>
      <rect x="16" y="28" width="88" height="64" rx="10" fill="#f0f0f0" stroke="#ddd" />
      <rect x="28" y="40" width="40" height="28" rx="4" fill="#e0e0e0" />
      <rect x="76" y="42" width="18" height="6" rx="2" fill="#ccc" />
      <rect x="76" y="54" width="22" height="6" rx="2" fill="#ddd" />
      <circle cx="120" cy="48" r="22" fill={tab === 'cancelled' ? '#eee' : '#e8f5e9'} stroke="#ddd" />
      {tab === 'upcoming' && (
        <path d="M112 48h16M120 40v16" stroke="#2e7d32" strokeWidth="2.5" strokeLinecap="round" />
      )}
      {tab === 'past' && (
        <path
          d="M110 48l6 6 12-12"
          fill="none"
          stroke="#2e7d32"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
      {tab === 'cancelled' && (
        <path d="M112 40l16 16M128 40l-16 16" stroke="#9e9e9e" strokeWidth="2.5" strokeLinecap="round" />
      )}
    </svg>
  );
}

export function TripsPage() {
  const { user } = useAuth();
  const { m } = useI18n();

  if (!user) {
    return (
      <div className="container page">
        <p>
          <Link to="/login">{m.nav.login}</Link>
        </p>
      </div>
    );
  }

  return (
    <div className="container page zw-trips">
      <TripsPanel />
    </div>
  );
}

type TripsPanelProps = {
  /** Render inside profile sidebar (no page chrome / no full-page title). */
  embedded?: boolean;
  initialTab?: TripTab;
};

export function TripsPanel({ embedded = false, initialTab = 'upcoming' }: TripsPanelProps) {
  const { m } = useI18n();
  const { user } = useAuth();
  const location = useLocation();
  const [trips, setTrips] = useState<Booking[]>([]);
  const [tab, setTab] = useState<TripTab>(initialTab);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [paymentSuccess, setPaymentSuccess] = useState(
    !embedded && Boolean((location.state as { paymentSuccess?: boolean } | null)?.paymentSuccess),
  );
  const [pendingNotice, setPendingNotice] = useState(
    !embedded && Boolean((location.state as { awaitingHost?: boolean } | null)?.awaitingHost),
  );

  useEffect(() => {
    if (embedded) return;
    const state = location.state as { paymentSuccess?: boolean; awaitingHost?: boolean } | null;
    if (state?.paymentSuccess) {
      setPaymentSuccess(true);
      window.history.replaceState({}, document.title);
    }
    if (state?.awaitingHost) {
      setPendingNotice(true);
      window.history.replaceState({}, document.title);
    }
  }, [location.state, embedded]);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  const reload = () => {
    setLoading(true);
    staysApi
      .myTrips()
      .then((r) =>
        setTrips(
          r.data.filter(
            (t) =>
              !(
                t.amends_booking_id &&
                (t.status === 'completed' || t.status === 'declined_by_host' || t.status === 'rejected')
              ),
          ),
        ),
      )
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    if (!user) return;
    reload();
  }, [user]);

  const counts = useMemo(() => {
    const c = { upcoming: 0, past: 0, cancelled: 0 };
    for (const t of trips) c[tripTab(t)] += 1;
    return c;
  }, [trips]);

  const filtered = useMemo(() => trips.filter((t) => tripTab(t) === tab), [trips, tab]);

  if (!user) return null;

  const tabs: Array<{ id: TripTab; label: string }> = [
    { id: 'upcoming', label: m.trips.upcoming },
    { id: 'past', label: m.trips.past },
    { id: 'cancelled', label: m.trips.cancelled },
  ];

  const emptyCopy =
    tab === 'upcoming'
      ? { text: m.trips.emptyUpcoming, cta: m.trips.emptyCta, to: '/search' }
      : tab === 'past'
        ? { text: m.trips.emptyPast, cta: m.trips.emptyPastCta, to: '/search' }
        : { text: m.trips.emptyCancelled, cta: m.trips.emptyCta, to: '/search' };

  return (
    <div className={`zw-trips${embedded ? ' zw-trips--embedded' : ''}`}>
      {!embedded ? <h1 className="zw-trips__title">{m.trips.title}</h1> : null}
      {embedded ? <h2 className="zw-prof__heading">{m.profile.tabPastTrips}</h2> : null}

      <div className="zw-trips-tabs" role="tablist" aria-label={m.trips.title}>
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            className={`zw-trips-tabs__btn${tab === t.id ? ' is-active' : ''}`}
            onClick={() => setTab(t.id)}
          >
            <span>{t.label}</span>
            <span className="zw-trips-tabs__count" aria-label={String(counts[t.id])}>
              {counts[t.id]}
            </span>
          </button>
        ))}
      </div>

      {pendingNotice && <BookingPendingNotice onDismiss={() => setPendingNotice(false)} />}
      {paymentSuccess && (
        <p className="trip-payment-success" role="status">
          {m.trips.paymentSuccess}
        </p>
      )}
      {error && <p className="error">{error}</p>}

      {loading ? (
        <p className="muted">{m.trips.loading}</p>
      ) : filtered.length === 0 ? (
        <div className="zw-trips-empty">
          <TripsEmptyIllustration tab={tab} />
          <p className="zw-trips-empty__text">{emptyCopy.text}</p>
          <Link to={emptyCopy.to} className="zw-trips-empty__cta">
            {emptyCopy.cta}
          </Link>
        </div>
      ) : (
        <div className="zw-trips-list">
          {filtered.map((t) => (
            <TripCard key={t.id} trip={t} tab={tab} onChange={reload} />
          ))}
        </div>
      )}
    </div>
  );
}

function TripCard({
  trip: initialTrip,
  tab,
  onChange,
}: {
  trip: Booking;
  tab: TripTab;
  onChange: () => void;
}) {
  const { m, t, locale } = useI18n();
  const { formatPrice } = useCurrency();
  const navigate = useNavigate();
  const [trip, setTrip] = useState(initialTrip);
  const [process, setProcess] = useState<BookingProcess | null>(null);
  const [payOpen, setPayOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [canReviewBtn, setCanReviewBtn] = useState(false);

  useEffect(() => {
    setTrip(initialTrip);
  }, [initialTrip]);

  const isHomeStay =
    trip.booking_kind !== 'experience' &&
    trip.booking_kind !== 'service' &&
    trip.offering_type !== 'experience' &&
    trip.offering_type !== 'service';
  const awaitingHost = isPendingHostDecision(trip.status);
  const isUpcoming = tab === 'upcoming';
  const isPast = tab === 'past';
  const statusEligibleForReview = canLeaveReview(
    trip.status,
    trip.booking_kind ?? trip.offering_type,
    trip.check_out,
  );

  useEffect(() => {
    if (!isHomeStay) return;
    staysApi.bookingProcess(trip.id).then((r) => setProcess(r.data)).catch(() => setProcess(null));
  }, [trip.id, trip.status, isHomeStay]);

  useEffect(() => {
    if (!isPast || !statusEligibleForReview) {
      setCanReviewBtn(false);
      return;
    }
    let cancelled = false;
    staysApi
      .reviewEligibility(trip.id)
      .then((r) => {
        if (cancelled) return;
        // Spec: completed AND no existing review
        setCanReviewBtn(r.eligible && !r.already_reviewed);
      })
      .catch(() => {
        if (!cancelled) setCanReviewBtn(false);
      });
    return () => {
      cancelled = true;
    };
  }, [trip.id, isPast, statusEligibleForReview]);

  const applyServerBooking = (updated: Booking) => {
    setTrip((prev) => ({ ...prev, ...updated, status: updated.status }));
    onChange();
  };

  const photo = ensureGalleryPhotos(trip.photos ?? [])[0] || '';
  const isExperience = trip.booking_kind === 'experience' || trip.offering_type === 'experience';
  const isService = trip.booking_kind === 'service' || trip.offering_type === 'service';
  const sessionLine = trip.session_starts_at
    ? locale === 'fa'
      ? formatJalaliDateTime(trip.session_starts_at)
      : new Date(trip.session_starts_at).toLocaleString()
    : null;
  const processSteps = localizeBookingProcessSteps(process);
  const qrData = trip.qr_token ? `stays-ticket:${trip.id}:${trip.qr_token}` : null;
  const badgeTone = tripBadgeTone(trip.status);
  const datesLine = sessionLine ?? formatTripDates(trip.check_in, trip.check_out, locale);
  const showCancel = isUpcoming && isCancellableStatus(trip.status);

  return (
    <article className="zw-trip-card">
      <Link to={`/trips/${trip.id}`} className="zw-trip-card__thumb" aria-hidden={false}>
        {photo ? (
          <ListingPhoto src={photo} alt="" />
        ) : (
          <span className="zw-trip-card__thumb-fallback" aria-hidden />
        )}
      </Link>

      <div className="zw-trip-card__body">
        <div className="zw-trip-card__head">
          <div className="zw-trip-card__meta">
            <h3 className="zw-trip-card__title">
              <Link to={`/trips/${trip.id}`}>{trip.listing_title}</Link>
            </h3>
            <p className="zw-trip-card__dates muted">
              {trip.city ? `${trip.city} · ` : ''}
              {datesLine}
              {isExperience && trip.guests > 1
                ? ` · ${t(m.trips.guestsCount, { count: String(trip.guests) })}`
                : ''}
            </p>
            {trip.service_address && (
              <p className="muted zw-trip-card__service">
                {t(m.trips.serviceAt, { address: trip.service_address })}
                {trip.service_type ? ` (${trip.service_type})` : ''}
              </p>
            )}
          </div>
          <span className={`zw-trip-badge zw-trip-badge--${badgeTone}`}>
            {bookingStatusLabel(trip.status, m.profile.status)}
          </span>
        </div>

        <p className="zw-trip-card__total muted">
          {m.trips.totalLine} {formatPrice(Number(trip.total_price))}
        </p>

        {isHomeStay && isUpcoming && processSteps.length > 0 && (
          <div className="zw-trip-card__process">
            <p className="muted">{m.trips.processTitle}</p>
            <ProcessTracker steps={processSteps} compact />
          </div>
        )}

        {isExperience && trip.status === 'confirmed' && qrData && (
          <div className="trip-qr">
            <p className="muted">{m.trips.ticketHint}</p>
            <img
              src={`https://api.qrserver.com/v1/create-qr-code/?size=120x120&data=${encodeURIComponent(qrData)}`}
              alt=""
              width={120}
              height={120}
            />
          </div>
        )}

        {isService && trip.status === 'pending' && (
          <p className="muted">{m.trips.waitingProvider}</p>
        )}
        {!isService && awaitingHost && (
          <p className="trip-awaiting-host muted">{m.trips.awaitingHost}</p>
        )}

        <div className="zw-trip-card__actions">
          <Link className="btn btn-outline btn-sm" to={`/messages?listing=${trip.listing_id}`}>
            {m.trips.messageHost}
          </Link>

          {canGuestPayBooking(trip) && trip.host_payouts_ready !== false && (
            <button type="button" className="btn btn-primary btn-sm" onClick={() => setPayOpen(true)}>
              {m.trips.payDemo}
            </button>
          )}

          {canGuestPayBooking(trip) && trip.host_payouts_ready === false && (
            <p className="zw-trip-card__pay-blocked muted" role="status">
              {m.trips.hostPayoutsNotReady}
            </p>
          )}

          {showCancel && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setCancelOpen(true)}>
              {m.trips.cancelTrip}
            </button>
          )}

          {isPast && canReviewBtn && (
            <Link className="btn btn-primary btn-sm" to={`/trips/${trip.id}?review=1`}>
              {m.trips.leaveReview}
            </Link>
          )}

          {isPast && (
            <Link className="btn btn-ghost btn-sm" to={`/listing/${trip.listing_id}`}>
              {m.trips.bookAgain}
            </Link>
          )}
        </div>

        <DemoPaymentModal
          open={payOpen && canGuestPayBooking(trip) && trip.host_payouts_ready !== false}
          bookingId={
            payOpen && canGuestPayBooking(trip) && trip.host_payouts_ready !== false ? trip.id : null
          }
          listingTitle={trip.listing_title ?? ''}
          totalPrice={trip.total_price}
          onClose={() => setPayOpen(false)}
          onSuccess={(updated) => {
            applyServerBooking(updated);
            navigate('/trips', { replace: true, state: { paymentSuccess: true } });
          }}
        />

        <CancelReservationModal
          open={cancelOpen}
          bookingId={trip.id}
          listingTitle={trip.listing_title}
          initiatorRole="guest"
          onClose={() => setCancelOpen(false)}
          onCancelled={applyServerBooking}
        />
      </div>
    </article>
  );
}
