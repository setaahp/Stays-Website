import { useEffect, useRef, useState, type FormEvent } from 'react';
import { staysApi, type ListingSession } from '../api/client';
import {
  formatWhoLabel,
  GuestCountsPanel,
  totalPayingGuests,
  type GuestCounts,
} from './GuestCountsPicker';
import { getMessages, useI18n } from '../i18n/LocaleContext';
import { useCurrency } from '../context/CurrencyContext';
import { t } from '../i18n/fa';
import { formatJalaliShort } from '../utils/jalaali';
import { toIsoDate } from '../utils/dates';

type Props = {
  listingId: number;
  pricePerPerson: number;
  maxGuests: number;
  guestCounts: GuestCounts;
  onGuestCountsChange: (counts: GuestCounts) => void;
  onBook: (payload: { session_id: number; guests: number }) => Promise<void>;
  booking: boolean;
  error: string | null;
};

function formatSessionOption(s: ListingSession): string {
  const m = getMessages();
  const start = new Date(s.starts_at);
  const iso = toIsoDate(start.getFullYear(), start.getMonth() + 1, start.getDate());
  const day = formatJalaliShort(iso);
  const time = start.toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' });
  const spots = s.is_full
    ? m.detail.sessionFull
    : t(m.detail.spotsLeft, { count: s.spots_left.toLocaleString('fa-IR') });
  return `${day} · ${time} — ${s.label ?? m.detail.session} (${spots})`;
}

export function ExperienceBookingWidget({
  listingId,
  pricePerPerson,
  maxGuests,
  guestCounts,
  onGuestCountsChange,
  onBook,
  booking,
  error,
}: Props) {
  const { m, t } = useI18n();
  const { formatPrice } = useCurrency();
  const money = formatPrice;
  const [sessions, setSessions] = useState<ListingSession[]>([]);
  const [sessionId, setSessionId] = useState<number | ''>('');
  const [loadError, setLoadError] = useState<string | null>(null);
  const [guestOpen, setGuestOpen] = useState(false);
  const guestRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    staysApi
      .getListingSessions(listingId)
      .then((r) => {
        const open = r.data.filter((s) => !s.is_full);
        setSessions(open);
        if (open[0]) setSessionId(open[0].id);
      })
      .catch((e) => setLoadError(e.message));
  }, [listingId]);

  useEffect(() => {
    if (!guestOpen) return;
    const onDoc = (e: MouseEvent) => {
      if (guestRef.current && !guestRef.current.contains(e.target as Node)) setGuestOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, [guestOpen]);

  const selected = sessions.find((s) => s.id === sessionId);
  const payingGuests = totalPayingGuests(guestCounts);
  const cap = selected ? Math.min(maxGuests, selected.spots_left) : maxGuests;
  const subtotal = pricePerPerson * payingGuests;
  const serviceFee = Math.round(subtotal * 0.12);
  const total = subtotal + serviceFee;

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!sessionId || payingGuests < 1) return;
    if (payingGuests > cap) return;
    await onBook({ session_id: Number(sessionId), guests: payingGuests });
  };

  return (
    <form className="booking-widget" onSubmit={onSubmit}>
      <div className="booking-widget__fields">
        <label className="booking-widget__field">
          <span className="booking-widget__label">{m.detail.session}</span>
          <select
            className="input"
            value={sessionId}
            onChange={(e) => setSessionId(e.target.value ? Number(e.target.value) : '')}
            required
          >
            {sessions.length === 0 && <option value="">{m.detail.noSessions}</option>}
            {sessions.map((s) => (
              <option key={s.id} value={s.id} disabled={s.is_full}>
                {formatSessionOption(s)}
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
                maxGuests={cap}
              />
            </div>
          )}
        </div>
      </div>

      {payingGuests > 0 && (
        <div className="booking-widget__breakdown booking-sticky__breakdown">
          <div className="row">
            <span>
              {money(pricePerPerson)} × {t(m.detail.guestsPaying, { count: payingGuests })}
            </span>
            <span>{money(subtotal)}</span>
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
      )}

      {(error || loadError) && <p className="error">{error || loadError}</p>}

      <button
        type="submit"
        className="btn btn-primary btn-block btn-reserve booking-widget__submit"
        disabled={booking || !sessionId || sessions.length === 0 || payingGuests < 1 || payingGuests > cap}
      >
        {booking ? m.detail.bookingInProgress : m.detail.reserveExperience}
      </button>
      <p className="muted booking-widget__hint">{m.detail.instantQr}</p>
      <p className="booking-not-charged muted">{m.detail.notChargedYet}</p>
    </form>
  );
}
