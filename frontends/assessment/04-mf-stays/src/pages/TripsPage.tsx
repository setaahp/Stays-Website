import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { staysApi, type Booking, type BookingProcess } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { ProcessTracker } from '../components/ProcessTracker';
import { BookingPendingNotice } from '../components/BookingPendingNotice';
import { DemoPaymentModal } from '../components/DemoPaymentModal';
import { en } from '../i18n/en';

export function TripsPage() {
  const { user } = useAuth();
  const location = useLocation();
  const [trips, setTrips] = useState<Booking[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [paymentSuccess, setPaymentSuccess] = useState(
    Boolean((location.state as { paymentSuccess?: boolean } | null)?.paymentSuccess),
  );
  const [pendingNotice, setPendingNotice] = useState(
    Boolean((location.state as { awaitingHost?: boolean } | null)?.awaitingHost),
  );

  useEffect(() => {
    const state = location.state as { paymentSuccess?: boolean; awaitingHost?: boolean } | null;
    if (state?.paymentSuccess) {
      setPaymentSuccess(true);
      window.history.replaceState({}, document.title);
    }
    if (state?.awaitingHost) {
      setPendingNotice(true);
      window.history.replaceState({}, document.title);
    }
  }, [location.state]);

  const reload = () => {
    staysApi
      .myTrips()
      .then((r) => setTrips(r.data))
      .catch((e) => setError(e.message));
  };

  useEffect(() => {
    if (!user) return;
    reload();
  }, [user]);

  if (!user) {
    return (
      <div className="container page">
        <p>
          Please <Link to="/login">log in</Link> to see your trips.
        </p>
      </div>
    );
  }

  return (
    <div className="container page">
      <h1>Trips</h1>
      {pendingNotice && (
        <BookingPendingNotice onDismiss={() => setPendingNotice(false)} />
      )}
      {paymentSuccess && (
        <p className="trip-payment-success" role="status">
          {en.trips.paymentSuccess}
        </p>
      )}
      {error && <p className="error">{error}</p>}
      {trips.length === 0 ? (
        <p className="muted">
          No trips yet. <Link to="/search">Start searching</Link>
        </p>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {trips.map((t) => (
            <TripCard key={t.id} trip={t} onChange={reload} />
          ))}
        </div>
      )}
    </div>
  );
}

function TripCard({ trip: initialTrip, onChange }: { trip: Booking; onChange: () => void }) {
  const navigate = useNavigate();
  const [trip, setTrip] = useState(initialTrip);
  const [process, setProcess] = useState<BookingProcess | null>(null);
  const [payOpen, setPayOpen] = useState(false);
  useEffect(() => {
    setTrip(initialTrip);
  }, [initialTrip]);

  const isHomeStay = trip.booking_kind !== 'experience' && trip.booking_kind !== 'service' && trip.offering_type !== 'experience' && trip.offering_type !== 'service';
  const awaitingHost = trip.status === 'pending' || trip.status === 'pending_approval';

  useEffect(() => {
    if (!isHomeStay) return;
    staysApi.bookingProcess(trip.id).then((r) => setProcess(r.data)).catch(() => setProcess(null));
  }, [trip.id, trip.status, isHomeStay]);

  const applyServerBooking = (updated: Booking) => {
    setTrip((prev) => ({ ...prev, ...updated, status: updated.status }));
    onChange();
  };

  const photo = trip.photos?.[0] || '';
  const isExperience = trip.booking_kind === 'experience' || trip.offering_type === 'experience';
  const isService = trip.booking_kind === 'service' || trip.offering_type === 'service';
  const sessionLine =
    trip.session_starts_at &&
    new Date(trip.session_starts_at).toLocaleString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  const canReview =
    !isService &&
    (trip.status === 'completed' ||
      (['paid', 'confirmed'].includes(trip.status) && new Date(trip.check_out) < new Date()));
  const qrData = trip.qr_token ? `stays-ticket:${trip.id}:${trip.qr_token}` : null;

  return (
    <div style={{ display: 'flex', gap: 16, border: '1px solid var(--border)', borderRadius: 12, padding: 16 }}>
      {photo && <img src={photo} alt="" style={{ width: 120, height: 90, objectFit: 'cover', borderRadius: 8 }} />}
      <div style={{ flex: 1 }}>
        <h3>{trip.listing_title}</h3>
        <p className="muted">
          {trip.city} · {sessionLine ?? `${trip.check_in} → ${trip.check_out}`}
          {isExperience && trip.guests > 1 ? ` · ${trip.guests} guests` : ''}
        </p>
        {trip.service_address && (
          <p className="muted">
            Service at: {trip.service_address}
            {trip.service_type ? ` (${trip.service_type})` : ''}
          </p>
        )}
        <p>
          Status: <strong>{trip.status}</strong> · Total ${trip.total_price}
        </p>
        {isHomeStay && process && (
          <div style={{ marginTop: 12, marginBottom: 8 }}>
            <p className="muted" style={{ marginBottom: 8 }}>Process dashboard</p>
            <ProcessTracker steps={process.steps} compact />
          </div>
        )}
        {isExperience && trip.status === 'confirmed' && qrData && (
          <div className="trip-qr" style={{ marginTop: 12 }}>
            <p className="muted" style={{ marginBottom: 8 }}>
              Your ticket (show at check-in)
            </p>
            <img
              src={`https://api.qrserver.com/v1/create-qr-code/?size=140x140&data=${encodeURIComponent(qrData)}`}
              alt="Booking QR code"
              width={140}
              height={140}
              style={{ borderRadius: 8, border: '1px solid var(--border)' }}
            />
          </div>
        )}
        {isService && trip.status === 'pending' && (
          <p className="muted">Waiting for provider to confirm your request…</p>
        )}
        {!isService && awaitingHost && (
          <p className="trip-awaiting-host muted">{en.trips.awaitingHost}</p>
        )}
        {trip.status === 'confirmed' && !isExperience && (
          <button
            type="button"
            className="btn btn-primary"
            style={{ marginRight: 8 }}
            onClick={() => setPayOpen(true)}
          >
            Pay (demo)
          </button>
        )}
        <DemoPaymentModal
          open={payOpen}
          bookingId={payOpen ? trip.id : null}
          listingTitle={trip.listing_title ?? 'Stay'}
          totalPrice={trip.total_price}
          onClose={() => setPayOpen(false)}
          onSuccess={(updated) => {
            applyServerBooking(updated);
            navigate('/trips', { replace: true, state: { paymentSuccess: true } });
          }}
        />
        {['pending', 'pending_approval', 'confirmed', 'paid'].includes(trip.status) && (
          <CancelButton bookingId={trip.id} onServerUpdate={applyServerBooking} />
        )}
        {canReview && <ReviewForm bookingId={trip.id} onDone={onChange} />}
      </div>
    </div>
  );
}

function CancelButton({
  bookingId,
  onServerUpdate,
}: {
  bookingId: number;
  onServerUpdate: (b: Booking) => void;
}) {
  const [preview, setPreview] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const loadPreview = async () => {
    setError(null);
    try {
      const p = await staysApi.cancelPreview(bookingId);
      setPreview(`Refund preview: $${p.refund_amount} (${p.policy} policy)`);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Could not load cancel preview');
    }
  };

  const confirmCancel = async () => {
    setBusy(true);
    setError(null);
    try {
      const r = await staysApi.cancelBooking(bookingId, { reason, initiator_role: 'guest' });
      onServerUpdate(r.data);
      setPreview(null);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Cancel failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ marginTop: 8 }}>
      <button type="button" className="btn btn-ghost" onClick={loadPreview}>
        Cancel booking
      </button>
      {error && <p className="error">{error}</p>}
      {preview && (
        <div style={{ marginTop: 8 }}>
          <p className="muted">{preview}</p>
          <input className="input" placeholder="Reason" value={reason} onChange={(e) => setReason(e.target.value)} />
          <button type="button" className="btn btn-outline" onClick={confirmCancel} disabled={busy}>
            {busy ? 'Cancelling…' : 'Confirm cancel'}
          </button>
        </div>
      )}
    </div>
  );
}

function ReviewForm({ bookingId, onDone }: { bookingId: number; onDone: () => void }) {
  const [rating, setRating] = useState(5);
  const [ratingHost, setRatingHost] = useState(5);
  const [comment, setComment] = useState('');
  const [done, setDone] = useState(false);
  if (done) return <p className="muted">Thanks for your review!</p>;
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        await staysApi.review({ booking_id: bookingId, rating, rating_host: ratingHost, comment });
        setDone(true);
        onDone();
      }}
      style={{ marginTop: 8, display: 'flex', gap: 8, flexWrap: 'wrap' }}
    >
      <label>
        Listing
        <select value={rating} onChange={(e) => setRating(Number(e.target.value))}>
          {[5, 4, 3, 2, 1].map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </select>
      </label>
      <label>
        Host
        <select value={ratingHost} onChange={(e) => setRatingHost(Number(e.target.value))}>
          {[5, 4, 3, 2, 1].map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </select>
      </label>
      <input className="input" style={{ flex: 1, minWidth: 200 }} value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Comment" />
      <button className="btn btn-primary" type="submit">
        Review
      </button>
    </form>
  );
}
