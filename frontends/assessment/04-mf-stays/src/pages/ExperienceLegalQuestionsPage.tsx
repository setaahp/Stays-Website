import { useSaveAndExit, WizardFooterBar } from '../components/becomeHost';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  BookOpen,
  Camera,
  ChevronLeft,
  ClipboardList,
  Image as ImageIcon,
  LogOut,
  MapPin,
  Ticket,
  User,
} from 'lucide-react';

const SIDEBAR_STEPS = [
  { id: 'about', icon: User, active: false },
  { id: 'location', icon: MapPin, active: false },
  { id: 'photos', icon: ImageIcon, active: false },
  { id: 'itinerary', icon: BookOpen, active: false },
  { id: 'cover', icon: Camera, active: false },
  { id: 'details', icon: ClipboardList, active: true },
  { id: 'pricing', icon: Ticket, active: false },
] as const;

function getAvatarLetter(): string {
  try {
    const raw = sessionStorage.getItem('exp_host_name') || sessionStorage.getItem('svc_host_name');
    if (raw?.trim()) return raw.trim().charAt(0);
  } catch {
    /* ignore */
  }
  return 'م';
}

function loadAnswers(): { vehicleProvided: boolean | null; licensedTransport: boolean | null } {
  try {
    const raw = sessionStorage.getItem('exp_legal_questions');
    if (raw) {
      const parsed = JSON.parse(raw) as {
        vehicleProvided?: boolean;
        licensedTransport?: boolean;
      };
      return {
        vehicleProvided:
          typeof parsed.vehicleProvided === 'boolean' ? parsed.vehicleProvided : null,
        licensedTransport:
          typeof parsed.licensedTransport === 'boolean' ? parsed.licensedTransport : null,
      };
    }
  } catch {
    /* ignore */
  }
  return { vehicleProvided: null, licensedTransport: null };
}

