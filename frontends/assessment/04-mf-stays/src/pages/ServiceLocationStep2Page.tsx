import { useSaveAndExit, WizardFooterBar } from '../components/becomeHost';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { MapContainer, TileLayer, useMap, useMapEvents } from 'react-leaflet';
import { WizardBrandLink } from '../components/becomeHost/WizardBrandLink';
import { ClickToScrollZoom } from '../components/becomeHost/ClickToScrollZoom';
import {
  Check,
  ChevronLeft,
  ClipboardList,
  Expand,
  Home,
  Image as ImageIcon,
  List,
  Loader2,
  LogOut,
  MapPin,
  Search,
  User,
  X,
} from 'lucide-react';
import 'leaflet/dist/leaflet.css';
import iranRegions from '../data/iran-cities.json';
import { readFlowLocation } from '../components/becomeHost/wizardLocation';

type ServiceMode = 'travelToGuests' | 'guestsComeToYou';
type CityHit = { city: string; province: string };
type Region = { province: string; cities: string[] };

type ServiceAreaData = {
  locationLabel: string;
  city: string;
  province: string;
  coords: [number, number];
  driveTimeMinutes: number;
};

type MeetingPlaceData = {
  addressLabel: string;
  city: string;
  province: string;
  coords: [number, number];
};

type SavedLocationData = {
  travelToGuests?: ServiceAreaData;
  guestsComeToYou?: MeetingPlaceData;
};

const REGIONS = iranRegions as Region[];
const ALL_CITIES: CityHit[] = REGIONS.flatMap(region =>
  region.cities.map(city => ({ city, province: region.province })),
);

const SUGGESTED_CITIES: CityHit[] = [
  { city: 'تهران', province: 'تهران' },
  { city: 'اصفهان', province: 'اصفهان' },
  { city: 'شیراز', province: 'فارس' },
  { city: 'مشهد', province: 'خراسان رضوی' },
  { city: 'تبریز', province: 'آذربایجان شرقی' },
  { city: 'کرج', province: 'البرز' },
  { city: 'رشت', province: 'گیلان' },
  { city: 'یزد', province: 'یزد' },
];

const CITY_COORDS: Record<string, [number, number]> = {
  تهران: [35.6892, 51.389],
  مشهد: [36.2972, 59.6067],
  اصفهان: [32.6546, 51.668],
  شیراز: [29.5918, 52.5837],
  تبریز: [38.08, 46.2919],
  کرج: [35.84, 50.9391],
  اهواز: [31.3183, 48.6706],
  قم: [34.6399, 50.8756],
  کرمانشاه: [34.3142, 47.065],
  ارومیه: [37.5527, 45.076],
  رشت: [37.2809, 49.5831],
  زاهدان: [29.4963, 60.8629],
  همدان: [34.799, 48.5146],
  یزد: [31.8974, 54.3569],
  بندرعباس: [27.1865, 56.2808],
  اردبیل: [38.2498, 48.2933],
  ساری: [36.5633, 53.0601],
  سنندج: [35.3219, 46.9862],
  'خرم‌آباد': [33.4878, 48.3558],
  بوشهر: [28.9234, 50.8203],
  قزوین: [36.2688, 50.0041],
  زنجان: [36.6736, 48.4787],
  سمنان: [35.5729, 53.3973],
};

const SIDEBAR_STEPS = [
  { id: 'about', icon: User, active: false },
  { id: 'location', icon: MapPin, active: true },
  { id: 'photos', icon: ImageIcon, active: false },
  { id: 'details', icon: List, active: false },
  { id: 'review', icon: ClipboardList, active: false },
] as const;

const SERVICE_MODE_CARDS: {
  id: ServiceMode;
  title: string;
  description: string;
}[] = [
  {
    id: 'travelToGuests',
    title: 'شما نزد مهمانان می‌روید',
    description: 'محدوده خدمات‌رسانی خود را تعیین کنید.',
  },
  {
    id: 'guestsComeToYou',
    title: 'مهمانان نزد شما می‌آیند',
    description: 'یک محل ملاقات اضافه کنید.',
  },
];

/** Geographic center of Iran — neutral map fallback (not city-specific). */
const IRAN_MAP_CENTER: [number, number] = [32.4279, 53.688];

function getCityCoords(city: string, label: string): [number, number] {
  if (city && CITY_COORDS[city]) return CITY_COORDS[city];
  for (const [name, coords] of Object.entries(CITY_COORDS)) {
    if (label.includes(name)) return coords;
  }
  return IRAN_MAP_CENTER;
}

