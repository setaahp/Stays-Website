import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import type { ListingSession } from '../api/client';
import { totalPayingGuests, type GuestCounts } from './GuestCountsPicker';
import { ExperienceGuestStepper } from './ExperienceGuestStepper';
import { DetailModal } from './detail/DetailModal';
import { IconCalendarDays, IconChevronLeft, IconChevronRight } from '../design-system/icons';
import { useI18n } from '../i18n/LocaleContext';
import { useCurrency } from '../context/CurrencyContext';
import {
  formatSessionDayLabel,
  formatSessionTimeRange,
  groupSessionsByDay,
  isScarceSpots,
  sessionDayKey,
} from '../utils/experienceSessions';
import {
  formatJalaliMonthTitle,
  isoToJalali,
  jalaliMonthLength,
  jalaliToIso,
  jalaliWeekdayIndex,
  JALALI_WEEKDAYS_SHORT,
  nextJalaliMonth,
  prevJalaliMonth,
  toPersianDigits,
  todayJalali,
} from '../utils/jalaali';

type Props = {
  listingId: number;
  pricePerPerson: number;
  maxGuests: number;
  guestCounts: GuestCounts;
  onGuestCountsChange: (counts: GuestCounts) => void;
  onBook: (payload: { session_id: number; guests: number }) => Promise<void>;
  booking: boolean;
  error: string | null;
  sessions: ListingSession[];
  sessionsError?: string | null;
  cancellationPolicy?: string | null;
  selectedSessionId?: number | null;
  onSelectedSessionIdChange?: (id: number | null) => void;
  datesOpenRequest?: number;
};

function SpotsLabel({ spots }: { spots: number }) {
  const { m, t, locale } = useI18n();
  const n = spots.toLocaleString(locale === 'fa' ? 'fa-IR' : 'en-US');
  const scarce = isScarceSpots(spots);
  return (
    <span className={scarce ? 'exp-spots exp-spots--scarce' : 'exp-spots'}>
      {scarce ? t(m.detail.spotsLeft, { count: n }) : t(m.detail.spotsAvailable, { count: n })}
    </span>
  );
}

