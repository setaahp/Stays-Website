import { useEffect, useRef, useState, type FormEvent } from 'react';
import { staysApi, type Listing, type ListingSession } from '../api/client';
import {
  formatWhoLabel,
  GuestCountsPanel,
  totalPayingGuests,
  type GuestCounts,
} from './GuestCountsPicker';
import { useI18n } from '../i18n/LocaleContext';
import { useCurrency } from '../context/CurrencyContext';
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
  const { m, t } = useI18n();
  const { formatPrice } = useCurrency();
  const money = formatPrice;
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

  const pkg = serviceTypes.find((x) => x.id === serviceType);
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
          <span className="booking-widget__label">{m.detail.serviceType}</span>
          <select
            className="input"
            value={serviceType}
            onChange={(e) => setServiceType(e.target.value)}
            required
          >
            {serviceTypes.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label} — {money(item.price)}
              </option>
            ))}
          </select>
        </label>
        <label className="booking-widget__field">
          <span className="booking-widget__label">{m.detail.serviceAddress}</span>
          <input
            className="input"
            placeholder={t(m.detail.serviceAddressPlaceholder, { city: listing.city })}
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            required
          />
        </label>
        <label className="booking-widget__field">
          <span className="booking-widget__label">{m.detail.preferredTime}</span>
          <select
            className="input"
            value={sessionId}
            onChange={(e) => setSessionId(e.target.value ? Number(e.target.value) : '')}
            required
          >
            {sessions.length === 0 && <option value="">{m.detail.noSlots}</option>}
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
            <span className="booking-date-trigger__label">{m.detail.guestCount}</span>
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

      <div className="booking-widget__breakdown booking-sticky__breakdown">
        <div className="row">
          <span>{pkg?.label ?? m.detail.serviceLabel}</span>
          <span>{money(basePrice)}</span>
        </div>
        <div className="row muted">
          <span>{m.detail.serviceFee}</span>
          <span>{money(serviceFee)}</span>
        </div>
        <div className="row booking-sticky__total">
          <span>{m.detail.total}</span>
          <span>{money(total)}</span>
        </div>
      </div>

      {(error || loadError) && <p className="error">{error || loadError}</p>}

      <button
        type="submit"
        className="btn btn-primary btn-block btn-reserve booking-widget__submit"
        disabled={booking || !sessionId || sessions.length === 0 || payingGuests < 1}
      >
        {booking ? m.detail.sending : m.detail.requestService}
      </button>
      <p className="muted booking-widget__hint">{m.detail.hostMustConfirm}</p>
      <p className="booking-not-charged muted">{m.detail.notChargedYet}</p>
    </form>
  );
}
