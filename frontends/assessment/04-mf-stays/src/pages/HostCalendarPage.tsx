import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { staysApi, type Booking, type Listing } from '../api/client';
import {
  AvailabilityCalendar,
  monthBounds,
  type AvailabilityMap,
} from '../components/AvailabilityCalendar';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/Toast';
import { IconChevronLeft, IconCircleHelp } from '../design-system/icons';
import { useI18n } from '../i18n/LocaleContext';
import { availabilityModelFromApi, type AvailabilityModel } from '../bookingCalendar';
import { todayJalali } from '../utils/jalaali';

type PageTab = 'calendar' | 'settings';

function dateInRange(iso: string, checkIn: string, checkOut: string): boolean {
  return iso >= checkIn && iso < checkOut;
}

function findBookingForDate(bookings: Booking[], iso: string): Booking | undefined {
  return bookings.find(
    (b) =>
      [
        'pending',
        'pending_approval',
        'waiting_for_host_approval',
        'request_submitted',
        'waiting_for_payment',
        'confirmed',
        'paid',
        'in_stay',
        'checked_in',
        'checked_out',
        'reserved',
      ].includes(b.status) && dateInRange(iso, b.check_in, b.check_out),
  );
}

function addDaysIso(iso: string, days: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y!, m! - 1, d! + days);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
}

function daysBetweenInclusive(a: string, b: string): string[] {
  const start = a <= b ? a : b;
  const end = a <= b ? b : a;
  const out: string[] = [];
  let cur = start;
  while (cur <= end) {
    out.push(cur);
    cur = addDaysIso(cur, 1);
  }
  return out;
}

/** browse = focus only; select = multi-select + floating action pill */
type EditTool = 'browse' | 'select';

function isBookedStatus(status: string | undefined): boolean {
  return status === 'confirmed' || status === 'pending' || status === 'reserved';
}

