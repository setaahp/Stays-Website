import { useSaveAndExit } from '../components/becomeHost';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { MapContainer, TileLayer, useMap, useMapEvents } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';

/* ── Static city coordinates for Iran ── */
const CITY_COORDS: Record<string, [number, number]> = {
  'تهران':        [35.6892, 51.3890],
  'مشهد':         [36.2972, 59.6067],
  'اصفهان':       [32.6546, 51.6680],
  'شیراز':        [29.5918, 52.5837],
  'تبریز':        [38.0800, 46.2919],
  'کرج':          [35.8400, 50.9391],
  'اهواز':        [31.3183, 48.6706],
  'قم':           [34.6399, 50.8756],
  'کرمانشاه':     [34.3142, 47.0650],
  'ارومیه':       [37.5527, 45.0760],
  'رشت':          [37.2809, 49.5831],
  'زاهدان':       [29.4963, 60.8629],
  'همدان':        [34.7990, 48.5146],
  'یزد':          [31.8974, 54.3569],
  'بندرعباس':     [27.1865, 56.2808],
  'اردبیل':       [38.2498, 48.2933],
  'ساری':         [36.5633, 53.0601],
  'سنندج':        [35.3219, 46.9862],
  'خرم‌آباد':     [33.4878, 48.3558],
  'بوشهر':        [28.9234, 50.8203],
  'قزوین':        [36.2688, 50.0041],
  'زنجان':        [36.6736, 48.4787],
  'سمنان':        [35.5729, 53.3973],
};

/** Geographic center of Iran — neutral map fallback (not city-specific). */
const IRAN_MAP_CENTER: [number, number] = [32.4279, 53.688];

function getInitialCoords(address: string): [number, number] {
  if (!address.trim()) return IRAN_MAP_CENTER;
  for (const [city, coords] of Object.entries(CITY_COORDS)) {
    if (address.includes(city)) return coords;
  }
  return IRAN_MAP_CENTER;
}

/* ── Component to capture map center on drag end ── */
function MapDragHandler({ onCenterChange }: { onCenterChange: (lat: number, lng: number) => void }) {
  useMapEvents({
    dragend: (e) => {
      const center = e.target.getCenter();
      onCenterChange(center.lat, center.lng);
    },
  });
  return null;
}

/* ── Disable default leaflet zoom controls ── */
function DisableZoomControl() {
  const map = useMap();
  useEffect(() => {
    map.zoomControl?.remove();
  }, [map]);
  return null;
}

