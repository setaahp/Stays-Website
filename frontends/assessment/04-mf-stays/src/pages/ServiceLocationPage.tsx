import { useSaveAndExit } from '../components/becomeHost';
import { loadFlowLocationLabel } from '../components/becomeHost/wizardLocation';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { MapPin, Search, X } from 'lucide-react';
import iranRegions from '../data/iran-cities.json';

type Region = { province: string; cities: string[] };
type CityHit = { city: string; province: string };

type ServiceCategoryId =
  | 'catering'
  | 'chef'
  | 'hair'
  | 'makeup'
  | 'massage'
  | 'training'
  | 'photography'
  | 'prepared-meals'
  | 'spa';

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

const CATEGORY_LABELS: Record<ServiceCategoryId, string> = {
  catering: 'کترینگ',
  chef: 'آشپز خصوصی',
  hair: 'آرایش مو',
  makeup: 'آرایش صورت',
  massage: 'ماساژ',
  training: 'مربی شخصی',
  photography: 'عکاسی',
  'prepared-meals': 'غذای آماده',
  spa: 'خدمات اسپا',
};

function getStoredCategory(): { id: ServiceCategoryId; label: string } {
  try {
    const raw = sessionStorage.getItem('svc_category');
    if (!raw) return { id: 'chef', label: CATEGORY_LABELS.chef };
    const parsed = JSON.parse(raw) as { id?: string; label?: string };
    const id = (parsed.id as ServiceCategoryId) || 'chef';
    return {
      id: CATEGORY_LABELS[id] ? id : 'chef',
      label: parsed.label || CATEGORY_LABELS[id] || CATEGORY_LABELS.chef,
    };
  } catch {
    return { id: 'chef', label: CATEGORY_LABELS.chef };
  }
}

