import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { useSearchParams } from 'react-router-dom';
import { staysApi } from '../api/client';
import { useSearchFilters } from '../context/SearchFiltersContext';
import {
  HOME_QUICK_PILLS,
  TIME_OF_DAY_OPTIONS,
  countActiveFilters,
  getCategoryParam,
  getTimeOfDay,
  hasAmenityParam,
  isFreeCancellationActive,
  offeringFilterContext,
  searchMetaQueryFromParams,
  setCategoryParam,
  setTimeOfDay,
  toggleAmenityParam,
  toggleFlagParam,
  toggleFreeCancellation,
  type TimeOfDay,
} from '../utils/searchFilterConfig';
import { categoriesForOffering } from '../config/categories';
import { useI18n } from '../i18n/LocaleContext';
import { t } from '../i18n/fa';
import { IconChevronLeft, IconFilter } from '../design-system/icons';

type MenuId = 'types' | 'time' | null;

type AnchorRect = { top: number; left: number; right: number; bottom: number; width: number };

const QUICK_ICON = 16;

function homePillLabel(
  id: (typeof HOME_QUICK_PILLS)[number]['id'],
  m: ReturnType<typeof useI18n>['m'],
  locale: string,
): string {
  switch (id) {
    case 'instant_book':
      return m.detail.instantBook;
    case 'free_cancellation':
      return m.detail.highlights.freeCancellation;
    case 'self_check_in':
      return m.filtersModal.selfCheckIn;
    case 'parking':
      return locale === 'fa' ? 'پارکینگ رایگان' : 'Free parking';
    case 'ac':
      return locale === 'fa' ? 'تهویه مطبوع' : 'Air conditioning';
    case 'wifi':
      return locale === 'fa' ? 'وای‌فای' : 'Wifi';
    case 'tv':
      return locale === 'fa' ? 'تلویزیون' : 'TV';
    default:
      return id;
  }
}

function useAnchorRect(open: boolean, triggerRef: RefObject<HTMLElement | null>) {
  const [rect, setRect] = useState<AnchorRect | null>(null);

  useLayoutEffect(() => {
    if (!open) {
      setRect(null);
      return;
    }
    const measure = () => {
      const el = triggerRef.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      setRect({ top: r.top, left: r.left, right: r.right, bottom: r.bottom, width: r.width });
    };
    measure();
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    return () => {
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
    };
  }, [open, triggerRef]);

  return rect;
}

/** Portaled popover panel — same escape hatch as DetailModal (body portal). */
function QuickFilterPortal({
  open,
  anchor,
  className,
  role,
  'aria-label': ariaLabel,
  onClose,
  children,
  panelRef,
  centered,
  maxWidth = 420,
}: {
  open: boolean;
  anchor: AnchorRect | null;
  className: string;
  role: string;
  'aria-label'?: string;
  onClose: () => void;
  children: ReactNode;
  panelRef: RefObject<HTMLDivElement | null>;
  centered?: boolean;
  maxWidth?: number;
}) {
  if (!open || !anchor || typeof document === 'undefined') return null;

  const gap = 10;
  const vw = window.innerWidth;
  const width = Math.min(maxWidth, vw - 32);
  let left = centered ? anchor.left + anchor.width / 2 - width / 2 : anchor.left;
  left = Math.max(16, Math.min(left, vw - width - 16));
  const top = anchor.bottom + gap;

  const style: CSSProperties = {
    position: 'fixed',
    top,
    left,
    width,
    zIndex: 700,
  };

  return createPortal(
    <>
      <div className="zw-search-quick-filters__scrim" role="presentation" onMouseDown={onClose} />
      <div
        ref={panelRef}
        className={className}
        role={role}
        aria-label={ariaLabel}
        style={style}
        onMouseDown={(e) => e.stopPropagation()}
      >
        {children}
      </div>
    </>,
    document.body,
  );
}

