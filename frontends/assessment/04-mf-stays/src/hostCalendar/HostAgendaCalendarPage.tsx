import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { staysApi, type Listing } from '../api/client';
import { EmptyState, ErrorState, LoadingSkeleton } from '../components/PageState';
import { useToast } from '../components/Toast';
import { useAuth } from '../context/AuthContext';
import {
  IconChevronDown,
  IconChevronLeft,
  IconChevronRight,
  IconClipboardList,
  IconFilter,
  IconPlus,
  IconRefreshCw,
  IconX,
} from '../design-system/icons';
import { useI18n } from '../i18n/LocaleContext';
import { eachDayInclusiveIso } from '../utils/dates';
import { isoToJalali } from '../utils/jalaali';
import { HostCalActionModal } from './HostCalActionModal';
import { HostCalFiltersModal, type HostCalFiltersValue } from './HostCalFiltersModal';
import {
  DEFAULT_AVAIL_FILTERS,
  formatDayHeader,
  formatMonthLabel,
  gregorianMonthChoices,
  hourLabel,
  monthChoicesAround,
  monthGridDates,
  nowMinutes,
  shiftAnchor,
  statusMatchesFilters,
  todayIso,
  visibleRange,
  weekDates,
  type CalView,
  type DayStatus,
} from './agendaUtils';
import './host-calendar-agenda.css';

const BANNER_KEY = 'stays-hac-banner-dismissed';
const HOURS = Array.from({ length: 24 }, (_, i) => i);

type DayMap = Record<string, DayStatus>;
type ListingDayMaps = Record<number, DayMap>;

function mergeStatus(statuses: DayStatus[]): DayStatus | null {
  if (!statuses.length) return null;
  if (statuses.some((s) => s === 'confirmed' || s === 'reserved')) return 'confirmed';
  if (statuses.some((s) => s === 'pending')) return 'pending';
  if (statuses.some((s) => s === 'blocked')) return 'blocked';
  return 'available';
}

/**
 * Airbnb-style host agenda calendar at /host/calendar.
 * Night-level stay data rendered in day/week/month grids; block/open persists via updateListing.
 */
