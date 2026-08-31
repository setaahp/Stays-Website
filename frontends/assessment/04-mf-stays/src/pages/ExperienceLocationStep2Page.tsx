import { useSaveAndExit, WizardFooterBar } from '../components/becomeHost';
import { lazy, Suspense, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  BookOpen,
  Camera,
  ChevronLeft,
  ClipboardList,
  Image as ImageIcon,
  LogOut,
  MapPin,
  Search,
  Ticket,
  User,
} from 'lucide-react';
import iranRegions from '../data/iran-cities.json';
import { resolveWizardProvinceCity } from '../components/becomeHost/wizardLocation';

const PinDropMap = lazy(() =>
  import('../components/becomeHost/PinDropMap').then(m => ({ default: m.PinDropMap })),
);

type Screen = 'confirm' | 'meeting' | 'map';
type Region = { province: string; cities: string[] };
type CityHit = { city: string; province: string };

type BusinessTypeData = {
  province?: string;
  city?: string;
  streetAddress?: string;
  unit?: string;
  postalCode?: string;
};

type ConfirmAddress = {
  country: string;
  streetAddress: string;
  unit: string;
  postalCode: string;
  province: string;
  city: string;
  locationName: string;
};

const REGIONS = iranRegions as Region[];
const PROVINCES = [...new Set(REGIONS.map(r => r.province))];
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
  { id: 'description', icon: BookOpen, active: false },
  { id: 'cover', icon: Camera, active: false },
  { id: 'details', icon: ClipboardList, active: false },
  { id: 'pricing', icon: Ticket, active: false },
] as const;

function toLatinDigits(value: string): string {
  return value.replace(/[۰-۹]/g, d => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)));
}

function digitsOnly(value: string): string {
  return toLatinDigits(value).replace(/\D/g, '');
}

function getAvatarLetter(): string {
  try {
    const raw = sessionStorage.getItem('exp_host_name') || sessionStorage.getItem('svc_host_name');
    if (raw?.trim()) return raw.trim().charAt(0);
  } catch {
    /* ignore */
  }
  return 'م';
}

function loadBusinessTypeData(): BusinessTypeData {
  try {
    const raw = sessionStorage.getItem('exp_business_type');
    if (raw) return JSON.parse(raw) as BusinessTypeData;
  } catch {
    /* ignore */
  }
  return {};
}

/** Geographic center of Iran — neutral map fallback (not city-specific). */
const IRAN_MAP_CENTER: [number, number] = [32.4279, 53.688];

function getCityCoords(city: string, label: string): [number, number] {
  if (city && CITY_COORDS[city]) return CITY_COORDS[city];
  for (const [name, coords] of Object.entries(CITY_COORDS)) {
    if (label.includes(name)) return coords;
  }
  return IRAN_MAP_CENTER;
}

