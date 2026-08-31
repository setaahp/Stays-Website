import { useSaveAndExit, WizardFooterBar } from '../components/becomeHost';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  BookOpen,
  ChevronLeft,
  ClipboardList,
  Image as ImageIcon,
  LogOut,
  MapPin,
  Minus,
  Plus,
  Ticket,
  User,
  Users,
} from 'lucide-react';

const SIDEBAR_STEPS = [
  { id: 'about', icon: User, active: false },
  { id: 'location', icon: MapPin, active: false },
  { id: 'photos', icon: ImageIcon, active: false },
  { id: 'itinerary', icon: BookOpen, active: false },
  { id: 'group', icon: Users, active: true },
  { id: 'details', icon: ClipboardList, active: false },
  { id: 'pricing', icon: Ticket, active: false },
] as const;

function toPersianDigits(value: string | number): string {
  return String(value).replace(/\d/g, d => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);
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

function loadGroupSize(): number {
  try {
    const raw = sessionStorage.getItem('exp_group_size');
    if (raw) {
      const n = Number(raw);
      if (Number.isFinite(n) && n >= 1 && n <= 100) return n;
    }
  } catch {
    /* ignore */
  }
  return 10;
}

export function ExperienceGroupSizePage() {
  const { id } = useParams();
  const saveAndExit = useSaveAndExit({ flow: 'experience', step: 'group-size' });
  const navigate = useNavigate();
  const [avatarLetter] = useState(() => getAvatarLetter());
  const [guestCount, setGuestCount] = useState(() => loadGroupSize());

  function adjust(delta: number) {
    setGuestCount(prev => Math.max(1, Math.min(100, prev + delta)));
  }

  function handleNext() {
    sessionStorage.setItem('exp_group_size', String(guestCount));
    navigate(`/experiences/become-a-host/${id}/pricing`);
  }

  return (
    <div dir="rtl" className="exp-gs-root" style={{ fontFamily: "'Vazirmatn', Tahoma, sans-serif" }}>
      <aside className="exp-gs-sidebar" aria-label="مراحل">
        <a href="/" className="exp-gs-logo" aria-label="صفحه اصلی">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="28" height="28" aria-hidden="true">
            <path
              d="M16 1C9.925 1 5 5.925 5 12c0 3.516 1.613 6.664 4.15 8.78L16 31l6.85-10.22C25.387 18.664 27 15.516 27 12c0-6.075-4.925-11-11-11zm0 15.5a4.5 4.5 0 1 1 0-9 4.5 4.5 0 0 1 0 9z"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="1.8"
            />
          </svg>
        </a>
        <div className="exp-gs-sidebar-avatar" aria-hidden>
          {avatarLetter}
        </div>
        <nav className="exp-gs-steps">
          {SIDEBAR_STEPS.map(step => {
            const Icon = step.icon;
            return (
              <button
                key={step.id}
                type="button"
                className={`exp-gs-step${step.active ? ' exp-gs-step--active' : ''}`}
                aria-current={step.active ? 'step' : undefined}
                aria-label={step.id}
              >
                <Icon size={20} strokeWidth={1.8} />
              </button>
            );
          })}
        </nav>
        <button type="button" className="exp-gs-exit" onClick={() => navigate('/host/become')} aria-label="خروج">
          <LogOut size={24} color="#FFFFFF" strokeWidth={1.8} />
        </button>
      </aside>

      <div className="exp-gs-main">
        <header className="exp-gs-topbar">
          <div className="exp-gs-topbar-right">
            <button
              type="button"
              className="exp-gs-back"
              onClick={() => navigate(`/experiences/become-a-host/${id}/agenda`)}
              aria-label="بازگشت"
            >
              <ChevronLeft size={20} color="#222222" strokeWidth={2} style={{ transform: 'scaleX(-1)' }} />
            </button>
            <div className="exp-gs-step-meta">
              <span className="exp-gs-step-title">گروه</span>
              <span className="exp-gs-step-count">مرحله ۵ از ۷</span>
            </div>
          </div>
          <button type="button" className="exp-gs-save-exit" onClick={saveAndExit}>
            ذخیره و خروج
          </button>
        </header>

        <main className="exp-gs-content">
          <h1 className="exp-gs-heading">حداکثر تعداد مهمانان را تعیین کنید</h1>
          <p className="exp-gs-subtitle">
            این تعداد نشان می‌دهد چند مهمان می‌توانند در هر بار رزرو در این تجربه شرکت کنند.
          </p>

          <div className="exp-gs-stepper">
            <button
              type="button"
              className="exp-gs-stepper-btn"
              onClick={() => adjust(-1)}
              aria-label="کاهش"
            >
              <Minus size={18} color="#222222" strokeWidth={2} />
            </button>
            <span className="exp-gs-stepper-value">{toPersianDigits(guestCount)}</span>
            <button
              type="button"
              className="exp-gs-stepper-btn"
              onClick={() => adjust(1)}
              aria-label="افزایش"
            >
              <Plus size={18} color="#222222" strokeWidth={2} />
            </button>
          </div>
          <p className="exp-gs-stepper-label">مهمان</p>
        </main>

        <WizardFooterBar onNext={handleNext} />
      </div>

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Vazirmatn:wght@400;500;600;700;800&display=swap');

        .exp-gs-root { display: flex; min-height: 100vh; background: #FFFFFF; }
        .exp-gs-sidebar {
          width: 90px; flex-shrink: 0; min-height: 100vh; background: #111111;
          display: flex; flex-direction: column; align-items: center; padding: 24px 0; gap: 24px;
        }
        .exp-gs-logo { display: flex; align-items: center; justify-content: center; }
        .exp-gs-sidebar-avatar {
          width: 40px; height: 40px; border-radius: 9999px; background: #DCF5E3; color: #00A86B;
          font-size: 18px; font-weight: 700; display: inline-flex; align-items: center; justify-content: center;
        }
        .exp-gs-steps { display: flex; flex-direction: column; align-items: center; gap: 16px; }
        .exp-gs-step {
          width: 44px; height: 44px; border-radius: 9999px; border: none; background: transparent;
          color: #717171; display: inline-flex; align-items: center; justify-content: center; padding: 0;
        }
        .exp-gs-step--active { background: #2A2A2A; color: #FFFFFF; }
        .exp-gs-exit { margin-top: auto; border: none; background: transparent; cursor: pointer; padding: 8px; }
        .exp-gs-main { flex: 1; min-width: 0; display: flex; flex-direction: column; }
        .exp-gs-topbar {
          padding: 24px 40px; display: flex; justify-content: space-between; align-items: center; flex-shrink: 0;
        }
        .exp-gs-topbar-right { display: flex; align-items: center; gap: 12px; }
        .exp-gs-back {
          width: 40px; height: 40px; border-radius: 9999px; border: 1px solid #DDDDDD; background: #FFFFFF;
          display: inline-flex; align-items: center; justify-content: center; cursor: pointer; padding: 0;
        }
        .exp-gs-back:hover { border-color: #222222; background: #F7F7F7; }
        .exp-gs-step-meta { display: flex; align-items: center; gap: 8px; }
        .exp-gs-step-title { font-size: 16px; font-weight: 700; color: #222222; }
        .exp-gs-step-count { font-size: 15px; color: #717171; }
        .exp-gs-save-exit {
          background: #F7F7F7; border: none; border-radius: 9999px; padding: 10px 20px;
          font-weight: 600; color: #222222; font-size: 14px; cursor: pointer; font-family: inherit;
        }
        .exp-gs-save-exit:hover { background: #EBEBEB; }
        .exp-gs-content {
          width: 100%; max-width: 650px; margin: 0 auto; padding: 60px 40px 140px;
          text-align: center; box-sizing: border-box;
        }
        .exp-gs-heading {
          font-size: 32px; font-weight: 800; color: #222222; line-height: 1.25; margin: 0 0 12px;
        }
        .exp-gs-subtitle {
          font-size: 16px; color: #717171; line-height: 1.6; margin: 0 0 48px;
        }
        .exp-gs-stepper {
          display: flex; align-items: center; justify-content: center; gap: 24px;
        }
        .exp-gs-stepper-btn {
          width: 44px; height: 44px; border-radius: 9999px; border: 1px solid #DDDDDD;
          background: #FFFFFF; cursor: pointer; display: inline-flex; align-items: center; justify-content: center;
        }
        .exp-gs-stepper-btn:hover { border-color: #222222; background: #F7F7F7; }
        .exp-gs-stepper-value {
          font-size: 64px; font-weight: 800; color: #222222; min-width: 120px;
        }
        .exp-gs-stepper-label { font-size: 16px; color: #717171; margin: 16px 0 0; }
        @media (max-width: 700px) {
          .exp-gs-content { padding-left: 20px; padding-right: 20px; }
          .exp-gs-heading { font-size: 28px; }
        }
      `}</style>
    </div>
  );
}
