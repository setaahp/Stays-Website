import { useEffect, useRef, useState, type FormEvent } from 'react';
import { staysApi, type Listing, type ListingSession } from '../api/client';
import {
  formatWhoLabel,
  GuestCountsPanel,
  totalPayingGuests,
  type GuestCounts,
} from './GuestCountsPicker';
import { en } from '../i18n/en';
import { formatJalaliShort } from '../utils/jalaali';
import { toIsoDate } from '../utils/dates';

type ServiceType = { id: string; label: string; price: number };

type Props = {
  listing: Listing;
  guestCounts: GuestCounts;
  onGuestCountsChange: (counts: GuestCounts) => void;
  onBook: (payload: {
    session_id: number;
    service_address: string;
    service_type: string;
    guests: number;
  }) => Promise<void>;
  booking: boolean;
  error: string | null;
};

function formatSlot(s: ListingSession): string {
  const start = new Date(s.starts_at);
  const iso = toIsoDate(start.getFullYear(), start.getMonth() + 1, start.getDate());
  const day = formatJalaliShort(iso);
  const time = start.toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' });
  return `${day} · ${time} — ${s.label ?? 'آزاد'}`;
}

export function ServiceBookingWidget({
  listing,
  guestCounts,
  onGuestCountsChange,
  onBook,
  booking,
  error,
}: Props) {
  const serviceTypes = (listing.service_types ?? []) as ServiceType[];
  const [sessions, setSessions] = useState<ListingSession[]>([]);
  const [sessionId, setSessionId] = useState<number | ''>('');
  const [serviceType, setServiceType] = useState(serviceTypes[0]?.id ?? '');
  const [address, setAddress] = useState('');
  const [loadError, setLoadError] = useState<string | null>(null);
  const [guestOpen, setGuestOpen] = useState(false);
  const guestRef = useRef<HTMLDivElement>(null);
  const payingGuests = totalPayingGuests(guestCounts);

  useEffect(() => {
    staysApi
      .getListingSessions(listing.id)
      .then((r) => {
        const open = r.data.filter((s) => !s.is_full);
        setSessions(open);
        if (open[0]) setSessionId(open[0].id);
      })
      .catch((e) => setLoadError(e.message));
  }, [listing.id]);

  useEffect(() => {
    if (!guestOpen) return;
    const onDoc = (e: MouseEvent) => {
      if (guestRef.current && !guestRef.current.contains(e.target as Node)) setGuestOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, [guestOpen]);

  const pkg = serviceTypes.find((t) => t.id === serviceType);
  const basePrice = pkg?.price ?? listing.price_per_night;
  const serviceFee = Math.round(basePrice * 0.12);
  const total = basePrice + serviceFee;

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!sessionId || !address.trim() || !serviceType || payingGuests < 1) return;
    await onBook({
      session_id: Number(sessionId),
      service_address: address.trim(),
      service_type: serviceType,
      guests: payingGuests,
    });
  };

  return (
    <form className="booking-widget" onSubmit={onSubmit}>
      <div className="booking-widget__fields">
        <label className="booking-widget__field">
          <span className="booking-widget__label">Service type</span>
          <select
            className="input"
            value={serviceType}
            onChange={(e) => setServiceType(e.target.value)}
            required
          >
            {serviceTypes.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label} — ${t.price}
              </option>
            ))}
          </select>
        </label>
        <label className="booking-widget__field">
          <span className="booking-widget__label">Where should we come?</span>
          <input
            className="input"
            placeholder={`Street and neighborhood in ${listing.city}`}
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            required
          />
        </label>
        <label className="booking-widget__field">
          <span className="booking-widget__label">Preferred time</span>
          <select
            className="input"
            value={sessionId}
            onChange={(e) => setSessionId(e.target.value ? Number(e.target.value) : '')}
            required
          >
            {sessions.length === 0 && <option value="">No slots available</option>}
            {sessions.map((s) => (
              <option key={s.id} value={s.id}>
                {formatSlot(s)}
              </option>
            ))}
          </select>
        </label>

        <div className="booking-guests-trigger" ref={guestRef}>
          <button
            type="button"
            className={`booking-guests-trigger__btn${guestOpen ? ' is-active' : ''}`}
            onClick={() => setGuestOpen((v) => !v)}
          >
            <span className="booking-date-trigger__label">{en.detail.guestCount}</span>
            <span className="booking-date-trigger__value">{formatWhoLabel(guestCounts)}</span>
          </button>
          {guestOpen && (
            <div className="booking-guests-popover search-bar__popover search-bar__popover--who">
              <GuestCountsPanel
                counts={guestCounts}
                onChange={onGuestCountsChange}
                maxGuests={listing.max_guests}
              />
            </div>
          )}
        </div>
      </div>

      <div className="booking-widget__breakdown">
        <div>
          <span>{pkg?.label ?? 'Service'}</span>
          <span>${basePrice}</span>
        </div>
        <div>
          <span>Service fee</span>
          <span>${serviceFee}</span>
        </div>
        <div className="booking-widget__total">
          <strong>Total</strong>
          <strong>${total}</strong>
        </div>
      </div>

      {(error || loadError) && <p className="error">{error || loadError}</p>}

      <button
        type="submit"
        className="btn btn-primary btn-block btn-reserve booking-widget__submit"
        disabled={booking || !sessionId || sessions.length === 0 || payingGuests < 1}
      >
        {booking ? 'Sending…' : 'Request service'}
      </button>
      <p className="muted booking-widget__hint">Host must confirm time & location</p>
      <p className="booking-not-charged muted">{en.detail.notChargedYet}</p>
    </form>
  );
}
