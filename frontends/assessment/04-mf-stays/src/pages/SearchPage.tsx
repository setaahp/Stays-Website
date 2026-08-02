import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { staysApi, type Listing } from '../api/client';
import { ListingCard, ListingCardSkeleton } from '../components/ListingCard';
import { SearchMap, type MapBounds } from '../components/SearchMap';
import { EmptyState } from '../components/PageState';
import { criteriaFromSearchParams } from '../utils/searchParams';
import { LISTING_FILTER_PARAM_KEYS } from '../utils/searchFilterConfig';
import { useScrollCenteredListing } from '../hooks/useScrollCenteredListing';
import { useWishlistHeart } from '../hooks/useWishlistHeart';
import { getMessages, useI18n } from '../i18n/LocaleContext';
import { t } from '../i18n/fa';
import { IconMap, IconSearch } from '../design-system/icons';

type OfferingType = 'home' | 'experience' | 'service';
type SortKey = 'recommended' | 'price_asc' | 'price_desc' | 'newest';

const PAGE_SIZE = 18;
const BBOX_KEYS = ['sw_lat', 'sw_lng', 'ne_lat', 'ne_lng'] as const;
const FILTER_KEYS = [...LISTING_FILTER_PARAM_KEYS, ...BBOX_KEYS] as const;

function parseOfferingType(raw: string | null): OfferingType | null {
  if (raw === 'home' || raw === 'experience' || raw === 'service') return raw;
  return null;
}

function resultTitle(count: number, city: string, offering: OfferingType | null) {
  const m = getMessages();
  const n = count.toLocaleString('fa-IR');
  const kind = offering ?? 'home';
  if (city) {
    if (kind === 'experience') return t(m.search.resultsExperienceIn, { count: n, city });
    if (kind === 'service') return t(m.search.resultsServiceIn, { count: n, city });
    return t(m.search.resultsHomeIn, { count: n, city });
  }
  if (kind === 'experience') return t(m.search.resultsExperience, { count: n });
  if (kind === 'service') return t(m.search.resultsService, { count: n });
  return t(m.search.resultsHome, { count: n });
}

function boundsFromParams(params: URLSearchParams): MapBounds | null {
  const sw_lat = params.get('sw_lat');
  const sw_lng = params.get('sw_lng');
  const ne_lat = params.get('ne_lat');
  const ne_lng = params.get('ne_lng');
  if (!sw_lat || !sw_lng || !ne_lat || !ne_lng) return null;
  return { sw_lat, sw_lng, ne_lat, ne_lng };
}

function boundsEqual(a: MapBounds | null, b: MapBounds | null): boolean {
  if (!a || !b) return !a && !b;
  return a.sw_lat === b.sw_lat && a.sw_lng === b.sw_lng && a.ne_lat === b.ne_lat && a.ne_lng === b.ne_lng;
}

function SearchCardSkeleton() {
  return <ListingCardSkeleton />;
}

function buildQuery(
  params: URLSearchParams,
  opts: {
    guests: string;
    city: string;
    checkIn: string;
    checkOut: string;
    offeringType: OfferingType | null;
    sort: SortKey;
    offset: number;
    pinnedListingId: string | null;
  },
): Record<string, string> {
  const q: Record<string, string> = {
    guests: opts.guests,
    limit: String(PAGE_SIZE),
    offset: String(opts.offset),
    sort: opts.sort,
  };
  if (opts.city) q.city = opts.city;
  if (opts.checkIn) q.check_in = opts.checkIn;
  if (opts.checkOut) q.check_out = opts.checkOut;
  if (opts.offeringType) q.offering_type = opts.offeringType;
  if (opts.pinnedListingId) q.pinned_listing_id = opts.pinnedListingId;
  for (const key of LISTING_FILTER_PARAM_KEYS) {
    const v = params.get(key);
    if (v) q[key] = v;
  }
  for (const key of BBOX_KEYS) {
    const v = params.get(key);
    if (v) q[key] = v;
  }
  return q;
}

function pinListingFirst(listings: Listing[], pinnedId: number | null): Listing[] {
  if (!pinnedId || listings.length === 0) return listings;
  const idx = listings.findIndex((l) => l.id === pinnedId);
  if (idx <= 0) return listings;
  const next = [...listings];
  const [pinned] = next.splice(idx, 1);
  return [pinned, ...next];
}