function MonthJumpCalendar({
  sessions,
  onPickDay,
}: {
  sessions: ListingSession[];
  onPickDay: (dayKey: string) => void;
}) {
  const { locale, m } = useI18n();
  const available = useMemo(() => new Set(sessions.map((s) => sessionDayKey(s.starts_at))), [sessions]);
  const useJalali = locale === 'fa';

  const initial = useMemo(() => {
    if (sessions[0]) {
      const key = sessionDayKey(sessions[0].starts_at);
      if (useJalali) {
        const j = isoToJalali(key);
        return { kind: 'j' as const, year: j.year, month: j.month };
      }
      const d = new Date(sessions[0].starts_at);
      return { kind: 'g' as const, year: d.getFullYear(), month: d.getMonth() };
    }
    if (useJalali) {
      const j = todayJalali();
      return { kind: 'j' as const, year: j.year, month: j.month };
    }
    const n = new Date();
    return { kind: 'g' as const, year: n.getFullYear(), month: n.getMonth() };
  }, [sessions, useJalali]);

  const [cursor, setCursor] = useState(initial);
  useEffect(() => {
    setCursor(initial);
  }, [initial]);

  const cells: Array<{ day: number | null; key: string | null; enabled: boolean; label: string }> = [];
  let title: string;
  let weekdays: readonly string[];

  if (cursor.kind === 'j') {
    title = formatJalaliMonthTitle(cursor.year, cursor.month);
    weekdays = JALALI_WEEKDAYS_SHORT;
    const startPad = jalaliWeekdayIndex(cursor.year, cursor.month, 1);
    const daysInMonth = jalaliMonthLength(cursor.year, cursor.month);
    for (let i = 0; i < startPad; i++) cells.push({ day: null, key: null, enabled: false, label: '' });
    for (let d = 1; d <= daysInMonth; d++) {
      const key = jalaliToIso(cursor.year, cursor.month, d);
      cells.push({ day: d, key, enabled: available.has(key), label: toPersianDigits(d) });
    }
  } else {
    const year = cursor.year;
    const month = cursor.month;
    title = new Date(year, month, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    weekdays = Array.from({ length: 7 }, (_, i) =>
      new Date(2023, 11, 31 + i).toLocaleDateString('en-US', { weekday: 'narrow' }),
    );
    const firstDow = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    for (let i = 0; i < firstDow; i++) cells.push({ day: null, key: null, enabled: false, label: '' });
    for (let d = 1; d <= daysInMonth; d++) {
      const key = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      cells.push({ day: d, key, enabled: available.has(key), label: String(d) });
    }
  }

  const goPrev = () => {
    if (cursor.kind === 'j') {
      const p = prevJalaliMonth(cursor.year, cursor.month);
      setCursor({ kind: 'j', year: p.year, month: p.month });
      return;
    }
    const d = new Date(cursor.year, cursor.month - 1, 1);
    setCursor({ kind: 'g', year: d.getFullYear(), month: d.getMonth() });
  };

  const goNext = () => {
    if (cursor.kind === 'j') {
      const n = nextJalaliMonth(cursor.year, cursor.month);
      setCursor({ kind: 'j', year: n.year, month: n.month });
      return;
    }
    const d = new Date(cursor.year, cursor.month + 1, 1);
    setCursor({ kind: 'g', year: d.getFullYear(), month: d.getMonth() });
  };

  return (
    <div className="exp-cal">
      <div className="exp-cal__nav">
        <button type="button" className="btn btn-ghost btn-sm" aria-label="Previous month" onClick={goPrev}>
          <IconChevronLeft size={18} />
        </button>
        <strong>{title}</strong>
        <button type="button" className="btn btn-ghost btn-sm" aria-label="Next month" onClick={goNext}>
          <IconChevronRight size={18} />
        </button>
      </div>
      <div className="exp-cal__weekdays" aria-hidden>
        {weekdays.map((w, i) => (
          <span key={i}>{w}</span>
        ))}
      </div>
      <div className="exp-cal__grid">
        {cells.map((c, i) =>
          c.day == null ? (
            <span key={`e-${i}`} className="exp-cal__cell exp-cal__cell--empty" />
          ) : (
            <button
              key={c.key}
              type="button"
              className={`exp-cal__cell${c.enabled ? '' : ' is-disabled'}`}
              disabled={!c.enabled}
              onClick={() => c.key && onPickDay(c.key)}
            >
              {c.label}
            </button>
          ),
        )}
      </div>
      {available.size === 0 && <p className="muted">{m.detail.noSessions}</p>}
    </div>
  );
}

export function ExperienceBookingWidget({
  pricePerPerson,
  maxGuests,
  guestCounts,
  onGuestCountsChange,
  onBook,
  booking,
  error,
  sessions,
  sessionsError,
  cancellationPolicy,
  selectedSessionId,
  onSelectedSessionIdChange,
  datesOpenRequest = 0,
}: Props) {
  const { m, t, locale } = useI18n();
  const { formatPrice } = useCurrency();
  const [innerSessionId, setInnerSessionId] = useState<number | null>(null);
  const sessionId = selectedSessionId !== undefined ? selectedSessionId : innerSessionId;
  const setSessionId = (id: number | null) => {
    if (selectedSessionId === undefined) setInnerSessionId(id);
    onSelectedSessionIdChange?.(id);
  };
  const [datesOpen, setDatesOpen] = useState(false);
  const [calOpen, setCalOpen] = useState(false);
  const [showChildren, setShowChildren] = useState(guestCounts.children > 0);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!sessions.length || sessionId != null) return;
    const first = sessions[0]!.id;
    if (selectedSessionId === undefined) setInnerSessionId(first);
    onSelectedSessionIdChange?.(first);
  }, [sessions, sessionId, selectedSessionId, onSelectedSessionIdChange]);

  useEffect(() => {
    if (datesOpenRequest > 0) setDatesOpen(true);
  }, [datesOpenRequest]);

  const selected = sessions.find((s) => s.id === sessionId);
  const payingGuests = totalPayingGuests(guestCounts);
  const cap = selected ? Math.min(maxGuests, selected.spots_left) : maxGuests;
  const subtotal = pricePerPerson * payingGuests;
  const serviceFee = Math.round(subtotal * 0.12);
  const total = subtotal + serviceFee;
  const freeCancel = !cancellationPolicy || cancellationPolicy === 'flexible' || cancellationPolicy === 'moderate';

  const sidebarPreview = sessions.slice(0, 5);
  const groups = useMemo(() => groupSessionsByDay(sessions, locale), [sessions, locale]);

  const scrollToDay = (dayKey: string) => {
    setCalOpen(false);
    requestAnimationFrame(() => {
      const el = listRef.current?.querySelector(`[data-day="${dayKey}"]`);
      el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };

  const selectSession = (id: number) => {
    setSessionId(id);
    setDatesOpen(false);
    setCalOpen(false);
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!sessionId || payingGuests < 1) return;
    if (payingGuests > cap) return;
    await onBook({ session_id: Number(sessionId), guests: payingGuests });
  };

  return (
    <form className="booking-widget exp-booking" onSubmit={onSubmit}>
      <div className="exp-booking__top">
        <div className="exp-booking__price-block">
          <p className="exp-booking__from">
            {t(m.detail.fromPricePerGuest, { price: formatPrice(pricePerPerson) })}
          </p>
          <p className={`exp-booking__cancel${freeCancel ? ' is-free' : ' is-strict'}`}>
            {freeCancel ? m.detail.freeCancellation : m.detail.nonRefundable}
          </p>
        </div>
        <button type="button" className="btn btn-primary exp-booking__show-dates" onClick={() => setDatesOpen(true)}>
          {m.detail.showDates}
        </button>
      </div>

      <ul className="exp-booking__slots" aria-label={m.detail.upcomingAvailability}>
        {sidebarPreview.length === 0 && (
          <li className="muted exp-booking__empty">{sessionsError || m.detail.noSessions}</li>
        )}
        {sidebarPreview.map((s) => {
          const active = s.id === sessionId;
          return (
            <li key={s.id}>
              <button
                type="button"
                className={`exp-booking__slot${active ? ' is-selected' : ''}`}
                onClick={() => setSessionId(s.id)}
              >
                <span className="exp-booking__slot-day">{formatSessionDayLabel(s.starts_at, locale)}</span>
                <span className="exp-booking__slot-time">
                  {formatSessionTimeRange(s.starts_at, s.ends_at, locale)}
                </span>
                <SpotsLabel spots={s.spots_left} />
              </button>
            </li>
          );
        })}
      </ul>

      {selected && payingGuests > 0 && (
        <div className="booking-widget__breakdown booking-sticky__breakdown">
          <div className="row">
            <span>
              {formatPrice(pricePerPerson)} × {t(m.detail.guestsPaying, { count: payingGuests })}
            </span>
            <span>{formatPrice(subtotal)}</span>
          </div>
          <div className="row muted">
            <span>{m.detail.serviceFee}</span>
            <span>{formatPrice(serviceFee)}</span>
          </div>
          <div className="row booking-sticky__total">
            <span>{m.detail.total}</span>
            <span>{formatPrice(total)}</span>
          </div>
        </div>
      )}

      {(error || sessionsError) && <p className="error">{error || sessionsError}</p>}

      <button
        type="submit"
        className="btn btn-primary btn-block btn-reserve booking-widget__submit"
        disabled={booking || !sessionId || sessions.length === 0 || payingGuests < 1 || payingGuests > cap}
      >
        {booking ? m.detail.bookingInProgress : m.detail.reserveExperience}
      </button>
      <p className="muted booking-widget__hint">{m.detail.instantQr}</p>
      <p className="booking-not-charged muted">{m.detail.notChargedYet}</p>

      <DetailModal
        open={datesOpen}
        title={m.detail.showDates}
        onClose={() => {
          setDatesOpen(false);
          setCalOpen(false);
        }}
        className="zw-detail-modal--exp-dates"
      >
        <div className="exp-dates">
          <div className="exp-dates__guests">
            <div className="exp-dates__guests-head">
              <strong>{m.detail.guestCount}</strong>
              <button
                type="button"
                className="btn btn-ghost btn-sm exp-dates__cal-btn"
                aria-label={m.detail.chooseDate}
                onClick={() => setCalOpen(true)}
              >
                <IconCalendarDays size={18} />
              </button>
            </div>
            <ExperienceGuestStepper
              counts={guestCounts}
              onChange={onGuestCountsChange}
              maxGuests={maxGuests}
              showChildren={showChildren}
              onToggleChildren={() => {
                if (showChildren) {
                  setShowChildren(false);
                  onGuestCountsChange({ ...guestCounts, children: 0 });
                } else {
                  setShowChildren(true);
                }
              }}
            />
          </div>

          <div className="exp-dates__list" ref={listRef}>
            {groups.length === 0 && <p className="muted">{m.detail.noSessions}</p>}
            {groups.map((g) => (
              <div key={g.dayKey} className="exp-dates__day" data-day={g.dayKey}>
                <h3 className="exp-dates__day-label">{g.label}</h3>
                <ul className="exp-dates__cards">
                  {g.sessions.map((s) => {
                    const price = s.price_per_person ?? pricePerPerson;
                    return (
                      <li key={s.id}>
                        <button
                          type="button"
                          className={`exp-dates__card${s.id === sessionId ? ' is-selected' : ''}`}
                          onClick={() => selectSession(s.id)}
                        >
                          <span className="exp-dates__card-time">
                            {formatSessionTimeRange(s.starts_at, s.ends_at, locale)}
                          </span>
                          <span className="exp-dates__card-price">
                            {t(m.detail.fromPricePerGuest, { price: formatPrice(price) })}
                          </span>
                          <SpotsLabel spots={s.spots_left} />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </DetailModal>

      <DetailModal open={calOpen} title={m.detail.chooseDate} onClose={() => setCalOpen(false)} className="zw-detail-modal--exp-cal">
        <MonthJumpCalendar sessions={sessions} onPickDay={scrollToDay} />
      </DetailModal>
    </form>
  );
}
