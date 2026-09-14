import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { Listing } from '../api/client';
import { useCurrency } from '../context/CurrencyContext';
import { useI18n } from '../i18n/LocaleContext';
import { bindClickToScrollZoom } from '../utils/leafletClickToZoom';
import { applyLeafletTileGapFix, bindMapRepaintOnPageScroll } from '../utils/leafletTileFix';

export type MapBounds = {
  sw_lat: string;
  sw_lng: string;
  ne_lat: string;
  ne_lng: string;
};

type Props = {
  listings: Listing[];
  hoveredId?: number | null;
  selectedId?: number | null;
  onMarkerClick?: (id: number) => void;
  onHover?: (id: number | null) => void;
  onBoundsChange?: (bounds: MapBounds) => void;
  fitToListings?: boolean;
  searchAsMove?: boolean;
  showSearchArea?: boolean;
  onSearchArea?: () => void;
  onSearchAsMoveChange?: (enabled: boolean) => void;
  className?: string;
};

const DEFAULT_CENTER: [number, number] = [32.4, 53.5];
const FIT_PADDING: [number, number] = [50, 50];
const FIT_MAX_ZOOM = 14;

function listingsSignature(listings: Listing[]): string {
  return listings
    .filter((l) => l.latitude != null && l.longitude != null && !Number.isNaN(Number(l.latitude)))
    .map((l) => `${l.id}:${Number(l.latitude).toFixed(4)},${Number(l.longitude).toFixed(4)}`)
    .join('|');
}

function fitMapToListings(map: L.Map, listings: Listing[]) {
  const withCoords = listings.filter(
    (l) => l.latitude != null && l.longitude != null && !Number.isNaN(Number(l.latitude)),
  );
  if (withCoords.length === 0) return;
  if (withCoords.length === 1) {
    map.setView([Number(withCoords[0]!.latitude), Number(withCoords[0]!.longitude)], 13, {
      animate: true,
    });
    return;
  }
  const bounds = L.latLngBounds(
    withCoords.map((l) => [Number(l.latitude), Number(l.longitude)] as L.LatLngTuple),
  );
  map.fitBounds(bounds, {
    padding: FIT_PADDING,
    maxZoom: FIT_MAX_ZOOM,
    animate: true,
  });
}

function pinHtml(priceLabel: string, showUnit: boolean) {
  const unit = showUnit ? `<span class="zw-map-pin__unit">تومان</span>` : '';
  return `<button type="button" class="zw-map-pin__bubble" tabindex="0"><span class="zw-map-pin__price">${priceLabel}</span>${unit}</button>`;
}

function makePinIcon(priceLabel: string, showUnit: boolean) {
  const unitExtra = showUnit ? 34 : 0;
  const width = Math.min(220, Math.max(72, Math.ceil(priceLabel.length * 8.2) + unitExtra + 28));
  return L.divIcon({
    className: 'zw-map-pin',
    html: pinHtml(priceLabel, showUnit),
    iconSize: [width, 42],
    iconAnchor: [width / 2, 21],
  });
}

function applyPinState(marker: L.Marker, active: boolean, hovered: boolean) {
  const el = marker.getElement();
  if (!el) return;
  el.classList.toggle('is-active', active);
  el.classList.toggle('is-hovered', hovered);
  const bubble = el.querySelector<HTMLElement>('.zw-map-pin__bubble');
  if (bubble) {
    bubble.classList.toggle('is-selected', active);
    bubble.classList.toggle('is-hovered', hovered);
  }
}