/** Search results — sticky map + scrollable list split view */
export function SearchPage() {
  const { m } = useI18n();
  const [params, setParams] = useSearchParams();
  const [listings, setListings] = useState<Listing[]>([]);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [mapOverlayOpen, setMapOverlayOpen] = useState(false);
  const [isWide, setIsWide] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(min-width: 1024px)').matches,
  );
  const [pointerHoveredId, setPointerHoveredId] = useState<number | null>(null);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [sort, setSort] = useState<SortKey>(() => {
    const s = params.get('sort');
    if (s === 'price_asc' || s === 'price_desc' || s === 'newest') return s;
    return 'recommended';
  });
  const [searchAsMove, setSearchAsMove] = useState(false);
  const [mapBounds, setMapBounds] = useState<MapBounds | null>(null);
  const [fitMap, setFitMap] = useState(true);
  const fetchGenRef = useRef(0);
  const listRef = useRef<HTMLDivElement>(null);
  const skipBoundsRef = useRef(true);
  const [mapMoved, setMapMoved] = useState(false);

  const criteria = criteriaFromSearchParams(params);
  const offeringType = parseOfferingType(params.get('offering_type') ?? params.get('offering'));
  const city = criteria.location;
  const guests = String(Math.max(1, criteria.adults + criteria.children));
  const checkIn = criteria.checkIn;
  const checkOut = criteria.checkOut;
  const appliedBounds = boundsFromParams(params);
  const pinnedReason = params.get('pinned_reason')?.trim() || null;
  const pinnedListingRaw = params.get('pinned_listing_id');
  const pinnedListingId =
    pinnedListingRaw && !Number.isNaN(Number(pinnedListingRaw)) ? Number(pinnedListingRaw) : null;
  const searchKey = params.toString();

  const { toggleWishlist, wishlistModal } = useWishlistHeart((id, wishlisted) => {
    setListings((prev) => prev.map((l) => (l.id === id ? { ...l, is_wishlisted: wishlisted } : l)));
  });

  const fetchListings = useCallback(
    async (offset: number, append: boolean) => {
      const gen = ++fetchGenRef.current;
      if (append) setLoadingMore(true);
      else setLoading(true);
      setError(null);
      const q = buildQuery(params, {
        guests,
        city,
        checkIn,
        checkOut,
        offeringType,
        sort,
        offset,
        pinnedListingId: pinnedListingId ? String(pinnedListingId) : null,
      });
      try {
        const r = await staysApi.searchListings(q);
        if (gen !== fetchGenRef.current) return;
        let rows = r.data;
        if (!append && pinnedListingId) {
          rows = pinListingFirst(rows, pinnedListingId);
          if (!rows.some((l) => l.id === pinnedListingId)) {
            try {
              const pinned = await staysApi.getListing(pinnedListingId);
              if (pinned.data) rows = [pinned.data, ...rows];
            } catch {
              /* pinned listing unavailable */
            }
          }
        }
        setTotal(r.total ?? rows.length);
        setListings((prev) => (append ? [...prev, ...rows] : rows));
        if (!append) setFitMap(true);
      } catch (e) {
        if (gen !== fetchGenRef.current) return;
        setError(e instanceof Error ? e.message : String(e));
        if (!append) setListings([]);
      } finally {
        if (gen === fetchGenRef.current) {
          setLoading(false);
          setLoadingMore(false);
        }
      }
    },
    [params, guests, city, checkIn, checkOut, offeringType, sort, pinnedListingId],
  );

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)');
    const onChange = () => {
      setIsWide(mq.matches);
      if (mq.matches) setMapOverlayOpen(false);
    };
    onChange();
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    skipBoundsRef.current = true;
    setMapMoved(false);
    fetchListings(0, false);
  }, [searchKey]);

  useEffect(() => {
    const s = params.get('sort');
    if (s === 'price_asc' || s === 'price_desc' || s === 'newest') setSort(s);
    else setSort('recommended');
  }, [params.get('sort')]);

  const filtered = listings;
  /** Map only for homes/stays — experiences & services stay list-only. */
  const mapEnabled = (!offeringType || offeringType === 'home') && params.get('map') !== '0';
  const mapVisible = mapEnabled && (isWide || mapOverlayOpen);
  const scrollCenteredId = useScrollCenteredListing(
    listRef,
    filtered.map((l) => l.id),
    mapVisible && !loading && filtered.length > 0,
  );
  const hoveredId = pointerHoveredId ?? scrollCenteredId;

  const hasMore = listings.length < total;
  const showSearchArea = mapMoved && Boolean(mapBounds) && !boundsEqual(mapBounds, appliedBounds);

  const title = loading
    ? m.search.searching
    : pinnedReason
      ? pinnedReason
      : resultTitle(total, city, offeringType);

  const clearFilters = () => {
    const next = new URLSearchParams(params);
    FILTER_KEYS.forEach((k) => next.delete(k));
    setParams(next);
  };

  const applyMapBounds = (bounds: MapBounds) => {
    const next = new URLSearchParams(params);
    BBOX_KEYS.forEach((k) => next.set(k, bounds[k]));
    setParams(next);
    setSelectedId(null);
    setMapMoved(false);
    skipBoundsRef.current = true;
  };

  const handleBoundsChange = (bounds: MapBounds) => {
    setMapBounds(bounds);
    if (skipBoundsRef.current) {
      skipBoundsRef.current = false;
      return;
    }
    setMapMoved(true);
    if (searchAsMove) applyMapBounds(bounds);
  };

  const handleMarkerClick = (id: number) => {
    setSelectedId(id);
    setPointerHoveredId(id);
    const el = listRef.current?.querySelector(`[data-listing-id="${id}"]`);
    el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const handleSortChange = (nextSort: SortKey) => {
    setSort(nextSort);
    const next = new URLSearchParams(params);
    if (nextSort === 'recommended') next.delete('sort');
    else next.set('sort', nextSort);
    setParams(next, { replace: true });
  };

  useEffect(() => {
    if (fitMap) {
      const tmr = window.setTimeout(() => setFitMap(false), 0);
      return () => window.clearTimeout(tmr);
    }
  }, [fitMap]);

  const skeletonCount = 8;
  const gridMapClass = mapVisible && isWide ? ' zw-search-page__grid--with-map' : '';

  return (
    <div className="page page--search zw-search-page">
      <div
        className={`zw-search-page__layout${mapVisible ? ' has-map' : ''}${isWide ? ' is-desktop' : ''}${mapOverlayOpen ? ' is-map-overlay' : ''}`}
      >
        <div className="zw-search-page__main">
          <div className="zw-search-page__toolbar">
            <h1 className="zw-search-page__title">{title}</h1>
            <div className="zw-search-page__toolbar-tools">
              {!loading && (
                <label className="zw-search-page__sort">
                  <span className="zw-search-page__sort-label">{m.search.sortLabel}</span>
                  <select
                    value={sort}
                    onChange={(e) => handleSortChange(e.target.value as SortKey)}
                    aria-label={m.search.sortLabel}
                  >
                    <option value="recommended">{m.search.sortRecommended}</option>
                    <option value="price_asc">{m.search.sortPriceAsc}</option>
                    <option value="price_desc">{m.search.sortPriceDesc}</option>
                    <option value="newest">{m.search.sortNewest}</option>
                  </select>
                </label>
              )}
            </div>
          </div>

          {error && <p className="error">{error}</p>}

          {loading && (
            <div className={`card-grid zw-search-page__grid${gridMapClass}`} aria-busy="true">
              {Array.from({ length: skeletonCount }, (_, i) => (
                <SearchCardSkeleton key={i} />
              ))}
            </div>
          )}

          {!loading && filtered.length === 0 && (
            <EmptyState
              title={m.search.emptyTitle}
              message={m.search.emptyBody}
              action={
                <button type="button" className="btn btn-primary zw-search-page__empty-cta" onClick={clearFilters}>
                  <IconSearch size={16} />
                  {m.search.clearFilters}
                </button>
              }
            />
          )}

          {!loading && filtered.length > 0 && (
            <>
              <div
                ref={listRef}
                className={`card-grid zw-search-page__grid zw-search-page__grid--fade${gridMapClass}`}
                onMouseLeave={() => setPointerHoveredId(null)}
              >
                {filtered.map((l) => (
                  <div
                    key={l.id}
                    data-listing-id={l.id}
                    className={`zw-search-page__card${hoveredId === l.id ? ' is-map-hover' : ''}${selectedId === l.id ? ' is-map-active' : ''}`}
                    onMouseEnter={() => setPointerHoveredId(l.id)}
                    onFocusCapture={() => setPointerHoveredId(l.id)}
                  >
                    <ListingCard
                      listing={l}
                      onToggleWishlist={toggleWishlist}
                      searchCheckIn={checkIn}
                      searchCheckOut={checkOut}
                      attribution="search"
                    />
                  </div>
                ))}
              </div>

              {loadingMore && (
                <div className={`card-grid zw-search-page__grid zw-search-page__grid--more${gridMapClass}`} aria-busy="true">
                  {Array.from({ length: 4 }, (_, i) => (
                    <SearchCardSkeleton key={i} />
                  ))}
                </div>
              )}

              {hasMore && !loadingMore && (
                <div className="zw-search-page__more">
                  <button type="button" className="btn btn-outline zw-search-page__more-btn" onClick={() => fetchListings(listings.length, true)}>
                    {m.search.showMore}
                  </button>
                </div>
              )}
            </>
          )}
        </div>

        {mapVisible && (
          <aside className={`zw-search-page__map${!isWide ? ' zw-search-page__map--overlay' : ''}`}>
            <SearchMap
              listings={filtered}
              hoveredId={hoveredId}
              selectedId={selectedId}
              fitToListings={fitMap}
              searchAsMove={searchAsMove}
              showSearchArea={showSearchArea}
              onSearchArea={() => mapBounds && applyMapBounds(mapBounds)}
              onSearchAsMoveChange={setSearchAsMove}
              onBoundsChange={handleBoundsChange}
              onHover={setPointerHoveredId}
              onMarkerClick={handleMarkerClick}
            />
          </aside>
        )}
      </div>

      {mapEnabled && !isWide && !mapOverlayOpen && (
        <button
          type="button"
          className="zw-search-map-pill"
          onClick={() => setMapOverlayOpen(true)}
          aria-label={m.search.showMap}
        >
          <IconMap size={16} />
          <span>{m.search.showMap}</span>
        </button>
      )}

      {mapEnabled && !isWide && mapOverlayOpen && (
        <button
          type="button"
          className="zw-search-map-pill zw-search-map-pill--list"
          onClick={() => setMapOverlayOpen(false)}
          aria-label={m.search.hideMap}
        >
          <IconSearch size={16} />
          <span>{m.search.hideMap}</span>
        </button>
      )}

      {wishlistModal}
    </div>
  );
}