function CitySearchModal({
  onClose,
  onSelect,
}: {
  onClose: () => void;
  onSelect: (hit: CityHit) => void;
}) {
  const [query, setQuery] = useState('');

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const results = useMemo(() => {
    const q = query.trim();
    if (!q) return SUGGESTED_CITIES;
    return ALL_CITIES.filter(
      hit => hit.city.includes(q) || hit.province.includes(q),
    ).slice(0, 40);
  }, [query]);

  return (
    <div className="svc-loc-overlay" role="presentation" onClick={onClose}>
      <div
        className="svc-loc-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="svc-loc-modal-title"
        onClick={e => e.stopPropagation()}
      >
        <button type="button" className="svc-loc-modal-close" onClick={onClose} aria-label="بستن">
          <X size={22} color="#717171" strokeWidth={2} />
        </button>

        <h2 id="svc-loc-modal-title" className="svc-loc-modal-title">
          وارد کردن شهر
        </h2>

        <div className="svc-loc-search">
          <Search size={20} color="#717171" strokeWidth={2} aria-hidden />
          <input
            type="text"
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="جستجوی شهر"
            className="svc-loc-search-input"
            autoFocus
            aria-label="جستجوی شهر"
          />
          {query ? (
            <button
              type="button"
              className="svc-loc-search-clear"
              onClick={() => setQuery('')}
              aria-label="پاک کردن"
            >
              <X size={16} color="#717171" strokeWidth={2} />
            </button>
          ) : null}
        </div>

        <p className="svc-loc-suggested-label">پیشنهادها</p>

        <div className="svc-loc-results">
          {results.length === 0 ? (
            <p className="svc-loc-empty">نتیجه‌ای یافت نشد</p>
          ) : (
            results.map(hit => (
              <button
                key={`${hit.province}-${hit.city}`}
                type="button"
                className="svc-loc-result-row"
                onClick={() => onSelect(hit)}
              >
                <span className="svc-loc-result-icon">
                  <MapPin size={18} color="#222222" strokeWidth={2} />
                </span>
                <span className="svc-loc-result-text">
                  <strong>{hit.city}</strong>
                  <span>{hit.province}</span>
                </span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

export function ServiceLocationPage() {
  const { id } = useParams();
  const saveAndExit = useSaveAndExit({ flow: 'service', step: 'location' });
  const navigate = useNavigate();
  const [category] = useState(() => getStoredCategory());
  const [cityLabel, setCityLabel] = useState(() => loadFlowLocationLabel('service'));
  const [modalOpen, setModalOpen] = useState(false);

  const canProceed = cityLabel.trim().length > 0;

  function handleSelectCity(hit: CityHit) {
    const label = `${hit.city}، ${hit.province}`;
    setCityLabel(label);
    sessionStorage.setItem('svc_location', JSON.stringify(hit));
    setModalOpen(false);
  }

  function handleNext() {
    if (!canProceed) return;
    navigate(`/services/become-a-host/${id}/intro`);
  }

  return (
    <div
      dir="rtl"
      style={{
        minHeight: '100vh',
        backgroundColor: '#FFFFFF',
        fontFamily: "'Vazirmatn', Tahoma, sans-serif",
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      <header
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          padding: '24px 40px',
          flexShrink: 0,
        }}
      >
        <a href="/" aria-label="صفحه اصلی">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="36" height="36" aria-hidden="true">
            <path
              d="M16 1C9.925 1 5 5.925 5 12c0 3.516 1.613 6.664 4.15 8.78L16 31l6.85-10.22C25.387 18.664 27 15.516 27 12c0-6.075-4.925-11-11-11zm0 15.5a4.5 4.5 0 1 1 0-9 4.5 4.5 0 0 1 0 9z"
              fill="#FF385C"
            />
          </svg>
        </a>
        <button
          type="button"
          className="svc-loc-back-btn"
          onClick={() => navigate(`/services/become-a-host/${id}/category`)}
        >
          بازگشت
        </button>
      </header>

      <main className="svc-loc-main">
        <div className="svc-loc-grid">
          <div className="svc-loc-text-col">
            <h1 className="svc-loc-heading">
              کجا سرویس خود را
              <br />
              ارائه می‌دهید؟
            </h1>

            <button
              type="button"
              className="svc-loc-city-trigger"
              onClick={() => setModalOpen(true)}
              aria-label="وارد کردن شهر"
            >
              <MapPin size={22} color="#222222" strokeWidth={2} aria-hidden />
              <span className={cityLabel ? 'svc-loc-city-value' : 'svc-loc-city-placeholder'}>
                {cityLabel || 'وارد کردن شهر'}
              </span>
            </button>
          </div>

          <div className="svc-loc-preview-wrap">
            <div className="svc-loc-preview-card">
              <div className="svc-loc-preview-thumb">
                <CategoryIcon id={category.id} />
              </div>
              <p className="svc-loc-preview-label">{category.label}</p>
            </div>
          </div>
        </div>
      </main>

      <footer className="svc-loc-footer">
        <div />
        <button
          type="button"
          disabled={!canProceed}
          onClick={handleNext}
          className={`svc-loc-next-btn${canProceed ? ' svc-loc-next-btn--active' : ''}`}
        >
          بعدی
        </button>
      </footer>

      {modalOpen ? (
        <CitySearchModal
          onClose={() => setModalOpen(false)}
          onSelect={handleSelectCity}
        />
      ) : null}

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Vazirmatn:wght@400;500;600;700;800&display=swap');

        .svc-loc-back-btn {
          background: #F7F7F7;
          border: none;
          border-radius: 9999px;
          padding: 10px 24px;
          font-weight: 600;
          color: #222222;
          font-size: 14px;
          cursor: pointer;
          font-family: inherit;
          transition: background-color .15s;
        }
        .svc-loc-back-btn:hover { background: #EBEBEB; }

        .svc-loc-main {
          flex: 1;
          display: flex;
          align-items: center;
          max-width: 1300px;
          width: 100%;
          margin: 0 auto;
          padding: 60px 40px 140px;
          box-sizing: border-box;
        }

        .svc-loc-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 48px;
          width: 100%;
          align-items: center;
        }

        .svc-loc-heading {
          font-size: clamp(28px, 4vw, 48px);
          font-weight: 800;
          color: #222222;
          line-height: 1.2;
          margin: 0 0 40px;
        }

        .svc-loc-city-trigger {
          width: 100%;
          max-width: 480px;
          height: 64px;
          border: 1px solid #DDDDDD;
          border-radius: 16px;
          padding: 0 20px;
          display: flex;
          align-items: center;
          gap: 12px;
          background: #FFFFFF;
          cursor: pointer;
          font-family: inherit;
          text-align: right;
          transition: border-color .15s, box-shadow .15s;
        }
        .svc-loc-city-trigger:hover {
          border-color: #222222;
          box-shadow: 0 2px 8px rgba(0,0,0,0.06);
        }

        .svc-loc-city-placeholder {
          font-size: 17px;
          color: #717171;
        }
        .svc-loc-city-value {
          font-size: 17px;
          color: #222222;
          font-weight: 600;
        }

        .svc-loc-preview-wrap {
          display: flex;
          justify-content: center;
          align-items: center;
        }

        .svc-loc-preview-card {
          width: 100%;
          max-width: 320px;
          background: #FFFFFF;
          border: 1px solid #EBEBEB;
          border-radius: 20px;
          padding: 24px;
          box-shadow: 0 4px 20px rgba(0,0,0,0.06);
          box-sizing: border-box;
        }

        .svc-loc-preview-thumb {
          width: 100%;
          aspect-ratio: 1;
          border-radius: 12px;
          background: #F7F7F7;
          display: flex;
          align-items: center;
          justify-content: center;
          overflow: hidden;
        }
        .svc-loc-preview-thumb svg {
          width: 70%;
          height: 70%;
        }

        .svc-loc-preview-label {
          margin: 16px 0 0;
          font-size: 22px;
          font-weight: 700;
          color: #222222;
          text-align: center;
        }

        .svc-loc-footer {
          position: fixed;
          bottom: 0;
          left: 0;
          right: 0;
          background: #FFFFFF;
          border-top: 1px solid #EBEBEB;
          padding: 24px 40px;
          display: flex;
          justify-content: space-between;
          align-items: center;
        }

        .svc-loc-next-btn {
          border: none;
          border-radius: 9999px;
          padding: 14px 36px;
          font-size: 16px;
          font-weight: 600;
          font-family: inherit;
          background: #EBEBEB;
          color: #B0B0B0;
          cursor: not-allowed;
          transition: background-color .15s, color .15s;
        }
        .svc-loc-next-btn--active {
          background: #222222;
          color: #FFFFFF;
          cursor: pointer;
        }
        .svc-loc-next-btn--active:hover { background: #333333; }

        .svc-loc-overlay {
          position: fixed;
          inset: 0;
          background: rgba(0,0,0,0.4);
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 24px;
          z-index: 1000;
        }

        .svc-loc-modal {
          position: relative;
          width: 100%;
          max-width: 650px;
          max-height: min(80vh, 720px);
          overflow: hidden;
          display: flex;
          flex-direction: column;
          background: #FFFFFF;
          border-radius: 24px;
          padding: 32px;
          box-shadow: 0 16px 48px rgba(0,0,0,0.18);
          box-sizing: border-box;
        }

        .svc-loc-modal-close {
          position: absolute;
          top: 24px;
          left: 24px;
          width: 36px;
          height: 36px;
          border: none;
          background: transparent;
          border-radius: 9999px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          padding: 0;
        }
        .svc-loc-modal-close:hover { background: #F7F7F7; }

        .svc-loc-modal-title {
          margin: 0 0 24px;
          font-size: 22px;
          font-weight: 700;
          color: #222222;
          text-align: center;
        }

        .svc-loc-search {
          display: flex;
          align-items: center;
          gap: 12px;
          height: 52px;
          border: 1px solid #DDDDDD;
          border-radius: 9999px;
          padding: 0 20px;
          background: #FFFFFF;
          transition: border-color .15s;
        }
        .svc-loc-search:focus-within { border-color: #222222; }

        .svc-loc-search-input {
          flex: 1;
          border: none;
          outline: none;
          background: transparent;
          font-size: 16px;
          color: #222222;
          font-family: inherit;
        }

        .svc-loc-search-clear {
          width: 28px;
          height: 28px;
          border: none;
          background: #F7F7F7;
          border-radius: 9999px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          padding: 0;
        }

        .svc-loc-suggested-label {
          margin: 16px 0 8px;
          font-size: 14px;
          color: #717171;
        }

        .svc-loc-results {
          overflow-y: auto;
          flex: 1;
          min-height: 0;
          display: flex;
          flex-direction: column;
          gap: 4px;
        }

        .svc-loc-empty {
          margin: 24px 0;
          text-align: center;
          color: #717171;
          font-size: 15px;
        }

        .svc-loc-result-row {
          display: flex;
          align-items: center;
          gap: 12px;
          border: none;
          background: transparent;
          border-radius: 12px;
          padding: 12px;
          cursor: pointer;
          font-family: inherit;
          text-align: right;
          width: 100%;
          transition: background-color .15s;
        }
        .svc-loc-result-row:hover { background: #F7F7F7; }

        .svc-loc-result-icon {
          width: 40px;
          height: 40px;
          border-radius: 10px;
          background: #F7F7F7;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
        }

        .svc-loc-result-text {
          display: flex;
          flex-direction: column;
          gap: 2px;
          min-width: 0;
        }
        .svc-loc-result-text strong {
          font-size: 16px;
          font-weight: 700;
          color: #222222;
        }
        .svc-loc-result-text span {
          font-size: 14px;
          color: #717171;
        }

        @media (max-width: 900px) {
          .svc-loc-grid { grid-template-columns: 1fr; gap: 40px; }
          .svc-loc-preview-wrap { order: -1; }
        }
      `}</style>
    </div>
  );
}

function CategoryIcon({ id }: { id: ServiceCategoryId }) {
  switch (id) {
    case 'catering':
      return <CateringIcon />;
    case 'chef':
      return <ChefIcon />;
    case 'hair':
      return <HairIcon />;
    case 'makeup':
      return <MakeupIcon />;
    case 'massage':
      return <MassageIcon />;
    case 'training':
      return <TrainingIcon />;
    case 'photography':
      return <PhotographyIcon />;
    case 'prepared-meals':
      return <PreparedMealsIcon />;
    case 'spa':
      return <SpaIcon />;
    default:
      return <ChefIcon />;
  }
}

function CateringIcon() {
  return (
    <svg viewBox="0 0 90 90" fill="none" aria-hidden>
      <ellipse cx="45" cy="78" rx="28" ry="5" fill="#E8E4DE" />
      <rect x="18" y="42" width="54" height="28" rx="6" fill="#F4A261" />
      <rect x="18" y="42" width="54" height="10" rx="4" fill="#E76F51" />
      <ellipse cx="45" cy="38" rx="26" ry="10" fill="#E9C46A" />
      <circle cx="32" cy="36" r="5" fill="#2A9D8F" />
      <circle cx="45" cy="34" r="6" fill="#E76F51" />
      <circle cx="58" cy="36" r="5" fill="#F4A261" />
      <rect x="40" y="22" width="10" height="14" rx="3" fill="#D4A373" />
      <ellipse cx="45" cy="22" rx="8" ry="4" fill="#BC6C25" />
    </svg>
  );
}

function ChefIcon() {
  return (
    <svg viewBox="0 0 90 90" fill="none" aria-hidden>
      <ellipse cx="45" cy="80" rx="22" ry="4" fill="#E8E4DE" />
      <path d="M28 52c0-4 4-8 8-8h18c4 0 8 4 8 8v20H28V52z" fill="#FFF" stroke="#E5E5E5" strokeWidth="1.5" />
      <path d="M30 44c-6-2-8-10-2-14 0-8 8-12 14-8 2-6 12-8 16-2 8-2 14 4 12 10 6 2 6 10 0 12H30z" fill="#FFF" stroke="#E5E5E5" strokeWidth="1.5" />
      <circle cx="38" cy="30" r="5" fill="#F8F8F8" />
      <circle cx="52" cy="28" r="6" fill="#F8F8F8" />
      <circle cx="45" cy="24" r="5" fill="#FAFAFA" />
      <rect x="36" y="58" width="18" height="6" rx="2" fill="#FF385C" />
    </svg>
  );
}

function HairIcon() {
  return (
    <svg viewBox="0 0 90 90" fill="none" aria-hidden>
      <ellipse cx="45" cy="80" rx="20" ry="4" fill="#E8E4DE" />
      <rect x="48" y="28" width="10" height="42" rx="5" fill="#9B5DE5" />
      <rect x="46" y="24" width="14" height="12" rx="4" fill="#7B2CBF" />
      <circle cx="53" cy="22" r="8" fill="#C77DFF" />
      <path d="M28 36c8 4 12 14 10 24" stroke="#F72585" strokeWidth="5" strokeLinecap="round" />
      <path d="M24 42c6 2 10 10 8 18" stroke="#B5179E" strokeWidth="4" strokeLinecap="round" />
      <circle cx="28" cy="34" r="4" fill="#FF85A1" />
    </svg>
  );
}

function MakeupIcon() {
  return (
    <svg viewBox="0 0 90 90" fill="none" aria-hidden>
      <ellipse cx="45" cy="80" rx="22" ry="4" fill="#E8E4DE" />
      <rect x="22" y="48" width="46" height="24" rx="8" fill="#FFB4A2" />
      <rect x="22" y="48" width="46" height="10" rx="5" fill="#E5989B" />
      <circle cx="34" cy="60" r="6" fill="#FF85A1" />
      <circle cx="45" cy="60" r="6" fill="#F72585" />
      <circle cx="56" cy="60" r="6" fill="#C9184A" />
      <rect x="40" y="22" width="10" height="28" rx="5" fill="#FFCAD4" />
      <ellipse cx="45" cy="22" rx="8" ry="6" fill="#FF85A1" />
      <rect x="42" y="18" width="6" height="8" rx="2" fill="#FF0A54" />
    </svg>
  );
}

function MassageIcon() {
  return (
    <svg viewBox="0 0 90 90" fill="none" aria-hidden>
      <ellipse cx="45" cy="80" rx="24" ry="4" fill="#E8E4DE" />
      <ellipse cx="45" cy="58" rx="28" ry="14" fill="#CB997E" />
      <ellipse cx="45" cy="54" rx="28" ry="12" fill="#DDB892" />
      <ellipse cx="34" cy="48" rx="10" ry="8" fill="#A07855" />
      <ellipse cx="50" cy="44" rx="12" ry="9" fill="#8B6914" />
      <ellipse cx="58" cy="52" rx="9" ry="7" fill="#A07855" />
      <circle cx="40" cy="30" r="8" fill="#E9C46A" opacity="0.7" />
      <circle cx="55" cy="28" r="5" fill="#F4A261" opacity="0.6" />
    </svg>
  );
}

function TrainingIcon() {
  return (
    <svg viewBox="0 0 90 90" fill="none" aria-hidden>
      <ellipse cx="45" cy="80" rx="22" ry="4" fill="#E8E4DE" />
      <rect x="14" y="36" width="14" height="28" rx="4" fill="#264653" />
      <rect x="62" y="36" width="14" height="28" rx="4" fill="#264653" />
      <rect x="24" y="42" width="42" height="14" rx="4" fill="#2A9D8F" />
      <rect x="10" y="40" width="8" height="20" rx="3" fill="#1D3557" />
      <rect x="72" y="40" width="8" height="20" rx="3" fill="#1D3557" />
      <circle cx="45" cy="49" r="5" fill="#E9C46A" />
    </svg>
  );
}

function PhotographyIcon() {
  return (
    <svg viewBox="0 0 90 90" fill="none" aria-hidden>
      <ellipse cx="45" cy="80" rx="24" ry="4" fill="#E8E4DE" />
      <rect x="16" y="34" width="58" height="38" rx="8" fill="#457B9D" />
      <rect x="16" y="34" width="58" height="12" rx="6" fill="#1D3557" />
      <circle cx="45" cy="54" r="14" fill="#A8DADC" />
      <circle cx="45" cy="54" r="9" fill="#1D3557" />
      <circle cx="45" cy="54" r="4" fill="#E63946" />
      <rect x="34" y="26" width="22" height="10" rx="3" fill="#1D3557" />
      <circle cx="62" cy="40" r="3" fill="#E9C46A" />
    </svg>
  );
}

function PreparedMealsIcon() {
  return (
    <svg viewBox="0 0 90 90" fill="none" aria-hidden>
      <ellipse cx="45" cy="80" rx="24" ry="4" fill="#E8E4DE" />
      <rect x="20" y="36" width="50" height="36" rx="8" fill="#FFF" stroke="#E5E5E5" strokeWidth="2" />
      <rect x="20" y="36" width="50" height="14" rx="6" fill="#2A9D8F" />
      <rect x="26" y="54" width="18" height="12" rx="3" fill="#E9C46A" />
      <rect x="48" y="54" width="16" height="12" rx="3" fill="#E76F51" />
      <circle cx="35" cy="43" r="3" fill="#FFF" opacity="0.7" />
      <path d="M55 28c4 2 8 8 6 14" stroke="#BC6C25" strokeWidth="3" strokeLinecap="round" />
      <ellipse cx="58" cy="26" rx="6" ry="4" fill="#2A9D8F" />
    </svg>
  );
}

function SpaIcon() {
  return (
    <svg viewBox="0 0 90 90" fill="none" aria-hidden>
      <ellipse cx="45" cy="80" rx="22" ry="4" fill="#E8E4DE" />
      <ellipse cx="45" cy="62" rx="26" ry="12" fill="#B7E4C7" />
      <ellipse cx="45" cy="58" rx="22" ry="10" fill="#95D5B2" />
      <path d="M45 22c-2 10-14 18-14 28 0 8 6 14 14 14s14-6 14-14c0-10-12-18-14-28z" fill="#40916C" />
      <path d="M45 28c-1 6-8 12-8 18 0 5 3 9 8 9s8-4 8-9c0-6-7-12-8-18z" fill="#52B788" />
      <circle cx="45" cy="52" r="4" fill="#D8F3DC" />
      <path d="M30 48c4-2 8 0 10 4" stroke="#74C69D" strokeWidth="2" strokeLinecap="round" />
      <path d="M60 48c-4-2-8 0-10 4" stroke="#74C69D" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}
