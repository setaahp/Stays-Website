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
import { IconChevronLeft } from '../design-system/icons';
import { useI18n } from '../i18n/LocaleContext';
import { availabilityModelFromApi, type AvailabilityModel } from '../bookingCalendar';
import { todayJalali } from '../utils/jalaali';
import { HostNav } from '../components/HostNav';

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

/** Same weekday for ~12 months ahead from anchor */
function sameWeekdayYear(iso: string): string[] {
  const out: string[] = [iso];
  let cur = iso;
  for (let i = 0; i < 52; i++) {
    cur = addDaysIso(cur, 7);
    out.push(cur);
  }
  return out;
}

type PriceScope = 'one' | 'weekly' | 'range';
type EditTool = 'select' | 'price' | 'block' | 'instant';

/** Host calendar — Airbnb-style pricing, block drag, rules sidebar, iCal. */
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

  const [editTool, setEditTool] = useState<EditTool>('select');
  const [selectedDate, setSelectedDate] = useState<string | null>(null);

  // Price popover
  const [pricePopover, setPricePopover] = useState<{ iso: string; x: number; y: number } | null>(null);
  const [popoverPrice, setPopoverPrice] = useState('');
  const [priceScope, setPriceScope] = useState<PriceScope>('one');
  const [rangeEnd, setRangeEnd] = useState('');

  // Booking popover
  const [bookingPopover, setBookingPopover] = useState<{
    booking: Booking;
    x: number;
    y: number;
  } | null>(null);

  // Drag block
  const dragRef = useRef<{ active: boolean; start: string | null; end: string | null }>({
    active: false,
    start: null,
    end: null,
  });
  const [dragDates, setDragDates] = useState<string[]>([]);
  const skipClickRef = useRef(false);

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

  const openPricePopover = (iso: string, e?: React.PointerEvent | React.MouseEvent) => {
    const override = priceOverrides[iso];
    setPopoverPrice(override != null ? String(override) : nightPrice);
    setPriceScope('one');
    setRangeEnd('');
    setSelectedDate(iso);
    const x = e && 'clientX' in e ? e.clientX : window.innerWidth / 2;
    const y = e && 'clientY' in e ? e.clientY : 200;
    setPricePopover({ iso, x, y });
    setBookingPopover(null);
  };

  const applyPriceScope = async () => {
    if (!pricePopover) return;
    const price = Number(popoverPrice);
    if (!price || price < 1) return;
    const anchor = pricePopover.iso;
    let targets: string[] = [anchor];
    if (priceScope === 'weekly') targets = sameWeekdayYear(anchor);
    if (priceScope === 'range') {
      if (!rangeEnd) {
        showToast(m.calendarHost.pickRangeEnd, 'info');
        return;
      }
      targets = daysBetweenInclusive(anchor, rangeEnd);
    }
    const next = { ...priceOverrides };
    for (const d of targets) next[d] = price;
    await persistListing({ price_overrides: next });
    setPricePopover(null);
    showToast(m.calendarHost.dayPriceSaved, 'success');
  };

  const clearPopoverPrice = async () => {
    if (!pricePopover) return;
    const next = { ...priceOverrides };
    delete next[pricePopover.iso];
    await persistListing({ price_overrides: next });
    setPricePopover(null);
    showToast(m.calendarHost.dayPriceCleared, 'info');
  };

  const blockDragRange = async () => {
    if (dragDates.length === 0) return;
    const next = [...new Set([...blocked, ...dragDates])].sort();
    await persistListing({ blocked_dates: next });
    setDragDates([]);
    dragRef.current = { active: false, start: null, end: null };
    showToast(t(m.calendarHost.blockedRange, { count: String(dragDates.length) }), 'success');
  };

  const unblockDragRange = async () => {
    if (dragDates.length === 0) return;
    const set = new Set(dragDates);
    const nextManual = blocked.filter((d) => !set.has(d));
    const nextIcal = icalBlocked.filter((d) => !set.has(d));
    await persistListing({
      blocked_dates: nextManual,
      ical_blocked_dates: nextIcal,
    } as Partial<Listing> & { blocked_dates: string[]; ical_blocked_dates: string[] });
    setIcalBlocked(nextIcal);
    setDragDates([]);
    dragRef.current = { active: false, start: null, end: null };
    showToast(m.calendarHost.unblocked, 'success');
  };

  const clearDrag = () => {
    setDragDates([]);
    dragRef.current = { active: false, start: null, end: null };
  };

  const onPointerDownDay = useCallback(
    (iso: string, e: React.PointerEvent) => {
      if (editTool !== 'block') return;
      const status = availDays[iso];
      if (status === 'confirmed' || status === 'pending' || status === 'reserved') {
        return;
      }
      e.preventDefault();
      (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
      dragRef.current = { active: true, start: iso, end: iso };
      setDragDates([iso]);
      skipClickRef.current = false;
    },
    [editTool, availDays],
  );

  const onPointerEnterDay = useCallback(
    (iso: string) => {
      if (!dragRef.current.active || !dragRef.current.start || editTool !== 'block') return;
      dragRef.current.end = iso;
      const range = daysBetweenInclusive(dragRef.current.start, iso).filter((d) => {
        const s = availDays[d];
        return s !== 'confirmed' && s !== 'pending' && s !== 'reserved';
      });
      if (range.length > 1) skipClickRef.current = true;
      setDragDates(range);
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
        setPricePopover(null);
        setBookingPopover({ booking, x: window.innerWidth / 2, y: 220 });
        return;
      }
    }

    if (editTool === 'block') {
      if (dragDates.length > 1) return;
      const allBlocked = new Set([...blocked, ...icalBlocked]);
      const isBlocked = allBlocked.has(iso);
      if (isBlocked) {
        const nextManual = blocked.filter((d) => d !== iso);
        const nextIcal = icalBlocked.filter((d) => d !== iso);
        void persistListing({
          blocked_dates: nextManual,
          ical_blocked_dates: nextIcal,
        } as Partial<Listing> & { blocked_dates: string[]; ical_blocked_dates: string[] }).then(() => {
          setIcalBlocked(nextIcal);
          showToast(m.calendarHost.unblocked, 'success');
        });
      } else {
        const next = [...blocked, iso].sort();
        void persistListing({ blocked_dates: next }).then(() => {
          showToast(m.calendarHost.blocked, 'success');
        });
      }
      return;
    }

    if (editTool === 'price' || editTool === 'select') {
      const editable = status === 'available' || status === 'blocked' || !status;
      if (editable) openPricePopover(iso);
      return;
    }

    if (editTool === 'instant') {
      if (!instantOn) {
        showToast(m.calendarHost.instantEnableFirst, 'info');
        return;
      }
      if (!instantSelective) {
        showToast(m.calendarHost.instantSwitchToSelected, 'info');
        return;
      }
      const removing = instantDates.includes(iso);
      const next = removing ? instantDates.filter((d) => d !== iso) : [...instantDates, iso].sort();
      void persistListing({
        instant_book: true,
        instant_book_selective: true,
        instant_book_dates: next,
      });
    }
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
      <HostNav />
      <button type="button" className="detail-back" onClick={() => nav('/host/listings')}>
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

      <div className="zw-host-cal__layout">
        <div className="zw-host-cal__main">
          <div className="zw-host-cal__toolbar card">
            <label className="field" style={{ margin: 0, minWidth: 140 }}>
              {m.calendarHost.basePrice}
              <input className="input" value={nightPrice} onChange={(e) => setNightPrice(e.target.value)} />
            </label>
            <button type="button" className="btn btn-outline btn-sm" disabled={saving} onClick={() => void saveBasePrice()}>
              {m.calendarHost.savePrice}
            </button>
            <div className="zw-host-cal__tool-tabs">
              {(
                [
                  ['select', m.calendarHost.toolSelect],
                  ['price', m.calendarHost.toolPrice],
                  ['block', m.calendarHost.toolBlock],
                  ['instant', m.calendarHost.toolInstant],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  className={`btn btn-sm ${editTool === id ? 'btn-primary' : 'btn-outline'}`}
                  onClick={() => {
                    setEditTool(id);
                    clearDrag();
                    setPricePopover(null);
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {editTool === 'instant' && (
            <div className="card" style={{ padding: 14, marginBottom: 12 }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                <button
                  type="button"
                  className={`btn btn-sm ${!instantOn ? 'btn-primary' : 'btn-outline'}`}
                  disabled={saving}
                  onClick={() => void saveInstantScope(false, false)}
                >
                  {m.calendarHost.instantOff}
                </button>
                <button
                  type="button"
                  className={`btn btn-sm ${instantOn && !instantSelective ? 'btn-primary' : 'btn-outline'}`}
                  disabled={saving}
                  onClick={() => void saveInstantScope(true, false)}
                >
                  {m.calendarHost.instantAll}
                </button>
                <button
                  type="button"
                  className={`btn btn-sm ${instantOn && instantSelective ? 'btn-primary' : 'btn-outline'}`}
                  disabled={saving}
                  onClick={() => void saveInstantScope(true, true)}
                >
                  {m.calendarHost.instantSelected}
                </button>
              </div>
            </div>
          )}

          <div className="zw-calendar-legend">
            {legend.map((item) => (
              <span key={item.key} className={`zw-calendar-legend__item zw-calendar-legend__item--${item.key}`}>
                {item.label}
              </span>
            ))}
          </div>

          <p className="muted" style={{ marginBottom: 10 }}>
            {editTool === 'block'
              ? m.calendarHost.hintDragBlock
              : editTool === 'price'
                ? m.calendarHost.hintPrice
                : m.calendarHost.hint}
            {saving ? ` · ${m.calendarHost.saving}` : ''}
          </p>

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
                dragSelectedDates={dragDates}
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

        <aside className="zw-host-cal__sidebar">
          <div className="card zw-host-cal__rules">
            <h2>{m.calendarHost.rulesTitle}</h2>
            <p className="muted">{m.calendarHost.rulesHint}</p>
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
        </aside>
      </div>

      {dragDates.length > 0 && editTool === 'block' && (
        <div className="zw-host-cal-fab" role="toolbar">
          <span className="zw-host-cal-fab__count">
            {t(m.calendarHost.fabSelected, { count: String(dragDates.length) })}
          </span>
          <button type="button" className="btn btn-primary btn-sm" disabled={saving} onClick={() => void blockDragRange()}>
            {m.calendarHost.fabBlock}
          </button>
          <button type="button" className="btn btn-outline btn-sm" disabled={saving} onClick={() => void unblockDragRange()}>
            {m.calendarHost.fabUnblock}
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={clearDrag}>
            {m.calendarHost.fabCancel}
          </button>
        </div>
      )}

      {pricePopover && (
        <div className="zw-host-cal-popover-backdrop" onClick={() => setPricePopover(null)}>
          <div
            className="zw-host-cal-popover"
            style={{
              left: Math.min(Math.max(12, pricePopover.x - 140), window.innerWidth - 300),
              top: Math.min(pricePopover.y + 12, window.innerHeight - 320),
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <strong>{pricePopover.iso}</strong>
            <label className="field">
              {m.calendarHost.dayPriceLabel}
              <input
                className="input"
                inputMode="numeric"
                value={popoverPrice}
                onChange={(e) => setPopoverPrice(e.target.value)}
                autoFocus
              />
            </label>
            <fieldset className="zw-host-cal-popover__scope">
              <legend>{m.calendarHost.applyTo}</legend>
              {(
                [
                  ['one', m.calendarHost.scopeOne],
                  ['weekly', m.calendarHost.scopeWeekly],
                  ['range', m.calendarHost.scopeRange],
                ] as const
              ).map(([id, label]) => (
                <label key={id}>
                  <input
                    type="radio"
                    name="price-scope"
                    checked={priceScope === id}
                    onChange={() => setPriceScope(id)}
                  />
                  {label}
                </label>
              ))}
            </fieldset>
            {priceScope === 'range' && (
              <label className="field">
                {m.calendarHost.rangeEnd}
                <input className="input" type="date" value={rangeEnd} onChange={(e) => setRangeEnd(e.target.value)} />
              </label>
            )}
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button type="button" className="btn btn-primary btn-sm" disabled={saving} onClick={() => void applyPriceScope()}>
                {m.calendarHost.setDayPrice}
              </button>
              {priceOverrides[pricePopover.iso] != null && (
                <button type="button" className="btn btn-ghost btn-sm" disabled={saving} onClick={() => void clearPopoverPrice()}>
                  {m.calendarHost.clearDayPrice}
                </button>
              )}
            </div>
          </div>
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
