import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

type Props = {
  latitude: number;
  longitude: number;
  className?: string;
};

const RADIUS_M = 450;
const TILE_URL = 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png';

export function DetailLocationMap({ latitude, longitude, className }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);

  useEffect(() => {
    const el = ref.current;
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

    const circle = L.circle([latitude, longitude], {
      radius: RADIUS_M,
      color: '#222',
      weight: 2,
      fillColor: '#FF385C',
      fillOpacity: 0.12,
    }).addTo(map);

    map.fitBounds(circle.getBounds(), { padding: [24, 24] });
    mapRef.current = map;

    const ro =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            map.invalidateSize({ animate: false });
          })
        : null;
    ro?.observe(el);
    requestAnimationFrame(() => map.invalidateSize({ animate: false }));

    return () => {
      ro?.disconnect();
      map.remove();
      mapRef.current = null;
    };
  }, [latitude, longitude]);

  return (
    <div
      ref={ref}
      className={className ? `zw-detail-location-map ${className}` : 'zw-detail-location-map'}
    />
  );
}
