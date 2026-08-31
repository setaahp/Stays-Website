import { useSaveAndExit } from '../components/becomeHost';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';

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

function getStoredCityLabel(): string {
  try {
    const raw = sessionStorage.getItem('exp_location');
    if (!raw) return '';
    const parsed = JSON.parse(raw) as { city?: string; province?: string };
    if (parsed.city && parsed.province) return `${parsed.city}، ${parsed.province}`;
    return parsed.city || '';
  } catch {
    return '';
  }
}

export function ExperienceIntroPage() {
  const { id } = useParams();
  const saveAndExit = useSaveAndExit({ flow: 'experience', step: 'intro' });
  const navigate = useNavigate();
  const [category] = useState(() => getStoredCategory());
  const [cityLabel] = useState(() => getStoredCityLabel());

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
          className="exp-intro-back"
          onClick={() => navigate(`/experiences/become-a-host/${id}/location`)}
        >
          بازگشت
        </button>
      </header>

      <main className="exp-intro-main">
        <div className="exp-intro-grid">
          <div>
            <h1 className="exp-intro-heading">آگهی خود را ایجاد کنید</h1>
            <p className="exp-intro-body">
              درباره خودتان و تجربه‌ای که ارائه می‌دهید به ما بگویید. تیم ما آن را بررسی می‌کند تا مطمئن شود با{' '}
              <a href="#" className="exp-intro-link">
                الزامات
              </a>{' '}
              ما مطابقت دارد.
            </p>
          </div>

          <div className="exp-intro-preview-wrap">
            <div className="exp-intro-preview-card">
              <div className="exp-intro-preview-thumb">
                <CategoryIcon id={category.id} />
              </div>
              <p className="exp-intro-preview-label">{category.label}</p>
              {cityLabel ? <p className="exp-intro-preview-city">{cityLabel}</p> : null}
            </div>
          </div>
        </div>
      </main>

      <footer className="exp-intro-footer">
        <button
          type="button"
          className="exp-intro-start"
          onClick={() => navigate(`/experiences/become-a-host/${id}/host-experience`)}
        >
          شروع کنید
        </button>
      </footer>

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Vazirmatn:wght@400;500;600;700;800&display=swap');

        .exp-intro-back {
          background: #F7F7F7;
          border: none;
          border-radius: 9999px;
          padding: 10px 24px;
          font-weight: 600;
          color: #222222;
          font-size: 14px;
          cursor: pointer;
          font-family: inherit;
        }
        .exp-intro-back:hover { background: #EBEBEB; }

        .exp-intro-main {
          flex: 1;
          display: flex;
          align-items: center;
          max-width: 1300px;
          width: 100%;
          margin: 0 auto;
          padding: 60px 40px 140px;
          box-sizing: border-box;
        }

        .exp-intro-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 48px;
          width: 100%;
          align-items: center;
        }

        .exp-intro-heading {
          font-size: clamp(32px, 4.5vw, 52px);
          font-weight: 800;
          color: #222222;
          line-height: 1.15;
          margin: 0 0 24px;
        }

        .exp-intro-body {
          font-size: 18px;
          color: #6A6A6A;
          line-height: 1.6;
          margin: 0;
          max-width: 520px;
        }

        .exp-intro-link {
          font-weight: 700;
          color: #222222;
          text-decoration: underline;
        }

        .exp-intro-preview-wrap {
          display: flex;
          justify-content: center;
          align-items: center;
        }

        .exp-intro-preview-card {
          width: 100%;
          max-width: 380px;
          background: #FFFFFF;
          border: 1px solid #EBEBEB;
          border-radius: 20px;
          padding: 24px;
          box-shadow: 0 20px 48px rgba(0,0,0,0.16);
          transform: rotate(-6deg);
          box-sizing: border-box;
        }

        .exp-intro-preview-thumb {
          width: 100%;
          aspect-ratio: 1;
          border-radius: 12px;
          background: #F7F7F7;
          display: flex;
          align-items: center;
          justify-content: center;
          overflow: hidden;
        }
        .exp-intro-preview-thumb svg {
          width: 72%;
          height: 72%;
        }

        .exp-intro-preview-label {
          margin: 16px 0 0;
          font-size: 24px;
          font-weight: 700;
          color: #222222;
          text-align: center;
          line-height: 1.35;
        }

        .exp-intro-preview-city {
          margin: 8px 0 0;
          font-size: 16px;
          color: #717171;
          text-align: center;
        }

        .exp-intro-footer {
          position: fixed;
          bottom: 0;
          left: 0;
          right: 0;
          background: #FFFFFF;
          border-top: 1px solid #EBEBEB;
          padding: 24px 40px;
          display: flex;
          justify-content: flex-end;
        }

        .exp-intro-start {
          background: #222222;
          color: #FFFFFF;
          border: none;
          border-radius: 10px;
          padding: 14px 32px;
          font-size: 16px;
          font-weight: 600;
          cursor: pointer;
          font-family: inherit;
        }
        .exp-intro-start:hover { background: #333333; }

        @media (max-width: 900px) {
          .exp-intro-grid { grid-template-columns: 1fr; }
          .exp-intro-preview-wrap { order: -1; }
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
      <circle cx="45" cy="22" r="10" fill="#FF385C" />
    </svg>
  );
}

function FoodCookingIcon() {
  return (
    <svg viewBox="0 0 90 90" fill="none" aria-hidden>
      <ellipse cx="45" cy="80" rx="24" ry="5" fill="#E8E4DE" />
      <ellipse cx="45" cy="58" rx="28" ry="10" fill="#2A9D8F" />
      <rect x="30" y="24" width="30" height="18" rx="6" fill="#E76F51" />
    </svg>
  );
}

function ArtCultureIcon() {
  return (
    <svg viewBox="0 0 90 90" fill="none" aria-hidden>
      <ellipse cx="45" cy="80" rx="22" ry="5" fill="#E8E4DE" />
      <rect x="22" y="24" width="46" height="40" rx="6" fill="#FFF" stroke="#E5E5E5" strokeWidth="2" />
      <circle cx="34" cy="38" r="6" fill="#E63946" />
      <path d="M28 52l12-8 10 6 14-12" stroke="#9B5DE5" strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
}

function NatureOutdoorIcon() {
  return (
    <svg viewBox="0 0 90 90" fill="none" aria-hidden>
      <ellipse cx="45" cy="80" rx="26" ry="5" fill="#E8E4DE" />
      <path d="M10 58c12-18 28-22 35-22s23 4 35 22H10z" fill="#52B788" />
      <path d="M45 22c-2 10-14 18-14 28 0 8 6 14 14 14s14-6 14-14c0-10-12-18-14-28z" fill="#2D6A4F" />
    </svg>
  );
}

function WorkshopIcon() {
  return (
    <svg viewBox="0 0 90 90" fill="none" aria-hidden>
      <ellipse cx="45" cy="80" rx="22" ry="5" fill="#E8E4DE" />
      <rect x="24" y="30" width="42" height="34" rx="8" fill="#FFF" stroke="#E5E5E5" strokeWidth="2" />
      <rect x="24" y="30" width="42" height="12" rx="6" fill="#264653" />
    </svg>
  );
}

function MusicIcon() {
  return (
    <svg viewBox="0 0 90 90" fill="none" aria-hidden>
      <ellipse cx="45" cy="80" rx="24" ry="5" fill="#E8E4DE" />
      <rect x="48" y="18" width="8" height="38" rx="4" fill="#1D3557" />
      <ellipse cx="36" cy="58" rx="14" ry="10" fill="#9B5DE5" />
      <circle cx="52" cy="58" r="8" fill="#7209B7" />
    </svg>
  );
}

function SportsIcon() {
  return (
    <svg viewBox="0 0 90 90" fill="none" aria-hidden>
      <ellipse cx="45" cy="80" rx="22" ry="5" fill="#E8E4DE" />
      <circle cx="45" cy="46" r="22" fill="#F4A261" />
      <path d="M45 24v44M23 46h44" stroke="#E76F51" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

function PhotographyIcon() {
  return (
    <svg viewBox="0 0 90 90" fill="none" aria-hidden>
      <ellipse cx="45" cy="80" rx="24" ry="5" fill="#E8E4DE" />
      <rect x="16" y="34" width="58" height="38" rx="8" fill="#264653" />
      <circle cx="45" cy="54" r="14" fill="#A8DADC" />
      <circle cx="45" cy="54" r="9" fill="#1D3557" />
    </svg>
  );
}

function HistoryArchitectureIcon() {
  return (
    <svg viewBox="0 0 90 90" fill="none" aria-hidden>
      <ellipse cx="45" cy="80" rx="26" ry="5" fill="#E8E4DE" />
      <path d="M16 62h58V42l-29-18-29 18v20z" fill="#BC6C25" />
      <circle cx="45" cy="30" r="6" fill="#FFD166" />
    </svg>
  );
}

function NightlifeIcon() {
  return (
    <svg viewBox="0 0 90 90" fill="none" aria-hidden>
      <ellipse cx="45" cy="80" rx="24" ry="5" fill="#E8E4DE" />
      <path d="M45 18c-8 0-14 6-14 14 0 10 14 22 14 22s14-12 14-22c0-8-6-14-14-14z" fill="#7209B7" />
      <rect x="14" y="48" width="62" height="18" rx="6" fill="#1D3557" />
    </svg>
  );
}
