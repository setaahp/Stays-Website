import { useSaveAndExit } from '../components/becomeHost';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';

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

function getStoredCityLabel(): string {
  try {
    const raw = sessionStorage.getItem('svc_location');
    if (!raw) return '';
    const parsed = JSON.parse(raw) as { city?: string; province?: string };
    if (parsed.city && parsed.province) return `${parsed.city}، ${parsed.province}`;
    return parsed.city || '';
  } catch {
    return '';
  }
}

export function ServiceIntroPage() {
  const { id } = useParams();
  const saveAndExit = useSaveAndExit({ flow: 'service', step: 'intro' });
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
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="36" height="36" aria-hidden="true">
            <path
              d="M16 1C9.925 1 5 5.925 5 12c0 3.516 1.613 6.664 4.15 8.78L16 31l6.85-10.22C25.387 18.664 27 15.516 27 12c0-6.075-4.925-11-11-11zm0 15.5a4.5 4.5 0 1 1 0-9 4.5 4.5 0 0 1 0 9z"
              fill="#FF385C"
            />
          </svg>
        </a>
        <button
          type="button"
          className="svc-intro-back"
          onClick={() => navigate(`/services/become-a-host/${id}/location`)}
        >
          بازگشت
        </button>
      </header>

      <main className="svc-intro-main">
        <div className="svc-intro-grid">
          <div>
            <h1 className="svc-intro-heading">آگهی خود را ایجاد کنید</h1>
            <p className="svc-intro-body">
              درباره خودتان و سرویسی که ارائه می‌دهید به ما بگویید. ما آگهی شما را بررسی می‌کنیم تا مطمئن شویم با الزامات ما مطابقت دارد.
            </p>
          </div>

          <div className="svc-intro-preview-wrap">
            <div className="svc-intro-preview-card">
              <div className="svc-intro-preview-thumb">
                <CategoryIcon id={category.id} />
              </div>
              <p className="svc-intro-preview-label">{category.label}</p>
              {cityLabel ? <p className="svc-intro-preview-city">{cityLabel}</p> : null}
            </div>
          </div>
        </div>
      </main>

      <footer className="svc-intro-footer">
        <button
          type="button"
          className="svc-intro-start"
          onClick={() => navigate(`/services/become-a-host/${id}/host-experience`)}
        >
          شروع کنید
        </button>
      </footer>

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Vazirmatn:wght@400;500;600;700;800&display=swap');

        .svc-intro-back {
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
        .svc-intro-back:hover { background: #EBEBEB; }

        .svc-intro-main {
          flex: 1;
          display: flex;
          align-items: center;
          max-width: 1300px;
          width: 100%;
          margin: 0 auto;
          padding: 60px 40px 140px;
          box-sizing: border-box;
        }

        .svc-intro-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 48px;
          width: 100%;
          align-items: center;
        }

        .svc-intro-heading {
          font-size: clamp(32px, 4.5vw, 52px);
          font-weight: 800;
          color: #222222;
          line-height: 1.15;
          margin: 0 0 24px;
        }

        .svc-intro-body {
          font-size: 18px;
          color: #6A6A6A;
          line-height: 1.6;
          margin: 0;
          max-width: 520px;
        }

        .svc-intro-preview-wrap {
          display: flex;
          justify-content: center;
          align-items: center;
        }

        .svc-intro-preview-card {
          width: 100%;
          max-width: 380px;
          background: #FFFFFF;
          border: 1px solid #EBEBEB;
          border-radius: 20px;
          padding: 24px;
          box-shadow: 0 16px 40px rgba(0,0,0,0.14);
          transform: rotate(-6deg);
          box-sizing: border-box;
        }

        .svc-intro-preview-thumb {
          width: 100%;
          aspect-ratio: 1;
          border-radius: 12px;
          background: #F7F7F7;
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .svc-intro-preview-thumb svg {
          width: 72%;
          height: 72%;
        }

        .svc-intro-preview-label {
          margin: 16px 0 0;
          font-size: 24px;
          font-weight: 700;
          color: #222222;
          text-align: center;
        }

        .svc-intro-preview-city {
          margin: 8px 0 0;
          font-size: 16px;
          color: #717171;
          text-align: center;
        }

        .svc-intro-footer {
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

        .svc-intro-start {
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
        .svc-intro-start:hover { background: #333333; }

        @media (max-width: 900px) {
          .svc-intro-grid { grid-template-columns: 1fr; }
          .svc-intro-preview-wrap { order: -1; }
        }
      `}</style>
    </div>
  );
}

function CategoryIcon({ id }: { id: ServiceCategoryId }) {
  switch (id) {
    case 'catering': return <CateringIcon />;
    case 'chef': return <ChefIcon />;
    case 'hair': return <HairIcon />;
    case 'makeup': return <MakeupIcon />;
    case 'massage': return <MassageIcon />;
    case 'training': return <TrainingIcon />;
    case 'photography': return <PhotographyIcon />;
    case 'prepared-meals': return <PreparedMealsIcon />;
    case 'spa': return <SpaIcon />;
    default: return <ChefIcon />;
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
    </svg>
  );
}

function ChefIcon() {
  return (
    <svg viewBox="0 0 90 90" fill="none" aria-hidden>
      <ellipse cx="45" cy="80" rx="22" ry="4" fill="#E8E4DE" />
      <path d="M28 52c0-4 4-8 8-8h18c4 0 8 4 8 8v20H28V52z" fill="#FFF" stroke="#E5E5E5" strokeWidth="1.5" />
      <path d="M30 44c-6-2-8-10-2-14 0-8 8-12 14-8 2-6 12-8 16-2 8-2 14 4 12 10 6 2 6 10 0 12H30z" fill="#FFF" stroke="#E5E5E5" strokeWidth="1.5" />
      <rect x="36" y="58" width="18" height="6" rx="2" fill="#FF385C" />
    </svg>
  );
}

function HairIcon() {
  return (
    <svg viewBox="0 0 90 90" fill="none" aria-hidden>
      <ellipse cx="45" cy="80" rx="20" ry="4" fill="#E8E4DE" />
      <rect x="48" y="28" width="10" height="42" rx="5" fill="#9B5DE5" />
      <circle cx="53" cy="22" r="8" fill="#C77DFF" />
      <path d="M28 36c8 4 12 14 10 24" stroke="#F72585" strokeWidth="5" strokeLinecap="round" />
    </svg>
  );
}

function MakeupIcon() {
  return (
    <svg viewBox="0 0 90 90" fill="none" aria-hidden>
      <ellipse cx="45" cy="80" rx="22" ry="4" fill="#E8E4DE" />
      <rect x="22" y="48" width="46" height="24" rx="8" fill="#FFB4A2" />
      <circle cx="34" cy="60" r="6" fill="#FF85A1" />
      <circle cx="45" cy="60" r="6" fill="#F72585" />
      <circle cx="56" cy="60" r="6" fill="#C9184A" />
    </svg>
  );
}

function MassageIcon() {
  return (
    <svg viewBox="0 0 90 90" fill="none" aria-hidden>
      <ellipse cx="45" cy="80" rx="24" ry="4" fill="#E8E4DE" />
      <ellipse cx="45" cy="58" rx="28" ry="14" fill="#CB997E" />
      <ellipse cx="34" cy="48" rx="10" ry="8" fill="#A07855" />
      <ellipse cx="50" cy="44" rx="12" ry="9" fill="#8B6914" />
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
    </svg>
  );
}

function PhotographyIcon() {
  return (
    <svg viewBox="0 0 90 90" fill="none" aria-hidden>
      <ellipse cx="45" cy="80" rx="24" ry="4" fill="#E8E4DE" />
      <rect x="16" y="34" width="58" height="38" rx="8" fill="#457B9D" />
      <circle cx="45" cy="54" r="14" fill="#A8DADC" />
      <circle cx="45" cy="54" r="9" fill="#1D3557" />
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
    </svg>
  );
}

function SpaIcon() {
  return (
    <svg viewBox="0 0 90 90" fill="none" aria-hidden>
      <ellipse cx="45" cy="80" rx="22" ry="4" fill="#E8E4DE" />
      <path d="M45 22c-2 10-14 18-14 28 0 8 6 14 14 14s14-6 14-14c0-10-12-18-14-28z" fill="#40916C" />
      <path d="M45 28c-1 6-8 12-8 18 0 5 3 9 8 9s8-4 8-9c0-6-7-12-8-18z" fill="#52B788" />
    </svg>
  );
}