/** Tiny spiral offset so markers that share nearly the same coords stay separately clickable. */
function offsetNearDuplicates(listings: Listing[]): { listing: Listing; lat: number; lng: number }[] {
  const used = new Map<string, number>();
  const out: { listing: Listing; lat: number; lng: number }[] = [];

  for (const l of listings) {
    if (l.latitude == null || l.longitude == null || Number.isNaN(Number(l.latitude))) continue;
    let lat = Number(l.latitude);
    let lng = Number(l.longitude);
    const key = `${lat.toFixed(5)},${lng.toFixed(5)}`;
    const n = used.get(key) ?? 0;
    used.set(key, n + 1);
    if (n > 0) {
      const angle = n * 2.4;
      const dist = 0.00018 * n;
      lat += Math.cos(angle) * dist;
      lng += Math.sin(angle) * dist;
    }
    out.push({ listing: l, lat, lng });
  }
  return out;
}

function boundsRecord(map: L.Map): MapBounds {
  const b = map.getBounds();
  const sw = b.getSouthWest();
  const ne = b.getNorthEast();
  return {
    sw_lat: sw.lat.toFixed(6),
    sw_lng: sw.lng.toFixed(6),
    ne_lat: ne.lat.toFixed(6),
    ne_lng: ne.lng.toFixed(6),
  };
}

