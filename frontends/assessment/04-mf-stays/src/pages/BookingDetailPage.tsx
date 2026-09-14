import {
  bookingStatusLabel,
  bookingStatusTone,
  canLeaveReview,
  isCancellableStatus,
  isPendingHostDecision,
  isTerminalBookingStatus,
} from '../utils/bookingStatusLabel';
import { formatJalaliDateTime, formatJalaliShort } from '../utils/jalaali';
import { localizeBookingProcessSteps } from '../utils/localizeBookingProcess';
import { DemoPaymentModal } from '../components/DemoPaymentModal';
import { GuestReviewForm } from '../components/GuestReviewForm';
import { HostReviewGuestForm } from '../components/HostReviewGuestForm';
import { SelfCheckInCard } from '../components/SelfCheckInCard';
import { TripChangeRequest } from '../components/TripChangeRequest';
import { EmptyState, ErrorState, LoadingSkeleton } from '../components/PageState';
import { useToast } from '../components/Toast';
import { ProcessTracker } from '../components/ProcessTracker';
import { CancelReservationModal } from '../components/CancelReservationModal';
import { ListingPhoto } from '../components/ListingPhoto';
import { ListingReviewsSection } from '../components/detail/ListingReviewsSection';
import { staysApi, type Booking, type BookingProcess, type Review } from '../api/client';
import { STAYS_NOTIFICATIONS_CHANGED } from '../constants/events';
import { useAuth } from '../context/AuthContext';
import { useCurrency } from '../context/CurrencyContext';
import { IconChevronLeft } from '../design-system/icons';
import { useI18n } from '../i18n/LocaleContext';
import { canGuestPayBooking } from '../utils/canGuestPay';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useEffect, useState } from 'react';

type Props = {
  mode: 'host' | 'guest';
};

type DeclineReason = 'dates_unavailable' | 'not_a_good_fit' | 'other';

function paymentStatusLabel(status: string, m: ReturnType<typeof useI18n>['m']): string {
  if (status === 'waiting_for_payment') return m.bookingDetail.awaitingPayment;
  if (['paid', 'in_stay', 'checked_in', 'checked_out', 'completed', 'confirmed'].includes(status)) {
    return m.bookingDetail.paid;
  }
  if (
    status === 'pending' ||
    status === 'pending_approval' ||
    status === 'waiting_for_host_approval' ||
    status === 'request_submitted'
  ) {
    return m.bookingDetail.notPaid;
  }
  if (isTerminalBookingStatus(status) && status !== 'completed') {
    return m.bookingDetail.refunded;
  }
  return status;
}