/** Host calendar — pricing, block drag, settings tab (rules + iCal). */
export function HostCalendarPage() {
  const { id } = useParams();
  const listingId = Number(id);
  const { user } = useAuth();
  const nav = useNavigate();
  const { showToast } = useToast();
  const { m, t } = useI18n();
  const todayJ = todayJalali();

  const [listing, setListing] = useState<Listing | null>(null);
  const [blocked, setBlocked] = useState<string[]>([]);
  const [icalBlocked, setIcalBlocked] = useState<string[]>([]);
  const [priceOverrides, setPriceOverrides] = useState<Record<string, number>>({});
  const [instantDates, setInstantDates] = useState<string[]>([]);
  const [instantOn, setInstantOn] = useState(false);
  const [instantSelective, setInstantSelective] = useState(false);
  const [hostBookings, setHostBookings] = useState<Booking[]>([]);
  const [availDays, setAvailDays] = useState<AvailabilityMap>({});
  const [availModel, setAvailModel] = useState<AvailabilityModel | null>(null);
  const [calYear, setCalYear] = useState(todayJ.year);
  const [calMonth, setCalMonth] = useState(todayJ.month);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [nightPrice, setNightPrice] = useState('');

  const [editTool, setEditTool] = useState<EditTool>('browse');
  const [pageTab, setPageTab] = useState<PageTab>('calendar');
  const [legendOpen, setLegendOpen] = useState(false);
  const legendRef = useRef<HTMLDivElement>(null);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);

  // Booking popover
  const [bookingPopover, setBookingPopover] = useState<{
    booking: Booking;
    x: number;
    y: number;
  } | null>(null);

  // Multi-select (Select tool) — click toggle + drag range
  const dragRef = useRef<{ active: boolean; start: string | null; end: string | null }>({
    active: false,
    start: null,
    end: null,
  });
  const [selectedDates, setSelectedDates] = useState<string[]>([]);
  const skipClickRef = useRef(false);
  const [batchPriceOpen, setBatchPriceOpen] = useState(false);
  const [batchPrice, setBatchPrice] = useState('');

  // Rules
  const [minStay, setMinStay] = useState('');
  const [maxStay, setMaxStay] = useState('');
  const [advanceNotice, setAdvanceNotice] = useState('');
  const [bookingWindow, setBookingWindow] = useState('');
  const [prepTime, setPrepTime] = useState('');
  const [sameDayMode, setSameDayMode] = useState<'inherit' | 'yes' | 'no'>('inherit');
  const [requireVerifiedGuest, setRequireVerifiedGuest] = useState(false);

  // iCal
  const [icalImportUrl, setIcalImportUrl] = useState('');
  const [icalExportUrl, setIcalExportUrl] = useState('');
  const [icalLastSync, setIcalLastSync] = useState<string | null>(null);

  useEffect(() => {
    if (!user || !listingId) return;
    staysApi
      .getListing(listingId)
      .then((r) => {
        const l = r.data;
        if (l.host_id !== user.id) {
          setError(m.calendarHost.notOwner);
          return;
        }
        setListing(l);
        setBlocked(Array.isArray(l.blocked_dates) ? [...l.blocked_dates] : []);
        setIcalBlocked(Array.isArray(l.ical_blocked_dates) ? [...l.ical_blocked_dates] : []);
        setPriceOverrides(l.price_overrides ?? {});
        setInstantDates(Array.isArray(l.instant_book_dates) ? [...l.instant_book_dates] : []);
        setInstantOn(Boolean(l.instant_book));
        setInstantSelective(Boolean(l.instant_book_selective));
        setNightPrice(String(l.price_per_night ?? ''));
        setMinStay(l.minimum_stay != null ? String(l.minimum_stay) : '');
        setMaxStay(l.maximum_stay != null ? String(l.maximum_stay) : '');
        setAdvanceNotice(l.advance_notice_days != null ? String(l.advance_notice_days) : '');
        setBookingWindow(l.booking_window_days != null ? String(l.booking_window_days) : '');
        setPrepTime(l.preparation_time_days != null ? String(l.preparation_time_days) : '');
        setSameDayMode(
          l.allow_same_day_booking == null ? 'inherit' : l.allow_same_day_booking ? 'yes' : 'no',
        );
        setRequireVerifiedGuest(Boolean(l.require_verified_guest));
        setIcalImportUrl(l.ical_import_url ?? '');
        setIcalLastSync(l.ical_last_synced_at ?? null);
        if (l.ical_export_token) {
          setIcalExportUrl(
            `${window.location.origin}/api/v1/stays/listings/${listingId}/ical/export.ics?token=${l.ical_export_token}`,
          );
        }
      })
      .catch((e) => setError(e instanceof Error ? e.message : String(e)));

    staysApi
      .hostReservations()
      .then((r) => setHostBookings(r.data.filter((b) => b.listing_id === listingId)))
      .catch(() => setHostBookings([]));
  }, [user, listingId, m.calendarHost.notOwner]);

  useEffect(() => {
    if (!listingId || !listing) return;
    const { from, to } = monthBounds(calYear, calMonth);
    const allBlocked = [...new Set([...blocked, ...icalBlocked])];
    staysApi
      .getAvailability(listingId, from, to)
      .then((r) => {
        const merged = { ...(r.data.days ?? {}) } as AvailabilityMap;
        for (const b of allBlocked) {
          if (merged[b] === 'available' || !merged[b]) merged[b] = 'blocked';
        }
        setAvailDays(merged);
        const model = availabilityModelFromApi(r.data);
        setAvailModel({
          ...model,
          blockedDates: [...new Set([...model.blockedDates, ...allBlocked])],
          settings: { ...model.settings, lockPendingBookings: true },
        });
      })
      .catch(() => {
        setAvailDays({});
        setAvailModel(null);
      });
  }, [listingId, listing, calYear, calMonth, blocked, icalBlocked]);

  /** Effective nightly price for visible months (override or base). */
  const priceByDate = useMemo(() => {
    const base = Number(listing?.price_per_night ?? nightPrice) || 0;
    if (!base) return priceOverrides;
    const { from } = monthBounds(calYear, calMonth);
    // Cover current + next month (~70 days from from)
    const out: Record<string, number> = { ...priceOverrides };
    let cur = from;
    for (let i = 0; i < 75; i++) {
      if (out[cur] == null) out[cur] = base;
      cur = addDaysIso(cur, 1);
    }
    return out;
  }, [listing?.price_per_night, nightPrice, priceOverrides, calYear, calMonth]);

  const legend = useMemo(
    () => [
      { key: 'available', label: m.calendar.available },
      { key: 'blocked', label: m.calendar.blocked },
      { key: 'pending', label: m.calendar.pending },
      { key: 'confirmed', label: m.calendar.confirmed },
      { key: 'instant', label: m.calendar.instantNight },
      { key: 'priced', label: m.calendar.customPrice },
    ],
    [m.calendar],
  );

  useEffect(() => {
    if (!legendOpen) return;
    const onDoc = (e: MouseEvent) => {
      if (legendRef.current && !legendRef.current.contains(e.target as Node)) {
        setLegendOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLegendOpen(false);
    };
    const prevOverflow = document.body.style.overflow;
    if (window.matchMedia('(max-width: 720px)').matches) {
      document.body.style.overflow = 'hidden';
    }
    document.addEventListener('mousedown', onDoc);
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('mousedown', onDoc);
      window.removeEventListener('keydown', onKey);
    };
  }, [legendOpen]);

  async function persistListing(
    patch: Partial<Listing> & {
      blocked_dates?: string[];
      ical_blocked_dates?: string[];
      price_overrides?: Record<string, number>;
      preparation_time_days?: number | null;
      ical_import_url?: string | null;
    },
  ) {
    setSaving(true);
    setError(null);
    try {
      const r = await staysApi.updateListing(listingId, patch);
      setListing(r.data);
      // [] is valid — never use truthiness (empty array is falsy and skips UI update).
      if (Array.isArray(patch.blocked_dates)) setBlocked(patch.blocked_dates);
      if (Array.isArray(r.data.ical_blocked_dates)) setIcalBlocked([...r.data.ical_blocked_dates]);
      if (patch.price_overrides && typeof patch.price_overrides === 'object') {
        setPriceOverrides(patch.price_overrides);
      }
      if (Array.isArray(patch.instant_book_dates)) setInstantDates(patch.instant_book_dates);
      if (patch.instant_book != null) setInstantOn(Boolean(patch.instant_book));
      if (patch.instant_book_selective != null) setInstantSelective(Boolean(patch.instant_book_selective));
      if (patch.ical_import_url !== undefined) setIcalImportUrl(patch.ical_import_url ?? '');
      if (r.data.ical_last_synced_at) setIcalLastSync(r.data.ical_last_synced_at);
      return r.data;
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      showToast(m.calendarHost.saveFailed, 'error');
      return null;
    } finally {
      setSaving(false);
    }
  }

  const clearSelection = () => {
    setSelectedDates([]);
    setBatchPriceOpen(false);
    dragRef.current = { active: false, start: null, end: null };
  };

  const toggleSelectMode = () => {
    if (editTool === 'select') {
      setEditTool('browse');
      clearSelection();
    } else {
      setEditTool('select');
      setBatchPriceOpen(false);
    }
  };

  const blockSelectedRange = async () => {
    if (selectedDates.length === 0) return;
    const count = selectedDates.length;
    const next = [...new Set([...blocked, ...selectedDates])].sort();
    await persistListing({ blocked_dates: next });
    clearSelection();
    showToast(t(m.calendarHost.blockedRange, { count: String(count) }), 'success');
  };

  const unblockSelectedRange = async () => {
    if (selectedDates.length === 0) return;
    const set = new Set(selectedDates);
    const nextManual = blocked.filter((d) => !set.has(d));
    const nextIcal = icalBlocked.filter((d) => !set.has(d));
    await persistListing({
      blocked_dates: nextManual,
      ical_blocked_dates: nextIcal,
    } as Partial<Listing> & { blocked_dates: string[]; ical_blocked_dates: string[] });
    setIcalBlocked(nextIcal);
    clearSelection();
    showToast(m.calendarHost.unblocked, 'success');
  };

  const applyBatchPrice = async () => {
    if (selectedDates.length === 0) return;
    const price = Number(batchPrice);
    if (!price || price < 1) return;
    const next = { ...priceOverrides };
    for (const d of selectedDates) next[d] = price;
    await persistListing({ price_overrides: next });
    clearSelection();
    showToast(m.calendarHost.batchPriceSaved, 'success');
  };

  const applyInstantToSelection = async () => {
    if (selectedDates.length === 0) return;
    if (!instantOn) {
      showToast(m.calendarHost.instantEnableFirst, 'info');
      return;
    }
    const next = [...new Set([...instantDates, ...selectedDates])].sort();
    const saved = await persistListing({
      instant_book: true,
      instant_book_selective: true,
      instant_book_dates: next,
    });
    if (saved) {
      clearSelection();
      showToast(m.calendarHost.instantSelectionSaved, 'success');
    }
  };

  const onPointerDownDay = useCallback(
    (iso: string, e: React.PointerEvent) => {
      if (editTool !== 'select') return;
      if (isBookedStatus(availDays[iso])) return;
      e.preventDefault();
      (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
      dragRef.current = { active: true, start: iso, end: iso };
      skipClickRef.current = false;
    },
    [editTool, availDays],
  );

  const onPointerEnterDay = useCallback(
    (iso: string) => {
      if (!dragRef.current.active || !dragRef.current.start || editTool !== 'select') return;
      dragRef.current.end = iso;
      const range = daysBetweenInclusive(dragRef.current.start, iso).filter((d) => !isBookedStatus(availDays[d]));
      if (range.length > 1) {
        skipClickRef.current = true;
        setSelectedDates(range);
      }
    },
    [editTool, availDays],
  );

  const onPointerUpDay = useCallback(() => {
    if (!dragRef.current.active) return;
    dragRef.current.active = false;
  }, []);

  function handleSelectDate(iso: string) {
    if (skipClickRef.current) {
      skipClickRef.current = false;
      return;
    }

    const status = availDays[iso];
    setSelectedDate(iso);

    if (status === 'confirmed' || status === 'reserved' || status === 'pending') {
      const booking = findBookingForDate(hostBookings, iso);
      if (booking) {
        setBookingPopover({ booking, x: window.innerWidth / 2, y: 220 });
        return;
      }
    }

    if (editTool === 'select') {
      if (isBookedStatus(status)) return;
      setSelectedDates((prev) =>
        prev.includes(iso) ? prev.filter((d) => d !== iso) : [...prev, iso].sort(),
      );
      return;
    }

    // Browse: focus only — actions live on the select-mode floating pill.
  }

  async function saveBookingRules() {
    const parseOpt = (raw: string): number | null => {
      const t = raw.trim();
      if (!t) return null;
      const n = Number(t);
      return Number.isFinite(n) && n >= 0 ? Math.floor(n) : null;
    };
    const saved = await persistListing({
      minimum_stay: parseOpt(minStay),
      maximum_stay: parseOpt(maxStay),
      advance_notice_days: parseOpt(advanceNotice),
      booking_window_days: parseOpt(bookingWindow),
      preparation_time_days: parseOpt(prepTime),
      allow_same_day_booking: sameDayMode === 'inherit' ? null : sameDayMode === 'yes',
      require_verified_guest: requireVerifiedGuest,
    });
    if (saved) showToast(m.calendarHost.rulesSaved, 'success');
  }

  async function saveBasePrice() {
    const price = Number(nightPrice);
    if (!price || price < 1) return;
    await persistListing({ price_per_night: price });
    showToast(m.calendarHost.priceSaved, 'success');
  }

  async function saveInstantScope(nextOn: boolean, nextSelective: boolean) {
    const saved = await persistListing({
      instant_book: nextOn,
      instant_book_selective: nextSelective,
      instant_book_dates: nextSelective ? instantDates : [],
    });
    if (saved) showToast(m.calendarHost.instantScopeSaved, 'success');
  }

  async function ensureExportLink() {
    try {
      const r = await staysApi.icalExportLink(listingId);
      setIcalExportUrl(r.data.url);
      showToast(m.calendarHost.icalExportReady, 'success');
    } catch (e) {
      showToast(e instanceof Error ? e.message : m.calendarHost.saveFailed, 'error');
    }
  }

  async function importIcal() {
    if (!icalImportUrl.trim()) {
      showToast(m.calendarHost.icalUrlRequired, 'info');
      return;
    }
    setSaving(true);
    try {
      const r = await staysApi.icalImport(listingId, { url: icalImportUrl.trim(), sync_now: true });
      setListing(r.data);
      setBlocked(Array.isArray(r.data.blocked_dates) ? [...r.data.blocked_dates!] : []);
      setIcalBlocked(Array.isArray(r.data.ical_blocked_dates) ? [...r.data.ical_blocked_dates!] : []);
      setIcalLastSync(r.data.ical_last_synced_at ?? null);
      showToast(
        t(m.calendarHost.icalImported, { count: String(r.imported_nights ?? 0) }),
        'success',
      );
    } catch (e) {
      showToast(e instanceof Error ? e.message : m.calendarHost.saveFailed, 'error');
    } finally {
      setSaving(false);
    }
  }

  async function syncIcalNow() {
    setSaving(true);
    try {
      const r = await staysApi.icalSync(listingId);
      setListing(r.data);
      setBlocked(Array.isArray(r.data.blocked_dates) ? [...r.data.blocked_dates!] : []);
      setIcalBlocked(Array.isArray(r.data.ical_blocked_dates) ? [...r.data.ical_blocked_dates!] : []);
      setIcalLastSync(r.data.ical_last_synced_at ?? null);
      showToast(
        t(m.calendarHost.icalImported, { count: String(r.imported_nights ?? 0) }),
        'success',
      );
    } catch (e) {
      showToast(e instanceof Error ? e.message : m.calendarHost.saveFailed, 'error');
    } finally {
      setSaving(false);
    }
  }

  if (!user) {
    return (
      <div className="container page">
        <Link to="/login">{m.nav.login}</Link>
      </div>
    );
  }

  const guestName = (b: Booking) => b.guest_name || `#${b.guest_id}`;

  return (
    <div className="container page zw-host-cal">
      <button type="button" className="detail-back" onClick={() => nav('/host/calendar')}>
        <span className="detail-back__icon" aria-hidden>
          <IconChevronLeft size={16} />
        </span>
        {m.hostDash.backDashboard}
      </button>
      <h1>{m.calendarHost.title}</h1>
      {listing && (
        <p className="muted">
          {listing.title} · {listing.city}
        </p>
      )}
      {error && <p className="error">{error}</p>}

      <div className="zw-host-res__tabs zw-host-cal__page-tabs" role="tablist" aria-label={m.calendarHost.title}>
        <button
          type="button"
          role="tab"
          aria-selected={pageTab === 'calendar'}
          className={`zw-host-res__tab${pageTab === 'calendar' ? ' is-active' : ''}`}
          onClick={() => setPageTab('calendar')}
        >
          {m.calendarHost.tabCalendar}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={pageTab === 'settings'}
          className={`zw-host-res__tab${pageTab === 'settings' ? ' is-active' : ''}`}
          onClick={() => setPageTab('settings')}
        >
          {m.calendarHost.tabSettings}
        </button>
      </div>

      {pageTab === 'calendar' && (
        <div className="zw-host-cal__main zw-host-cal__main--wide">
          <div className="zw-host-cal__toolbar card">
            <label className="field zw-host-cal__price-field">
              {m.calendarHost.basePrice}
              <input className="input" value={nightPrice} onChange={(e) => setNightPrice(e.target.value)} />
            </label>
            <button type="button" className="btn btn-outline btn-sm" disabled={saving} onClick={() => void saveBasePrice()}>
              {m.calendarHost.savePrice}
            </button>
            <button
              type="button"
              className={`zw-host-cal__select-toggle${editTool === 'select' ? ' is-active' : ''}`}
              aria-pressed={editTool === 'select'}
              aria-label={m.calendarHost.toolSelect}
              onClick={toggleSelectMode}
            >
              {m.calendarHost.toolSelect}
            </button>
          </div>

          <div className="card zw-host-cal__instant-scope">
            <div className="zw-segmented zw-segmented--fill" role="tablist" aria-label={m.calendarHost.instantTitle}>
              <button
                type="button"
                role="tab"
                aria-selected={!instantOn}
                className={`zw-segmented__item${!instantOn ? ' is-active' : ''}`}
                disabled={saving}
                onClick={() => void saveInstantScope(false, false)}
              >
                {m.calendarHost.instantOff}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={instantOn && !instantSelective}
                className={`zw-segmented__item${instantOn && !instantSelective ? ' is-active' : ''}`}
                disabled={saving}
                onClick={() => void saveInstantScope(true, false)}
              >
                {m.calendarHost.instantAll}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={instantOn && instantSelective}
                className={`zw-segmented__item${instantOn && instantSelective ? ' is-active' : ''}`}
                disabled={saving}
                onClick={() => void saveInstantScope(true, true)}
              >
                {m.calendarHost.instantSelected}
              </button>
            </div>
          </div>

          <div className="zw-host-cal__cal-head">
            <p className="muted zw-host-cal__hint">
              {editTool === 'select' ? m.calendarHost.hintSelect : m.calendarHost.hint}
              {saving ? ` · ${m.calendarHost.saving}` : ''}
            </p>
            <div className="zw-host-cal__legend-wrap" ref={legendRef}>
              <button
                type="button"
                className="zw-host-cal__legend-btn"
                aria-expanded={legendOpen}
                aria-controls="zw-host-cal-legend"
                aria-label={m.calendarHost.legendTitle}
                title={m.calendarHost.legendTitle}
                onClick={() => setLegendOpen((o) => !o)}
              >
                <IconCircleHelp size={20} />
              </button>
              {legendOpen && (
                <>
                  <button
                    type="button"
                    className="zw-host-cal__legend-backdrop"
                    aria-label={m.detail.closeModal}
                    onClick={() => setLegendOpen(false)}
                  />
                  <div
                    id="zw-host-cal-legend"
                    className="zw-host-cal__legend-pop"
                    role="dialog"
                    aria-modal="true"
                    aria-label={m.calendarHost.legendTitle}
                  >
                    <strong className="zw-host-cal__legend-pop-title">{m.calendarHost.legendTitle}</strong>
                    <ul className="zw-calendar-legend zw-calendar-legend--stack">
                      {legend.map((item) => (
                        <li
                          key={item.key}
                          className={`zw-calendar-legend__item zw-calendar-legend__item--${item.key}`}
                        >
                          {item.label}
                        </li>
                      ))}
                    </ul>
                  </div>
                </>
              )}
            </div>
          </div>

          {listing && (
            <div
              className="zw-host-cal__grid"
              onPointerLeave={() => {
                if (dragRef.current.active) dragRef.current.active = false;
              }}
            >
              <AvailabilityCalendar
                year={calYear}
                month={calMonth}
                months={2}
                days={availDays}
                model={availModel ?? undefined}
                variant="host"
                selectable
                showLegend={false}
                instantDates={instantOn && instantSelective ? instantDates : []}
                priceByDate={priceByDate}
                dragSelectedDates={selectedDates}
                focusDate={selectedDate}
                onMonthChange={(y, mo) => {
                  setCalYear(y);
                  setCalMonth(mo);
                }}
                onSelectDate={handleSelectDate}
                onPointerDownDay={onPointerDownDay}
                onPointerEnterDay={onPointerEnterDay}
                onPointerUpDay={onPointerUpDay}
              />
            </div>
          )}
        </div>
      )}

      {pageTab === 'settings' && (
        <div className="zw-host-cal__settings" role="tabpanel">
          <div className="card zw-host-cal__rules">
            <h2>{m.calendarHost.rulesTitle}</h2>
            <p className="muted">{m.calendarHost.rulesHint}</p>
            <div className="zw-host-cal__settings-grid">
              <label className="field">
                {m.calendarHost.minStay}
                <input className="input" inputMode="numeric" value={minStay} onChange={(e) => setMinStay(e.target.value)} />
              </label>
              <label className="field">
                {m.calendarHost.maxStay}
                <input className="input" inputMode="numeric" value={maxStay} onChange={(e) => setMaxStay(e.target.value)} />
              </label>
              <label className="field">
                {m.calendarHost.advanceNotice}
                <input
                  className="input"
                  inputMode="numeric"
                  value={advanceNotice}
                  onChange={(e) => setAdvanceNotice(e.target.value)}
                />
              </label>
              <label className="field">
                {m.calendarHost.prepTime}
                <input className="input" inputMode="numeric" value={prepTime} onChange={(e) => setPrepTime(e.target.value)} />
                <span className="muted" style={{ fontSize: '0.8rem' }}>
                  {m.calendarHost.prepTimeHint}
                </span>
              </label>
              <label className="field">
                {m.calendarHost.bookingWindow}
                <input
                  className="input"
                  inputMode="numeric"
                  value={bookingWindow}
                  onChange={(e) => setBookingWindow(e.target.value)}
                />
                <span className="muted" style={{ fontSize: '0.8rem' }}>
                  {m.calendarHost.bookingWindowHint}
                </span>
              </label>
              <label className="field">
                {m.calendarHost.sameDay}
                <select
                  className="input"
                  value={sameDayMode}
                  onChange={(e) => setSameDayMode(e.target.value as 'inherit' | 'yes' | 'no')}
                >
                  <option value="inherit">{m.calendarHost.rulesInherit}</option>
                  <option value="yes">{m.calendarHost.rulesYes}</option>
                  <option value="no">{m.calendarHost.rulesNo}</option>
                </select>
              </label>
            </div>
            <label className="field" style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
              <input
                type="checkbox"
                checked={requireVerifiedGuest}
                onChange={(e) => setRequireVerifiedGuest(e.target.checked)}
              />
              <span>
                {m.calendarHost.requireVerifiedGuest}
                <span className="muted" style={{ display: 'block', fontSize: '0.8rem' }}>
                  {m.calendarHost.requireVerifiedGuestHint}
                </span>
              </span>
            </label>
            <button type="button" className="btn btn-primary btn-sm" disabled={saving} onClick={() => void saveBookingRules()}>
              {m.calendarHost.saveRules}
            </button>
          </div>

          <div className="card zw-host-cal__ical">
            <h2>{m.calendarHost.icalTitle}</h2>
            <p className="muted">{m.calendarHost.icalHint}</p>
            <label className="field">
              {m.calendarHost.icalImport}
              <input
                className="input"
                value={icalImportUrl}
                onChange={(e) => setIcalImportUrl(e.target.value)}
                placeholder="https://…"
              />
            </label>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button type="button" className="btn btn-primary btn-sm" disabled={saving} onClick={() => void importIcal()}>
                {m.calendarHost.icalImportBtn}
              </button>
              <button type="button" className="btn btn-outline btn-sm" disabled={saving || !icalImportUrl} onClick={() => void syncIcalNow()}>
                {m.calendarHost.icalSyncNow}
              </button>
            </div>
            {icalLastSync && (
              <p className="muted" style={{ fontSize: '0.8rem', marginTop: 8 }}>
                {m.calendarHost.icalLastSync}: {new Date(icalLastSync).toLocaleString()}
              </p>
            )}
            <hr style={{ border: 0, borderTop: '1px solid #ebebeb', margin: '14px 0' }} />
            <p className="muted" style={{ marginTop: 0 }}>
              {m.calendarHost.icalExport}
            </p>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => void ensureExportLink()}>
              {m.calendarHost.icalExportBtn}
            </button>
            {icalExportUrl && (
              <div style={{ marginTop: 8 }}>
                <input className="input" readOnly value={icalExportUrl} onFocus={(e) => e.target.select()} />
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  style={{ marginTop: 6 }}
                  onClick={() => {
                    void navigator.clipboard.writeText(icalExportUrl);
                    showToast(m.calendarHost.icalCopied, 'success');
                  }}
                >
                  {m.calendarHost.icalCopy}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {selectedDates.length > 0 && editTool === 'select' && pageTab === 'calendar' && (
        <div className="zw-host-cal-fab" role="toolbar">
          <span className="zw-host-cal-fab__count">
            {t(m.calendarHost.fabSelected, { count: String(selectedDates.length) })}
          </span>
          {batchPriceOpen ? (
            <div className="zw-host-cal-fab__batch">
              <input
                className="input"
                inputMode="numeric"
                value={batchPrice}
                onChange={(e) => setBatchPrice(e.target.value)}
                placeholder={m.calendarHost.dayPriceLabel}
                aria-label={m.calendarHost.batchPriceTitle}
                autoFocus
              />
              <button type="button" className="btn btn-primary btn-sm" disabled={saving} onClick={() => void applyBatchPrice()}>
                {m.calendarHost.applyBatchPrice}
              </button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setBatchPriceOpen(false)}>
                {m.calendarHost.fabCancel}
              </button>
            </div>
          ) : (
            <>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                disabled={saving}
                onClick={() => {
                  setBatchPrice(nightPrice);
                  setBatchPriceOpen(true);
                }}
              >
                {m.calendarHost.fabBulkPrice}
              </button>
              <button type="button" className="btn btn-primary btn-sm" disabled={saving} onClick={() => void blockSelectedRange()}>
                {m.calendarHost.fabBlock}
              </button>
              <button type="button" className="btn btn-outline btn-sm" disabled={saving} onClick={() => void unblockSelectedRange()}>
                {m.calendarHost.fabUnblock}
              </button>
              <button type="button" className="btn btn-outline btn-sm" disabled={saving} onClick={() => void applyInstantToSelection()}>
                {m.calendarHost.fabInstant}
              </button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={clearSelection}>
                {m.calendarHost.fabCancel}
              </button>
            </>
          )}
        </div>
      )}

      {bookingPopover && (
        <div className="zw-host-cal-popover-backdrop" onClick={() => setBookingPopover(null)}>
          <div
            className="zw-host-cal-popover zw-host-cal-popover--booking"
            style={{ left: Math.min(Math.max(12, bookingPopover.x - 140), window.innerWidth - 300), top: 180 }}
            onClick={(e) => e.stopPropagation()}
          >
            <strong>{m.calendarHost.reservationTitle}</strong>
            <p style={{ margin: '8px 0 4px' }}>{guestName(bookingPopover.booking)}</p>
            <p className="muted" style={{ margin: 0 }}>
              {bookingPopover.booking.check_in} → {bookingPopover.booking.check_out}
            </p>
            <p className="muted" style={{ margin: '4px 0 12px' }}>
              {bookingPopover.booking.status}
            </p>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <Link className="btn btn-outline btn-sm" to={`/host/bookings/${bookingPopover.booking.id}`}>
                {m.calendarHost.viewBooking}
              </Link>
              <Link
                className="btn btn-primary btn-sm"
                to={`/messages?listing=${listingId}&with=${bookingPopover.booking.guest_id}`}
              >
                {m.calendarHost.messageGuest}
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
