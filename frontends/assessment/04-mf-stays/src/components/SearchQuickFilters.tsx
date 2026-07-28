import { useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useSearchFilters } from '../context/SearchFiltersContext';
import { countActiveFilters, QUICK_FILTER_PILLS } from '../utils/searchFilterConfig';
import { useI18n } from '../i18n/LocaleContext';
import { IconFilter } from '../design-system/icons';

/** Sticky quick-filter pill row — Filters + amenity/type toggles. */
export function SearchQuickFilters() {
  const { m, locale } = useI18n();
  const [params, setParams] = useSearchParams();
  const filterCtx = useSearchFilters();
  const debounceRef = useRef<number | null>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    return () => {
      if (debounceRef.current) window.clearTimeout(debounceRef.current);
    };
  }, []);

  const label = (fa: string, en: string) => (locale === 'fa' ? fa : en);
  const activeFilterCount = countActiveFilters(params);

  const queueParams = (next: URLSearchParams) => {
    if (debounceRef.current) window.clearTimeout(debounceRef.current);
    debounceRef.current = window.setTimeout(() => {
      setParams(next, { replace: true });
    }, 300);
  };

  const togglePill = (pill: (typeof QUICK_FILTER_PILLS)[number]) => {
    const on = !pill.isActive(params);
    queueParams(pill.toggle(params, on));
  };

  return (
    <div className="zw-search-quick-filters" role="toolbar" aria-label={m.search.filters}>
      <div className="zw-search-quick-filters__fade zw-search-quick-filters__fade--start" aria-hidden />
      <div className="zw-search-quick-filters__scroller" ref={scrollerRef}>
        <button
          type="button"
          className="zw-search-quick-filters__pill zw-search-quick-filters__pill--filters"
          onClick={() => filterCtx?.openFilters()}
        >
          <IconFilter size={14} />
          <span>{m.search.filters}</span>
          {activeFilterCount > 0 && (
            <span className="zw-search-quick-filters__badge">{activeFilterCount}</span>
          )}
        </button>
        <span className="zw-search-quick-filters__divider" aria-hidden />
        {QUICK_FILTER_PILLS.map((pill) => {
          const on = pill.isActive(params);
          return (
            <button
              key={pill.id}
              type="button"
              className={`zw-search-quick-filters__pill${on ? ' is-active' : ''}`}
              aria-pressed={on}
              onClick={() => togglePill(pill)}
            >
              {label(pill.labelFa, pill.labelEn)}
            </button>
          );
        })}
      </div>
      <div className="zw-search-quick-filters__fade zw-search-quick-filters__fade--end" aria-hidden />
    </div>
  );
}