/** Search map — price-tag markers, bbox controls */
export function SearchMap({
  listings,
  hoveredId,
  selectedId,
  onMarkerClick,
  onHover,
  onBoundsChange,
  fitToListings = false,
  searchAsMove = false,
  showSearchArea = false,
  onSearchArea,
  onSearchAsMoveChange,
  className = '',
}: Props) {
  const { m } = useI18n();
  const { formatPrice, currency } = useCurrency();
  const mapRef = useRef<HTMLDivElement>(null);
  const mapInstance = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);
  const markersByIdRef = useRef<Map<number, L.Marker>>(new Map());
  const listingsRef = useRef(listings);
  const hoveredIdRef = useRef(hoveredId);
  const selectedIdRef = useRef(selectedId);
  const onMarkerClickRef = useRef(onMarkerClick);
  const onHoverRef = useRef(onHover);
  const onBoundsChangeRef = useRef(onBoundsChange);
  const formatPriceRef = useRef(formatPrice);
  const currencyRef = useRef(currency);
  const fitPendingRef = useRef(fitToListings);
  const boundsTimerRef = useRef<number | null>(null);
  const [wheelZoomActive, setWheelZoomActive] = useState(false);
  const searchAsMoveRef = useRef(searchAsMove);
  const lastFitSigRef = useRef('');

  listingsRef.current = listings;
  hoveredIdRef.current = hoveredId;
  selectedIdRef.current = selectedId;
  onMarkerClickRef.current = onMarkerClick;
  onHoverRef.current = onHover;
  onBoundsChangeRef.current = onBoundsChange;
  formatPriceRef.current = formatPrice;
  currencyRef.current = currency;
  searchAsMoveRef.current = searchAsMove;

  const syncMarkerStates = () => {
    for (const [id, marker] of markersByIdRef.current) {
      const active = id === selectedIdRef.current;
      const hovered = id === hoveredIdRef.current;
      applyPinState(marker, active, hovered);
      // Leaflet auto z-index is latitude-based (~hundreds); offsets must clear that stack.
      // Do not set CSS z-index on .zw-map-pin — !important values fight these offsets.
      marker.setZIndexOffset(active ? 2000 : hovered ? 1500 : 0);
    }
  };

  const renderMarkers = () => {
    const map = mapInstance.current;
    const layer = layerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();
    markersByIdRef.current.clear();
    const items = offsetNearDuplicates(listingsRef.current);
    const showUnit = currencyRef.current === 'irr';

    for (const item of items) {
      const l = item.listing;
      const active = l.id === selectedIdRef.current;
      const hovered = l.id === hoveredIdRef.current;
      const priceLabel = formatPriceRef.current(Number(l.price_per_night), { suffix: false });
      const marker = L.marker([item.lat, item.lng], {
        icon: makePinIcon(priceLabel, showUnit),
        riseOnHover: true,
        keyboard: true,
        title: formatPriceRef.current(Number(l.price_per_night)),
      });
      marker.on('mouseover', () => onHoverRef.current?.(l.id));
      marker.on('mouseout', () => onHoverRef.current?.(null));
      marker.on('click', () => onMarkerClickRef.current?.(l.id));
      marker.addTo(layer);
      markersByIdRef.current.set(l.id, marker);
      applyPinState(marker, active, hovered);
      marker.setZIndexOffset(active ? 2000 : hovered ? 1500 : 0);
    }
  };

  useEffect(() => {
    if (!mapRef.current || mapInstance.current) return;
    const map = L.map(mapRef.current, {
      zoomControl: true,
      scrollWheelZoom: false,
      zoomAnimation: true,
      fadeAnimation: true,
      markerZoomAnimation: true,
    }).setView(DEFAULT_CENTER, 5);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      subdomains: 'abc',
      maxZoom: 18,
    }).addTo(map);
    layerRef.current = L.layerGroup().addTo(map);
    mapInstance.current = map;

    const wrap = mapRef.current.parentElement;
    applyLeafletTileGapFix();
    const zoomBind = wrap
      ? bindClickToScrollZoom(map, wrap, { onChange: setWheelZoomActive })
      : null;
    const unbindScroll = bindMapRepaintOnPageScroll(map);

    const emitBounds = () => {
      if (boundsTimerRef.current) window.clearTimeout(boundsTimerRef.current);
      const delay = searchAsMoveRef.current ? 500 : 150;
      boundsTimerRef.current = window.setTimeout(() => {
        onBoundsChangeRef.current?.(boundsRecord(map));
      }, delay);
    };

    const onMapChange = () => {
      renderMarkers();
      emitBounds();
    };

    map.on('moveend', onMapChange);
    map.on('zoomend', onMapChange);

    const el = mapRef.current;
    const ro =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            map.invalidateSize({ animate: false });
          })
        : null;
    ro?.observe(el);
    requestAnimationFrame(() => map.invalidateSize({ animate: false }));

    return () => {
      if (boundsTimerRef.current) window.clearTimeout(boundsTimerRef.current);
      zoomBind?.destroy();
      unbindScroll();
      ro?.disconnect();
      map.remove();
      mapInstance.current = null;
      layerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    fitPendingRef.current = fitToListings;
  }, [fitToListings]);

  useEffect(() => {
    const map = mapInstance.current;
    if (!map) return;

    renderMarkers();

    const sig = listingsSignature(listings);
    const forceFit = fitPendingRef.current;
    if (forceFit) fitPendingRef.current = false;

    const shouldFit =
      forceFit || (sig !== lastFitSigRef.current && sig.length > 0 && !searchAsMoveRef.current);

    if (shouldFit) {
      lastFitSigRef.current = sig;
      fitMapToListings(map, listings);
    } else if (sig !== lastFitSigRef.current) {
      lastFitSigRef.current = sig;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listings, currency, formatPrice]);

  useEffect(() => {
    syncMarkerStates();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hoveredId, selectedId]);

  searchAsMoveRef.current = searchAsMove;

  return (
    <div className={`zw-search-map-wrap${wheelZoomActive ? ' is-wheel-active' : ''} ${className}`.trim()}>
      <div ref={mapRef} className="zw-search-map" role="application" aria-label={m.search.mapLabel} />
      {!wheelZoomActive && (
        <div className="zw-map-zoom-hint" aria-hidden="true">
          برای زوم کلیک کنید
        </div>
      )}
      <div className="zw-search-map__controls">
        <label className="zw-search-map__toggle">
          <input
            type="checkbox"
            checked={searchAsMove}
            onChange={(e) => onSearchAsMoveChange?.(e.target.checked)}
          />
          <span>{m.search.searchAsMove}</span>
        </label>
        {showSearchArea && !searchAsMove && (
          <button type="button" className="zw-search-map__search-area btn btn-primary btn-sm" onClick={onSearchArea}>
            {m.search.searchThisArea}
          </button>
        )}
      </div>
    </div>
  );
}