function getAvatarLetter(): string {
  try {
    const raw = sessionStorage.getItem('svc_host_name');
    if (raw?.trim()) return raw.trim().charAt(0);
  } catch {
    /* ignore */
  }
  return 'س';
}

function MapDragHandler({ onCenterChange }: { onCenterChange: (lat: number, lng: number) => void }) {
  useMapEvents({
    dragend: e => {
      const c = e.target.getCenter();
      onCenterChange(c.lat, c.lng);
    },
  });
  return null;
}

function DisableZoomControl() {
  const map = useMap();
  useEffect(() => {
    map.zoomControl?.remove();
  }, [map]);
  return null;
}

function MapRecenter({ center, zoom }: { center: [number, number]; zoom: number }) {
  const map = useMap();
  useEffect(() => {
    map.setView(center, zoom);
  }, [center, zoom, map]);
  return null;
}

function CitySearchInput({
  value,
  onChange,
  onSelect,
  placeholder,
  inputId,
}: {
  value: string;
  onChange: (value: string) => void;
  onSelect: (hit: CityHit) => void;
  placeholder: string;
  inputId: string;
}) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  const results = useMemo(() => {
    const q = value.trim();
    if (!q) return SUGGESTED_CITIES;
    return ALL_CITIES.filter(hit => hit.city.includes(q) || hit.province.includes(q)).slice(0, 40);
  }, [value]);

  useEffect(() => {
    function onDocClick(e: MouseEvent) {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  return (
    <div ref={wrapRef} className="svc-ls2-search-wrap">
      <div className={`svc-ls2-search${open ? ' svc-ls2-search--open' : ''}`}>
        <Search size={20} color="#717171" strokeWidth={2} aria-hidden />
        <input
          id={inputId}
          type="text"
          value={value}
          onChange={e => {
            onChange(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          placeholder={placeholder}
          className="svc-ls2-search-input"
          aria-label={placeholder}
          autoComplete="off"
        />
      </div>

      {open ? (
        <div className="svc-ls2-dropdown" role="listbox">
          {!value.trim() ? <p className="svc-ls2-dropdown-label">پیشنهادها</p> : null}
          {results.length === 0 ? (
            <p className="svc-ls2-dropdown-empty">نتیجه‌ای یافت نشد</p>
          ) : (
            results.map(hit => (
              <button
                key={`${hit.province}-${hit.city}`}
                type="button"
                className="svc-ls2-dropdown-row"
                onClick={() => {
                  onSelect(hit);
                  setOpen(false);
                }}
              >
                <span className="svc-ls2-dropdown-icon">
                  <MapPin size={16} color="#222222" strokeWidth={2} />
                </span>
                <span className="svc-ls2-dropdown-text">
                  <strong>{hit.city}</strong>
                  <span>{hit.province}</span>
                </span>
              </button>
            ))
          )}
        </div>
      ) : null}
    </div>
  );
}

function CenterPin({ size = 40 }: { size?: number }) {
  const iconSize = Math.round(size * 0.5);
  return (
    <div className="svc-ls2-pin" style={{ width: size, height: size }}>
      <Home size={iconSize} color="#FFFFFF" strokeWidth={2} />
    </div>
  );
}

function PinDropMap({
  center,
  zoom,
  onCenterChange,
  height = 300,
}: {
  center: [number, number];
  zoom: number;
  onCenterChange: (coords: [number, number]) => void;
  height?: number;
}) {
  const mapRef = useRef<L.Map | null>(null);
  const [wheelZoomActive, setWheelZoomActive] = useState(false);

  const handleZoom = useCallback((delta: number) => {
    mapRef.current?.setZoom((mapRef.current.getZoom() || zoom) + delta);
  }, [zoom]);

  return (
    <div className={`svc-ls2-map${wheelZoomActive ? ' is-wheel-active' : ''}`} style={{ height }}>
      <MapContainer
        center={center}
        zoom={zoom}
        style={{ width: '100%', height: '100%' }}
        zoomControl={false}
        scrollWheelZoom={false}
        ref={mapRef as React.Ref<L.Map>}
      >
        <TileLayer
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        />
        <DisableZoomControl />
        <ClickToScrollZoom onActiveChange={setWheelZoomActive} />
        <MapRecenter center={center} zoom={zoom} />
        <MapDragHandler onCenterChange={(lat, lng) => onCenterChange([lat, lng])} />
      </MapContainer>

      {!wheelZoomActive && (
        <div className="zw-map-zoom-hint" aria-hidden="true">
          برای زوم کلیک کنید
        </div>
      )}

      <div className="svc-ls2-map-pin-overlay">
        <CenterPin size={40} />
      </div>

      <div className="svc-ls2-map-zoom zw-map-zoom-controls">
        {[{ label: '+', delta: 1 }, { label: '−', delta: -1 }].map(({ label, delta }) => (
          <button
            key={label}
            type="button"
            onClick={() => handleZoom(delta)}
            className="svc-ls2-map-zoom-btn"
            aria-label={delta > 0 ? 'بزرگنمایی' : 'کوچکنمایی'}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}

function ServiceAreaModal({
  initial,
  onClose,
  onSave,
}: {
  initial?: ServiceAreaData;
  onClose: () => void;
  onSave: (data: ServiceAreaData) => void;
}) {
  const [query, setQuery] = useState(initial?.locationLabel ?? '');
  const [selectedHit, setSelectedHit] = useState<CityHit | null>(
    initial ? { city: initial.city, province: initial.province } : null,
  );
  const [coords, setCoords] = useState<[number, number] | null>(initial?.coords ?? null);
  const [driveTime, setDriveTime] = useState(initial?.driveTimeMinutes ?? 30);
  const [mapLoading, setMapLoading] = useState(false);
  const [mapReady, setMapReady] = useState(Boolean(initial?.coords));
  const [showBadge, setShowBadge] = useState(false);
  const selectionToken = useRef(0);
  const skipInitialLoad = useRef(Boolean(initial));

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  useEffect(() => {
    if (!selectedHit) return;
    if (skipInitialLoad.current) {
      skipInitialLoad.current = false;
      return;
    }

    const token = ++selectionToken.current;
    setMapLoading(true);
    setMapReady(false);
    setShowBadge(true);

    const timer = window.setTimeout(() => {
      if (selectionToken.current !== token) return;
      setMapLoading(false);
      setMapReady(true);
    }, 1400);

    const badgeTimer = window.setTimeout(() => {
      if (selectionToken.current !== token) return;
      setShowBadge(false);
    }, 3200);

    return () => {
      window.clearTimeout(timer);
      window.clearTimeout(badgeTimer);
    };
  }, [selectedHit?.city, selectedHit?.province]);

  function handleSelect(hit: CityHit) {
    const label = `${hit.city}، ${hit.province}`;
    const nextCoords = getCityCoords(hit.city, label);
    setQuery(label);
    setSelectedHit(hit);
    setCoords(nextCoords);
  }

  const canSave = Boolean(selectedHit && coords && mapReady);

  return (
    <div className="svc-ls2-overlay" role="presentation" onClick={onClose}>
      <div
        className="svc-ls2-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="svc-ls2-area-title"
        onClick={e => e.stopPropagation()}
      >
        <button type="button" className="svc-ls2-modal-close" onClick={onClose} aria-label="بستن">
          <X size={20} color="#717171" strokeWidth={2} />
        </button>

        <h2 id="svc-ls2-area-title" className="svc-ls2-modal-title">
          محدوده خدمات‌رسانی خود را تعیین کنید
        </h2>
        <p className="svc-ls2-modal-subtitle">
          آدرس کسب‌وکار یا نقطه شروع خود را وارد کنید،
          <br />
          سپس حداکثر زمان رانندگی را تنظیم کنید.
        </p>

        <CitySearchInput
          inputId="svc-area-search"
          value={query}
          onChange={setQuery}
          onSelect={handleSelect}
          placeholder="نقطه شروع خود را وارد کنید"
        />

        {selectedHit && coords ? (
          <>
            <div className="svc-ls2-area-map-wrap">
              <PinDropMap center={coords} zoom={11} onCenterChange={setCoords} height={320} />
              <button type="button" className="svc-ls2-map-expand" aria-label="تمام‌صفحه">
                <Expand size={18} color="#222222" strokeWidth={2} />
              </button>
              {showBadge ? (
                <div className="svc-ls2-map-badge">
                  <Loader2 size={16} color="#222222" strokeWidth={2.5} className="svc-ls2-spinner" />
                  <span>تقریباً تمام شد</span>
                </div>
              ) : null}
            </div>

            <div className="svc-ls2-slider-block">
              <label htmlFor="svc-drive-time" className="svc-ls2-slider-label">
                حداکثر زمان رانندگی
              </label>
              <p className="svc-ls2-slider-value">{driveTime} دقیقه</p>
              <input
                id="svc-drive-time"
                type="range"
                min={15}
                max={120}
                step={5}
                value={driveTime}
                onChange={e => setDriveTime(Number(e.target.value))}
                className="svc-ls2-slider"
                style={{ ['--pct' as string]: `${((driveTime - 15) / (120 - 15)) * 100}%` }}
              />
            </div>
          </>
        ) : null}

        <button
          type="button"
          disabled={!canSave || mapLoading}
          onClick={() => {
            if (!selectedHit || !coords) return;
            onSave({
              locationLabel: `${selectedHit.city}، ${selectedHit.province}`,
              city: selectedHit.city,
              province: selectedHit.province,
              coords,
              driveTimeMinutes: driveTime,
            });
          }}
          className={`svc-ls2-modal-save${canSave && !mapLoading ? ' svc-ls2-modal-save--active' : ''}`}
        >
          ذخیره
        </button>
      </div>
    </div>
  );
}

function MeetingPlaceModal({
  initial,
  onClose,
  onSave,
}: {
  initial?: MeetingPlaceData;
  onClose: () => void;
  onSave: (data: MeetingPlaceData) => void;
}) {
  const [query, setQuery] = useState(initial?.addressLabel ?? '');
  const [selectedHit, setSelectedHit] = useState<CityHit | null>(
    initial ? { city: initial.city, province: initial.province } : null,
  );
  const [coords, setCoords] = useState<[number, number] | null>(initial?.coords ?? null);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  function handleSelect(hit: CityHit) {
    const label = `${hit.city}، ${hit.province}`;
    setQuery(label);
    setSelectedHit(hit);
    setCoords(getCityCoords(hit.city, label));
  }

  const canSave = Boolean(selectedHit && coords);

  return (
    <div className="svc-ls2-overlay" role="presentation" onClick={onClose}>
      <div
        className="svc-ls2-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="svc-ls2-meet-title"
        onClick={e => e.stopPropagation()}
      >
        <button type="button" className="svc-ls2-modal-close" onClick={onClose} aria-label="بستن">
          <X size={20} color="#717171" strokeWidth={2} />
        </button>

        <h2 id="svc-ls2-meet-title" className="svc-ls2-modal-title">
          مهمانان کجا باید شما را ملاقات کنند؟
        </h2>
        <p className="svc-ls2-modal-subtitle">مهمانان این آدرس را در آگهی شما خواهند دید.</p>

        <CitySearchInput
          inputId="svc-meet-search"
          value={query}
          onChange={setQuery}
          onSelect={handleSelect}
          placeholder="وارد کردن آدرس"
        />

        {selectedHit && coords ? (
          <div className="svc-ls2-meet-map-wrap">
            <PinDropMap center={coords} zoom={15} onCenterChange={setCoords} height={300} />
          </div>
        ) : null}

        <button
          type="button"
          disabled={!canSave}
          onClick={() => {
            if (!selectedHit || !coords) return;
            onSave({
              addressLabel: `${selectedHit.city}، ${selectedHit.province}`,
              city: selectedHit.city,
              province: selectedHit.province,
              coords,
            });
          }}
          className={`svc-ls2-modal-save${canSave ? ' svc-ls2-modal-save--active' : ''}`}
        >
          ذخیره
        </button>
      </div>
    </div>
  );
}

export function ServiceLocationStep2Page() {
  const { id } = useParams();
  const saveAndExit = useSaveAndExit({ flow: 'service', step: 'location-step2' });
  const navigate = useNavigate();
  const [avatarLetter] = useState(() => getAvatarLetter());
  const [saved, setSaved] = useState<SavedLocationData>(() => {
    try {
      const raw = sessionStorage.getItem('svc_location_step2');
      if (raw) return JSON.parse(raw) as SavedLocationData;
    } catch {
      /* ignore */
    }
    return {};
  });
  const [openModal, setOpenModal] = useState<ServiceMode | null>(null);
  const flowLocation = useMemo(() => readFlowLocation('service'), []);

  const travelModalInitial = useMemo((): ServiceAreaData | undefined => {
    if (saved.travelToGuests) return saved.travelToGuests;
    if (!flowLocation.city) return undefined;
    const label = flowLocation.province
      ? `${flowLocation.city}، ${flowLocation.province}`
      : flowLocation.city;
    return {
      locationLabel: label,
      city: flowLocation.city,
      province: flowLocation.province,
      coords: getCityCoords(flowLocation.city, label),
      driveTimeMinutes: 30,
    };
  }, [saved.travelToGuests, flowLocation]);

  const meetingModalInitial = useMemo((): MeetingPlaceData | undefined => {
    if (saved.guestsComeToYou) return saved.guestsComeToYou;
    if (!flowLocation.city) return undefined;
    const label = flowLocation.province
      ? `${flowLocation.city}، ${flowLocation.province}`
      : flowLocation.city;
    return {
      addressLabel: label,
      city: flowLocation.city,
      province: flowLocation.province,
      coords: getCityCoords(flowLocation.city, label),
    };
  }, [saved.guestsComeToYou, flowLocation]);

  const canProceed = Boolean(saved.travelToGuests || saved.guestsComeToYou);

  function openCardModal(mode: ServiceMode) {
    setOpenModal(mode);
  }

  function handleSaveTravel(data: ServiceAreaData) {
    setSaved(prev => ({ ...prev, travelToGuests: data }));
    setOpenModal(null);
  }

  function handleSaveMeeting(data: MeetingPlaceData) {
    setSaved(prev => ({ ...prev, guestsComeToYou: data }));
    setOpenModal(null);
  }

  function handleNext() {
    if (!canProceed) return;
    sessionStorage.setItem('svc_location_step2', JSON.stringify(saved));
    navigate(`/services/become-a-host/${id}/offerings-intro`);
  }

  function getCardSummary(mode: ServiceMode): string | null {
    if (mode === 'travelToGuests' && saved.travelToGuests) {
      return `${saved.travelToGuests.locationLabel} · ${saved.travelToGuests.driveTimeMinutes} دقیقه`;
    }
    if (mode === 'guestsComeToYou' && saved.guestsComeToYou) {
      return saved.guestsComeToYou.addressLabel;
    }
    return null;
  }

  return (
    <div dir="rtl" className="svc-ls2-root" style={{ fontFamily: "'Vazirmatn', Tahoma, sans-serif" }}>
      <aside className="svc-ls2-sidebar" aria-label="مراحل">
        <WizardBrandLink />

        <div className="svc-ls2-sidebar-avatar" aria-hidden>
          {avatarLetter}
        </div>

        <nav className="svc-ls2-steps">
          {SIDEBAR_STEPS.map(step => {
            const Icon = step.icon;
            return (
              <button
                key={step.id}
                type="button"
                className={`svc-ls2-step${step.active ? ' svc-ls2-step--active' : ''}`}
                aria-current={step.active ? 'step' : undefined}
              >
                <Icon size={20} strokeWidth={1.8} />
              </button>
            );
          })}
        </nav>

        <button
          type="button"
          className="svc-ls2-exit"
          onClick={() => navigate('/host/become')}
          aria-label="خروج"
        >
          <LogOut size={24} color="#FFFFFF" strokeWidth={1.8} />
        </button>
      </aside>

      <div className="svc-ls2-main">
        <header className="svc-ls2-topbar">
          <div className="svc-ls2-topbar-right">
            <button
              type="button"
              className="svc-ls2-back"
              onClick={() => navigate(`/services/become-a-host/${id}/business-type`)}
              aria-label="بازگشت"
            >
              <ChevronLeft size={20} color="#222222" strokeWidth={2} style={{ transform: 'scaleX(-1)' }} />
            </button>
            <div className="svc-ls2-step-meta">
              <span className="svc-ls2-step-title">مکان</span>
              <span className="svc-ls2-step-count">مرحله ۲ از ۶</span>
            </div>
          </div>
          <button type="button" className="svc-ls2-save-exit" onClick={saveAndExit}>
            ذخیره و خروج
          </button>
        </header>

        <main className="svc-ls2-content">
          <h1 className="svc-ls2-heading">
            کجا سرویس خود را
            <br />
            ارائه می‌دهید؟
          </h1>
          <p className="svc-ls2-subtitle">یکی یا هر دو را انتخاب کنید.</p>

          <div className="svc-ls2-cards">
            {SERVICE_MODE_CARDS.map(card => {
              const summary = getCardSummary(card.id);
              const completed = Boolean(summary);
              return (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => openCardModal(card.id)}
                  className={`svc-ls2-card${completed ? ' svc-ls2-card--selected' : ''}`}
                  aria-pressed={completed}
                >
                  <span className="svc-ls2-card-head">
                    <span className="svc-ls2-card-title">{card.title}</span>
                    {completed ? (
                      <span className="svc-ls2-card-check" aria-hidden>
                        <Check size={18} color="#222222" strokeWidth={2.5} />
                      </span>
                    ) : null}
                  </span>
                  {summary ? <span className="svc-ls2-card-summary">{summary}</span> : null}
                  <span className="svc-ls2-card-desc">{card.description}</span>
                </button>
              );
            })}
          </div>
        </main>

        <WizardFooterBar onNext={handleNext} nextDisabled={!canProceed} />
      </div>

      {openModal === 'travelToGuests' ? (
        <ServiceAreaModal
          initial={travelModalInitial}
          onClose={() => setOpenModal(null)}
          onSave={handleSaveTravel}
        />
      ) : null}

      {openModal === 'guestsComeToYou' ? (
        <MeetingPlaceModal
          initial={meetingModalInitial}
          onClose={() => setOpenModal(null)}
          onSave={handleSaveMeeting}
        />
      ) : null}

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Vazirmatn:wght@400;500;600;700;800&display=swap');

        .svc-ls2-root { display: flex; min-height: 100vh; background: #FFFFFF; }
        .svc-ls2-sidebar {
          width: 90px; flex-shrink: 0; min-height: 100vh; background: #111111;
          display: flex; flex-direction: column; align-items: center; padding: 24px 0; gap: 24px;
        }
        .svc-ls2-logo { display: flex; align-items: center; justify-content: center; }
        .svc-ls2-sidebar-avatar {
          width: 40px; height: 40px; border-radius: 9999px; background: #DCF5E3; color: #00A86B;
          font-size: 18px; font-weight: 700; display: inline-flex; align-items: center; justify-content: center;
        }
        .svc-ls2-steps { display: flex; flex-direction: column; align-items: center; gap: 16px; }
        .svc-ls2-step {
          width: 48px; height: 48px; border-radius: 9999px; border: none; background: transparent;
          color: #717171; display: inline-flex; align-items: center; justify-content: center; padding: 0;
        }
        .svc-ls2-step--active { background: #2A2A2A; color: #FFFFFF; }
        .svc-ls2-exit {
          margin-top: auto; border: none; background: transparent; cursor: pointer; padding: 8px;
          display: inline-flex; align-items: center; justify-content: center;
        }
        .svc-ls2-main { flex: 1; min-width: 0; display: flex; flex-direction: column; }
        .svc-ls2-topbar {
          padding: 24px 40px; display: flex; justify-content: space-between; align-items: center; flex-shrink: 0;
        }
        .svc-ls2-topbar-right { display: flex; align-items: center; gap: 12px; }
        .svc-ls2-back {
          width: 40px; height: 40px; border-radius: 9999px; border: 1px solid #DDDDDD; background: #FFFFFF;
          display: inline-flex; align-items: center; justify-content: center; cursor: pointer; padding: 0;
        }
        .svc-ls2-back:hover { border-color: #222222; background: #F7F7F7; }
        .svc-ls2-step-meta { display: flex; align-items: center; gap: 8px; }
        .svc-ls2-step-title { font-size: 16px; font-weight: 700; color: #222222; }
        .svc-ls2-step-count { font-size: 15px; color: #717171; }
        .svc-ls2-save-exit {
          background: #F7F7F7; border: none; border-radius: 9999px; padding: 10px 20px;
          font-weight: 600; color: #222222; font-size: 14px; cursor: pointer; font-family: inherit;
        }
        .svc-ls2-save-exit:hover { background: #EBEBEB; }

        .svc-ls2-content {
          width: 100%; max-width: 700px; margin: 0 auto; padding: 60px 40px 140px;
          text-align: center; box-sizing: border-box;
        }
        .svc-ls2-heading {
          font-size: 34px; font-weight: 800; color: #222222; line-height: 1.3; margin: 0 0 12px;
        }
        .svc-ls2-subtitle {
          font-size: 16px; color: #717171; margin: 0 0 40px;
        }
        .svc-ls2-cards {
          display: flex; flex-direction: column; gap: 16px; text-align: right;
        }
        .svc-ls2-card {
          border: 1px solid #DDDDDD; border-radius: 12px; padding: 24px 28px; cursor: pointer;
          background: #FFFFFF; text-align: right; font-family: inherit; width: 100%;
          transition: border-color .15s, background-color .15s;
        }
        .svc-ls2-card:hover { border-color: #717171; }
        .svc-ls2-card--selected {
          border-width: 2px; border-color: #222222; background: #F7F7F7;
        }
        .svc-ls2-card-head {
          display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 4px;
        }
        .svc-ls2-card-title {
          font-size: 18px; font-weight: 700; color: #222222;
        }
        .svc-ls2-card-check {
          width: 28px; height: 28px; border-radius: 9999px; background: #FFFFFF;
          border: 1px solid #DDDDDD; display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0;
        }
        .svc-ls2-card-summary {
          display: block; font-size: 14px; color: #222222; font-weight: 600; margin-bottom: 4px;
        }
        .svc-ls2-card-desc {
          display: block; font-size: 15px; color: #717171; line-height: 1.5;
        }
        .svc-ls2-overlay {
          position: fixed; inset: 0; background: rgba(0,0,0,0.4); z-index: 1000;
          display: flex; align-items: center; justify-content: center; padding: 24px;
        }
        .svc-ls2-modal {
          position: relative; width: 100%; max-width: 700px; max-height: min(92vh, 900px);
          overflow-y: auto; background: #FFFFFF; border-radius: 24px; padding: 40px;
          box-shadow: 0 24px 64px rgba(0,0,0,0.18); box-sizing: border-box; text-align: center;
        }
        .svc-ls2-modal-close {
          position: absolute; top: 24px; left: 24px; border: none; background: transparent;
          cursor: pointer; padding: 4px; display: inline-flex; align-items: center; justify-content: center;
        }
        .svc-ls2-modal-close:hover { opacity: 0.75; }
        .svc-ls2-modal-title {
          font-size: 26px; font-weight: 700; color: #222222; margin: 0 0 12px; line-height: 1.3;
        }
        .svc-ls2-modal-subtitle {
          font-size: 15px; color: #717171; line-height: 1.6; margin: 0 0 28px;
        }
        .svc-ls2-search-wrap { position: relative; text-align: right; margin-bottom: 8px; }
        .svc-ls2-search {
          display: flex; align-items: center; gap: 12px; height: 56px;
          border: 1px solid #DDDDDD; border-radius: 9999px; padding: 0 20px; background: #FFFFFF;
          transition: border-color .15s;
        }
        .svc-ls2-search--open, .svc-ls2-search:focus-within { border-color: #222222; }
        .svc-ls2-search-input {
          flex: 1; border: none; outline: none; background: transparent; font-size: 16px;
          color: #222222; font-family: inherit; text-align: right;
        }
        .svc-ls2-search-input::placeholder { color: #717171; }
        .svc-ls2-dropdown {
          position: absolute; top: calc(100% + 8px); left: 0; right: 0; z-index: 10;
          background: #FFFFFF; border: 1px solid #DDDDDD; border-radius: 16px;
          box-shadow: 0 12px 32px rgba(0,0,0,0.12); max-height: 260px; overflow-y: auto; padding: 8px;
        }
        .svc-ls2-dropdown-label {
          margin: 4px 12px 8px; font-size: 13px; color: #717171; text-align: right;
        }
        .svc-ls2-dropdown-empty {
          margin: 16px; text-align: center; color: #717171; font-size: 14px;
        }
        .svc-ls2-dropdown-row {
          width: 100%; border: none; background: transparent; border-radius: 10px; padding: 10px 12px;
          display: flex; align-items: center; gap: 10px; cursor: pointer; font-family: inherit; text-align: right;
        }
        .svc-ls2-dropdown-row:hover { background: #F7F7F7; }
        .svc-ls2-dropdown-icon {
          width: 34px; height: 34px; border-radius: 8px; background: #F7F7F7;
          display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0;
        }
        .svc-ls2-dropdown-text { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
        .svc-ls2-dropdown-text strong { font-size: 15px; color: #222222; font-weight: 700; }
        .svc-ls2-dropdown-text span { font-size: 13px; color: #717171; }

        .svc-ls2-area-map-wrap, .svc-ls2-meet-map-wrap {
          position: relative; margin-top: 20px; border-radius: 16px; overflow: visible;
        }
        .svc-ls2-map {
          position: relative; border-radius: 16px; overflow: visible;
          isolation: isolate; transform: translateZ(0);
        }
        .svc-ls2-map .leaflet-container { border-radius: 16px; }
        .svc-ls2-map .leaflet-tile { width: 257px !important; height: 257px !important; }
        .svc-ls2-map .zw-map-zoom-hint {
          position: absolute; left: 50%; bottom: 16px; transform: translateX(-50%);
          z-index: 1100; pointer-events: none; padding: 6px 12px; border-radius: 999px;
          background: rgba(34,34,34,0.88); color: #fff; font-size: 12px; white-space: nowrap;
        }
        .svc-ls2-map.is-wheel-active .zw-map-zoom-hint { display: none; }
        .svc-ls2-map-pin-overlay {
          position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%);
          z-index: 500; pointer-events: none;
        }
        .svc-ls2-pin {
          border-radius: 9999px; background: #222222; display: inline-flex; align-items: center;
          justify-content: center; box-shadow: 0 4px 12px rgba(0,0,0,0.28);
        }
        .svc-ls2-map-expand {
          position: absolute; top: 12px; left: 12px; z-index: 600; width: 36px; height: 36px;
          border: none; border-radius: 10px; background: #FFFFFF; cursor: pointer;
          display: inline-flex; align-items: center; justify-content: center;
          box-shadow: 0 2px 8px rgba(0,0,0,0.12);
        }
        .svc-ls2-map-badge {
          position: absolute; bottom: 16px; left: 50%; transform: translateX(-50%); z-index: 600;
          background: #FFFFFF; border-radius: 9999px; padding: 10px 20px;
          box-shadow: 0 4px 16px rgba(0,0,0,0.12); display: inline-flex; align-items: center; gap: 8px;
          font-size: 14px; font-weight: 600; color: #222222; white-space: nowrap;
        }
        .svc-ls2-spinner { animation: svc-ls2-spin 1s linear infinite; }
        @keyframes svc-ls2-spin { to { transform: rotate(360deg); } }
        .svc-ls2-map-zoom {
          position: absolute; bottom: 16px; left: 16px; z-index: 600; display: flex; flex-direction: column; gap: 4px;
        }
        .svc-ls2-map-zoom-btn {
          width: 36px; height: 36px; border-radius: 8px; border: 1px solid #DDDDDD; background: #FFFFFF;
          color: #222222; font-size: 18px; font-weight: 600; cursor: pointer; font-family: inherit;
          box-shadow: 0 1px 4px rgba(0,0,0,0.1);
        }
        .svc-ls2-map-zoom-btn:hover { background: #F7F7F7; }

        .svc-ls2-slider-block { margin-top: 24px; text-align: right; }
        .svc-ls2-slider-label {
          display: block; font-size: 16px; font-weight: 700; color: #222222; margin-bottom: 4px;
        }
        .svc-ls2-slider-value {
          font-size: 15px; color: #717171; margin: 0 0 12px;
        }
        .svc-ls2-slider {
          width: 100%; height: 4px; appearance: none; background: linear-gradient(to left, #222222 var(--pct), #DDDDDD var(--pct));
          border-radius: 9999px; outline: none; cursor: pointer;
        }
        .svc-ls2-slider::-webkit-slider-thumb {
          appearance: none; width: 20px; height: 20px; border-radius: 9999px; background: #FFFFFF;
          border: 1px solid #DDDDDD; box-shadow: 0 1px 4px rgba(0,0,0,0.12);
        }
        .svc-ls2-slider::-moz-range-thumb {
          width: 20px; height: 20px; border-radius: 9999px; background: #FFFFFF; border: 1px solid #DDDDDD;
        }

        .svc-ls2-modal-save {
          width: 100%; margin-top: 28px; border: none; border-radius: 12px; padding: 16px;
          font-size: 16px; font-weight: 600; font-family: inherit; background: #EBEBEB; color: #B0B0B0;
          cursor: not-allowed;
        }
        .svc-ls2-modal-save--active {
          background: #222222; color: #FFFFFF; cursor: pointer;
        }
        .svc-ls2-modal-save--active:hover { background: #333333; }

        .leaflet-default-icon-path { background-image: none; }
        .leaflet-control-attribution { font-size: 10px; opacity: 0.6; }

        @media (max-width: 700px) {
          .svc-ls2-content { padding-left: 20px; padding-right: 20px; }
          .svc-ls2-heading { font-size: 28px; }
          .svc-ls2-modal { padding: 28px 20px; }
        }
      `}</style>
    </div>
  );
}
