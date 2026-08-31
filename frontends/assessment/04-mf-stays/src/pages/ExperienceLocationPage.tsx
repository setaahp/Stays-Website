import { useSaveAndExit } from '../components/becomeHost';
import { loadFlowLocationLabel } from '../components/becomeHost/wizardLocation';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { MapPin, Search, X } from 'lucide-react';
import iranRegions from '../data/iran-cities.json';

type Region = { province: string; cities: string[] };
type CityHit = { city: string; province: string };

type ExperienceCategoryId =
  | 'city-tour'
  | 'food-cooking'
  | 'art-culture'
  | 'nature-outdoor'
  | 'workshop'
  | 'music'
  | 'sports'
  | 'photography'
  | 'history-architecture'
  | 'nightlife';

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

const CATEGORY_LABELS: Record<ExperienceCategoryId, string> = {
  'city-tour': 'تور شهری',
  'food-cooking': 'آشپزی و غذا',
  'art-culture': 'هنر و فرهنگ',
  'nature-outdoor': 'طبیعت‌گردی',
  workshop: 'کارگاه آموزشی',
  music: 'موسیقی',
  sports: 'ورزش',
  photography: 'عکاسی',
  'history-architecture': 'تاریخ و معماری',
  nightlife: 'سرگرمی شبانه',
};

function isExperienceCategoryId(value: string): value is ExperienceCategoryId {
  return value in CATEGORY_LABELS;
}

