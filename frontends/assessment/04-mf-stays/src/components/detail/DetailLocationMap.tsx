import { useCallback, useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { IconMaximize2, IconMinus, IconPlus, IconSearch } from '../../design-system/icons';
import { useI18n } from '../../i18n/LocaleContext';
import { applyLeafletTileGapFix, bindMapRepaintOnPageScroll } from '../../utils/leafletTileFix';

type Props = {
  latitude: number;
  longitude: number;
  className?: string;
  /** `meeting` = single exact pin (experience meet point); default approximates home privacy circle. */
  variant?: 'approx' | 'meeting';
  markerLabel?: string;
};

const RADIUS_M = 450;
const TILE_URL = 'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png';

/** Lucide Home path — inline for L.divIcon (no React mount). */
const HOME_PIN_HTML = `
  <div class="zw-detail-map-pin__dot" aria-hidden="true">
    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
      <path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>
      <polyline points="9 22 9 12 15 12 15 22"/>
    </svg>
  </div>
`;

const MEET_PIN_HTML = `
  <div class="zw-detail-map-pin__dot zw-detail-map-pin__dot--meet" aria-hidden="true">
    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
      <path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/>
      <circle cx="12" cy="10" r="3"/>
    </svg>
  </div>
`;

function makeHomePinIcon() {
  return L.divIcon({
    className: 'zw-detail-map-pin',
    html: HOME_PIN_HTML,
    iconSize: [36, 36],
    iconAnchor: [18, 18],
  });
}

function makeMeetPinIcon() {
  return L.divIcon({
    className: 'zw-detail-map-pin',
    html: MEET_PIN_HTML,
    iconSize: [36, 36],
    iconAnchor: [18, 18],
  });
}

export function DetailLocationMap({ latitude, longitude, className, variant = 'approx', markerLabel }: Props) {
  const { m } = useI18n();
  const wrapRef = useRef<HTMLDivElement>(null);
  const mapElRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const [interactive, setInteractive] = useState(false);

  useEffect(() => {
    const el = mapElRef.current;
    if (!el || !Number.isFinite(latitude) || !Number.isFinite(longitude)) return;

    if (mapRef.current) {
      mapRef.current.remove();
      mapRef.current = null;
    }

    const map = L.map(el, {
      center: [latitude, longitude],
      zoom: 14,
      scrollWheelZoom: false,
      dragging: false,
      doubleClickZoom: false,
      boxZoom: false,
      keyboard: false,
      zoomControl: false,
      attributionControl: true,
    });

    L.tileLayer(TILE_URL, {
      maxZoom: 18,
      attribution: '&copy; OpenStreetMap &copy; CARTO',
      subdomains: 'abcd',
    }).addTo(map);

    const isMeeting = variant === 'meeting';

    if (!isMeeting) {
      const circle = L.circle([latitude, longitude], {
        radius: RADIUS_M,
        color: '#222',
        weight: 2,
        fillColor: '#FF385C',
        fillOpacity: 0.12,
      }).addTo(map);
      map.fitBounds(circle.getBounds(), { padding: [24, 24] });
    }

    const marker = L.marker([latitude, longitude], {
      icon: isMeeting ? makeMeetPinIcon() : makeHomePinIcon(),
      interactive: false,
      keyboard: false,
    }).addTo(map);

    if (isMeeting && markerLabel) {
      marker.bindTooltip(markerLabel, { permanent: true, direction: 'top', offset: [0, -18], className: 'exp-meet-tooltip' });
    }

    if (isMeeting) {
      map.setView([latitude, longitude], 15);
    }
    mapRef.current = map;

    applyLeafletTileGapFix();
    const unbindScroll = bindMapRepaintOnPageScroll(map);

    const ro =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            map.invalidateSize({ animate: false });
          })
        : null;
    ro?.observe(el);
    requestAnimationFrame(() => map.invalidateSize({ animate: false }));

    return () => {
      unbindScroll();
      ro?.disconnect();
      map.remove();
      mapRef.current = null;
    };
  }, [latitude, longitude, variant, markerLabel]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (interactive) {
      map.dragging.enable();
      map.scrollWheelZoom.enable();
      map.doubleClickZoom.enable();
      map.keyboard.enable();
    } else {
      map.dragging.disable();
      map.scrollWheelZoom.disable();
      map.doubleClickZoom.disable();
      map.keyboard.disable();
    }
  }, [interactive]);

  const zoomIn = useCallback(() => {
    mapRef.current?.zoomIn();
  }, []);

  const zoomOut = useCallback(() => {
    mapRef.current?.zoomOut();
  }, []);

  const toggleFullscreen = useCallback(async () => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    try {
      if (!document.fullscreenElement) {
        await wrap.requestFullscreen();
        setInteractive(true);
      } else {
        await document.exitFullscreen();
      }
    } catch {
      /* fullscreen may be blocked */
    }
    requestAnimationFrame(() => mapRef.current?.invalidateSize({ animate: false }));
  }, []);

  const enableExplore = useCallback(() => {
    setInteractive(true);
    mapRef.current?.invalidateSize({ animate: false });
  }, []);

  useEffect(() => {
    const onFsChange = () => {
      requestAnimationFrame(() => mapRef.current?.invalidateSize({ animate: false }));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  return (
    <div
      ref={wrapRef}
      className={className ? `zw-detail-location-map ${className}` : 'zw-detail-location-map'}
    >
      <div ref={mapElRef} className="zw-detail-location-map__canvas" />
      <div className="zw-detail-map__ui">
        <button
          type="button"
          className="zw-detail-map__btn zw-detail-map__search"
          onClick={enableExplore}
          aria-label={m.detail.location}
          title={m.detail.location}
        >
          <IconSearch size={16} />
        </button>
        <div className="zw-detail-map__stack">
          <button
            type="button"
            className="zw-detail-map__btn"
            onClick={toggleFullscreen}
            aria-label="Fullscreen"
          >
            <IconMaximize2 size={16} />
          </button>
          <button type="button" className="zw-detail-map__btn" onClick={zoomIn} aria-label="Zoom in">
            <IconPlus size={16} />
          </button>
          <button type="button" className="zw-detail-map__btn" onClick={zoomOut} aria-label="Zoom out">
            <IconMinus size={16} />
          </button>
        </div>
      </div>
    </div>
  );
}
