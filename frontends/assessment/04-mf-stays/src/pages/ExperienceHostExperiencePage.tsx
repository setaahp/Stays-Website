import { useSaveAndExit, WizardFooterBar } from '../components/becomeHost';
import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  BookOpen,
  Camera,
  ChevronLeft,
  ClipboardList,
  Image as ImageIcon,
  LogOut,
  MapPin,
  Minus,
  Plus,
  Ticket,
  User,
} from 'lucide-react';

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

const FIELD_LABELS: Record<ExperienceCategoryId, string> = {
  'city-tour': 'تور شهری و راهنمایی',
  'food-cooking': 'آشپزی و غذا',
  'art-culture': 'هنر و فرهنگ',
  'nature-outdoor': 'طبیعت و فضای باز',
  workshop: 'کارگاه‌های آموزشی',
  music: 'موسیقی',
  sports: 'ورزش',
  photography: 'عکاسی',
  'history-architecture': 'تاریخ و معماری',
  nightlife: 'سرگرمی شبانه',
};

function isExperienceCategoryId(value: string): value is ExperienceCategoryId {
  return value in FIELD_LABELS;
}

function getFieldLabel(): string {
  try {
    const subRaw = sessionStorage.getItem('exp_subcategory');
    if (subRaw) {
      const sub = JSON.parse(subRaw) as { categoryId?: string; categoryLabel?: string };
      if (sub.categoryId && isExperienceCategoryId(sub.categoryId)) {
        return FIELD_LABELS[sub.categoryId];
      }
      if (sub.categoryLabel?.trim()) return sub.categoryLabel.trim();
    }
  } catch {
    /* ignore */
  }
  try {
    const raw = sessionStorage.getItem('exp_category');
    if (!raw) return FIELD_LABELS['city-tour'];
    const parsed = JSON.parse(raw) as { id?: string; label?: string };
    const id = parsed.id && isExperienceCategoryId(parsed.id) ? parsed.id : 'city-tour';
    return FIELD_LABELS[id] || parsed.label || FIELD_LABELS['city-tour'];
  } catch {
    return FIELD_LABELS['city-tour'];
  }
}

const SIDEBAR_STEPS = [
  { id: 'about', icon: User, active: true },
  { id: 'location', icon: MapPin, active: false },
  { id: 'photos', icon: ImageIcon, active: false },
  { id: 'description', icon: BookOpen, active: false },
  { id: 'cover', icon: Camera, active: false },
  { id: 'details', icon: ClipboardList, active: false },
  { id: 'pricing', icon: Ticket, active: false },
] as const;

