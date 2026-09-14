import { useCallback, useEffect, useRef, useState } from 'react';
import { MapContainer, TileLayer, useMap, useMapEvents } from 'react-leaflet';
import { Home } from 'lucide-react';
import 'leaflet/dist/leaflet.css';
import { ClickToScrollZoom } from './ClickToScrollZoom';

function MapDragHandler({ onCenterChange }: { onCenterChange: (lat: number, lng: number) => void }) {
  useMapEvents({
    dragend: e => {
      const c = e.target.getCenter();
      onCenterChange(c.lat, c.lng);
    },
  });
  return null;
}

function MapRecenter({ center, zoom }: { center: [number, number]; zoom: number }) {
  const map = useMap();
  useEffect(() => {
    map.setView(center, zoom);
  }, [center, zoom, map]);
  return null;
}

type PinDropMapProps = {
  center: [number, number];
  zoom: number;
  onCenterChange: (coords: [number, number]) => void;
  classPrefix?: string;
  height?: number;
};

export function PinDropMap({
  center,
  zoom,
  onCenterChange,
  classPrefix = 'pin-drop-map',
  height = 450,
}: PinDropMapProps) {
  const mapRef = useRef<L.Map | null>(null);
  const [wheelZoomActive, setWheelZoomActive] = useState(false);

  const handleZoom = useCallback(
    (delta: number) => {
      mapRef.current?.setZoom((mapRef.current.getZoom() || zoom) + delta);
    },
    [zoom],
  );

  return (
    <div
      className={`${classPrefix}-wrap${wheelZoomActive ? ' is-wheel-active' : ''}`}
      style={{
        position: 'relative',
        borderRadius: 16,
        // visible — overflow:hidden tears Leaflet tiles into stripes while the page scrolls
        overflow: 'visible',
        height,
        isolation: 'isolate',
        transform: 'translateZ(0)',
      }}
    >
      <MapContainer
        center={center}
        zoom={zoom}
        style={{ width: '100%', height: '100%', borderRadius: 16, overflow: 'hidden' }}
        zoomControl={false}
        scrollWheelZoom={false}
        ref={mapRef as React.Ref<L.Map>}
      >
        <TileLayer
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        />
        <MapRecenter center={center} zoom={zoom} />
        <ClickToScrollZoom onActiveChange={setWheelZoomActive} />
        <MapDragHandler onCenterChange={(lat, lng) => onCenterChange([lat, lng])} />
      </MapContainer>

      {!wheelZoomActive && (
        <div className="zw-map-zoom-hint" aria-hidden="true">
          برای زوم کلیک کنید
        </div>
      )}

      <div
        className={`${classPrefix}-pin-overlay`}
        style={{
          position: 'absolute',
          top: '50%',
          left: '50%',
          transform: 'translate(-50%, -100%)',
          zIndex: 500,
          pointerEvents: 'none',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
        }}
      >
        <div
          style={{
            width: 48,
            height: 48,
            borderRadius: 9999,
            background: '#222',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: '0 4px 12px rgba(0,0,0,0.28)',
          }}
        >
          <Home size={22} color="#FFFFFF" strokeWidth={2} />
        </div>
        <div style={{ width: 2, height: 12, background: '#222' }} />
        <div style={{ width: 8, height: 8, borderRadius: 9999, background: 'rgba(0,0,0,0.2)' }} />
      </div>

      <div
        className={`${classPrefix}-tooltip`}
        style={{
          position: 'absolute',
          bottom: 24,
          left: '50%',
          transform: 'translateX(-50%)',
          zIndex: 600,
          pointerEvents: 'none',
          background: 'rgba(34,34,34,0.92)',
          color: '#FFF',
          borderRadius: 9999,
          padding: '10px 20px',
          fontSize: 14,
          whiteSpace: 'nowrap',
        }}
      >
        نقشه را برای جابه‌جایی پین بکشید
      </div>

      <div
        className={`${classPrefix}-zoom`}
        style={{
          position: 'absolute',
          top: 16,
          right: 16,
          zIndex: 600,
          display: 'flex',
          flexDirection: 'column',
          gap: 4,
        }}
      >
        {[{ label: '+', delta: 1 }, { label: '−', delta: -1 }].map(({ label, delta }) => (
          <button
            key={label}
            type="button"
            onClick={() => handleZoom(delta)}
            aria-label={delta > 0 ? 'بزرگنمایی' : 'کوچکنمایی'}
            style={{
              width: 36,
              height: 36,
              borderRadius: 8,
              border: '1px solid #DDD',
              background: '#FFF',
              color: '#222',
              fontSize: 18,
              fontWeight: 600,
              cursor: 'pointer',
              fontFamily: 'inherit',
              boxShadow: '0 1px 4px rgba(0,0,0,0.1)',
            }}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}
