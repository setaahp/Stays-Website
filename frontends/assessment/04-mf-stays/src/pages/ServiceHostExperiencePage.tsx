import { useSaveAndExit, WizardFooterBar } from '../components/becomeHost';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ChevronLeft,
  ClipboardList,
  Image as ImageIcon,
  List,
  LogOut,
  MapPin,
  Minus,
  Plus,
  User,
} from 'lucide-react';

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

const ROLE_LABELS: Record<ServiceCategoryId, string> = {
  catering: 'ارائه‌دهنده کترینگ',
  chef: 'آشپز خصوصی',
  hair: 'آرایشگر مو',
  makeup: 'آرایشگر صورت',
  massage: 'ماساژور',
  training: 'مربی شخصی',
  photography: 'عکاس',
  'prepared-meals': 'تهیه‌کننده غذای آماده',
  spa: 'ارائه‌دهنده خدمات اسپا',
};

function getRoleLabel(): string {
  try {
    const raw = sessionStorage.getItem('svc_category');
    if (!raw) return ROLE_LABELS.chef;
    const parsed = JSON.parse(raw) as { id?: string };
    const id = (parsed.id as ServiceCategoryId) || 'chef';
    return ROLE_LABELS[id] || ROLE_LABELS.chef;
  } catch {
    return ROLE_LABELS.chef;
  }
}

const SIDEBAR_STEPS = [
  { id: 'about', icon: User, active: true },
  { id: 'location', icon: MapPin, active: false },
  { id: 'photos', icon: ImageIcon, active: false },
  { id: 'details', icon: List, active: false },
  { id: 'review', icon: ClipboardList, active: false },
] as const;

export function ServiceHostExperiencePage() {
  const { id } = useParams();
  const saveAndExit = useSaveAndExit({ flow: 'service', step: 'host-experience' });
  const navigate = useNavigate();
  const [years, setYears] = useState(1);
  const [roleLabel] = useState(() => getRoleLabel());

  function adjust(delta: number) {
    setYears(prev => Math.max(0, Math.min(60, prev + delta)));
  }

  function handleNext() {
    sessionStorage.setItem('svc_years_experience', String(years));
    navigate(`/services/become-a-host/${id}/host-qualifications`);
  }

  return (
    <div
      dir="rtl"
      className="svc-he-root"
      style={{ fontFamily: "'Vazirmatn', Tahoma, sans-serif" }}
    >
      <aside className="svc-he-sidebar" aria-label="مراحل">
        <a href="/" className="svc-he-logo" aria-label="صفحه اصلی">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="28" height="28" aria-hidden="true">
            <path
              d="M16 1C9.925 1 5 5.925 5 12c0 3.516 1.613 6.664 4.15 8.78L16 31l6.85-10.22C25.387 18.664 27 15.516 27 12c0-6.075-4.925-11-11-11zm0 15.5a4.5 4.5 0 1 1 0-9 4.5 4.5 0 0 1 0 9z"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="1.8"
            />
          </svg>
        </a>

        <nav className="svc-he-steps">
          {SIDEBAR_STEPS.map(step => {
            const Icon = step.icon;
            return (
              <button
                key={step.id}
                type="button"
                className={`svc-he-step${step.active ? ' svc-he-step--active' : ''}`}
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
          className="svc-he-exit"
          onClick={() => navigate('/host/become')}
          aria-label="خروج"
        >
          <LogOut size={24} color="#FFFFFF" strokeWidth={1.8} />
        </button>
      </aside>

      <div className="svc-he-main">
        <header className="svc-he-topbar">
          <div className="svc-he-topbar-right">
            <button
              type="button"
              className="svc-he-back"
              onClick={() => navigate(`/services/become-a-host/${id}/intro`)}
              aria-label="بازگشت"
            >
              <ChevronLeft size={20} color="#222222" strokeWidth={2} style={{ transform: 'scaleX(-1)' }} />
            </button>
            <div className="svc-he-step-meta">
              <span className="svc-he-step-title">درباره شما</span>
              <span className="svc-he-step-count">مرحله ۱ از ۶</span>
            </div>
          </div>
          <button type="button" className="svc-he-save" onClick={saveAndExit}>
            ذخیره و خروج
          </button>
        </header>

        <main className="svc-he-content">
          <h1 className="svc-he-question">
            چند سال است که {roleLabel} هستید؟
          </h1>

          <div className="svc-he-stepper">
            <button
              type="button"
              className="svc-he-circle-btn"
              onClick={() => adjust(-1)}
              aria-label="کاهش"
              disabled={years <= 0}
            >
              <Minus size={20} strokeWidth={2.2} />
            </button>
            <span className="svc-he-years" aria-live="polite">
              {years}
            </span>
            <button
              type="button"
              className="svc-he-circle-btn"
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

        .svc-he-root {
          display: flex;
          min-height: 100vh;
          background: #FFFFFF;
        }

        .svc-he-sidebar {
          width: 90px;
          flex-shrink: 0;
          min-height: 100vh;
          background: #111111;
          display: flex;
          flex-direction: column;
          align-items: center;
          padding: 24px 0;
          gap: 32px;
          box-sizing: border-box;
        }

        .svc-he-logo {
          display: flex;
          align-items: center;
          justify-content: center;
        }

        .svc-he-steps {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 16px;
        }

        .svc-he-step {
          width: 48px;
          height: 48px;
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
        .svc-he-step--active {
          background: #2A2A2A;
          color: #FFFFFF;
        }

        .svc-he-exit {
          margin-top: auto;
          border: none;
          background: transparent;
          cursor: pointer;
          padding: 8px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
        }
        .svc-he-exit:hover { opacity: 0.85; }

        .svc-he-main {
          flex: 1;
          min-width: 0;
          display: flex;
          flex-direction: column;
          background: #FFFFFF;
        }

        .svc-he-topbar {
          padding: 24px 40px;
          display: flex;
          justify-content: space-between;
          align-items: center;
          flex-shrink: 0;
        }
        .svc-he-topbar-right {
          display: flex;
          align-items: center;
          gap: 12px;
        }
        .svc-he-back {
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
        .svc-he-back:hover {
          border-color: #222222;
          background: #F7F7F7;
        }

        .svc-he-step-meta {
          display: flex;
          align-items: center;
          gap: 8px;
        }
        .svc-he-step-title {
          font-size: 16px;
          font-weight: 700;
          color: #222222;
        }
        .svc-he-step-count {
          font-size: 15px;
          color: #717171;
        }

        .svc-he-save {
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
        .svc-he-save:hover { background: #EBEBEB; }

        .svc-he-content {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          padding: 40px 40px 120px;
          max-width: 600px;
          width: 100%;
          margin: 0 auto;
          text-align: center;
          box-sizing: border-box;
        }

        .svc-he-question {
          font-size: clamp(24px, 3vw, 34px);
          font-weight: 800;
          color: #222222;
          line-height: 1.3;
          margin: 0 0 48px;
        }

        .svc-he-stepper {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 24px;
        }

        .svc-he-circle-btn {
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
        .svc-he-circle-btn:hover:not(:disabled) {
          border-color: #222222;
          background: #F7F7F7;
        }
        .svc-he-circle-btn:disabled {
          opacity: 0.4;
          cursor: not-allowed;
        }

        .svc-he-years {
          font-size: 64px;
          font-weight: 800;
          color: #222222;
          width: 100px;
          text-align: center;
          line-height: 1;
          font-variant-numeric: tabular-nums;
        }

        @media (max-width: 700px) {
          .svc-he-sidebar { width: 72px; }
          .svc-he-topbar { padding: 20px; }
        }
      `}</style>
    </div>
  );
}
