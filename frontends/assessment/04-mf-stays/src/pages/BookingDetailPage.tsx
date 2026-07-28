import {
  bookingStatusLabel,
  canLeaveReview,
  isCancellableStatus,
  isPendingHostDecision,
  isTerminalBookingStatus,
} from '../utils/bookingStatusLabel';
import { formatJalaliDateTime, formatJalaliShort } from '../utils/jalaali';
import { localizeBookingProcessSteps } from '../utils/localizeBookingProcess';
import { BookingLifecycleActions } from '../components/BookingLifecycleActions';
import { DemoPaymentModal } from '../components/DemoPaymentModal';
import { GuestReviewForm } from '../components/GuestReviewForm';
import { HostReviewGuestForm } from '../components/HostReviewGuestForm';
import { TripChangeRequest } from '../components/TripChangeRequest';
import { EmptyState, ErrorState, LoadingSkeleton } from '../components/PageState';
import { useToast } from '../components/Toast';
import { ProcessTracker } from '../components/ProcessTracker';
import { HostNav } from '../components/HostNav';
import { CancelReservationModal } from '../components/CancelReservationModal';
import { staysApi, type Booking, type BookingProcess } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useCurrency } from '../context/CurrencyContext';
import { useI18n } from '../i18n/LocaleContext';
import { canGuestPayBooking } from '../utils/canGuestPay';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useEffect, useState } from 'react';

type Props = {
  mode: 'host' | 'guest';
};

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
  const { user } = useAuth();
  const { m } = useI18n();
  const { formatPrice } = useCurrency();
  const nav = useNavigate();
  const { showToast } = useToast();

  const [booking, setBooking] = useState<Booking | null>(null);
  const [process, setProcess] = useState<BookingProcess | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [payOpen, setPayOpen] = useState(false);

  const reload = () => {
    if (!user || !bookingId) return;
    setLoading(true);
    setError(null);
    Promise.all([staysApi.getBooking(bookingId), staysApi.bookingProcess(bookingId)])
      .then(([bRes, pRes]) => {
        setBooking(bRes.data);
        setProcess(pRes.data);
      })
      .catch((e) => setError(e instanceof Error ? e.message : String(e)))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    reload();
  }, [user, bookingId]);

  const isHostView = mode === 'host';

  async function handleCancel() {
    setCancelOpen(true);
  }

  if (!user) {
    return (
      <div className="container page">
        <Link to="/login">{m.nav.login}</Link>
      </div>
    );
  }

  const backTo = isHostView ? '/host/listings' : '/trips';
  const backLabel = isHostView ? m.bookingDetail.backHost : m.bookingDetail.backGuest;
  const processSteps = localizeBookingProcessSteps(process);
  const terminal = booking ? isTerminalBookingStatus(booking.status) : false;
  const showReview =
    booking != null &&
    !isHostView &&
    canLeaveReview(booking.status, booking.booking_kind ?? booking.offering_type);
  const showHostReviewGuest =
    booking != null &&
    isHostView &&
    canLeaveReview(booking.status, booking.booking_kind ?? booking.offering_type);
  const canPay = booking != null && !isHostView && canGuestPayBooking(booking);

  return (
    <div className="container page zw-booking-detail">
      {isHostView && <HostNav />}
      <button type="button" className="detail-back" onClick={() => nav(backTo)}>
        ← {backLabel}
      </button>
      <h1>{m.bookingDetail.title}</h1>

      {loading && <LoadingSkeleton rows={5} />}
      {error && !loading && <ErrorState message={error} onRetry={reload} />}
      {!loading && !error && !booking && <EmptyState title={m.bookingDetail.notFound} />}

      {booking && !loading && !error && (
        <>
          {terminal && (
            <p className="zw-booking-detail__readonly muted" role="status">
              {m.bookingDetail.readOnly}
            </p>
          )}

          <div className="zw-booking-detail__grid">
            <section className="zw-booking-detail__card">
              <h2>{m.bookingDetail.listing}</h2>
              <p>
                <Link to={`/listing/${booking.listing_id}`}>{booking.listing_title}</Link>
                {booking.city ? ` · ${booking.city}` : ''}
              </p>
              <p className="muted" style={{ marginTop: 8, marginBottom: 0 }}>
                {isHostView ? m.bookingDetail.guestInfo : m.bookingDetail.hostInfo}:{' '}
                <strong>{isHostView ? booking.guest_name : booking.host_name}</strong>
              </p>
              {isHostView && booking.guest_email && (
                <p className="muted" style={{ marginTop: 6 }}>
                  {booking.guest_email}
                </p>
              )}
              {booking.photos?.[0] && (
                <img src={booking.photos[0]} alt="" className="zw-booking-detail__photo" />
              )}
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
              {process?.approval_deadline && (
                <p className="muted">
                  {m.bookingDetail.approvalDeadline}: {formatJalaliDateTime(process.approval_deadline)}
                </p>
              )}
              {process?.payment_deadline && (
                <p className="muted">
                  {m.bookingDetail.paymentDeadline}: {formatJalaliDateTime(process.payment_deadline)}
                </p>
              )}
              <p style={{ marginTop: 12 }}>
                {m.bookingDetail.dates}: {formatJalaliShort(booking.check_in)} →{' '}
                {formatJalaliShort(booking.check_out)}
              </p>
              <p className="muted" style={{ marginTop: 6 }}>
                {booking.guests.toLocaleString('fa-IR')} {m.detail.guests} ·{' '}
                {booking.nights.toLocaleString('fa-IR')} {m.bookingDetail.nights}
              </p>
            </section>
          </div>

          {processSteps.length > 0 && (
            <section className="zw-booking-detail__timeline">
              <h2>{m.bookingDetail.timeline}</h2>
              <ProcessTracker steps={processSteps} />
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
            <Link
              to={
                isHostView
                  ? `/messages?listing=${booking.listing_id}&guest=${booking.guest_id}`
                  : `/messages?listing=${booking.listing_id}`
              }
              className={canPay ? 'btn btn-ghost' : 'btn btn-primary'}
            >
              {isHostView ? m.bookingDetail.messageGuest : m.trips.messageHost}
            </Link>
            {!isHostView && !terminal && (
              <TripChangeRequest
                booking={booking}
                onSubmitted={() => {
                  showToast(m.tripChange.submitted, 'success');
                  reload();
                }}
              />
            )}
            {!terminal && isHostView && (
              <BookingLifecycleActions
                booking={booking}
                role="host"
                onUpdated={(b) => {
                  setBooking(b);
                  void staysApi.bookingProcess(b.id).then((r) => setProcess(r.data)).catch(() => {});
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
                reload();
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

          {showReview && (
            <section className="zw-booking-detail__card" style={{ marginTop: 16 }}>
              <h2>{m.trips.reviewSubmit}</h2>
              <GuestReviewForm bookingId={booking.id} onDone={reload} />
            </section>
          )}

          {showHostReviewGuest && (
            <section className="zw-booking-detail__card" style={{ marginTop: 16 }}>
              <HostReviewGuestForm bookingId={booking.id} onDone={reload} />
            </section>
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