/** Sticky type-specific quick filters for search results. */
export function SearchQuickFilters() {
  const { m, locale } = useI18n();
  const [params, setParams] = useSearchParams();
  const filterCtx = useSearchFilters();
  const debounceRef = useRef<number | null>(null);
  const countDebounceRef = useRef<number | null>(null);
  const typesBtnRef = useRef<HTMLButtonElement>(null);
  const timeBtnRef = useRef<HTMLButtonElement>(null);
  const typesPanelRef = useRef<HTMLDivElement>(null);
  const timePanelRef = useRef<HTMLDivElement>(null);
  const [openMenu, setOpenMenu] = useState<MenuId>(null);
  const [typesDraft, setTypesDraft] = useState('');
  const [typesCount, setTypesCount] = useState<number | null>(null);
  const [typesCountLoading, setTypesCountLoading] = useState(false);

  const ctx = offeringFilterContext(params);
  const activeFilterCount = countActiveFilters(params);
  const catId = getCategoryParam(params);
  const timeId = getTimeOfDay(params);
  const typeOptions = categoriesForOffering(ctx).filter((c) => c.id !== 'all');

  const typesAnchor = useAnchorRect(openMenu === 'types', typesBtnRef);
  const timeAnchor = useAnchorRect(openMenu === 'time', timeBtnRef);

  useEffect(() => {
    return () => {
      if (debounceRef.current) window.clearTimeout(debounceRef.current);
      if (countDebounceRef.current) window.clearTimeout(countDebounceRef.current);
    };
  }, []);

  useEffect(() => {
    setOpenMenu(null);
  }, [ctx]);

  useEffect(() => {
    if (openMenu === 'types') setTypesDraft(catId);
  }, [openMenu, catId]);

  useEffect(() => {
    if (openMenu !== 'types') return;
    setTypesCountLoading(true);
    if (countDebounceRef.current) window.clearTimeout(countDebounceRef.current);
    countDebounceRef.current = window.setTimeout(() => {
      const q = searchMetaQueryFromParams(params, { propertyType: typesDraft || null });
      staysApi
        .searchMeta(q)
        .then((r) => setTypesCount(r.data.count))
        .catch(() => setTypesCount(null))
        .finally(() => setTypesCountLoading(false));
    }, 280);
  }, [openMenu, typesDraft, params]);

  useEffect(() => {
    if (!openMenu) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenMenu(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [openMenu]);

  const queueParams = (next: URLSearchParams) => {
    if (debounceRef.current) window.clearTimeout(debounceRef.current);
    debounceRef.current = window.setTimeout(() => {
      setParams(next, { replace: true });
    }, 160);
  };

  const toggleMenu = (id: MenuId) => setOpenMenu((cur) => (cur === id ? null : id));

  const typesLabel = (() => {
    if (!catId) return m.search.quickTypes;
    return m.categories[catId as keyof typeof m.categories] ?? catId;
  })();

  const timeLabel = (() => {
    if (!timeId) return m.search.quickTimeOfDay;
    const opt = TIME_OF_DAY_OPTIONS.find((o) => o.id === timeId);
    return opt ? (locale === 'fa' ? opt.fa : opt.en) : m.search.quickTimeOfDay;
  })();

  const showTypesCount =
    typesCountLoading || typesCount == null
      ? m.search.quickShowResults
      : t(m.search.quickShowCount, {
          count: typesCount.toLocaleString(locale === 'fa' ? 'fa-IR' : 'en-US'),
        });

  const isHomePillActive = (pill: (typeof HOME_QUICK_PILLS)[number]) => {
    if (pill.kind === 'flag') return params.get(pill.param) === '1';
    if (pill.kind === 'cancellation') return isFreeCancellationActive(params);
    return hasAmenityParam(params, pill.amenityId);
  };

  const toggleHomePill = (pill: (typeof HOME_QUICK_PILLS)[number]) => {
    const on = !isHomePillActive(pill);
    if (pill.kind === 'flag') queueParams(toggleFlagParam(params, pill.param, on));
    else if (pill.kind === 'cancellation') queueParams(toggleFreeCancellation(params, on));
    else queueParams(toggleAmenityParam(params, pill.amenityId, on));
  };

  return (
    <div className="zw-search-quick-filters" role="toolbar" aria-label={m.search.filters}>
      <div className="zw-search-quick-filters__row">
        <button
          type="button"
          className="zw-search-quick-filters__pill zw-search-quick-filters__pill--filters"
          onClick={() => filterCtx?.openFilters()}
        >
          <IconFilter size={QUICK_ICON} />
          <span>{m.search.filters}</span>
          {activeFilterCount > 0 && (
            <span className="zw-search-quick-filters__badge">{activeFilterCount}</span>
          )}
        </button>

        {ctx === 'home' &&
          HOME_QUICK_PILLS.map((pill) => {
            const on = isHomePillActive(pill);
            return (
              <button
                key={pill.id}
                type="button"
                className={`zw-search-quick-filters__pill${on ? ' is-active' : ''}`}
                aria-pressed={on}
                onClick={() => toggleHomePill(pill)}
              >
                {homePillLabel(pill.id, m, locale)}
              </button>
            );
          })}

        {(ctx === 'experience' || ctx === 'service') && (
          <>
            <div
              className={`zw-search-quick-filters__dd zw-search-quick-filters__dd--types${openMenu === 'types' ? ' is-open' : ''}${catId ? ' is-active' : ''}`}
            >
              <button
                ref={typesBtnRef}
                type="button"
                className={`zw-search-quick-filters__pill zw-search-quick-filters__pill--dd${catId || openMenu === 'types' ? ' is-active' : ''}`}
                aria-expanded={openMenu === 'types'}
                aria-haspopup="dialog"
                onClick={() => toggleMenu('types')}
              >
                <span>{typesLabel}</span>
                <IconChevronLeft size={12} className="zw-search-quick-filters__caret" />
              </button>
            </div>

            <div
              className={`zw-search-quick-filters__dd${openMenu === 'time' ? ' is-open' : ''}${timeId ? ' is-active' : ''}`}
            >
              <button
                ref={timeBtnRef}
                type="button"
                className={`zw-search-quick-filters__pill zw-search-quick-filters__pill--dd${timeId || openMenu === 'time' ? ' is-active' : ''}`}
                aria-expanded={openMenu === 'time'}
                aria-haspopup="listbox"
                onClick={() => toggleMenu('time')}
              >
                <span>{timeLabel}</span>
                <IconChevronLeft size={12} className="zw-search-quick-filters__caret" />
              </button>
            </div>
          </>
        )}
      </div>

      <QuickFilterPortal
        open={openMenu === 'types'}
        anchor={typesAnchor}
        className="zw-search-quick-filters__types-pop zw-search-quick-filters__types-pop--portal"
        role="dialog"
        aria-label={m.search.quickTypes}
        onClose={() => setOpenMenu(null)}
        panelRef={typesPanelRef}
        centered
        maxWidth={420}
      >
        <div className="zw-search-quick-filters__types-grid">
          {typeOptions.map((c) => {
            const label = m.categories[c.id as keyof typeof m.categories] ?? c.id;
            const selected = typesDraft === c.id;
            const Icon = c.Icon;
            return (
              <button
                key={c.id}
                type="button"
                className={`zw-search-quick-filters__type-card${selected ? ' is-selected' : ''}`}
                aria-pressed={selected}
                onClick={() => setTypesDraft((cur) => (cur === c.id ? '' : c.id))}
              >
                <span className="zw-search-quick-filters__type-icon" aria-hidden>
                  <Icon size={QUICK_ICON} />
                </span>
                <span className="zw-search-quick-filters__type-label">{label}</span>
              </button>
            );
          })}
        </div>
        <div className="zw-search-quick-filters__types-footer">
          <button
            type="button"
            className="zw-search-quick-filters__types-clear"
            onClick={() => setTypesDraft('')}
          >
            {m.search.quickClear}
          </button>
          <button
            type="button"
            className="zw-search-quick-filters__types-apply"
            onClick={() => {
              queueParams(setCategoryParam(params, typesDraft));
              setOpenMenu(null);
            }}
          >
            {showTypesCount}
          </button>
        </div>
      </QuickFilterPortal>

      <QuickFilterPortal
        open={openMenu === 'time'}
        anchor={timeAnchor}
        className="zw-search-quick-filters__menu zw-search-quick-filters__menu--portal"
        role="listbox"
        aria-label={m.search.quickTimeOfDay}
        onClose={() => setOpenMenu(null)}
        panelRef={timePanelRef}
        maxWidth={240}
      >
        {TIME_OF_DAY_OPTIONS.map((opt) => {
          const selected =
            opt.id === 'flexible' ? !timeId || timeId === 'flexible' : timeId === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              role="option"
              className={`zw-search-quick-filters__option${selected ? ' is-selected' : ''}`}
              aria-selected={selected}
              onClick={() => {
                queueParams(setTimeOfDay(params, opt.id === 'flexible' ? '' : (opt.id as TimeOfDay)));
                setOpenMenu(null);
              }}
            >
              {locale === 'fa' ? opt.fa : opt.en}
            </button>
          );
        })}
      </QuickFilterPortal>
    </div>
  );
}
