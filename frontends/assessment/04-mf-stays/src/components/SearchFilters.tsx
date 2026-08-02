import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useSearchParams } from 'react-router-dom';
import { staysApi, type SearchMeta } from '../api/client';
import { useI18n } from '../i18n/LocaleContext';
import { t } from '../i18n/fa';
import { useCurrency } from '../context/CurrencyContext';
import { useSearchFilters } from '../context/SearchFiltersContext';
import { IconFilter } from '../design-system/icons';
import {
  ACCESSIBILITY_OPTIONS,
  AMENITY_OPTIONS,
  AMENITY_PREVIEW_COUNT,
  HOST_LANGUAGES,
  PROPERTY_TYPE_OPTIONS,
  applyDraftToParams,
  countActiveFilters,
  draftFromParams,
  draftToQueryRecord,
  type FilterDraft,
  type PlaceType,
} from '../utils/searchFilterConfig';

function PillRow({
  label,
  value,
  onChange,
  anyLabel,
}: {
  label: string;
  value: number;
  onChange: (n: number) => void;
  anyLabel: string;
}) {
  const pills = [
    { n: 0, label: anyLabel },
    { n: 1, label: '1' },
    { n: 2, label: '2' },
    { n: 3, label: '3+' },
  ];
  return (
    <div className="zw-filters-pills">
      <span className="zw-filters-pills__label">{label}</span>
      <div className="zw-filters-pills__row">
        {pills.map((p) => (
          <button
            key={p.n}
            type="button"
            className={`zw-filters-pills__item${value === p.n ? ' is-active' : ''}`}
            onClick={() => onChange(p.n)}
          >
            {p.label}
          </button>
        ))}
      </div>
    </div>
  );
}

function ToggleRow({ label, hint, checked, onChange }: { label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="zw-filters-toggle">
      <span>
        <strong>{label}</strong>
        {hint && <span className="muted zw-filters-toggle__hint">{hint}</span>}
      </span>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
    </label>
  );
}

