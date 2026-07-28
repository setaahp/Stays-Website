import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { staysApi, type SearchMeta } from '../api/client';
import { useI18n } from '../i18n/LocaleContext';
import { t } from '../i18n/fa';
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

function StepperRow({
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
  return (
    <div className="zw-filters-stepper">
      <span className="zw-filters-stepper__label">{label}</span>
      <div className="zw-filters-stepper__controls">
        <button type="button" className="zw-filters-stepper__btn" disabled={value <= 0} onClick={() => onChange(value - 1)} aria-label="-">
          −
        </button>
        <span className="zw-filters-stepper__value">{value > 0 ? value : anyLabel}</span>
        <button type="button" className="zw-filters-stepper__btn" onClick={() => onChange(value + 1)} aria-label="+">
          +
        </button>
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

function PriceRangeFilter({
  minPrice,
  maxPrice,
  boundsMin,
  boundsMax,
  histogram,
  onChange,
  minLabel,
  maxLabel,
}: {
  minPrice: string;
  maxPrice: string;
  boundsMin: number;
  boundsMax: number;
  histogram: SearchMeta['histogram'];
  onChange: (min: string, max: string) => void;
  minLabel: string;
  maxLabel: string;
}) {
  const lo = boundsMin;
  const hi = Math.max(boundsMax, lo + 1);
  const minVal = minPrice ? Number(minPrice) : lo;
  const maxVal = maxPrice ? Number(maxPrice) : hi;
  const span = hi - lo || 1;

  return (
    <div className="zw-price-filter">
      <div className="zw-price-filter__hist" aria-hidden>
        {histogram.map((b) => {
          const maxCount = Math.max(...histogram.map((x) => x.count), 1);
          const h = Math.round((b.count / maxCount) * 100);
          return <span key={b.bucket} className="zw-price-filter__bar" style={{ height: `${Math.max(h, 4)}%` }} />;
        })}
      </div>
      <div className="zw-price-filter__slider-wrap">
        <input
          type="range"
          className="zw-price-filter__range zw-price-filter__range--min"
          min={lo}
          max={hi}
          value={Math.min(minVal, maxVal - 1)}
          onChange={(e) => onChange(e.target.value, maxPrice || String(hi))}
        />
        <input
          type="range"
          className="zw-price-filter__range zw-price-filter__range--max"
          min={lo}
          max={hi}
          value={Math.max(maxVal, minVal + 1)}
          onChange={(e) => onChange(minPrice || String(lo), e.target.value)}
        />
      </div>
      <div className="zw-filters-modal__row zw-price-filter__inputs">
        <label>
          {minLabel}
          <input
            className="input"
            inputMode="numeric"
            value={minPrice}
            placeholder={String(lo)}
            onChange={(e) => onChange(e.target.value.replace(/\D/g, ''), maxPrice)}
          />
        </label>
        <label>
          {maxLabel}
          <input
            className="input"
            inputMode="numeric"
            value={maxPrice}
            placeholder={String(hi)}
            onChange={(e) => onChange(minPrice, e.target.value.replace(/\D/g, ''))}
          />
        </label>
      </div>
      <p className="muted zw-price-filter__hint">
        {minVal.toLocaleString()} – {maxVal.toLocaleString()}
      </p>
    </div>
  );
}

type ModalProps = {
  open: boolean;
  onClose: () => void;
};

export function SearchFiltersModal({ open, onClose }: ModalProps) {
  const { m, locale } = useI18n();
  const [params, setParams] = useSearchParams();
  const seed = useMemo(() => draftFromParams(params), [params, open]);

  const [draft, setDraft] = useState<FilterDraft>(seed);
  const [showAllAmenities, setShowAllAmenities] = useState(false);
  const [accessOpen, setAccessOpen] = useState(false);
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
    setParams(next);
    onClose();
  };

  const placeTypes: Array<{ id: PlaceType; label: string }> = [
    { id: 'any', label: m.filtersModal.placeAny },
    { id: 'room', label: m.filtersModal.placeRoom },
    { id: 'entire_home', label: m.filtersModal.placeEntire },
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
            <div className="zw-segmented" role="tablist">
              {placeTypes.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  role="tab"
                  aria-selected={draft.placeType === p.id}
                  className={`zw-segmented__item${draft.placeType === p.id ? ' is-active' : ''}`}
                  onClick={() => set({ placeType: p.id })}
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
              histogram={meta?.histogram ?? Array.from({ length: 24 }, (_, i) => ({ bucket: i + 1, count: 0 }))}
              onChange={(min, max) => set({ minPrice: min, maxPrice: max })}
              minLabel={m.search.minPrice}
              maxLabel={m.search.maxPrice}
            />
          </section>

          <section className="zw-filters-section">
            <h3>{m.search.roomsAndBeds}</h3>
            <StepperRow label={m.detail.bedrooms} value={draft.bedrooms} onChange={(n) => set({ bedrooms: n })} anyLabel={m.filtersModal.any} />
            <StepperRow label={m.detail.beds} value={draft.beds} onChange={(n) => set({ beds: n })} anyLabel={m.filtersModal.any} />
            <StepperRow label={m.detail.baths} value={draft.baths} onChange={(n) => set({ baths: n })} anyLabel={m.filtersModal.any} />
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

          <section className="zw-filters-section">
            <h3>{m.filtersModal.bookingOptions}</h3>
            <ToggleRow label={m.search.instantBook} checked={draft.instantBook} onChange={(v) => set({ instantBook: v })} />
            <ToggleRow label={m.filtersModal.selfCheckIn} checked={draft.selfCheckIn} onChange={(v) => set({ selfCheckIn: v })} />
            <ToggleRow label={m.filtersModal.allowsPets} checked={draft.allowsPets} onChange={(v) => set({ allowsPets: v })} />
          </section>

          <section className="zw-filters-section">
            <h3>{m.filtersModal.standoutStays}</h3>
            <ToggleRow label={m.card.badgeSuperhost} hint={m.filtersModal.superhostHint} checked={draft.superhost} onChange={(v) => set({ superhost: v })} />
            <ToggleRow label={m.filtersModal.guestFavorite} hint={m.filtersModal.guestFavoriteHint} checked={draft.guestFavorite} onChange={(v) => set({ guestFavorite: v })} />
          </section>

          <section className="zw-filters-section">
            <h3>{m.search.propertyType}</h3>
            <div className="zw-filters-prop-grid">
              {PROPERTY_TYPE_OPTIONS.map((p) => {
                const Icon = p.Icon;
                const on = draft.propertyType === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    className={`zw-filters-prop${on ? ' is-active' : ''}`}
                    onClick={() => set({ propertyType: on ? '' : p.id })}
                  >
                    <Icon size={28} />
                    <span>{label(p.fa, p.en)}</span>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="zw-filters-section zw-filters-section--collapsible">
            <button type="button" className="zw-filters-collapse-head" onClick={() => setAccessOpen((v) => !v)}>
              <h3>{m.filtersModal.accessibility}</h3>
              <span aria-hidden>{accessOpen ? '−' : '+'}</span>
            </button>
            {accessOpen && (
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
            )}
          </section>

          <section className="zw-filters-section">
            <h3>{m.filtersModal.hostLanguage}</h3>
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
          </section>
        </div>

        <footer className="zw-filters-modal__foot">
          <button type="button" className="btn btn-ghost zw-filters-modal__clear" onClick={clear}>
            {m.filtersModal.clearAll}
          </button>
          <button type="button" className="btn btn-primary zw-filters-modal__apply" onClick={apply} disabled={countLoading && !meta}>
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