export function HostCalendarHubPage() {
  const { user } = useAuth();
  const { locale } = useI18n();
  const { showToast } = useToast();
  const t = (fa: string, en: string) => (locale === 'fa' ? fa : en);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [listings, setListings] = useState<Listing[]>([]);
  const [drafts, setDrafts] = useState<Listing[]>([]);
  const [dayMaps, setDayMaps] = useState<ListingDayMaps>({});
  const [blockedByListing, setBlockedByListing] = useState<Record<number, string[]>>({});

  const [anchor, setAnchor] = useState(() => todayIso());
  const [view, setView] = useState<CalView>('week');
  const [filters, setFilters] = useState<HostCalFiltersValue>({
    listingIds: [],
    availability: { ...DEFAULT_AVAIL_FILTERS },
  });

  const [monthOpen, setMonthOpen] = useState(false);
  const [viewOpen, setViewOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [actionMode, setActionMode] = useState<'availability' | 'block' | null>(null);
  const [actionBusy, setActionBusy] = useState(false);
  const [syncBusy, setSyncBusy] = useState(false);
  const [bannerDismissed, setBannerDismissed] = useState(
    () => typeof window !== 'undefined' && sessionStorage.getItem(BANNER_KEY) === '1',
  );

  const scrollRef = useRef<HTMLDivElement>(null);
  const monthBtnRef = useRef<HTMLButtonElement>(null);
  const viewBtnRef = useRef<HTMLButtonElement>(null);
  const addBtnRef = useRef<HTMLButtonElement>(null);

  const loadListings = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    try {
      const [mine, dr] = await Promise.all([
        staysApi.myListings(),
        staysApi.myDrafts().catch(() => ({ ok: true as const, data: [] as Listing[] })),
      ]);
      const active = mine.data.filter(
        (l) => l.listing_status !== 'draft' && l.listing_status !== 'deleted',
      );
      setListings(active);
      setDrafts(dr.data);
      setBlockedByListing(
        Object.fromEntries(active.map((l) => [l.id, [...(l.blocked_dates || [])]])),
      );
      setFilters((prev) => ({
        ...prev,
        listingIds: prev.listingIds.length
          ? prev.listingIds.filter((id) => active.some((l) => l.id === id))
          : active.map((l) => l.id),
      }));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void loadListings();
  }, [loadListings]);

  const range = useMemo(() => visibleRange(anchor, view), [anchor, view]);
  const activeListingIds = filters.listingIds;

  const loadAvailability = useCallback(async () => {
    if (!activeListingIds.length) {
      setDayMaps({});
      return;
    }
    const results = await Promise.all(
      activeListingIds.map(async (id) => {
        try {
          const res = await staysApi.getAvailability(id, range.from, range.to);
          const map: DayMap = { ...(res.data.days || {}) };
          for (const d of res.data.blocked || []) map[d] = 'blocked';
          const localBlocked = blockedByListing[id] || [];
          for (const d of localBlocked) {
            if (d >= range.from && d < range.to) map[d] = 'blocked';
          }
          return [id, map] as const;
        } catch {
          return [id, {} as DayMap] as const;
        }
      }),
    );
    setDayMaps(Object.fromEntries(results));
  }, [activeListingIds, range.from, range.to, blockedByListing]);

  useEffect(() => {
    if (loading) return;
    void loadAvailability();
  }, [loading, loadAvailability]);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el || view === 'month') return;
    const top = Math.max(0, (8 * 56) - 24);
    el.scrollTop = top;
  }, [view, anchor]);

  const pendingDraft = drafts[0] || listings.find((l) => l.listing_status === 'unpublished');

  const columns = useMemo(() => {
    if (view === 'day') return [anchor];
    if (view === 'week') return weekDates(anchor);
    return [];
  }, [view, anchor]);

  const monthCells = useMemo(() => {
    if (view !== 'month') return [];
    const j = isoToJalali(anchor);
    return monthGridDates(j.year, j.month);
  }, [view, anchor]);

  const statusForDate = useCallback(
    (iso: string): DayStatus | null => {
      const statuses: DayStatus[] = [];
      for (const id of activeListingIds) {
        const s = dayMaps[id]?.[iso];
        if (s && statusMatchesFilters(s, filters.availability)) statuses.push(s);
      }
      return mergeStatus(statuses);
    },
    [activeListingIds, dayMaps, filters.availability],
  );

  const eventsForDate = useCallback(
    (iso: string) => {
      const events: Array<{ listingId: number; title: string; status: DayStatus }> = [];
      for (const id of activeListingIds) {
        const s = dayMaps[id]?.[iso];
        if (!s || !statusMatchesFilters(s, filters.availability)) continue;
        if (s === 'available') continue;
        const listing = listings.find((l) => l.id === id);
        if (!listing) continue;
        events.push({ listingId: id, title: listing.title, status: s });
      }
      return events;
    },
    [activeListingIds, dayMaps, filters.availability, listings],
  );

  const dismissBanner = () => {
    sessionStorage.setItem(BANNER_KEY, '1');
    setBannerDismissed(true);
  };

  const onSync = async () => {
    const withIcal = listings.filter(
      (l) => activeListingIds.includes(l.id) && (l.ical_import_url || l.ical_export_token),
    );
    if (!withIcal.length) {
      showToast(
        t('هیچ تقویم خارجی برای همگام‌سازی تنظیم نشده.', 'No external calendars configured to sync.'),
        'info',
      );
      return;
    }
    setSyncBusy(true);
    try {
      await Promise.all(withIcal.map((l) => staysApi.icalSync(l.id).catch(() => null)));
      showToast(t('همگام‌سازی انجام شد', 'Calendars synced'), 'success');
      await loadListings();
    } catch (e) {
      showToast(e instanceof Error ? e.message : t('خطا', 'Error'), 'error');
    } finally {
      setSyncBusy(false);
    }
  };

  const persistRange = async (mode: 'availability' | 'block', listingIds: number[], from: string, to: string) => {
    const days = eachDayInclusiveIso(from, to);
    setActionBusy(true);
    try {
      const nextBlocked: Record<number, string[]> = { ...blockedByListing };
      await Promise.all(
        listingIds.map(async (id) => {
          const current = new Set(nextBlocked[id] || listings.find((l) => l.id === id)?.blocked_dates || []);
          if (mode === 'block') {
            for (const d of days) current.add(d);
          } else {
            for (const d of days) current.delete(d);
          }
          const arr = [...current].sort();
          nextBlocked[id] = arr;
          await staysApi.updateListing(id, { blocked_dates: arr });
        }),
      );
      setBlockedByListing(nextBlocked);
      setListings((prev) =>
        prev.map((l) =>
          listingIds.includes(l.id) ? { ...l, blocked_dates: nextBlocked[l.id] || [] } : l,
        ),
      );
      showToast(
        mode === 'block'
          ? t('زمان مسدود شد', 'Dates blocked')
          : t('ظرفیت باز شد', 'Availability added'),
        'success',
      );
      setActionMode(null);
      await loadAvailability();
    } catch (e) {
      showToast(e instanceof Error ? e.message : t('خطا در ذخیره', 'Save failed'), 'error');
    } finally {
      setActionBusy(false);
    }
  };

  const monthChoices =
    locale === 'fa' ? monthChoicesAround(anchor) : gregorianMonthChoices(anchor);

  const viewLabel =
    view === 'day' ? t('روز', 'Day') : view === 'week' ? t('هفته', 'Week') : t('ماه', 'Month');

  const isTodayCol = (iso: string) => iso === todayIso();
  const nowMin = nowMinutes();

  if (!user) {
    return (
      <div className="container page">
        <Link to="/login">{t('ورود', 'Log in')}</Link>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="hac container page">
        <LoadingSkeleton rows={6} />
      </div>
    );
  }

  if (error) {
    return (
      <div className="hac container page">
        <ErrorState message={error} onRetry={() => void loadListings()} />
      </div>
    );
  }

  if (!listings.length) {
    return (
      <div className="hac container page">
        <EmptyState
          title={t('هنوز آگهی‌ای ندارید', 'No listings yet')}
          message={t(
            'پس از انتشار آگهی، تقویم اینجا نمایش داده می‌شود.',
            'Publish a listing to manage its calendar here.',
          )}
          action={
            <Link to="/host/become" className="btn btn-primary">
              {t('ایجاد آگهی', 'Create a listing')}
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <div className="hac" dir={locale === 'fa' ? 'rtl' : 'ltr'}>
      <div className="hac__shell">
        {!bannerDismissed && pendingDraft ? (
          <div className="hac-banner">
            <div className="hac-banner__icon" aria-hidden>
              <IconClipboardList size={20} />
            </div>
            <div className="hac-banner__text">
              <strong>{t('چند جزئیات کلیدی را تأیید کنید', 'Confirm a few key details')}</strong>
              <span>{t('برای انتشار لازم است', 'Required to publish')}</span>
            </div>
            <Link
              className="hac-banner__cta"
              to={
                pendingDraft.listing_status === 'draft'
                  ? `/host/new-listing?draftId=${pendingDraft.id}`
                  : `/host/listings`
              }
            >
              {t('ادامه', 'Continue')}
            </Link>
            <button
              type="button"
              className="hac-icon-btn hac-banner__close"
              aria-label={t('بستن', 'Dismiss')}
              onClick={dismissBanner}
            >
              <IconX size={16} />
            </button>
          </div>
        ) : null}

        <div className="hac-toolbar">
          <div className="hac-toolbar__start">
            <div className="hac-dropdown">
              <button
                ref={monthBtnRef}
                type="button"
                className="hac-toolbar__month"
                aria-expanded={monthOpen}
                onClick={() => {
                  setMonthOpen((v) => !v);
                  setViewOpen(false);
                  setAddOpen(false);
                }}
              >
                {formatMonthLabel(anchor, locale)}
                <IconChevronDown size={16} />
              </button>
              {monthOpen ? (
                <ul className="hac-menu" role="listbox">
                  {monthChoices.map((m) => (
                    <li key={m.iso}>
                      <button
                        type="button"
                        className={formatMonthLabel(anchor, locale) === m.label ? 'is-active' : ''}
                        onClick={() => {
                          setAnchor(m.iso);
                          setMonthOpen(false);
                        }}
                      >
                        {m.label}
                      </button>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          </div>

          <div className="hac-toolbar__end">
            <div className="hac-dropdown">
              <button
                ref={viewBtnRef}
                type="button"
                className="hac-toolbar__view"
                aria-expanded={viewOpen}
                onClick={() => {
                  setViewOpen((v) => !v);
                  setMonthOpen(false);
                  setAddOpen(false);
                }}
              >
                {viewLabel}
                <IconChevronDown size={14} />
              </button>
              {viewOpen ? (
                <ul className="hac-menu hac-menu--view" role="menu">
                  {(
                    [
                      ['day', t('روز', 'Day')],
                      ['week', t('هفته', 'Week')],
                      ['month', t('ماه', 'Month')],
                    ] as const
                  ).map(([id, label]) => (
                    <li key={id}>
                      <button
                        type="button"
                        role="menuitem"
                        className={view === id ? 'is-active' : ''}
                        onClick={() => {
                          setView(id);
                          setViewOpen(false);
                        }}
                      >
                        {label}
                      </button>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>

            <button
              type="button"
              className="hac-icon-btn"
              aria-label={t('همگام‌سازی', 'Sync')}
              disabled={syncBusy}
              onClick={() => void onSync()}
            >
              <IconRefreshCw size={18} className={syncBusy ? 'hac-spin' : undefined} />
            </button>
            <button
              type="button"
              className="hac-icon-btn"
              aria-label={t('فیلترها', 'Filters')}
              onClick={() => {
                setFiltersOpen(true);
                setMonthOpen(false);
                setViewOpen(false);
                setAddOpen(false);
              }}
            >
              <IconFilter size={18} />
            </button>

            <div className="hac-dropdown">
              <button
                ref={addBtnRef}
                type="button"
                className="hac-icon-btn hac-icon-btn--accent"
                aria-label={t('افزودن', 'Add')}
                aria-expanded={addOpen}
                onClick={() => {
                  setAddOpen((v) => !v);
                  setMonthOpen(false);
                  setViewOpen(false);
                }}
              >
                <IconPlus size={18} />
              </button>
              {addOpen ? (
                <ul className="hac-menu hac-menu--add" role="menu">
                  <li>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setAddOpen(false);
                        setActionMode('availability');
                      }}
                    >
                      {t('افزودن ظرفیت', 'Add availability')}
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setAddOpen(false);
                        setActionMode('block');
                      }}
                    >
                      {t('مسدود کردن زمان', 'Block time')}
                    </button>
                  </li>
                </ul>
              ) : null}
            </div>
          </div>
        </div>

        {view !== 'month' ? (
          <div className="hac-week" ref={scrollRef}>
            <div
              className="hac-week__head"
              style={{ gridTemplateColumns: `4.5rem repeat(${columns.length}, minmax(0, 1fr))` }}
            >
              <div className="hac-week__gutter" />
              {columns.map((iso) => {
                const h = formatDayHeader(iso, locale);
                return (
                  <div
                    key={iso}
                    className={`hac-week__dayhead${isTodayCol(iso) ? ' is-today' : ''}`}
                  >
                    <span className="hac-week__weekday">{h.weekday}</span>
                    <span className="hac-week__daynum">{h.day}</span>
                  </div>
                );
              })}
            </div>

            <div
              className="hac-week__allday"
              style={{ gridTemplateColumns: `4.5rem repeat(${columns.length}, minmax(0, 1fr))` }}
            >
              <div className="hac-week__gutter muted">{t('تمام‌روز', 'All day')}</div>
              {columns.map((iso) => {
                const events = eventsForDate(iso);
                return (
                  <div key={iso} className="hac-week__allday-cell">
                    {events.map((ev) => (
                      <div
                        key={`${ev.listingId}-${ev.status}`}
                        className={`hac-chip hac-chip--${ev.status}`}
                        title={ev.title}
                      >
                        {ev.title}
                      </div>
                    ))}
                  </div>
                );
              })}
            </div>

            <div
              className="hac-week__body"
              style={{ gridTemplateColumns: `4.5rem repeat(${columns.length}, minmax(0, 1fr))` }}
            >
              <div className="hac-week__hours">
                {HOURS.map((h) => (
                  <div key={h} className="hac-week__hour">
                    <span>{hourLabel(h, locale)}</span>
                  </div>
                ))}
              </div>
              {columns.map((iso) => {
                const status = statusForDate(iso);
                const showNow = isTodayCol(iso);
                return (
                  <div
                    key={iso}
                    className={`hac-week__col${status && status !== 'available' ? ` is-${status}` : ''}`}
                  >
                    {HOURS.map((h) => (
                      <div key={h} className="hac-week__slot" />
                    ))}
                    {showNow ? (
                      <div
                        className="hac-now"
                        style={{ top: `${(nowMin / (24 * 60)) * 100}%` }}
                        aria-hidden
                      >
                        <span className="hac-now__dot" />
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="hac-month">
            <div className="hac-month__weekdays">
              {(locale === 'fa'
                ? ['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج']
                : ['Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri']
              ).map((d) => (
                <div key={d}>{d}</div>
              ))}
            </div>
            <div className="hac-month__grid">
              {monthCells.map((iso) => {
                const j = isoToJalali(iso);
                const inMonth = isoToJalali(anchor).month === j.month;
                const status = statusForDate(iso);
                const h = formatDayHeader(iso, locale);
                return (
                  <button
                    key={iso}
                    type="button"
                    className={[
                      'hac-month__cell',
                      inMonth ? '' : 'is-out',
                      isTodayCol(iso) ? 'is-today' : '',
                      status ? `is-${status}` : '',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                    onClick={() => {
                      setAnchor(iso);
                      setView('day');
                    }}
                  >
                    <span className="hac-month__num">{h.day}</span>
                    {status && status !== 'available' ? (
                      <span className={`hac-month__dot hac-month__dot--${status}`} />
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      <div className="hac-fab-nav" role="group" aria-label={t('ناوبری تقویم', 'Calendar navigation')}>
        <button
          type="button"
          className="hac-fab-nav__btn"
          aria-label={t('قبلی', 'Previous')}
          onClick={() => setAnchor((a) => shiftAnchor(a, view, -1))}
        >
          {locale === 'fa' ? <IconChevronRight size={18} /> : <IconChevronLeft size={18} />}
        </button>
        <button type="button" className="hac-fab-nav__today" onClick={() => setAnchor(todayIso())}>
          {t('امروز', 'Today')}
        </button>
        <button
          type="button"
          className="hac-fab-nav__btn"
          aria-label={t('بعدی', 'Next')}
          onClick={() => setAnchor((a) => shiftAnchor(a, view, 1))}
        >
          {locale === 'fa' ? <IconChevronLeft size={18} /> : <IconChevronRight size={18} />}
        </button>
      </div>

      {(monthOpen || viewOpen || addOpen) && (
        <button
          type="button"
          className="hac-backdrop"
          aria-label={t('بستن', 'Close')}
          onClick={() => {
            setMonthOpen(false);
            setViewOpen(false);
            setAddOpen(false);
          }}
        />
      )}

      <HostCalFiltersModal
        open={filtersOpen}
        onClose={() => setFiltersOpen(false)}
        listings={listings}
        value={filters}
        onSave={setFilters}
        locale={locale}
      />

      <HostCalActionModal
        open={actionMode != null}
        mode={actionMode || 'block'}
        onClose={() => setActionMode(null)}
        listings={listings}
        defaultListingIds={activeListingIds}
        busy={actionBusy}
        locale={locale}
        onSubmit={({ listingIds, from, to }) => {
          if (!actionMode) return;
          void persistRange(actionMode, listingIds, from, to);
        }}
      />
    </div>
  );
}