export function LocationPage() {
  const { id } = useParams();
  const saveAndExit = useSaveAndExit({
    flow: 'stay',
    step: 'location',
    beforeSave: () => sessionStorage.setItem('bh_location', JSON.stringify(center)),
  });
  const navigate = useNavigate();

  // Try to get address from sessionStorage (set when address was confirmed)
  const savedAddress = sessionStorage.getItem('bh_address') || '';
  const [address] = useState(savedAddress);
  const initialCoords = getInitialCoords(address);
  const [center, setCenter] = useState<[number, number]>(initialCoords);
  const mapRef = useRef<L.Map | null>(null);

  const handleZoom = useCallback((delta: number) => {
    mapRef.current?.setZoom((mapRef.current.getZoom() || 15) + delta);
  }, []);

  return (
    <div
      dir="rtl"
      style={{
        minHeight: '100vh',
        backgroundColor: '#FFF',
        fontFamily: "'Vazirmatn', 'Vazir', Tahoma, sans-serif",
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      {/* ── Header ── */}
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '24px 40px', flexShrink: 0 }}>
        <a href="/" aria-label="صفحه اصلی">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="32" height="32" aria-hidden="true">
            <path d="M16 1C9.925 1 5 5.925 5 12c0 3.516 1.613 6.664 4.15 8.78L16 31l6.85-10.22C25.387 18.664 27 15.516 27 12c0-6.075-4.925-11-11-11zm0 15.5a4.5 4.5 0 1 1 0-9 4.5 4.5 0 0 1 0 9z" fill="#FF385C" />
          </svg>
        </a>
        <div style={{ display: 'flex', gap: 12 }}>
          <button className="lp-pill-btn">سوالی دارید؟</button>
          <button className="lp-pill-btn" onClick={saveAndExit}>ذخیره و خروج</button>
        </div>
      </header>

      {/* ── Main ── */}
      <main style={{ flex: 1, padding: '40px 40px 140px', maxWidth: 800, margin: '0 auto', width: '100%', boxSizing: 'border-box' }}>
        <h1 style={{ fontSize: 'clamp(24px, 3vw, 32px)', fontWeight: 700, color: '#222', margin: '0 0 12px', lineHeight: 1.25 }}>
          آیا پین در جای درستی قرار دارد؟
        </h1>
        <p style={{ fontSize: 16, color: '#717171', margin: '0 0 32px', lineHeight: 1.6 }}>
          آدرس شما فقط پس از رزرو مهمانان با آن‌ها به اشتراک گذاشته می‌شود.
        </p>

        {/* Map container */}
        <div style={{ position: 'relative', borderRadius: 16, overflow: 'hidden', height: 450 }}>

          {/* Floating address bar — on top of map */}
          <div style={{
            position: 'absolute', top: 20, left: '50%', transform: 'translateX(-50%)',
            width: '90%', zIndex: 1000, backgroundColor: '#FFF',
            borderRadius: 12, boxShadow: '0 4px 16px rgba(0,0,0,0.15)',
            padding: '14px 20px', display: 'flex', alignItems: 'center', gap: 10,
            pointerEvents: 'none',
          }}>
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#222" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="18" height="18" style={{ flexShrink: 0 }}>
              <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
              <circle cx="12" cy="10" r="3" />
            </svg>
            <span style={{ fontSize: 15, color: '#222', fontWeight: 500, fontFamily: 'inherit' }}>
              {address || 'آدرس هنوز ثبت نشده'}
            </span>
          </div>

          {/* Leaflet map */}
          <MapContainer
            center={initialCoords}
            zoom={15}
            style={{ width: '100%', height: '100%' }}
            zoomControl={false}
            ref={mapRef as React.Ref<L.Map>}
          >
            <TileLayer
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            />
            <DisableZoomControl />
            <MapDragHandler onCenterChange={(lat, lng) => setCenter([lat, lng])} />
          </MapContainer>

          {/* Fixed center pin — stays visually centered */}
          <div style={{
            position: 'absolute', top: '50%', left: '50%',
            transform: 'translate(-50%, -100%)',
            zIndex: 1000, pointerEvents: 'none',
            display: 'flex', flexDirection: 'column', alignItems: 'center',
          }}>
            {/* Pin body */}
            <div style={{
              width: 48, height: 48, borderRadius: 9999,
              backgroundColor: '#222', display: 'flex', alignItems: 'center', justifyContent: 'center',
              boxShadow: '0 4px 12px rgba(0,0,0,0.3)',
            }}>
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" width="24" height="24">
                <path d="M3 9.5L12 3l9 6.5V20a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9.5z" />
                <polyline points="9 21 9 12 15 12 15 21" />
              </svg>
            </div>
            {/* Pin tail */}
            <div style={{ width: 2, height: 12, backgroundColor: '#222' }} />
            <div style={{ width: 8, height: 8, borderRadius: 9999, backgroundColor: 'rgba(0,0,0,0.2)' }} />
          </div>

          {/* Drag hint tooltip — just below center */}
          <div style={{
            position: 'absolute', top: 'calc(50% + 16px)', left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 1000, pointerEvents: 'none',
            backgroundColor: '#222', color: '#FFF',
            borderRadius: 9999, padding: '8px 16px',
            fontSize: 13, fontFamily: 'inherit', whiteSpace: 'nowrap',
            boxShadow: '0 2px 8px rgba(0,0,0,0.2)',
          }}>
            نقشه را برای جابه‌جایی پین بکشید
          </div>

          {/* Custom zoom controls — bottom-left */}
          <div style={{
            position: 'absolute', bottom: 24, left: 20, zIndex: 1000,
            display: 'flex', flexDirection: 'column', gap: 4,
          }}>
            {[{ label: '+', delta: 1 }, { label: '−', delta: -1 }].map(({ label, delta }) => (
              <button
                key={label}
                onClick={() => handleZoom(delta)}
                style={{
                  width: 36, height: 36, borderRadius: 8, border: '1px solid #DDD',
                  backgroundColor: '#FFF', color: '#222', fontSize: 18, fontWeight: 600,
                  cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
                  boxShadow: '0 1px 4px rgba(0,0,0,0.1)', fontFamily: 'inherit',
                  transition: 'background-color .12s',
                }}
                onMouseEnter={e => { e.currentTarget.style.backgroundColor = '#F7F7F7'; }}
                onMouseLeave={e => { e.currentTarget.style.backgroundColor = '#FFF'; }}
                aria-label={delta > 0 ? 'بزرگنمایی' : 'کوچکنمایی'}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Current coords (debug, can remove) */}
        <p style={{ fontSize: 13, color: '#B0B0B0', marginTop: 12, textAlign: 'center' }}>
          {center[0].toFixed(5)}, {center[1].toFixed(5)}
        </p>
      </main>

      {/* ── Footer ── */}
      <footer style={{ position: 'fixed', bottom: 0, left: 0, right: 0, backgroundColor: '#FFF' }}>
        <div style={{ display: 'flex', gap: 3, height: 4 }}>
          <div style={{ flex: 1, backgroundColor: '#222' }} />
          <div style={{ flex: 1, backgroundColor: '#DDD' }} />
          <div style={{ flex: 1, backgroundColor: '#DDD' }} />
        </div>
        <div style={{ padding: '20px 40px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <button
            onClick={() => navigate(`/become-a-host/${id}/privacy-type`)}
            style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 15, fontWeight: 600, color: '#222', textDecoration: 'underline', fontFamily: 'inherit', padding: 0 }}
          >
            بازگشت
          </button>
          <button
            onClick={() => {
              sessionStorage.setItem('bh_location', JSON.stringify(center));
              navigate(`/become-a-host/${id}/floor-plan`);
            }}
            style={{ backgroundColor: '#222', color: '#FFF', border: 'none', borderRadius: 12, padding: '14px 32px', fontSize: 16, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit', transition: 'background-color .15s' }}
            onMouseEnter={e => { e.currentTarget.style.backgroundColor = '#333'; }}
            onMouseLeave={e => { e.currentTarget.style.backgroundColor = '#222'; }}
          >
            بعدی
          </button>
        </div>
      </footer>

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Vazirmatn:wght@400;500;600;700;800&display=swap');

        .lp-pill-btn {
          border: 1px solid #222;
          border-radius: 9999px;
          padding: 10px 20px;
          background: transparent;
          color: #222;
          font-size: 14px;
          font-weight: 600;
          cursor: pointer;
          font-family: inherit;
          transition: background-color .15s;
        }
        .lp-pill-btn:hover { background-color: #F7F7F7; }

        /* Fix Leaflet default icon paths broken by bundlers */
        .leaflet-default-icon-path { background-image: none; }

        /* Hide default leaflet attribution branding */
        .leaflet-control-attribution {
          font-size: 10px;
          opacity: 0.6;
        }
      `}</style>
    </div>
  );
}