export function ExperienceLocationStep2Page() {
  const { id } = useParams();
  const saveAndExit = useSaveAndExit({ flow: 'experience', step: 'location-step2' });
  const navigate = useNavigate();
  const [avatarLetter] = useState(() => getAvatarLetter());
  const [screen, setScreen] = useState<Screen>('confirm');

  const saved = loadBusinessTypeData();
  const resolved = resolveWizardProvinceCity({ flow: 'experience', saved });
  const defaultProvince = resolved.province;
  const defaultCity = resolved.city;

  const [country] = useState('ایران');
  const [streetAddress, setStreetAddress] = useState(saved.streetAddress || '');
  const [unit, setUnit] = useState(saved.unit || '');
  const [postalCode, setPostalCode] = useState(saved.postalCode || '');
  const [province, setProvince] = useState(defaultProvince);
  const [city, setCity] = useState(defaultCity);
  const [locationName, setLocationName] = useState('');

  const [searchQuery, setSearchQuery] = useState('');
  const [meetingHit, setMeetingHit] = useState<CityHit | null>(null);
  const [mapCoords, setMapCoords] = useState<[number, number]>(() =>
    getCityCoords(defaultCity, `${defaultCity}، ${defaultProvince}`),
  );

  const cities = useMemo(
    () => REGIONS.find(region => region.province === province)?.cities ?? [],
    [province],
  );

  const searchResults = useMemo(() => {
    const q = searchQuery.trim();
    if (!q) return SUGGESTED_CITIES;
    return ALL_CITIES.filter(hit => hit.city.includes(q) || hit.province.includes(q)).slice(0, 40);
  }, [searchQuery]);

  function handleProvinceChange(nextProvince: string) {
    setProvince(nextProvince);
    setCity('');
  }

  function handleBack() {
    if (screen === 'confirm') {
      navigate(`/experiences/become-a-host/${id}/business-type`);
      return;
    }
    if (screen === 'meeting') {
      setScreen('confirm');
      return;
    }
    setScreen('meeting');
  }

  function handleNext() {
    if (screen === 'confirm') {
      setScreen('meeting');
      return;
    }
    if (screen === 'map') {
      const { city: saveCity, province: saveProvince } = resolveWizardProvinceCity({
        flow: 'experience',
        saved: { city, province },
      });
      const confirmData: ConfirmAddress = {
        country,
        streetAddress: streetAddress.trim(),
        unit: unit.trim(),
        postalCode: digitsOnly(postalCode),
        province: saveProvince,
        city: saveCity,
        locationName: locationName.trim(),
      };
      sessionStorage.setItem(
        'exp_location_step2',
        JSON.stringify({
          confirmAddress: confirmData,
          meetingPlace: meetingHit
            ? {
                city: meetingHit.city,
                province: meetingHit.province,
                label: `${meetingHit.city}، ${meetingHit.province}`,
              }
            : null,
          coords: mapCoords,
        }),
      );
      navigate(`/experiences/become-a-host/${id}/agenda`);
    }
  }

  function handleSelectMeeting(hit: CityHit) {
    const label = `${hit.city}، ${hit.province}`;
    setMeetingHit(hit);
    setSearchQuery(label);
    setMapCoords(getCityCoords(hit.city, label));
    setScreen('map');
  }

  const showFooterNext = screen === 'confirm' || screen === 'map';

  return (
    <div dir="rtl" className="exp-ls2-root" style={{ fontFamily: "'Vazirmatn', Tahoma, sans-serif" }}>
      <aside className="exp-ls2-sidebar" aria-label="مراحل">
        <a href="/" className="exp-ls2-logo" aria-label="صفحه اصلی">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="28" height="28" aria-hidden="true">
            <path
              d="M16 1C9.925 1 5 5.925 5 12c0 3.516 1.613 6.664 4.15 8.78L16 31l6.85-10.22C25.387 18.664 27 15.516 27 12c0-6.075-4.925-11-11-11zm0 15.5a4.5 4.5 0 1 1 0-9 4.5 4.5 0 0 1 0 9z"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="1.8"
            />
          </svg>
        </a>
        <div className="exp-ls2-sidebar-avatar" aria-hidden>
          {avatarLetter}
        </div>
        <nav className="exp-ls2-steps">
          {SIDEBAR_STEPS.map(step => {
            const Icon = step.icon;
            return (
              <button
                key={step.id}
                type="button"
                className={`exp-ls2-step${step.active ? ' exp-ls2-step--active' : ''}`}
                aria-current={step.active ? 'step' : undefined}
                aria-label={step.id}
              >
                <Icon size={20} strokeWidth={1.8} />
              </button>
            );
          })}
        </nav>
        <button type="button" className="exp-ls2-exit" onClick={() => navigate('/host/become')} aria-label="خروج">
          <LogOut size={24} color="#FFFFFF" strokeWidth={1.8} />
        </button>
      </aside>

      <div className="exp-ls2-main">
        <header className="exp-ls2-topbar">
          <div className="exp-ls2-topbar-right">
            <button type="button" className="exp-ls2-back" onClick={handleBack} aria-label="بازگشت">
              <ChevronLeft size={20} color="#222222" strokeWidth={2} style={{ transform: 'scaleX(-1)' }} />
            </button>
            <div className="exp-ls2-step-meta">
              <span className="exp-ls2-step-title">مکان</span>
              <span className="exp-ls2-step-count">مرحله ۲ از ۷</span>
            </div>
          </div>
          <button type="button" className="exp-ls2-save-exit" onClick={saveAndExit}>
            ذخیره و خروج
          </button>
        </header>

        <main className={`exp-ls2-content${screen === 'map' ? ' exp-ls2-content--wide' : ''}`}>
          {screen === 'confirm' ? (
            <>
              <h1 className="exp-ls2-heading">تایید مکان</h1>
              <p className="exp-ls2-subtitle">
                مطمئن شوید این آدرس درست است.
                <br />
                پس از ثبت آگهی، امکان تغییر آن وجود ندارد.
              </p>

              <div className="exp-ls2-field-group">
                <div className="exp-ls2-group-field exp-ls2-group-field--divider">
                  <label className="exp-ls2-field-label">کشور / منطقه</label>
                  <select value={country} className="exp-ls2-select" aria-label="کشور / منطقه" disabled>
                    <option value="ایران">ایران</option>
                  </select>
                </div>
                <div className="exp-ls2-group-field exp-ls2-group-field--divider">
                  <label className="exp-ls2-field-label">آدرس (خیابان، کوچه، پلاک)</label>
                  <input
                    type="text"
                    value={streetAddress}
                    onChange={e => setStreetAddress(e.target.value)}
                    className="exp-ls2-input"
                    aria-label="آدرس"
                  />
                </div>
                <div className="exp-ls2-group-field exp-ls2-group-field--divider">
                  <label className="exp-ls2-field-label">واحد (اختیاری)</label>
                  <input
                    type="text"
                    value={unit}
                    onChange={e => setUnit(e.target.value)}
                    className="exp-ls2-input"
                    aria-label="واحد"
                  />
                </div>
                <div className="exp-ls2-group-field exp-ls2-group-field--divider">
                  <label className="exp-ls2-field-label">کد پستی</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={10}
                    value={postalCode}
                    onChange={e => setPostalCode(digitsOnly(e.target.value).slice(0, 10))}
                    className="exp-ls2-input"
                    aria-label="کد پستی"
                  />
                </div>
                <div className="exp-ls2-group-field exp-ls2-group-field--divider">
                  <label className="exp-ls2-field-label">استان</label>
                  <select
                    value={province}
                    onChange={e => handleProvinceChange(e.target.value)}
                    className="exp-ls2-select"
                    aria-label="استان"
                  >
                    <option value="">انتخاب استان</option>
                    {PROVINCES.map(item => (
                      <option key={item} value={item}>
                        {item}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="exp-ls2-group-field exp-ls2-group-field--divider">
                  <label className="exp-ls2-field-label">شهر</label>
                  <select
                    value={city}
                    onChange={e => setCity(e.target.value)}
                    className="exp-ls2-select"
                    aria-label="شهر"
                    disabled={!province}
                  >
                    <option value="">انتخاب شهر</option>
                    {cities.map(item => (
                      <option key={item} value={item}>
                        {item}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="exp-ls2-group-field">
                  <label className="exp-ls2-field-label">نام مکان (اختیاری)</label>
                  <input
                    type="text"
                    value={locationName}
                    onChange={e => setLocationName(e.target.value)}
                    placeholder="پارک ملی، دفتر من و..."
                    className="exp-ls2-input"
                    aria-label="نام مکان"
                  />
                </div>
              </div>
            </>
          ) : null}

          {screen === 'meeting' ? (
            <>
              <h1 className="exp-ls2-heading">
                مهمانان کجا باید
                <br />
                شما را ملاقات کنند؟
              </h1>
              <p className="exp-ls2-subtitle">مهمانان این آدرس را در آگهی شما خواهند دید.</p>

              <div className="exp-ls2-search">
                <Search size={20} color="#717171" strokeWidth={2} aria-hidden />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  className="exp-ls2-search-input"
                  aria-label="جستجوی مکان ملاقات"
                  autoComplete="off"
                />
              </div>

              <p className="exp-ls2-suggested-label">پیشنهادها</p>

              <div className="exp-ls2-results">
                {searchResults.length === 0 ? (
                  <p className="exp-ls2-empty">نتیجه‌ای یافت نشد</p>
                ) : (
                  searchResults.map(hit => (
                    <button
                      key={`${hit.province}-${hit.city}`}
                      type="button"
                      className="exp-ls2-result-row"
                      onClick={() => handleSelectMeeting(hit)}
                    >
                      <span className="exp-ls2-result-icon">
                        <MapPin size={18} color="#222222" strokeWidth={2} />
                      </span>
                      <span className="exp-ls2-result-text">
                        <strong>{hit.city}</strong>
                        <span>{hit.province}</span>
                      </span>
                    </button>
                  ))
                )}
              </div>
            </>
          ) : null}

          {screen === 'map' ? (
            <>
              <h1 className="exp-ls2-heading exp-ls2-heading--map">آیا پین در جای درستی قرار دارد؟</h1>
              <Suspense
                fallback={
                  <div className="exp-ls2-map-loading" role="status" aria-live="polite">
                    در حال بارگذاری نقشه…
                  </div>
                }
              >
                <PinDropMap center={mapCoords} zoom={15} onCenterChange={setMapCoords} classPrefix="exp-ls2-map" />
              </Suspense>
            </>
          ) : null}
        </main>

        {showFooterNext ? <WizardFooterBar onNext={handleNext} /> : null}
      </div>

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Vazirmatn:wght@400;500;600;700;800&display=swap');

        .exp-ls2-root { display: flex; min-height: 100vh; background: #FFFFFF; }
        .exp-ls2-sidebar {
          width: 90px; flex-shrink: 0; min-height: 100vh; background: #111111;
          display: flex; flex-direction: column; align-items: center; padding: 24px 0; gap: 24px;
        }
        .exp-ls2-logo { display: flex; align-items: center; justify-content: center; }
        .exp-ls2-sidebar-avatar {
          width: 40px; height: 40px; border-radius: 9999px; background: #DCF5E3; color: #00A86B;
          font-size: 18px; font-weight: 700; display: inline-flex; align-items: center; justify-content: center;
        }
        .exp-ls2-steps { display: flex; flex-direction: column; align-items: center; gap: 16px; }
        .exp-ls2-step {
          width: 44px; height: 44px; border-radius: 9999px; border: none; background: transparent;
          color: #717171; display: inline-flex; align-items: center; justify-content: center; padding: 0;
        }
        .exp-ls2-step--active { background: #2A2A2A; color: #FFFFFF; }
        .exp-ls2-exit { margin-top: auto; border: none; background: transparent; cursor: pointer; padding: 8px; }
        .exp-ls2-main { flex: 1; min-width: 0; display: flex; flex-direction: column; }
        .exp-ls2-topbar {
          padding: 24px 40px; display: flex; justify-content: space-between; align-items: center; flex-shrink: 0;
        }
        .exp-ls2-topbar-right { display: flex; align-items: center; gap: 12px; }
        .exp-ls2-back {
          width: 40px; height: 40px; border-radius: 9999px; border: 1px solid #DDDDDD; background: #FFFFFF;
          display: inline-flex; align-items: center; justify-content: center; cursor: pointer; padding: 0;
        }
        .exp-ls2-back:hover { border-color: #222222; background: #F7F7F7; }
        .exp-ls2-step-meta { display: flex; align-items: center; gap: 8px; }
        .exp-ls2-step-title { font-size: 16px; font-weight: 700; color: #222222; }
        .exp-ls2-step-count { font-size: 15px; color: #717171; }
        .exp-ls2-save-exit {
          background: #F7F7F7; border: none; border-radius: 9999px; padding: 10px 20px;
          font-weight: 600; color: #222222; font-size: 14px; cursor: pointer; font-family: inherit;
        }
        .exp-ls2-save-exit:hover { background: #EBEBEB; }

        .exp-ls2-content {
          width: 100%; max-width: 700px; margin: 0 auto; padding: 60px 40px 140px;
          text-align: center; box-sizing: border-box;
        }
        .exp-ls2-content--wide { max-width: 800px; }
        .exp-ls2-heading {
          font-size: 34px; font-weight: 800; color: #222222; line-height: 1.25; margin: 0 0 12px;
        }
        .exp-ls2-heading--map { margin-bottom: 32px; }
        .exp-ls2-subtitle {
          font-size: 16px; color: #717171; line-height: 1.6; margin: 0 0 32px;
        }

        .exp-ls2-field-group {
          border: 1px solid #DDDDDD; border-radius: 12px; overflow: hidden; background: #FFFFFF;
          text-align: right;
        }
        .exp-ls2-group-field { padding: 16px 20px; }
        .exp-ls2-group-field--divider { border-bottom: 1px solid #EBEBEB; }
        .exp-ls2-field-label { display: block; font-size: 13px; color: #717171; margin-bottom: 6px; }
        .exp-ls2-select, .exp-ls2-input {
          width: 100%; border: none; background: transparent; font-size: 16px; color: #222222;
          font-family: inherit; outline: none; padding: 0; text-align: right;
        }
        .exp-ls2-select:disabled { opacity: 1; color: #222222; }
        .exp-ls2-input::placeholder { color: #B0B0B0; }

        .exp-ls2-search {
          display: flex; align-items: center; gap: 12px; height: 56px;
          border: 1px solid #DDDDDD; border-radius: 9999px; padding: 0 20px; background: #FFFFFF;
          transition: border-color .15s; text-align: right;
        }
        .exp-ls2-search:focus-within { border-color: #222222; }
        .exp-ls2-search-input {
          flex: 1; border: none; outline: none; background: transparent; font-size: 16px;
          color: #222222; font-family: inherit; text-align: right;
        }
        .exp-ls2-suggested-label {
          font-size: 14px; color: #717171; margin: 16px 0 8px; text-align: right;
        }
        .exp-ls2-results { text-align: right; }
        .exp-ls2-empty { font-size: 14px; color: #717171; text-align: center; padding: 16px 0; }
        .exp-ls2-result-row {
          width: 100%; border: none; background: transparent; border-radius: 12px; padding: 12px;
          display: flex; align-items: center; gap: 12px; cursor: pointer; font-family: inherit; text-align: right;
        }
        .exp-ls2-result-row:hover { background: #F7F7F7; }
        .exp-ls2-result-icon {
          width: 40px; height: 40px; border-radius: 10px; background: #F7F7F7;
          display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0;
        }
        .exp-ls2-result-text { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
        .exp-ls2-result-text strong { font-size: 16px; color: #222222; font-weight: 700; }
        .exp-ls2-result-text span { font-size: 14px; color: #717171; }

        .exp-ls2-map-loading {
          height: 450px; border-radius: 16px; background: #F7F7F7; border: 1px solid #EBEBEB;
          display: flex; align-items: center; justify-content: center; color: #717171; font-size: 15px;
        }

        .leaflet-default-icon-path { background-image: none; }
        .leaflet-control-attribution { font-size: 10px; opacity: 0.6; }

        @media (max-width: 700px) {
          .exp-ls2-content { padding-left: 20px; padding-right: 20px; }
          .exp-ls2-heading { font-size: 28px; }
        }
      `}</style>
    </div>
  );
}