function YesNoButtons({
  value,
  onChange,
  name,
}: {
  value: boolean | null;
  onChange: (next: boolean) => void;
  name: string;
}) {
  return (
    <div className="exp-lq-yesno" role="group" aria-label={name}>
      {[
        { label: 'بله', answer: true },
        { label: 'خیر', answer: false },
      ].map(option => (
        <button
          key={option.label}
          type="button"
          className={`exp-lq-choice${value === option.answer ? ' exp-lq-choice--selected' : ''}`}
          onClick={() => onChange(option.answer)}
          aria-pressed={value === option.answer}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

export function ExperienceLegalQuestionsPage() {
  const { id } = useParams();
  const saveAndExit = useSaveAndExit({ flow: 'experience', step: 'legal-questions' });
  const navigate = useNavigate();
  const [avatarLetter] = useState(() => getAvatarLetter());
  const [vehicleProvided, setVehicleProvided] = useState<boolean | null>(
    () => loadAnswers().vehicleProvided,
  );
  const [licensedTransport, setLicensedTransport] = useState<boolean | null>(
    () => loadAnswers().licensedTransport,
  );

  const canProceed = vehicleProvided !== null && licensedTransport !== null;

  function handleAgree() {
    if (!canProceed) return;
    sessionStorage.setItem(
      'exp_legal_questions',
      JSON.stringify({ vehicleProvided, licensedTransport }),
    );
    navigate(`/experiences/become-a-host/${id}/included-items`);
  }

  return (
    <div dir="rtl" className="exp-lq-root" style={{ fontFamily: "'Vazirmatn', Tahoma, sans-serif" }}>
      <aside className="exp-lq-sidebar" aria-label="مراحل">
        <a href="/" className="exp-lq-logo" aria-label="صفحه اصلی">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="28" height="28" aria-hidden="true">
            <path
              d="M16 1C9.925 1 5 5.925 5 12c0 3.516 1.613 6.664 4.15 8.78L16 31l6.85-10.22C25.387 18.664 27 15.516 27 12c0-6.075-4.925-11-11-11zm0 15.5a4.5 4.5 0 1 1 0-9 4.5 4.5 0 0 1 0 9z"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="1.8"
            />
          </svg>
        </a>
        <div className="exp-lq-sidebar-avatar" aria-hidden>
          {avatarLetter}
        </div>
        <nav className="exp-lq-steps">
          {SIDEBAR_STEPS.map(step => {
            const Icon = step.icon;
            return (
              <button
                key={step.id}
                type="button"
                className={`exp-lq-step${step.active ? ' exp-lq-step--active' : ''}`}
                aria-current={step.active ? 'step' : undefined}
                aria-label={step.id}
              >
                <Icon size={20} strokeWidth={1.8} />
              </button>
            );
          })}
        </nav>
        <button type="button" className="exp-lq-exit" onClick={() => navigate('/host/become')} aria-label="خروج">
          <LogOut size={24} color="#FFFFFF" strokeWidth={1.8} />
        </button>
      </aside>

      <div className="exp-lq-main">
        <header className="exp-lq-topbar">
          <div className="exp-lq-topbar-right">
            <button
              type="button"
              className="exp-lq-back"
              onClick={() => navigate(`/experiences/become-a-host/${id}/pricing`)}
              aria-label="بازگشت"
            >
              <ChevronLeft size={20} color="#222222" strokeWidth={2} style={{ transform: 'scaleX(-1)' }} />
            </button>
            <div className="exp-lq-step-meta">
              <span className="exp-lq-step-title">جزئیات</span>
              <span className="exp-lq-step-count">مرحله ۶ از ۷</span>
            </div>
          </div>
          <button type="button" className="exp-lq-save-exit" onClick={saveAndExit}>
            ذخیره و خروج
          </button>
        </header>

        <main className="exp-lq-content">
          <h1 className="exp-lq-heading">آنچه ارائه می‌دهید را مشخص کنید</h1>
          <p className="exp-lq-subtitle">
            این به ما کمک می‌کند بدانیم آیا نیاز به بررسی مجوز، بیمه،
            <br />
            کیفیت و استانداردها داریم.
          </p>

          <div className="exp-lq-questions">
            <section className="exp-lq-question">
              <h2 className="exp-lq-question-text">
                آیا شما یا همراهان‌میزبان شما وسیله نقلیه‌ای برای جابه‌جایی مهمانان اداره می‌کنید
                <br />
                یا وسیله‌ای در اختیار آن‌ها قرار می‌دهید که خودشان رانندگی کنند؟
              </h2>
              <YesNoButtons
                name="vehicle-provided"
                value={vehicleProvided}
                onChange={setVehicleProvided}
              />
            </section>

            <section className="exp-lq-question">
              <h2 className="exp-lq-question-text">
                آیا از یک ارائه‌دهنده حمل‌ونقل شخص ثالث دارای مجوز استفاده می‌کنید؟
              </h2>
              <YesNoButtons
                name="licensed-transport"
                value={licensedTransport}
                onChange={setLicensedTransport}
              />
            </section>
          </div>
        </main>

        <WizardFooterBar
          onNext={handleAgree}
          nextLabel="موافقم"
          nextDisabled={!canProceed}
        />
      </div>

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Vazirmatn:wght@400;500;600;700;800&display=swap');
        .exp-lq-root { display: flex; min-height: 100vh; background: #FFFFFF; }
        .exp-lq-sidebar {
          width: 90px; flex-shrink: 0; min-height: 100vh; background: #111111;
          display: flex; flex-direction: column; align-items: center; padding: 24px 0; gap: 24px;
        }
        .exp-lq-logo { display: flex; align-items: center; justify-content: center; }
        .exp-lq-sidebar-avatar {
          width: 40px; height: 40px; border-radius: 9999px; background: #DCF5E3; color: #00A86B;
          font-size: 18px; font-weight: 700; display: inline-flex; align-items: center; justify-content: center;
        }
        .exp-lq-steps { display: flex; flex-direction: column; align-items: center; gap: 16px; }
        .exp-lq-step {
          width: 44px; height: 44px; border-radius: 9999px; border: none; background: transparent;
          color: #717171; display: inline-flex; align-items: center; justify-content: center; padding: 0;
        }
        .exp-lq-step--active { background: #2A2A2A; color: #FFFFFF; }
        .exp-lq-exit { margin-top: auto; border: none; background: transparent; cursor: pointer; padding: 8px; }
        .exp-lq-main { flex: 1; min-width: 0; display: flex; flex-direction: column; }
        .exp-lq-topbar {
          padding: 24px 40px; display: flex; justify-content: space-between; align-items: center; flex-shrink: 0;
        }
        .exp-lq-topbar-right { display: flex; align-items: center; gap: 12px; }
        .exp-lq-back {
          width: 40px; height: 40px; border-radius: 9999px; border: 1px solid #DDDDDD; background: #FFFFFF;
          display: inline-flex; align-items: center; justify-content: center; cursor: pointer; padding: 0;
        }
        .exp-lq-back:hover { border-color: #222222; background: #F7F7F7; }
        .exp-lq-step-meta { display: flex; align-items: center; gap: 8px; }
        .exp-lq-step-title { font-size: 16px; font-weight: 700; color: #222222; }
        .exp-lq-step-count { font-size: 15px; color: #717171; }
        .exp-lq-save-exit {
          background: #F7F7F7; border: none; border-radius: 9999px; padding: 10px 20px;
          font-weight: 600; color: #222222; font-size: 14px; cursor: pointer; font-family: inherit;
        }
        .exp-lq-save-exit:hover { background: #EBEBEB; }
        .exp-lq-content {
          width: 100%; max-width: 750px; margin: 0 auto; padding: 60px 40px 140px;
          text-align: center; box-sizing: border-box;
        }
        .exp-lq-heading {
          font-size: 34px; font-weight: 800; color: #222222; line-height: 1.25; margin: 0 0 12px;
        }
        .exp-lq-subtitle {
          font-size: 16px; color: #717171; line-height: 1.6; margin: 0 0 40px;
        }
        .exp-lq-questions { display: flex; flex-direction: column; gap: 32px; text-align: right; }
        .exp-lq-question-text {
          font-size: 18px; font-weight: 600; color: #222222; line-height: 1.5; margin: 0 0 16px;
        }
        .exp-lq-yesno { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
        .exp-lq-choice {
          border: 1px solid #DDDDDD; border-radius: 12px; padding: 20px; background: #FFFFFF;
          font-size: 18px; font-weight: 700; color: #222222; text-align: center; cursor: pointer;
          font-family: inherit; transition: border-color .15s, background-color .15s;
        }
        .exp-lq-choice:hover { border-color: #222222; }
        .exp-lq-choice--selected {
          border-width: 2px; border-color: #222222; background: #F7F7F7;
        }
        @media (max-width: 700px) {
          .exp-lq-content { padding-left: 20px; padding-right: 20px; }
          .exp-lq-heading { font-size: 28px; }
        }
      `}</style>
    </div>
  );
}
