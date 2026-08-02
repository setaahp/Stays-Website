import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { Listing } from '../api/client';
import { useCurrency } from '../context/CurrencyContext';
import { useI18n } from '../i18n/LocaleContext';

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
const CLUSTER_ZOOM = 12;

type ClusterItem =
  | { kind: 'marker'; listing: Listing; lat: number; lng: number }
  | { kind: 'cluster'; lat: number; lng: number; count: number; ids: number[] };

function pinHtml(priceLabel: string, showUnit: boolean) {
  const unit = showUnit ? `<span class="zw-map-pin__unit">تومان</span>` : '';
  return `<button type="button" class="zw-map-pin__bubble" tabindex="0"><span class="zw-map-pin__price">${priceLabel}</span>${unit}</button>`;
}

function clusterHtml(count: number) {
  return `<button type="button" class="zw-map-cluster" tabindex="0">${count}</button>`;
}

function makePinIcon(priceLabel: string, showUnit: boolean) {
  return L.divIcon({
    className: 'zw-map-pin',
    html: pinHtml(priceLabel, showUnit),
    iconSize: [110, 42],
    iconAnchor: [55, 21],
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

function makeClusterIcon(count: number) {
  return L.divIcon({
    className: 'zw-map-cluster-wrap',
    html: clusterHtml(count),
    iconSize: [44, 44],
    iconAnchor: [22, 22],
  });
}

function clusterListings(map: L.Map, listings: Listing[], zoom: number): ClusterItem[] {
  const withCoords = listings.filter(
    (l) => l.latitude != null && l.longitude != null && !Number.isNaN(Number(l.latitude)),
  );
  if (zoom >= CLUSTER_ZOOM) {
    return withCoords.map((l) => ({
      kind: 'marker',
      listing: l,
      lat: Number(l.latitude),
      lng: Number(l.longitude),
    }));
  }

  const gridPx = zoom < 8 ? 72 : zoom < 10 ? 56 : 44;
  const buckets = new Map<string, Listing[]>();

  for (const l of withCoords) {
    const lat = Number(l.latitude);
    const lng = Number(l.longitude);
    const pt = map.latLngToLayerPoint([lat, lng]);
    const key = `${Math.floor(pt.x / gridPx)},${Math.floor(pt.y / gridPx)}`;
    const group = buckets.get(key) ?? [];
    group.push(l);
    buckets.set(key, group);
  }

  const out: ClusterItem[] = [];
  buckets.forEach((group) => {
    if (group.length === 1) {
      const l = group[0]!;
      out.push({ kind: 'marker', listing: l, lat: Number(l.latitude), lng: Number(l.longitude) });
      return;
    }
    let latSum = 0;
    let lngSum = 0;
    const ids: number[] = [];
    for (const l of group) {
      latSum += Number(l.latitude);
      lngSum += Number(l.longitude);
      ids.push(l.id);
    }
    out.push({
      kind: 'cluster',
      lat: latSum / group.length,
      lng: lngSum / group.length,
      count: group.length,
      ids,
    });
  });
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

/** Search map — price-tag markers, clustering, bbox controls */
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
  const searchAsMoveRef = useRef(searchAsMove);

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
      marker.setZIndexOffset(active ? 900 : hovered ? 700 : 0);
    }
  };

  const renderMarkers = () => {
    const map = mapInstance.current;
    const layer = layerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();
    markersByIdRef.current.clear();
    const zoom = map.getZoom();
    const items = clusterListings(map, listingsRef.current, zoom);
    const showUnit = currencyRef.current === 'irr';

    for (const item of items) {
      if (item.kind === 'cluster') {
        const marker = L.marker([item.lat, item.lng], {
          icon: makeClusterIcon(item.count),
          riseOnHover: true,
        });
        marker.on('click', () => {
          const bounds = L.latLngBounds(
            item.ids
              .map((id) => listingsRef.current.find((l) => l.id === id))
              .filter(Boolean)
              .map((l) => [Number(l!.latitude), Number(l!.longitude)] as L.LatLngTuple),
          );
          if (bounds.isValid()) {
            map.fitBounds(bounds, { padding: [48, 48], maxZoom: CLUSTER_ZOOM, animate: true });
          } else {
            map.setView([item.lat, item.lng], Math.min(zoom + 2, CLUSTER_ZOOM), { animate: true });
          }
        });
        marker.addTo(layer);
        continue;
      }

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
      marker.setZIndexOffset(active ? 900 : hovered ? 700 : 0);
    }
  };

  useEffect(() => {
    if (!mapRef.current || mapInstance.current) return;
    const map = L.map(mapRef.current, {
      zoomControl: true,
      scrollWheelZoom: true,
      zoomAnimation: true,
      fadeAnimation: true,
      markerZoomAnimation: true,
    }).setView(DEFAULT_CENTER, 5);
    L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
      attribution: '&copy; OpenStreetMap &copy; CARTO',
      subdomains: 'abcd',
      maxZoom: 18,
    }).addTo(map);
    layerRef.current = L.layerGroup().addTo(map);
    mapInstance.current = map;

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

    if (fitPendingRef.current) {
      fitPendingRef.current = false;
      const withCoords = listings.filter(
        (l) => l.latitude != null && l.longitude != null && !Number.isNaN(Number(l.latitude)),
      );
      const bounds: L.LatLngTuple[] = withCoords.map((l) => [
        Number(l.latitude),
        Number(l.longitude),
      ]);
      if (bounds.length === 1) map.setView(bounds[0]!, 11, { animate: true });
      else if (bounds.length > 1) {
        map.fitBounds(L.latLngBounds(bounds), {
          padding: [48, 48],
          maxZoom: 12,
          animate: true,
        });
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listings, currency, formatPrice]);

  useEffect(() => {
    syncMarkerStates();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hoveredId, selectedId]);

  searchAsMoveRef.current = searchAsMove;

  return (
    <div className={`zw-search-map-wrap ${className}`.trim()}>
      <div ref={mapRef} className="zw-search-map" role="application" aria-label={m.search.mapLabel} />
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
