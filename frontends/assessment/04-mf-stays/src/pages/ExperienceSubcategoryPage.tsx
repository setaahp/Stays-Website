import { useSaveAndExit } from '../components/becomeHost';
import { useMemo, useState } from 'react';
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

type SubOption = {
  id: string;
  label: string;
};

type CategoryConfig = {
  label: string;
  preview: React.ReactNode;
  options: SubOption[];
};

const SUBCATEGORY_MAP: Record<ExperienceCategoryId, CategoryConfig> = {
  'city-tour': {
    label: 'تور شهری',
    preview: <CityTourIcon />,
    options: [
      { id: 'cultural-tour', label: 'تور فرهنگی' },
      { id: 'landmark-tour', label: 'تور بناهای تاریخی' },
      { id: 'museum-tour', label: 'تور موزه' },
      { id: 'walking-tour', label: 'تور پیاده‌روی' },
    ],
  },
  'food-cooking': {
    label: 'آشپزی و غذا',
    preview: <FoodCookingIcon />,
    options: [
      { id: 'dining', label: 'تجربه غذاخوری' },
      { id: 'cooking-class', label: 'کلاس آشپزی' },
      { id: 'food-tour', label: 'تور غذا' },
      { id: 'tasting', label: 'چشیدن غذا' },
    ],
  },
  'art-culture': {
    label: 'هنر و فرهنگ',
    preview: <ArtCultureIcon />,
    options: [
      { id: 'architecture-tour', label: 'تور معماری' },
      { id: 'art-workshop', label: 'کارگاه هنری' },
      { id: 'gallery-tour', label: 'تور گالری' },
      { id: 'shopping-fashion', label: 'تجربه خرید و مد' },
    ],
  },
  'nature-outdoor': {
    label: 'طبیعت‌گردی',
    preview: <NatureOutdoorIcon />,
    options: [
      { id: 'outdoor', label: 'تجربه فضای باز' },
      { id: 'flying', label: 'تجربه پرواز' },
      { id: 'water-sport', label: 'ورزش آبی' },
      { id: 'wildlife', label: 'تجربه حیات‌وحش' },
    ],
  },
  workshop: {
    label: 'کارگاه آموزشی',
    preview: <WorkshopIcon />,
    options: [
      { id: 'craft-workshop', label: 'کارگاه صنایع‌دستی' },
      { id: 'writing-workshop', label: 'کارگاه نویسندگی' },
      { id: 'tech-workshop', label: 'کارگاه فناوری' },
      { id: 'business-workshop', label: 'کارگاه کسب‌وکار' },
    ],
  },
  music: {
    label: 'موسیقی',
    preview: <MusicIcon />,
    options: [
      { id: 'live-concert', label: 'کنسرت زنده' },
      { id: 'music-workshop', label: 'کارگاه موسیقی' },
      { id: 'music-club-tour', label: 'تور کلاب موسیقی' },
      { id: 'instrument-lesson', label: 'درس ساز' },
    ],
  },
  sports: {
    label: 'ورزش',
    preview: <SportsIcon />,
    options: [
      { id: 'wellness', label: 'تجربه سلامتی' },
      { id: 'beauty', label: 'تجربه زیبایی' },
      { id: 'workout', label: 'تمرین ورزشی' },
      { id: 'team-sport', label: 'ورزش تیمی' },
    ],
  },
  photography: {
    label: 'عکاسی',
    preview: <PhotographyIcon />,
    options: [
      { id: 'urban-photo-tour', label: 'تور عکاسی شهری' },
      { id: 'nature-photo-tour', label: 'تور عکاسی طبیعت' },
      { id: 'photo-workshop', label: 'کارگاه عکاسی' },
      { id: 'portrait-session', label: 'عکاسی پرتره' },
    ],
  },
  'history-architecture': {
    label: 'تاریخ و معماری',
    preview: <HistoryArchitectureIcon />,
    options: [
      { id: 'historical-tour', label: 'تور تاریخی' },
      { id: 'architecture-tour', label: 'تور معماری' },
      { id: 'ancient-sites', label: 'تور بناهای باستانی' },
      { id: 'old-neighborhoods', label: 'تور محله‌های قدیمی' },
    ],
  },
  nightlife: {
    label: 'سرگرمی شبانه',
    preview: <NightlifeIcon />,
    options: [
      { id: 'bar-tour', label: 'تور بارها' },
      { id: 'nightclub', label: 'کلاب شبانه' },
      { id: 'live-event', label: 'رویداد زنده' },
      { id: 'night-street-tour', label: 'تور خیابانی شبانه' },
    ],
  },
};

function isExperienceCategoryId(value: string): value is ExperienceCategoryId {
  return value in SUBCATEGORY_MAP;
}

function readStoredCategory(): ExperienceCategoryId {
  try {
    const raw = sessionStorage.getItem('exp_category');
    if (!raw) return 'city-tour';
    const parsed = JSON.parse(raw) as { id?: string };
    if (parsed.id && isExperienceCategoryId(parsed.id)) return parsed.id;
  } catch {
    /* ignore */
  }
  return 'city-tour';
}