function getStoredCategory(): { id: ExperienceCategoryId; label: string } {
  try {
    const raw = sessionStorage.getItem('exp_category');
    if (!raw) return { id: 'city-tour', label: CATEGORY_LABELS['city-tour'] };
    const parsed = JSON.parse(raw) as { id?: string; label?: string };
    const id = parsed.id && isExperienceCategoryId(parsed.id) ? parsed.id : 'city-tour';
    return {
      id,
      label: parsed.label || CATEGORY_LABELS[id],
    };
  } catch {
    return { id: 'city-tour', label: CATEGORY_LABELS['city-tour'] };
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

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  const results = useMemo(() => {
    const q = query.trim();
    if (!q) return SUGGESTED_CITIES;
    return ALL_CITIES.filter(
      hit => hit.city.includes(q) || hit.province.includes(q),
    ).slice(0, 40);
  }, [query]);

  return (
    <div className="exp-loc-overlay" role="presentation" onClick={onClose}>
      <div
        className="exp-loc-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="exp-loc-modal-title"
        onClick={e => e.stopPropagation()}
      >
        <button type="button" className="exp-loc-modal-close" onClick={onClose} aria-label="بستن">
          <X size={22} color="#717171" strokeWidth={2} />
        </button>

        <h2 id="exp-loc-modal-title" className="exp-loc-modal-title">
          وارد کردن شهر
        </h2>

        <div className="exp-loc-search">
          <Search size={20} color="#717171" strokeWidth={2} aria-hidden />
          <input
            type="text"
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="جستجوی شهر"
            className="exp-loc-search-input"
            autoFocus
            aria-label="جستجوی شهر"
          />
          {query ? (
            <button
              type="button"
              className="exp-loc-search-clear"
              onClick={() => setQuery('')}
              aria-label="پاک کردن"
            >
              <X size={16} color="#717171" strokeWidth={2} />
            </button>
          ) : null}
        </div>

        <p className="exp-loc-suggested-label">پیشنهادها</p>

        <div className="exp-loc-results">
          {results.length === 0 ? (
            <p className="exp-loc-empty">نتیجه‌ای یافت نشد</p>
          ) : (
            results.map(hit => (
              <button
                key={`${hit.province}-${hit.city}`}
                type="button"
                className="exp-loc-result-row"
                onClick={() => onSelect(hit)}
              >
                <span className="exp-loc-result-icon">
                  <MapPin size={18} color="#222222" strokeWidth={2} />
                </span>
                <span className="exp-loc-result-text">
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

export function ExperienceLocationPage() {
  const { id } = useParams();
  const saveAndExit = useSaveAndExit({ flow: 'experience', step: 'location' });
  const navigate = useNavigate();
  const [category] = useState(() => getStoredCategory());
  const [cityLabel, setCityLabel] = useState(() => loadFlowLocationLabel('experience'));
  const [modalOpen, setModalOpen] = useState(false);

  const canProceed = cityLabel.trim().length > 0;

  function handleSelectCity(hit: CityHit) {
    const label = `${hit.city}، ${hit.province}`;
    setCityLabel(label);
    sessionStorage.setItem('exp_location', JSON.stringify(hit));
    setModalOpen(false);
  }

  function handleNext() {
    if (!canProceed) return;
    navigate(`/experiences/become-a-host/${id}/intro`);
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
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="28" height="28" aria-hidden="true">
            <path
              d="M16 1C9.925 1 5 5.925 5 12c0 3.516 1.613 6.664 4.15 8.78L16 31l6.85-10.22C25.387 18.664 27 15.516 27 12c0-6.075-4.925-11-11-11zm0 15.5a4.5 4.5 0 1 1 0-9 4.5 4.5 0 0 1 0 9z"
              fill="#FF385C"
            />
          </svg>
        </a>
        <button
          type="button"
          className="exp-loc-back-btn"
          onClick={() => navigate(`/experiences/become-a-host/${id}/subcategory`)}
        >
          بازگشت
        </button>
      </header>

      <main className="exp-loc-main">
        <div className="exp-loc-grid">
          <div className="exp-loc-text-col">
            <h1 className="exp-loc-heading">
              کجا تجربه خود را
              <br />
              ارائه می‌دهید؟
            </h1>

            <button
              type="button"
              className="exp-loc-city-trigger"
              onClick={() => setModalOpen(true)}
              aria-label="وارد کردن شهر"
            >
              <MapPin size={22} color="#222222" strokeWidth={2} aria-hidden />
              <span className={cityLabel ? 'exp-loc-city-value' : 'exp-loc-city-placeholder'}>
                {cityLabel || 'وارد کردن شهر'}
              </span>
            </button>
          </div>

          <div className="exp-loc-preview-wrap">
            <div className="exp-loc-preview-card">
              <div className="exp-loc-preview-thumb">
                <CategoryIcon id={category.id} />
              </div>
              <p className="exp-loc-preview-label">{category.label}</p>
            </div>
          </div>
        </div>
      </main>

      <footer className="exp-loc-footer">
        <div />
        <button
          type="button"
          disabled={!canProceed}
          onClick={handleNext}
          className={`exp-loc-next-btn${canProceed ? ' exp-loc-next-btn--active' : ''}`}
        >
          بعدی
        </button>
      </footer>

      {modalOpen ? (
        <CitySearchModal onClose={() => setModalOpen(false)} onSelect={handleSelectCity} />
      ) : null}

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Vazirmatn:wght@400;500;600;700;800&display=swap');

        .exp-loc-back-btn {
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
        .exp-loc-back-btn:hover { background: #EBEBEB; }

        .exp-loc-main {
          flex: 1;
          display: flex;
          align-items: center;
          max-width: 1300px;
          width: 100%;
          margin: 0 auto;
          padding: 60px 40px 140px;
          box-sizing: border-box;
        }

        .exp-loc-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 48px;
          width: 100%;
          align-items: center;
        }

        .exp-loc-heading {
          font-size: clamp(28px, 4vw, 48px);
          font-weight: 800;
          color: #222222;
          line-height: 1.2;
          margin: 0 0 40px;
        }

        .exp-loc-city-trigger {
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
        .exp-loc-city-trigger:hover {
          border-color: #222222;
          box-shadow: 0 2px 8px rgba(0,0,0,0.06);
        }

        .exp-loc-city-placeholder {
          font-size: 17px;
          color: #717171;
        }
        .exp-loc-city-value {
          font-size: 17px;
          color: #222222;
          font-weight: 600;
        }

        .exp-loc-preview-wrap {
          display: flex;
          justify-content: center;
          align-items: center;
        }

        .exp-loc-preview-card {
          width: 100%;
          max-width: 320px;
          background: #FFFFFF;
          border: 1px solid #EBEBEB;
          border-radius: 20px;
          padding: 24px;
          box-shadow: 0 4px 20px rgba(0,0,0,0.06);
          box-sizing: border-box;
        }

        .exp-loc-preview-thumb {
          width: 100%;
          aspect-ratio: 1;
          border-radius: 12px;
          background: #F7F7F7;
          display: flex;
          align-items: center;
          justify-content: center;
          overflow: hidden;
        }
        .exp-loc-preview-thumb svg {
          width: 72%;
          height: 72%;
        }

        .exp-loc-preview-label {
          margin: 16px 0 0;
          font-size: 22px;
          font-weight: 700;
          color: #222222;
          text-align: center;
          line-height: 1.35;
        }

        .exp-loc-footer {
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

        .exp-loc-next-btn {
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
        .exp-loc-next-btn--active {
          background: #222222;
          color: #FFFFFF;
          cursor: pointer;
        }
        .exp-loc-next-btn--active:hover { background: #333333; }

        .exp-loc-overlay {
          position: fixed;
          inset: 0;
          background: rgba(0,0,0,0.4);
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 24px;
          z-index: 1000;
        }

        .exp-loc-modal {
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

        .exp-loc-modal-close {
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
        .exp-loc-modal-close:hover { background: #F7F7F7; }

        .exp-loc-modal-title {
          margin: 0 0 24px;
          font-size: 22px;
          font-weight: 700;
          color: #222222;
          text-align: center;
        }

        .exp-loc-search {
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
        .exp-loc-search:focus-within { border-color: #222222; }

        .exp-loc-search-input {
          flex: 1;
          border: none;
          outline: none;
          background: transparent;
          font-size: 16px;
          color: #222222;
          font-family: inherit;
        }

        .exp-loc-search-clear {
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

        .exp-loc-suggested-label {
          margin: 16px 0 8px;
          font-size: 14px;
          color: #717171;
        }

        .exp-loc-results {
          overflow-y: auto;
          flex: 1;
          min-height: 0;
          display: flex;
          flex-direction: column;
          gap: 4px;
        }

        .exp-loc-empty {
          margin: 24px 0;
          text-align: center;
          color: #717171;
          font-size: 15px;
        }

        .exp-loc-result-row {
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
        .exp-loc-result-row:hover { background: #F7F7F7; }

        .exp-loc-result-icon {
          width: 40px;
          height: 40px;
          border-radius: 10px;
          background: #F7F7F7;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
        }

        .exp-loc-result-text {
          display: flex;
          flex-direction: column;
          gap: 2px;
          min-width: 0;
        }
        .exp-loc-result-text strong {
          font-size: 16px;
          font-weight: 700;
          color: #222222;
        }
        .exp-loc-result-text span {
          font-size: 14px;
          color: #717171;
        }

        @media (max-width: 900px) {
          .exp-loc-grid { grid-template-columns: 1fr; gap: 40px; }
          .exp-loc-preview-wrap { order: -1; }
        }
      `}</style>
    </div>
  );
}

function CategoryIcon({ id }: { id: ExperienceCategoryId }) {
  switch (id) {
    case 'city-tour':
      return <CityTourIcon />;
    case 'food-cooking':
      return <FoodCookingIcon />;
    case 'art-culture':
      return <ArtCultureIcon />;
    case 'nature-outdoor':
      return <NatureOutdoorIcon />;
    case 'workshop':
      return <WorkshopIcon />;
    case 'music':
      return <MusicIcon />;
    case 'sports':
      return <SportsIcon />;
    case 'photography':
      return <PhotographyIcon />;
    case 'history-architecture':
      return <HistoryArchitectureIcon />;
    case 'nightlife':
      return <NightlifeIcon />;
    default:
      return <CityTourIcon />;
  }
}

function CityTourIcon() {
  return (
    <svg viewBox="0 0 90 90" fill="none" aria-hidden>
      <ellipse cx="45" cy="80" rx="26" ry="5" fill="#E8E4DE" />
      <rect x="18" y="38" width="16" height="34" rx="3" fill="#457B9D" />
      <rect x="36" y="28" width="18" height="44" rx="3" fill="#1D3557" />
      <rect x="56" y="42" width="16" height="30" rx="3" fill="#A8DADC" />
      <rect x="20" y="34" width="12" height="6" rx="2" fill="#E9C46A" />
      <rect x="58" y="38" width="12" height="6" rx="2" fill="#E9C46A" />
      <circle cx="45" cy="22" r="10" fill="#FF385C" />
      <path d="M45 14v16M39 20h12" stroke="#FFF" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

function FoodCookingIcon() {
  return (
    <svg viewBox="0 0 90 90" fill="none" aria-hidden>
      <ellipse cx="45" cy="80" rx="24" ry="5" fill="#E8E4DE" />
      <ellipse cx="45" cy="58" rx="28" ry="10" fill="#2A9D8F" />
      <ellipse cx="45" cy="54" rx="24" ry="8" fill="#40916C" />
      <rect x="30" y="24" width="30" height="18" rx="6" fill="#E76F51" />
      <circle cx="38" cy="33" r="4" fill="#F4A261" />
      <circle cx="52" cy="33" r="4" fill="#E9C46A" />
      <rect x="42" y="18" width="6" height="10" rx="2" fill="#BC6C25" />
    </svg>
  );
}

function ArtCultureIcon() {
  return (
    <svg viewBox="0 0 90 90" fill="none" aria-hidden>
      <ellipse cx="45" cy="80" rx="22" ry="5" fill="#E8E4DE" />
      <rect x="22" y="24" width="46" height="40" rx="6" fill="#FFF" stroke="#E5E5E5" strokeWidth="2" />
      <circle cx="34" cy="38" r="6" fill="#E63946" />
      <circle cx="48" cy="34" r="5" fill="#457B9D" />
      <circle cx="58" cy="42" r="4" fill="#E9C46A" />
      <path d="M28 52l12-8 10 6 14-12" stroke="#9B5DE5" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="38" y="18" width="14" height="8" rx="2" fill="#BC6C25" />
    </svg>
  );
}

function NatureOutdoorIcon() {
  return (
    <svg viewBox="0 0 90 90" fill="none" aria-hidden>
      <ellipse cx="45" cy="80" rx="26" ry="5" fill="#E8E4DE" />
      <path d="M10 58c12-18 28-22 35-22s23 4 35 22H10z" fill="#52B788" />
      <path d="M18 58c8-10 18-14 27-14s19 4 27 14H18z" fill="#40916C" />
      <circle cx="62" cy="24" r="10" fill="#FFD166" />
      <path d="M45 22c-2 10-14 18-14 28 0 8 6 14 14 14s14-6 14-14c0-10-12-18-14-28z" fill="#2D6A4F" />
      <path d="M45 28c-1 6-8 12-8 18 0 5 3 9 8 9s8-4 8-9c0-6-7-12-8-18z" fill="#40916C" />
    </svg>
  );
}

function WorkshopIcon() {
  return (
    <svg viewBox="0 0 90 90" fill="none" aria-hidden>
      <ellipse cx="45" cy="80" rx="22" ry="5" fill="#E8E4DE" />
      <rect x="24" y="30" width="42" height="34" rx="8" fill="#FFF" stroke="#E5E5E5" strokeWidth="2" />
      <rect x="24" y="30" width="42" height="12" rx="6" fill="#264653" />
      <rect x="30" y="48" width="14" height="10" rx="2" fill="#E9C46A" />
      <rect x="48" y="48" width="12" height="10" rx="2" fill="#2A9D8F" />
      <rect x="38" y="20" width="14" height="12" rx="3" fill="#BC6C25" />
      <circle cx="45" cy="36" r="3" fill="#FFF" opacity="0.8" />
    </svg>
  );
}

function MusicIcon() {
  return (
    <svg viewBox="0 0 90 90" fill="none" aria-hidden>
      <ellipse cx="45" cy="80" rx="24" ry="5" fill="#E8E4DE" />
      <rect x="48" y="18" width="8" height="38" rx="4" fill="#1D3557" />
      <rect x="58" y="24" width="8" height="32" rx="4" fill="#457B9D" />
      <path d="M56 18c6 0 10 4 10 8" stroke="#1D3557" strokeWidth="3" strokeLinecap="round" />
      <ellipse cx="36" cy="58" rx="14" ry="10" fill="#9B5DE5" />
      <ellipse cx="36" cy="56" rx="12" ry="8" fill="#C77DFF" />
      <circle cx="52" cy="58" r="8" fill="#7209B7" />
      <circle cx="62" cy="58" r="8" fill="#560BAD" />
    </svg>
  );
}

function SportsIcon() {
  return (
    <svg viewBox="0 0 90 90" fill="none" aria-hidden>
      <ellipse cx="45" cy="80" rx="22" ry="5" fill="#E8E4DE" />
      <circle cx="45" cy="46" r="22" fill="#F4A261" />
      <path d="M45 24v44M23 46h44" stroke="#E76F51" strokeWidth="3" strokeLinecap="round" />
      <path d="M29 30c8 6 24 6 32 0M29 62c8-6 24-6 32 0" stroke="#E76F51" strokeWidth="3" strokeLinecap="round" />
      <circle cx="45" cy="46" r="6" fill="#FFF" opacity="0.35" />
    </svg>
  );
}

function PhotographyIcon() {
  return (
    <svg viewBox="0 0 90 90" fill="none" aria-hidden>
      <ellipse cx="45" cy="80" rx="24" ry="5" fill="#E8E4DE" />
      <rect x="16" y="34" width="58" height="38" rx="8" fill="#264653" />
      <rect x="16" y="34" width="58" height="12" rx="6" fill="#1D3557" />
      <circle cx="45" cy="54" r="14" fill="#A8DADC" />
      <circle cx="45" cy="54" r="9" fill="#1D3557" />
      <circle cx="45" cy="54" r="4" fill="#E63946" />
      <rect x="34" y="26" width="22" height="10" rx="3" fill="#1D3557" />
      <path d="M58 28l8-6 4 8-12-2z" fill="#FFD166" />
    </svg>
  );
}

function HistoryArchitectureIcon() {
  return (
    <svg viewBox="0 0 90 90" fill="none" aria-hidden>
      <ellipse cx="45" cy="80" rx="26" ry="5" fill="#E8E4DE" />
      <path d="M16 62h58V42l-29-18-29 18v20z" fill="#BC6C25" />
      <path d="M24 62V48h8v14M38 62V44h8v18M52 62V50h8v12M66 62V46h8v16" fill="#D4A373" />
      <path d="M16 42l29-18 29 18" stroke="#8B5E34" strokeWidth="2" />
      <circle cx="45" cy="30" r="6" fill="#FFD166" />
      <rect x="41" y="22" width="8" height="8" rx="1" fill="#E9C46A" />
    </svg>
  );
}

function NightlifeIcon() {
  return (
    <svg viewBox="0 0 90 90" fill="none" aria-hidden>
      <ellipse cx="45" cy="80" rx="24" ry="5" fill="#E8E4DE" />
      <rect x="14" y="48" width="62" height="18" rx="6" fill="#1D3557" />
      <rect x="14" y="48" width="62" height="8" rx="4" fill="#264653" />
      <circle cx="28" cy="57" r="4" fill="#FF385C" />
      <circle cx="45" cy="57" r="4" fill="#9B5DE5" />
      <circle cx="62" cy="57" r="4" fill="#FFD166" />
      <path d="M45 18c-8 0-14 6-14 14 0 10 14 22 14 22s14-12 14-22c0-8-6-14-14-14z" fill="#7209B7" />
      <path d="M45 24c-4 0-8 4-8 8 0 6 8 14 8 14s8-8 8-14c0-4-4-8-8-8z" fill="#C77DFF" />
      <circle cx="58" cy="22" r="3" fill="#FFD166" />
      <circle cx="66" cy="30" r="2" fill="#FF85A1" />
    </svg>
  );
}
