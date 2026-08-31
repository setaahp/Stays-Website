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

type ServiceCategory = {
  id: ServiceCategoryId;
  label: string;
  icon: React.ReactNode;
};

const CATEGORIES: ServiceCategory[] = [
  { id: 'catering', label: 'کترینگ', icon: <CateringIcon /> },
  { id: 'chef', label: 'آشپز خصوصی', icon: <ChefIcon /> },
  { id: 'hair', label: 'آرایش مو', icon: <HairIcon /> },
  { id: 'makeup', label: 'آرایش صورت', icon: <MakeupIcon /> },
  { id: 'massage', label: 'ماساژ', icon: <MassageIcon /> },
  { id: 'training', label: 'مربی شخصی', icon: <TrainingIcon /> },
  { id: 'photography', label: 'عکاسی', icon: <PhotographyIcon /> },
  { id: 'prepared-meals', label: 'غذای آماده', icon: <PreparedMealsIcon /> },
  { id: 'spa', label: 'خدمات اسپا', icon: <SpaIcon /> },
];

export function ServiceCategoryPage() {
  const { id } = useParams();
  const saveAndExit = useSaveAndExit({ flow: 'service', step: 'category' });
  const navigate = useNavigate();
  const [selected, setSelected] = useState<ServiceCategoryId | null>(null);

  function handleNext() {
    if (!selected) return;
    const label = CATEGORIES.find(c => c.id === selected)?.label ?? selected;
    sessionStorage.setItem('svc_category', JSON.stringify({ id: selected, label }));
    navigate(`/services/become-a-host/${id}/location`);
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
          className="svc-back-btn"
          onClick={() => navigate('/host/become')}
        >
          بازگشت
        </button>
      </header>

      <main
        style={{
          flex: 1,
          maxWidth: 1300,
          width: '100%',
          margin: '0 auto',
          padding: '60px 40px 120px',
          boxSizing: 'border-box',
        }}
      >
        <h1
          style={{
            fontSize: 'clamp(28px, 4vw, 48px)',
            fontWeight: 800,
            color: '#222222',
            lineHeight: 1.2,
            margin: '0 0 60px',
            textAlign: 'center',
          }}
        >
          کدام سرویس را
          <br />
          ارائه می‌دهید؟
        </h1>

        <div className="svc-grid">
          {CATEGORIES.map(item => {
            const isSelected = selected === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSelected(item.id)}
                className={`svc-card${isSelected ? ' svc-card--selected' : ''}`}
                aria-pressed={isSelected}
              >
                <span className="svc-card__icon" aria-hidden>
                  {item.icon}
                </span>
                <span className="svc-card__label">{item.label}</span>
              </button>
            );
          })}
        </div>
      </main>

      <div className="svc-next-wrap">
        <button
          type="button"
          disabled={!selected}
          onClick={handleNext}
          className={`svc-next-btn${selected ? ' svc-next-btn--active' : ''}`}
        >
          بعدی
        </button>
      </div>

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Vazirmatn:wght@400;500;600;700;800&display=swap');

        .svc-back-btn {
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
        .svc-back-btn:hover { background: #EBEBEB; }

        .svc-grid {
          display: grid;
          grid-template-columns: repeat(5, 1fr);
          gap: 24px;
        }

        .svc-card {
          border: 1px solid #DDDDDD;
          border-radius: 16px;
          padding: 32px 20px;
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 20px;
          cursor: pointer;
          background: #FFFFFF;
          font-family: inherit;
          transition: border-color .15s, box-shadow .15s, background-color .15s;
        }
        .svc-card:hover {
          border-color: #222222;
          box-shadow: 0 4px 16px rgba(0,0,0,0.08);
        }
        .svc-card--selected {
          border-width: 2px;
          border-color: #222222;
          box-shadow: 0 4px 16px rgba(0,0,0,0.08);
        }

        .svc-card__icon {
          width: 90px;
          height: 90px;
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .svc-card__icon svg {
          width: 90px;
          height: 90px;
        }

        .svc-card__label {
          font-size: 18px;
          font-weight: 700;
          color: #222222;
          text-align: center;
          line-height: 1.3;
        }

        .svc-next-wrap {
          position: fixed;
          bottom: 32px;
          inset-inline-start: 40px;
          z-index: 10;
        }

        .svc-next-btn {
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
        .svc-next-btn--active {
          background: #222222;
          color: #FFFFFF;
          cursor: pointer;
        }
        .svc-next-btn--active:hover {
          background: #333333;
        }

        @media (max-width: 1100px) {
          .svc-grid { grid-template-columns: repeat(3, 1fr); }
        }
        @media (max-width: 700px) {
          .svc-grid { grid-template-columns: repeat(2, 1fr); gap: 16px; }
          .svc-next-wrap { inset-inline-start: 20px; bottom: 20px; }
        }
      `}</style>
    </div>
  );
}

/* ── Soft 3D illustrated icons ── */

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