export function ExperienceSubcategoryPage() {
  const { id } = useParams();
  const saveAndExit = useSaveAndExit({ flow: 'experience', step: 'subcategory' });
  const navigate = useNavigate();
  const categoryId = useMemo(() => readStoredCategory(), []);
  const config = SUBCATEGORY_MAP[categoryId];
  const [selected, setSelected] = useState<string | null>(null);

  function handleNext() {
    if (!selected) return;
    const label = config.options.find(o => o.id === selected)?.label ?? selected;
    sessionStorage.setItem(
      'exp_subcategory',
      JSON.stringify({
        id: selected,
        label,
        categoryId,
        categoryLabel: config.label,
      }),
    );
    navigate(`/experiences/become-a-host/${id}/location`);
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
          className="exp-sub-back-btn"
          onClick={() => navigate(`/experiences/become-a-host/${id}/category`)}
        >
          بازگشت
        </button>
      </header>

      <main className="exp-sub-main">
        <section className="exp-sub-copy">
          <h1 className="exp-sub-title">
            تجربه خود را
            <br />
            چگونه توصیف می‌کنید؟
          </h1>

          <div className="exp-sub-options">
            {config.options.map(option => {
              const isSelected = selected === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => setSelected(option.id)}
                  className={`exp-sub-option${isSelected ? ' exp-sub-option--selected' : ''}`}
                  aria-pressed={isSelected}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
        </section>

        <aside className="exp-sub-preview-col">
          <div className="exp-sub-preview-card">
            <div className="exp-sub-preview-image" aria-hidden>
              {config.preview}
            </div>
            <p className="exp-sub-preview-label">{config.label}</p>
          </div>
        </aside>
      </main>

      <div className="exp-sub-next-wrap">
        <button
          type="button"
          disabled={!selected}
          onClick={handleNext}
          className={`exp-sub-next-btn${selected ? ' exp-sub-next-btn--active' : ''}`}
        >
          بعدی
        </button>
      </div>

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Vazirmatn:wght@400;500;600;700;800&display=swap');

        .exp-sub-back-btn {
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
        .exp-sub-back-btn:hover { background: #EBEBEB; }

        .exp-sub-main {
          flex: 1;
          max-width: 1300px;
          width: 100%;
          margin: 0 auto;
          padding: 60px 40px 120px;
          box-sizing: border-box;
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 48px;
          align-items: center;
        }

        .exp-sub-copy {
          min-width: 0;
        }

        .exp-sub-title {
          margin: 0 0 40px;
          font-size: clamp(28px, 4vw, 48px);
          font-weight: 800;
          color: #222222;
          line-height: 1.2;
        }

        .exp-sub-options {
          display: grid;
          grid-template-columns: repeat(2, 1fr);
          gap: 16px;
          max-width: 700px;
        }

        .exp-sub-option {
          border: 1px solid #DDDDDD;
          border-radius: 16px;
          padding: 24px;
          text-align: center;
          font-size: 18px;
          font-weight: 700;
          color: #222222;
          cursor: pointer;
          background: #FFFFFF;
          font-family: inherit;
          line-height: 1.35;
          transition: border-color .15s, box-shadow .15s;
        }
        .exp-sub-option:hover {
          border-color: #222222;
        }
        .exp-sub-option--selected {
          border-width: 2px;
          border-color: #222222;
        }

        .exp-sub-preview-col {
          display: flex;
          justify-content: center;
          align-items: center;
        }

        .exp-sub-preview-card {
          width: 100%;
          max-width: 320px;
          background: #FFFFFF;
          border: 1px solid #EBEBEB;
          border-radius: 20px;
          padding: 24px;
          box-shadow: 0 8px 28px rgba(0, 0, 0, 0.08);
          text-align: center;
        }

        .exp-sub-preview-image {
          width: 100%;
          aspect-ratio: 1 / 1;
          border-radius: 12px;
          background: #F7F7F7;
          display: flex;
          align-items: center;
          justify-content: center;
          overflow: hidden;
        }
        .exp-sub-preview-image svg {
          width: 72%;
          height: 72%;
        }

        .exp-sub-preview-label {
          margin: 16px 0 0;
          font-size: 22px;
          font-weight: 700;
          color: #222222;
          line-height: 1.35;
        }

        .exp-sub-next-wrap {
          position: fixed;
          bottom: 32px;
          inset-inline-start: 40px;
          z-index: 10;
        }

        .exp-sub-next-btn {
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
        .exp-sub-next-btn--active {
          background: #222222;
          color: #FFFFFF;
          cursor: pointer;
        }
        .exp-sub-next-btn--active:hover {
          background: #333333;
        }

        @media (max-width: 960px) {
          .exp-sub-main {
            grid-template-columns: 1fr;
            padding: 40px 24px 120px;
          }
          .exp-sub-preview-col { order: -1; }
          .exp-sub-options { max-width: none; }
          .exp-sub-next-wrap { inset-inline-start: 20px; bottom: 20px; }
        }
      `}</style>
    </div>
  );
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