export function ExperienceHostExperiencePage() {
  const { id } = useParams();
  const saveAndExit = useSaveAndExit({ flow: 'experience', step: 'host-experience' });
  const navigate = useNavigate();
  const [years, setYears] = useState(1);
  const fieldLabel = useMemo(() => getFieldLabel(), []);
  const question = `چند سال است که در زمینه ${fieldLabel} فعالیت داشته‌اید؟`;

  function adjust(delta: number) {
    setYears(prev => Math.max(0, Math.min(60, prev + delta)));
  }

  function handleNext() {
    sessionStorage.setItem('exp_years_experience', String(years));
    navigate(`/experiences/become-a-host/${id}/host-qualifications`);
  }

  return (
    <div dir="rtl" className="exp-he-root" style={{ fontFamily: "'Vazirmatn', Tahoma, sans-serif" }}>
      <aside className="exp-he-sidebar" aria-label="مراحل">
        <a href="/" className="exp-he-logo" aria-label="صفحه اصلی">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="28" height="28" aria-hidden="true">
            <path
              d="M16 1C9.925 1 5 5.925 5 12c0 3.516 1.613 6.664 4.15 8.78L16 31l6.85-10.22C25.387 18.664 27 15.516 27 12c0-6.075-4.925-11-11-11zm0 15.5a4.5 4.5 0 1 1 0-9 4.5 4.5 0 0 1 0 9z"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="1.8"
            />
          </svg>
        </a>

        <nav className="exp-he-steps">
          {SIDEBAR_STEPS.map(step => {
            const Icon = step.icon;
            return (
              <button
                key={step.id}
                type="button"
                className={`exp-he-step${step.active ? ' exp-he-step--active' : ''}`}
                aria-current={step.active ? 'step' : undefined}
                aria-label={step.id}
              >
                <Icon size={20} strokeWidth={1.8} />
              </button>
            );
          })}
        </nav>

        <button
          type="button"
          className="exp-he-exit"
          onClick={() => navigate('/host/become')}
          aria-label="خروج"
        >
          <LogOut size={24} color="#FFFFFF" strokeWidth={1.8} />
        </button>
      </aside>

      <div className="exp-he-main">
        <header className="exp-he-topbar">
          <div className="exp-he-topbar-right">
            <button
              type="button"
              className="exp-he-back"
              onClick={() => navigate(`/experiences/become-a-host/${id}/intro`)}
              aria-label="بازگشت"
            >
              <ChevronLeft size={20} color="#222222" strokeWidth={2} style={{ transform: 'scaleX(-1)' }} />
            </button>
            <div className="exp-he-step-meta">
              <span className="exp-he-step-title">درباره شما</span>
              <span className="exp-he-step-count">مرحله ۱ از ۷</span>
            </div>
          </div>
          <button type="button" className="exp-he-save" onClick={saveAndExit}>
            ذخیره و خروج
          </button>
        </header>

        <main className="exp-he-content">
          <h1 className="exp-he-question">{question}</h1>

          <div className="exp-he-stepper">
            <button
              type="button"
              className="exp-he-circle-btn"
              onClick={() => adjust(-1)}
              aria-label="کاهش"
              disabled={years <= 0}
            >
              <Minus size={20} strokeWidth={2.2} />
            </button>
            <span className="exp-he-years" aria-live="polite">
              {years}
            </span>
            <button
              type="button"
              className="exp-he-circle-btn"
              onClick={() => adjust(1)}
              aria-label="افزایش"
              disabled={years >= 60}
            >
              <Plus size={20} strokeWidth={2.2} />
            </button>
          </div>
        </main>

        <WizardFooterBar onNext={handleNext} />
      </div>

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Vazirmatn:wght@400;500;600;700;800&display=swap');

        .exp-he-root {
          display: flex;
          min-height: 100vh;
          background: #FFFFFF;
        }

        .exp-he-sidebar {
          width: 90px;
          flex-shrink: 0;
          min-height: 100vh;
          background: #111111;
          display: flex;
          flex-direction: column;
          align-items: center;
          padding: 24px 0;
          gap: 24px;
          box-sizing: border-box;
        }

        .exp-he-logo {
          display: flex;
          align-items: center;
          justify-content: center;
        }

        .exp-he-steps {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 16px;
        }

        .exp-he-step {
          width: 44px;
          height: 44px;
          border-radius: 9999px;
          border: none;
          background: transparent;
          color: #717171;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          cursor: default;
          padding: 0;
        }
        .exp-he-step--active {
          background: #2A2A2A;
          color: #FFFFFF;
        }

        .exp-he-exit {
          margin-top: auto;
          border: none;
          background: transparent;
          cursor: pointer;
          padding: 8px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
        }
        .exp-he-exit:hover { opacity: 0.85; }

        .exp-he-main {
          flex: 1;
          min-width: 0;
          display: flex;
          flex-direction: column;
          background: #FFFFFF;
        }

        .exp-he-topbar {
          padding: 24px 40px;
          display: flex;
          justify-content: space-between;
          align-items: center;
          flex-shrink: 0;
        }
        .exp-he-topbar-right {
          display: flex;
          align-items: center;
          gap: 12px;
        }
        .exp-he-back {
          width: 40px;
          height: 40px;
          border-radius: 9999px;
          border: 1px solid #DDDDDD;
          background: #FFFFFF;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          padding: 0;
        }
        .exp-he-back:hover {
          border-color: #222222;
          background: #F7F7F7;
        }

        .exp-he-step-meta {
          display: flex;
          align-items: center;
          gap: 8px;
        }
        .exp-he-step-title {
          font-size: 16px;
          font-weight: 700;
          color: #222222;
        }
        .exp-he-step-count {
          font-size: 15px;
          color: #717171;
        }

        .exp-he-save {
          background: #F7F7F7;
          border: none;
          border-radius: 9999px;
          padding: 10px 20px;
          font-weight: 600;
          color: #222222;
          font-size: 14px;
          cursor: pointer;
          font-family: inherit;
        }
        .exp-he-save:hover { background: #EBEBEB; }

        .exp-he-content {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          padding: 40px 40px 120px;
          max-width: 650px;
          width: 100%;
          margin: 0 auto;
          text-align: center;
          box-sizing: border-box;
        }

        .exp-he-question {
          font-size: clamp(24px, 3vw, 34px);
          font-weight: 800;
          color: #222222;
          line-height: 1.3;
          margin: 0 0 48px;
        }

        .exp-he-stepper {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 24px;
        }

        .exp-he-circle-btn {
          width: 44px;
          height: 44px;
          border-radius: 9999px;
          border: 1px solid #DDDDDD;
          background: #FFFFFF;
          color: #222222;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          padding: 0;
          transition: border-color .15s, background-color .15s;
        }
        .exp-he-circle-btn:hover:not(:disabled) {
          border-color: #222222;
          background: #F7F7F7;
        }
        .exp-he-circle-btn:disabled {
          opacity: 0.4;
          cursor: not-allowed;
        }

        .exp-he-years {
          font-size: 64px;
          font-weight: 800;
          color: #222222;
          width: 100px;
          text-align: center;
          line-height: 1;
          font-variant-numeric: tabular-nums;
        }

        @media (max-width: 700px) {
          .exp-he-sidebar { width: 72px; }
          .exp-he-topbar { padding: 20px; }
        }
      `}</style>
    </div>
  );
}