function CollapsibleSection({
  title,
  open,
  onToggle,
  children,
}: {
  title: string;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  return (
    <section className="zw-filters-section zw-filters-section--collapsible">
      <button type="button" className="zw-filters-collapse-head" onClick={onToggle}>
        <h3>{title}</h3>
        <span aria-hidden>{open ? '−' : '+'}</span>
      </button>
      {open && children}
    </section>
  );
}

function PriceRangeFilter({
  minPrice,
  maxPrice,
  boundsMin,
  boundsMax,
  onChange,
  subtext,
  minLabel,
  maxLabel,
  formatPrice,
}: {
  minPrice: string;
  maxPrice: string;
  boundsMin: number;
  boundsMax: number;
  histogram: SearchMeta['histogram'];
  loading?: boolean;
  onChange: (min: string, max: string) => void;
  subtext: string;
  minLabel: string;
  maxLabel: string;
  formatPrice: (n: number) => string;
}) {
  const lo = boundsMin;
  const hi = Math.max(boundsMax, lo + 1);
  const span = hi - lo;
  const minVal = Math.min(minPrice ? Number(minPrice) : lo, hi - 1);
  const maxVal = Math.max(maxPrice ? Number(maxPrice) : hi, lo + 1);
  const clampedMin = Math.min(minVal, maxVal - 1);
  const clampedMax = Math.max(maxVal, minVal + 1);

  const [activeThumb, setActiveThumb] = useState<'min' | 'max'>('max');

  const minPct = span > 0 ? ((clampedMin - lo) / span) * 100 : 0;
  const maxPct = span > 0 ? ((clampedMax - lo) / span) * 100 : 100;
  const fillPct = Math.max(maxPct - minPct, 0);

  const formatDisplay = (val: number, isMax: boolean) => {
    const formatted = formatPrice(val);
    if (isMax && val >= hi) return `${formatted}+`;
    return formatted;
  };

  return (
    <div className="zw-price-filter">
      <p className="muted zw-price-filter__sub">{subtext}</p>

      <div className="zw-price-filter__stage">
        <div className="zw-price-filter__track" aria-hidden>
          <span className="zw-price-filter__track-rail" />
          <span
            className="zw-price-filter__track-fill"
            style={{ insetInlineStart: `${minPct}%`, width: `${fillPct}%` }}
          />
        </div>

        <div className="zw-price-filter__slider-wrap">
          <input
            type="range"
            className={`zw-price-filter__range zw-price-filter__range--min${activeThumb === 'min' ? ' is-top' : ''}`}
            min={lo}
            max={hi}
            step={1}
            value={clampedMin}
            aria-label={minLabel}
            onPointerDown={() => setActiveThumb('min')}
            onChange={(e) => {
              const next = Math.min(Number(e.target.value), clampedMax - 1);
              onChange(String(next), maxPrice || String(hi));
            }}
          />
          <input
            type="range"
            className={`zw-price-filter__range zw-price-filter__range--max${activeThumb === 'max' ? ' is-top' : ''}`}
            min={lo}
            max={hi}
            step={1}
            value={clampedMax}
            aria-label={maxLabel}
            onPointerDown={() => setActiveThumb('max')}
            onChange={(e) => {
              const next = Math.max(Number(e.target.value), clampedMin + 1);
              onChange(minPrice || String(lo), String(next));
            }}
          />
        </div>
      </div>

      <div className="zw-price-filter__fields">
        <label className="zw-price-filter__field">
          <span className="zw-price-filter__field-label">{minLabel}</span>
          <input
            className="zw-price-filter__field-input"
            inputMode="numeric"
            value={formatDisplay(clampedMin, false)}
            onChange={(e) => {
              const raw = e.target.value.replace(/[^\d]/g, '');
              onChange(raw, maxPrice);
            }}
          />
        </label>
        <span className="zw-price-filter__field-sep" aria-hidden>
          –
        </span>
        <label className="zw-price-filter__field">
          <span className="zw-price-filter__field-label">{maxLabel}</span>
          <input
            className="zw-price-filter__field-input"
            inputMode="numeric"
            value={formatDisplay(clampedMax, true)}
            onChange={(e) => {
              const raw = e.target.value.replace(/[^\d]/g, '');
              onChange(minPrice, raw);
            }}
          />
        </label>
      </div>
    </div>
  );
}

type ModalProps = {
  open: boolean;
  onClose: () => void;
};

export function SearchFiltersModal({ open, onClose }: ModalProps) {
  const { m, locale } = useI18n();
  const { formatPrice } = useCurrency();
  const [params, setParams] = useSearchParams();
  const seed = useMemo(() => draftFromParams(params), [params, open]);

  const [draft, setDraft] = useState<FilterDraft>(seed);
  const [showAllAmenities, setShowAllAmenities] = useState(false);
  const [bookingOpen, setBookingOpen] = useState(false);
  const [standoutOpen, setStandoutOpen] = useState(false);
  const [propTypeOpen, setPropTypeOpen] = useState(false);
  const [accessOpen, setAccessOpen] = useState(false);
  const [langOpen, setLangOpen] = useState(false);
  const [meta, setMeta] = useState<SearchMeta | null>(null);
  const [countLoading, setCountLoading] = useState(false);

  useEffect(() => {
    if (open) setDraft(draftFromParams(params));
  }, [open, params]);

  useEffect(() => {
    if (!open) return;
    setCountLoading(true);
    const tmr = window.setTimeout(() => {
      const q = draftToQueryRecord(params, draft);
      staysApi
        .searchMeta(q)
        .then((r) => setMeta(r.data))
        .catch(() => setMeta(null))
        .finally(() => setCountLoading(false));
    }, 300);
    return () => window.clearTimeout(tmr);
  }, [open, draft, params]);

  if (!open) return null;

  const label = (fa: string, en: string) => (locale === 'fa' ? fa : en);
  const set = (patch: Partial<FilterDraft>) => setDraft((d) => ({ ...d, ...patch }));
  const toggleList = (key: 'amenities' | 'accessibility', id: string) => {
    setDraft((d) => {
      const list = d[key];
      return { ...d, [key]: list.includes(id) ? list.filter((x) => x !== id) : [...list, id] };
    });
  };

  const apply = () => {
    const next = new URLSearchParams(params);
    applyDraftToParams(next, draft);
    setParams(next);
    onClose();
  };

  const clear = () => {
    const next = new URLSearchParams(params);
    applyDraftToParams(next, {
      placeType: 'any',
      minPrice: '',
      maxPrice: '',
      propertyType: '',
      bedrooms: 0,
      beds: 0,
      baths: 0,
      instantBook: false,
      selfCheckIn: false,
      allowsPets: false,
      superhost: false,
      guestFavorite: false,
      amenities: [],
      accessibility: [],
      hostLanguage: '',
    });
    next.delete('time_of_day');
    setParams(next);
    onClose();
  };

  const placeTypes: Array<{ id: PlaceType; label: string }> = [
    { id: 'any', label: m.filtersModal.placeAny },
    { id: 'home', label: m.filtersModal.placeHome },
    { id: 'room', label: m.filtersModal.placeRoom },
    { id: 'hotel', label: m.filtersModal.placeHotel },
  ];

  const visibleAmenities = showAllAmenities ? AMENITY_OPTIONS : AMENITY_OPTIONS.slice(0, AMENITY_PREVIEW_COUNT);
  const resultCount = meta?.count ?? 0;
  const countLabel = countLoading
    ? m.search.searching
    : t(m.filtersModal.showPlaces, { count: resultCount.toLocaleString(locale === 'fa' ? 'fa-IR' : 'en-US') });

  return (
    <div className="ds-overlay zw-filters-overlay" role="presentation" onClick={onClose}>
      <div
        className="ds-modal zw-filters-modal zw-filters-modal--full"
        role="dialog"
        aria-modal="true"
        aria-labelledby="filters-title"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="zw-filters-modal__head">
          <h2 id="filters-title">{m.search.filters}</h2>
          <button type="button" className="btn btn-ghost btn-sm zw-filters-modal__close" onClick={onClose} aria-label={m.filtersModal.close}>
            ✕
          </button>
        </header>

        <div className="zw-filters-modal__body">
          <section className="zw-filters-section">
            <h3>{m.filtersModal.typeOfPlace}</h3>
            <div className="zw-segmented zw-segmented--4" role="tablist">
              {placeTypes.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  role="tab"
                  aria-selected={draft.placeType === p.id}
                  className={`zw-segmented__item${draft.placeType === p.id ? ' is-active' : ''}`}
                  onClick={() => set({ placeType: p.id, propertyType: p.id === 'hotel' ? '' : draft.propertyType })}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </section>

          <section className="zw-filters-section">
            <h3>{m.search.priceRange}</h3>
            <PriceRangeFilter
              minPrice={draft.minPrice}
              maxPrice={draft.maxPrice}
              boundsMin={meta?.min_price ?? 0}
              boundsMax={meta?.max_price ?? 5000000}
              histogram={meta?.histogram ?? []}
              loading={countLoading && !meta}
              onChange={(min, max) => set({ minPrice: min, maxPrice: max })}
              subtext={m.filtersModal.priceSubtext}
              minLabel={m.filtersModal.minimum}
              maxLabel={m.filtersModal.maximum}
              formatPrice={formatPrice}
            />
          </section>

          <section className="zw-filters-section">
            <h3>{m.search.roomsAndBeds}</h3>
            <PillRow label={m.detail.bedrooms} value={draft.bedrooms} onChange={(n) => set({ bedrooms: n })} anyLabel={m.filtersModal.any} />
            <PillRow label={m.detail.beds} value={draft.beds} onChange={(n) => set({ beds: n })} anyLabel={m.filtersModal.any} />
            <PillRow label={m.detail.baths} value={draft.baths} onChange={(n) => set({ baths: n })} anyLabel={m.filtersModal.any} />
          </section>

          <section className="zw-filters-section">
            <h3>{m.search.amenities}</h3>
            <div className="zw-filters-amenity-grid">
              {visibleAmenities.map((a) => {
                const on = draft.amenities.includes(a.id);
                const Icon = a.Icon;
                return (
                  <button
                    key={a.id}
                    type="button"
                    className={`zw-filters-amenity${on ? ' is-active' : ''}`}
                    onClick={() => toggleList('amenities', a.id)}
                  >
                    <Icon size={22} />
                    <span>{label(a.fa, a.en)}</span>
                  </button>
                );
              })}
            </div>
            {AMENITY_OPTIONS.length > AMENITY_PREVIEW_COUNT && (
              <button type="button" className="btn btn-ghost btn-sm zw-filters-show-more" onClick={() => setShowAllAmenities((v) => !v)}>
                {showAllAmenities ? m.filtersModal.showLess : m.filtersModal.showMore}
              </button>
            )}
          </section>

          <CollapsibleSection title={m.filtersModal.bookingOptions} open={bookingOpen} onToggle={() => setBookingOpen((v) => !v)}>
            <ToggleRow label={m.search.instantBook} checked={draft.instantBook} onChange={(v) => set({ instantBook: v })} />
            <ToggleRow label={m.filtersModal.selfCheckIn} checked={draft.selfCheckIn} onChange={(v) => set({ selfCheckIn: v })} />
            <ToggleRow label={m.filtersModal.allowsPets} checked={draft.allowsPets} onChange={(v) => set({ allowsPets: v })} />
          </CollapsibleSection>

          <CollapsibleSection title={m.filtersModal.standoutStays} open={standoutOpen} onToggle={() => setStandoutOpen((v) => !v)}>
            <ToggleRow label={m.card.badgeSuperhost} hint={m.filtersModal.superhostHint} checked={draft.superhost} onChange={(v) => set({ superhost: v })} />
            <ToggleRow label={m.filtersModal.guestFavorite} hint={m.filtersModal.guestFavoriteHint} checked={draft.guestFavorite} onChange={(v) => set({ guestFavorite: v })} />
          </CollapsibleSection>

          <CollapsibleSection title={m.search.propertyType} open={propTypeOpen} onToggle={() => setPropTypeOpen((v) => !v)}>
            <div className="zw-filters-prop-grid">
              {PROPERTY_TYPE_OPTIONS.map((p) => {
                const Icon = p.Icon;
                const on = draft.propertyType === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    className={`zw-filters-prop${on ? ' is-active' : ''}`}
                    onClick={() => set({ propertyType: on ? '' : p.id, placeType: on ? draft.placeType : draft.placeType === 'hotel' ? 'any' : draft.placeType })}
                  >
                    <Icon size={28} />
                    <span>{label(p.fa, p.en)}</span>
                  </button>
                );
              })}
            </div>
          </CollapsibleSection>

          <CollapsibleSection title={m.filtersModal.accessibility} open={accessOpen} onToggle={() => setAccessOpen((v) => !v)}>
            <div className="zw-filters-modal__chips">
              {ACCESSIBILITY_OPTIONS.map((a) => {
                const on = draft.accessibility.includes(a.id);
                return (
                  <button
                    key={a.id}
                    type="button"
                    className={`zw-chip${on ? ' is-active' : ''}`}
                    onClick={() => toggleList('accessibility', a.id)}
                  >
                    {label(a.fa, a.en)}
                  </button>
                );
              })}
            </div>
          </CollapsibleSection>

          <CollapsibleSection title={m.filtersModal.hostLanguage} open={langOpen} onToggle={() => setLangOpen((v) => !v)}>
            <div className="zw-filters-modal__chips">
              {HOST_LANGUAGES.map((lang) => {
                const on = draft.hostLanguage === lang.id;
                return (
                  <button
                    key={lang.id}
                    type="button"
                    className={`zw-chip${on ? ' is-active' : ''}`}
                    onClick={() => set({ hostLanguage: on ? '' : lang.id })}
                  >
                    {label(lang.fa, lang.en)}
                  </button>
                );
              })}
            </div>
          </CollapsibleSection>
        </div>

        <footer className="zw-filters-modal__foot">
          <button type="button" className="zw-filters-modal__clear" onClick={clear}>
            {m.filtersModal.clearAll}
          </button>
          <button type="button" className="zw-filters-modal__apply" onClick={apply} disabled={countLoading && !meta}>
            {countLabel}
          </button>
        </footer>
      </div>
    </div>
  );
}

type ButtonProps = {
  className?: string;
  onClick?: () => void;
};

/** Filter button — opens full-screen modal. */
export function SearchFiltersButton({ className = '', onClick }: ButtonProps) {
  const { m } = useI18n();
  const [params] = useSearchParams();
  const ctx = useSearchFilters();
  const [localOpen, setLocalOpen] = useState(false);
  const activeCount = countActiveFilters(params);

  const handleClick = () => {
    onClick?.();
    if (ctx) ctx.openFilters();
    else setLocalOpen(true);
  };

  return (
    <>
      <button
        type="button"
        className={`zw-filters-btn zw-filters-btn--primary${className ? ` ${className}` : ''}`}
        onClick={handleClick}
      >
        <IconFilter size={15} />
        <span>{m.search.filters}</span>
        {activeCount > 0 && <span className="zw-filters-btn__badge">{activeCount}</span>}
      </button>
      {!ctx && <SearchFiltersModal open={localOpen} onClose={() => setLocalOpen(false)} />}
    </>
  );
}