function BookingDetailInner({ mode }: Props) {
  const { id } = useParams();
  const bookingId = Number(id);
  const [searchParams] = useSearchParams();
  const focusReview = searchParams.get('review') === '1';
  const { user } = useAuth();
  const { m } = useI18n();
  const { formatPrice } = useCurrency();
  const nav = useNavigate();
  const { showToast } = useToast();

  const [booking, setBooking] = useState<Booking | null>(null);
  const [process, setProcess] = useState<BookingProcess | null>(null);
  const [listingReviews, setListingReviews] = useState<Review[]>([]);
  const [listingAvgRating, setListingAvgRating] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [payOpen, setPayOpen] = useState(false);
  const [acting, setActing] = useState(false);
  const [declining, setDeclining] = useState(false);
  const [declineReason, setDeclineReason] = useState<DeclineReason | ''>('');

  const reload = (opts?: { soft?: boolean }) => {
    if (!user || !bookingId) return;
    if (!opts?.soft) {
      setLoading(true);
      setError(null);
    }
    Promise.all([staysApi.getBooking(bookingId), staysApi.bookingProcess(bookingId)])
      .then(([bRes, pRes]) => {
        setBooking(bRes.data);
        setProcess(pRes.data);
      })
      .catch((e) => {
        if (!opts?.soft) setError(e instanceof Error ? e.message : String(e));
      })
      .finally(() => {
        if (!opts?.soft) setLoading(false);
      });
  };

  useEffect(() => {
    reload();
  }, [user, bookingId]);

  // Public guest reviews for this stay listing (same block as listing detail).
  useEffect(() => {
    if (!booking?.listing_id) {
      setListingReviews([]);
      setListingAvgRating(null);
      return;
    }
    const kind = booking.booking_kind ?? booking.offering_type;
    if (kind === 'service' || kind === 'experience') {
      setListingReviews([]);
      setListingAvgRating(null);
      return;
    }
    let cancelled = false;
    staysApi
      .getListing(booking.listing_id)
      .then((r) => {
        if (cancelled) return;
        setListingReviews(r.reviews ?? []);
        setListingAvgRating(r.data.avg_rating ?? null);
      })
      .catch(() => {
        if (!cancelled) {
          setListingReviews([]);
          setListingAvgRating(null);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [booking?.listing_id, booking?.booking_kind, booking?.offering_type]);

  // Never trust route mode alone — chrome follows host_id / guest_id on the booking.
  // host_id comes from the listing join (bookings table has no host_id column).
  const isGuestOnBooking = Boolean(user && booking && Number(booking.guest_id) === user.id);
  const isHostOnBooking = Boolean(
    user &&
      booking &&
      ((booking.host_id != null && Number(booking.host_id) === user.id) ||
        // After lifecycle mutations that omit host_id, keep host chrome on /host/bookings/*
        (booking.host_id == null && mode === 'host' && !isGuestOnBooking)),
  );
  const isHostView = booking ? isHostOnBooking : mode === 'host';

  useEffect(() => {
    if (!user || !booking) return;
    if (mode === 'host' && !isHostOnBooking && isGuestOnBooking) {
      nav(`/trips/${booking.id}`, { replace: true });
      return;
    }
    if (mode === 'guest' && !isGuestOnBooking && isHostOnBooking) {
      nav(`/host/bookings/${booking.id}`, { replace: true });
    }
  }, [user, booking, mode, isHostOnBooking, isGuestOnBooking, nav]);

  async function handleCancel() {
    setCancelOpen(true);
  }

  async function hostDecide(action: 'approve' | 'reject') {
    if (!booking) return;
    setActing(true);
    setError(null);
    try {
      const res = await staysApi.respondToBooking(
        booking.id,
        action === 'approve' ? 'accept' : 'reject',
        action === 'reject' ? { reason: declineReason as DeclineReason } : undefined,
      );
      const updated = res.data;
      window.dispatchEvent(new Event(STAYS_NOTIFICATIONS_CHANGED));
      setDeclining(false);
      setDeclineReason('');
      if (action === 'approve') {
        showToast(m.reservations.approveOk, 'success');
      } else {
        showToast(m.reservations.rejectOk, 'success');
      }
      // Trip-change accept may return the original booking id.
      if (Number(updated.id) !== booking.id) {
        nav(`/host/bookings/${updated.id}`, { replace: true });
        return;
      }
      setBooking((prev) => (prev ? { ...prev, ...updated, status: updated.status } : updated));
      void staysApi
        .bookingProcess(updated.id)
        .then((r) => setProcess(r.data))
        .catch(() => {});
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : m.bookingDetail.decideFailed;
      setError(msg);
      showToast(msg, 'error');
      reload({ soft: true });
    } finally {
      setActing(false);
    }
  }

  if (!user) {
    return (
      <div className="container page">
        <Link to="/login">{m.nav.login}</Link>
      </div>
    );
  }

  const backTo = isHostView ? '/host/reservations' : '/trips';
  const backLabel = isHostView ? m.bookingDetail.backHost : m.bookingDetail.backGuest;
  const processSteps = localizeBookingProcessSteps(process);
  const terminal = booking ? isTerminalBookingStatus(booking.status) : false;
  const hostPending =
    isHostView && booking != null && isPendingHostDecision(booking.status);
  const statusTone = booking ? bookingStatusTone(booking.status) : 'neutral';
  const reviewable =
    booking != null &&
    canLeaveReview(booking.status, booking.booking_kind ?? booking.offering_type, booking.check_out);
  // Deep link from leave_review notification always shows the form (eligibility explains blockers).
  const showReview =
    booking != null && isGuestOnBooking && !isHostView && (reviewable || focusReview);
  const showHostReviewGuest = booking != null && isHostView && (reviewable || focusReview);
  const showListingReviews =
    booking != null &&
    (booking.booking_kind ?? booking.offering_type) !== 'service' &&
    (booking.booking_kind ?? booking.offering_type) !== 'experience';
  const canPay =
    booking != null &&
    !isHostView &&
    canGuestPayBooking(booking) &&
    booking.host_payouts_ready !== false;
  const payBlockedByHost =
    booking != null &&
    !isHostView &&
    canGuestPayBooking(booking) &&
    booking.host_payouts_ready === false;

  return (
    <div className="container page zw-booking-detail">
      <button type="button" className="detail-back" onClick={() => nav(backTo)}>
        <span className="detail-back__icon" aria-hidden>
          <IconChevronLeft size={16} />
        </span>
        {backLabel}
      </button>
      <header className="zw-booking-detail__header">
        <h1>{m.bookingDetail.title}</h1>
        {booking && !loading && (
          <span className={`zw-status-chip zw-status-chip--${statusTone}`}>
            {bookingStatusLabel(booking.status, m.profile.status)}
          </span>
        )}
      </header>

      {loading && <LoadingSkeleton rows={5} />}
      {error && !loading && <ErrorState message={error} onRetry={() => reload()} />}
      {!loading && !error && !booking && <EmptyState title={m.bookingDetail.notFound} />}

      {booking && !loading && !error && (
        <>
          {terminal && (
            <p className="zw-booking-detail__readonly muted" role="status">
              {m.bookingDetail.readOnly}
            </p>
          )}

          {hostPending && (
            <section className="zw-booking-detail__decide" aria-label={m.reservations.requestsTab}>
              <p className="zw-booking-detail__decide-hint">{m.reservations.pendingLine}</p>
              {!declining ? (
                <div className="zw-booking-detail__decide-btns">
                  <button
                    type="button"
                    className="btn btn-primary"
                    disabled={acting}
                    aria-busy={acting}
                    onClick={() => void hostDecide('approve')}
                  >
                    {acting ? m.reservations.approving : m.reservations.approve}
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline"
                    disabled={acting}
                    onClick={() => {
                      setDeclining(true);
                      setDeclineReason('');
                    }}
                  >
                    {m.reservations.reject}
                  </button>
                </div>
              ) : (
                <div className="zw-booking-detail__decline">
                  <label className="zw-booking-detail__decline-label" htmlFor="host-decline-reason">
                    {m.reservations.declineReasonLabel}
                  </label>
                  <select
                    id="host-decline-reason"
                    className="input"
                    value={declineReason}
                    onChange={(e) => setDeclineReason(e.target.value as DeclineReason | '')}
                    required
                  >
                    <option value="">{m.reservations.declineReasonPlaceholder}</option>
                    <option value="dates_unavailable">{m.reservations.declineDates}</option>
                    <option value="not_a_good_fit">{m.reservations.declineFit}</option>
                    <option value="other">{m.reservations.declineOther}</option>
                  </select>
                  <div className="zw-booking-detail__decide-btns">
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      disabled={acting}
                      onClick={() => {
                        setDeclining(false);
                        setDeclineReason('');
                      }}
                    >
                      {m.reservations.declineCancel}
                    </button>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      disabled={acting || !declineReason}
                      onClick={() => void hostDecide('reject')}
                    >
                      {acting ? '…' : m.reservations.declineConfirm}
                    </button>
                  </div>
                </div>
              )}
            </section>
          )}

          {/* Review first when deep-linked / eligible — users were missing it at the bottom. */}
          {showHostReviewGuest && (
            <section className="zw-booking-detail__card zw-booking-detail__review">
              <h2>{m.reviews.hostReviewTitle}</h2>
              <HostReviewGuestForm
                bookingId={booking.id}
                onDone={() => reload({ soft: true })}
                autoFocus={focusReview}
              />
            </section>
          )}

          {showReview && (
            <section className="zw-booking-detail__card zw-booking-detail__review" id="guest-review">
              <h2>{m.trips.reviewSubmit}</h2>
              <GuestReviewForm
                bookingId={booking.id}
                onDone={() => reload({ soft: true })}
                autoFocus={focusReview}
              />
            </section>
          )}

          {!isHostView && isGuestOnBooking && <SelfCheckInCard booking={booking} />}

          <div className="zw-booking-detail__grid">
            <section className="zw-booking-detail__card">
              <h2>{m.bookingDetail.listing}</h2>
              <div className="zw-booking-detail__listing-row">
                <ListingPhoto src={booking.photos?.[0]} alt="" className="zw-booking-detail__thumb" />
                <div className="zw-booking-detail__listing-meta">
                  <p className="zw-booking-detail__listing-title">
                    <Link to={`/listing/${booking.listing_id}`}>{booking.listing_title}</Link>
                  </p>
                  {booking.city ? <p className="muted">{booking.city}</p> : null}
                  <p className="muted zw-booking-detail__person">
                    {isHostView ? m.bookingDetail.guestInfo : m.bookingDetail.hostInfo}:{' '}
                    <strong>{isHostView ? booking.guest_name : booking.host_name}</strong>
                  </p>
                  {isHostView && booking.guest_email && (
                    <p className="muted zw-booking-detail__email">{booking.guest_email}</p>
                  )}
                </div>
              </div>
            </section>

            <section className="zw-booking-detail__card">
              <h2>{m.bookingDetail.status}</h2>
              <p>
                <strong>{bookingStatusLabel(booking.status, m.profile.status)}</strong>
              </p>
              <p className="muted">
                {m.bookingDetail.payment}: {paymentStatusLabel(booking.status, m)}
              </p>
              <p className="muted">
                {m.bookingDetail.total}: {formatPrice(Number(booking.total_price))}
              </p>
              {process?.approval_deadline && hostPending && (
                <p className="muted">
                  {m.bookingDetail.approvalDeadline}: {formatJalaliDateTime(process.approval_deadline)}
                </p>
              )}
              {process?.payment_deadline && (
                <p className="muted">
                  {m.bookingDetail.paymentDeadline}: {formatJalaliDateTime(process.payment_deadline)}
                </p>
              )}
              <p className="zw-booking-detail__dates">
                {m.bookingDetail.dates}: {formatJalaliShort(booking.check_in)} →{' '}
                {formatJalaliShort(booking.check_out)}
              </p>
              <p className="muted">
                {booking.guests.toLocaleString('fa-IR')} {m.detail.guests} ·{' '}
                {booking.nights.toLocaleString('fa-IR')} {m.bookingDetail.nights}
              </p>
            </section>
          </div>

          {processSteps.length > 0 && (
            <section className="zw-booking-detail__timeline">
              <h2>{m.bookingDetail.timeline}</h2>
              <ProcessTracker steps={processSteps} compact />
            </section>
          )}

          {booking.message_to_host && (
            <section className="zw-booking-detail__card">
              <h2>{m.bookingDetail.guestMessage}</h2>
              <p>{booking.message_to_host}</p>
            </section>
          )}

          {booking.amends_booking_id && isPendingHostDecision(booking.status) && (
            <p className="zw-demo-banner" role="status">
              {m.tripChange.pendingChange}
            </p>
          )}
          {booking.change_kind && (
            <p className="muted">
              {m.tripChange.hostBadge}:{' '}
              {booking.change_kind === 'extend'
                ? m.tripChange.extend
                : booking.change_kind === 'shorten'
                  ? m.tripChange.shorten
                  : m.tripChange.changeDates}
            </p>
          )}

          <div className="zw-booking-detail__actions">
            {canPay && (
              <button type="button" className="btn btn-primary" onClick={() => setPayOpen(true)}>
                {m.trips.payDemo}
              </button>
            )}
            {payBlockedByHost && (
              <p className="zw-booking-detail__pay-blocked muted" role="status">
                {m.trips.hostPayoutsNotReady}
              </p>
            )}
            <Link
              to={
                isHostView
                  ? `/messages?listing=${booking.listing_id}&guest=${booking.guest_id}`
                  : `/messages?listing=${booking.listing_id}`
              }
              className={canPay || payBlockedByHost ? 'btn btn-ghost' : 'btn btn-primary'}
            >
              {isHostView ? m.bookingDetail.messageGuest : m.trips.messageHost}
            </Link>
            {/* Guest-only: never show trip-change / "message to host" while viewing as host. */}
            {!isHostView && isGuestOnBooking && !terminal && (
              <TripChangeRequest
                booking={booking}
                onSubmitted={() => {
                  showToast(m.tripChange.submitted, 'success');
                  reload({ soft: true });
                }}
              />
            )}
            {isCancellableStatus(booking.status) && (
              <button
                type="button"
                className="btn btn-ghost"
                disabled={cancelling}
                onClick={() => void handleCancel()}
              >
                {m.bookingDetail.cancel}
              </button>
            )}
          </div>

          {isCancellableStatus(booking.status) && (
            <CancelReservationModal
              open={cancelOpen}
              bookingId={booking.id}
              listingTitle={booking.listing_title}
              initiatorRole={isHostView ? 'host' : 'guest'}
              onClose={() => setCancelOpen(false)}
              onCancelled={() => {
                showToast(m.bookingDetail.cancelled, 'success');
                setCancelling(false);
                reload({ soft: true });
              }}
            />
          )}

          {canPay && (
            <DemoPaymentModal
              open={payOpen}
              bookingId={payOpen ? booking.id : null}
              listingTitle={booking.listing_title ?? ''}
              totalPrice={booking.total_price}
              onClose={() => setPayOpen(false)}
              onSuccess={(updated) => {
                setPayOpen(false);
                setBooking(updated);
                showToast(m.trips.paymentSuccess, 'success');
                void staysApi.bookingProcess(updated.id).then((r) => setProcess(r.data)).catch(() => {});
              }}
            />
          )}

          {showListingReviews && (
            <div className="zw-booking-detail__listing-reviews">
              <ListingReviewsSection reviews={listingReviews} avgRating={listingAvgRating} />
            </div>
          )}
        </>
      )}
    </div>
  );
}

export function HostBookingDetailPage() {
  return <BookingDetailInner mode="host" />;
}

export function GuestBookingDetailPage() {
  return <BookingDetailInner mode="guest" />;
}
