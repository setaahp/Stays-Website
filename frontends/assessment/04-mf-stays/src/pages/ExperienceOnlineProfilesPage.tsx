import { useSaveAndExit, WizardFooterBar, WizardFooterTextButton } from '../components/becomeHost';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  BookOpen,
  Camera,
  ChevronLeft,
  ClipboardList,
  Image as ImageIcon,
  Link2,
  LogOut,
  MapPin,
  Ticket,
  User,
  X,
} from 'lucide-react';

const SIDEBAR_STEPS = [
  { id: 'about', icon: User, active: true },
  { id: 'location', icon: MapPin, active: false },
  { id: 'photos', icon: ImageIcon, active: false },
  { id: 'description', icon: BookOpen, active: false },
  { id: 'cover', icon: Camera, active: false },
  { id: 'details', icon: ClipboardList, active: false },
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

function PlatformIconStack() {
  return (
    <div className="exp-op-stack" aria-hidden>
      <div className="exp-op-card exp-op-card--facebook">
        <svg viewBox="0 0 40 40" width="44" height="44" aria-hidden>
          <circle cx="20" cy="20" r="18" fill="#1877F2" />
          <text x="20" y="27" textAnchor="middle" fontSize="22" fontWeight="700" fill="#FFFFFF">
            f
          </text>
        </svg>
      </div>
      <div className="exp-op-card exp-op-card--google">
        <svg viewBox="0 0 40 40" width="44" height="44" aria-hidden>
          <text x="14" y="28" fontSize="22" fontWeight="700" fill="#4285F4">
            G
          </text>
          <circle cx="28" cy="14" r="3" fill="#EA4335" />
          <circle cx="30" cy="22" r="3" fill="#FBBC05" />
          <circle cx="24" cy="30" r="3" fill="#34A853" />
        </svg>
      </div>
      <div className="exp-op-card exp-op-card--yelp">
        <svg viewBox="0 0 40 40" width="44" height="44" aria-hidden>
          <circle cx="20" cy="20" r="18" fill="#FF1A1A" />
          <path d="M12 26c2-8 6-12 8-12s6 4 8 12c-4 0-12 0-16 0z" fill="#FFFFFF" />
        </svg>
      </div>
      <div className="exp-op-card exp-op-card--instagram">
        <svg viewBox="0 0 40 40" width="44" height="44" aria-hidden>
          <defs>
            <linearGradient id="exp-op-ig" x1="0" y1="40" x2="40" y2="0">
              <stop offset="0%" stopColor="#F58529" />
              <stop offset="50%" stopColor="#DD2A7B" />
              <stop offset="100%" stopColor="#8134AF" />
            </linearGradient>
          </defs>
          <rect x="6" y="6" width="28" height="28" rx="8" fill="url(#exp-op-ig)" />
          <circle cx="20" cy="20" r="7" fill="none" stroke="#FFFFFF" strokeWidth="2" />
          <circle cx="28" cy="12" r="2" fill="#FFFFFF" />
        </svg>
      </div>
    </div>
  );
}

export function ExperienceOnlineProfilesPage() {
  const { id } = useParams();
  const saveAndExit = useSaveAndExit({ flow: 'experience', step: 'online-profiles' });
  const navigate = useNavigate();
  const [avatarLetter] = useState(() => getAvatarLetter());
  const [links, setLinks] = useState<string[]>([]);
  const [adding, setAdding] = useState(false);
  const [draftUrl, setDraftUrl] = useState('');

  function addLink() {
    const url = draftUrl.trim();
    if (!url) return;
    setLinks(prev => [...prev, url]);
    setDraftUrl('');
    setAdding(false);
  }

  function removeLink(index: number) {
    setLinks(prev => prev.filter((_, i) => i !== index));
  }

  function goNext() {
    sessionStorage.setItem('exp_online_profiles', JSON.stringify(links));
    navigate(`/experiences/become-a-host/${id}/business-type`);
  }

  return (
    <div dir="rtl" className="exp-op-root" style={{ fontFamily: "'Vazirmatn', Tahoma, sans-serif" }}>
      <aside className="exp-op-sidebar" aria-label="مراحل">
        <a href="/" className="exp-op-logo" aria-label="صفحه اصلی">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="28" height="28" aria-hidden="true">
            <path
              d="M16 1C9.925 1 5 5.925 5 12c0 3.516 1.613 6.664 4.15 8.78L16 31l6.85-10.22C25.387 18.664 27 15.516 27 12c0-6.075-4.925-11-11-11zm0 15.5a4.5 4.5 0 1 1 0-9 4.5 4.5 0 0 1 0 9z"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="1.8"
            />
          </svg>
        </a>
        <div className="exp-op-sidebar-avatar" aria-hidden>
          {avatarLetter}
        </div>
        <nav className="exp-op-steps">
          {SIDEBAR_STEPS.map(step => {
            const Icon = step.icon;
            return (
              <button
                key={step.id}
                type="button"
                className={`exp-op-step${step.active ? ' exp-op-step--active' : ''}`}
                aria-current={step.active ? 'step' : undefined}
                aria-label={step.id}
              >
                <Icon size={20} strokeWidth={1.8} />
              </button>
            );
          })}
        </nav>
        <button type="button" className="exp-op-exit" onClick={() => navigate('/host/become')} aria-label="خروج">
          <LogOut size={24} color="#FFFFFF" strokeWidth={1.8} />
        </button>
      </aside>

      <div className="exp-op-main">
        <header className="exp-op-topbar">
          <div className="exp-op-topbar-right">
            <button
              type="button"
              className="exp-op-back"
              onClick={() => navigate(`/experiences/become-a-host/${id}/host-qualifications`)}
              aria-label="بازگشت"
            >
              <ChevronLeft size={20} color="#222222" strokeWidth={2} style={{ transform: 'scaleX(-1)' }} />
            </button>
            <div className="exp-op-step-meta">
              <span className="exp-op-step-title">درباره شما</span>
              <span className="exp-op-step-count">مرحله ۱ از ۷</span>
            </div>
          </div>
          <button type="button" className="exp-op-save-exit" onClick={saveAndExit}>
            ذخیره و خروج
          </button>
        </header>

        <main className="exp-op-content">
          <h1 className="exp-op-heading">پروفایل‌های آنلاین خود را اضافه کنید</h1>
          <p className="exp-op-subtitle">
            برای کمک به تایید مهارت‌های شما، لینک نظرات، هرگونه پوشش رسانه‌ای، و وب‌سایت حرفه‌ای خود را
            اضافه کنید. مهمانان این موارد را نخواهند دید.
          </p>

          <PlatformIconStack />

          {links.length > 0 ? (
            <div className="exp-op-links">
              {links.map((link, index) => (
                <div key={`${link}-${index}`} className="exp-op-link-row">
                  <div className="exp-op-link-main">
                    <span className="exp-op-link-icon">
                      <Link2 size={16} color="#222222" strokeWidth={2} />
                    </span>
                    <span className="exp-op-link-text">{link}</span>
                  </div>
                  <button
                    type="button"
                    className="exp-op-link-delete"
                    onClick={() => removeLink(index)}
                    aria-label="حذف لینک"
                  >
                    <X size={16} color="#717171" strokeWidth={2} />
                  </button>
                </div>
              ))}
            </div>
          ) : null}

          {adding ? (
            <div className="exp-op-add-form">
              <input
                type="url"
                value={draftUrl}
                onChange={e => setDraftUrl(e.target.value)}
                placeholder="https://"
                className="exp-op-url-input"
                aria-label="آدرس لینک"
                autoFocus
                onKeyDown={e => {
                  if (e.key === 'Enter') addLink();
                  if (e.key === 'Escape') setAdding(false);
                }}
              />
              <div className="exp-op-add-actions">
                <button type="button" className="exp-op-add-cancel" onClick={() => setAdding(false)}>
                  لغو
                </button>
                <button type="button" className="exp-op-add-save" onClick={addLink}>
                  افزودن
                </button>
              </div>
            </div>
          ) : (
            <button type="button" className="exp-op-add-profile" onClick={() => setAdding(true)}>
              افزودن پروفایل
            </button>
          )}
        </main>

        <WizardFooterBar
          left={<WizardFooterTextButton onClick={goNext}>رد کردن</WizardFooterTextButton>}
          onNext={goNext}
        />
      </div>

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Vazirmatn:wght@400;500;600;700;800&display=swap');
        .exp-op-root { display: flex; min-height: 100vh; background: #FFFFFF; }
        .exp-op-sidebar {
          width: 90px; flex-shrink: 0; min-height: 100vh; background: #111111;
          display: flex; flex-direction: column; align-items: center; padding: 24px 0; gap: 24px;
        }
        .exp-op-logo { display: flex; align-items: center; justify-content: center; }
        .exp-op-sidebar-avatar {
          width: 40px; height: 40px; border-radius: 9999px; background: #DCF5E3; color: #00A86B;
          font-size: 18px; font-weight: 700; display: inline-flex; align-items: center; justify-content: center;
        }
        .exp-op-steps { display: flex; flex-direction: column; align-items: center; gap: 16px; }
        .exp-op-step {
          width: 44px; height: 44px; border-radius: 9999px; border: none; background: transparent;
          color: #717171; display: inline-flex; align-items: center; justify-content: center; padding: 0;
        }
        .exp-op-step--active { background: #2A2A2A; color: #FFFFFF; }
        .exp-op-exit { margin-top: auto; border: none; background: transparent; cursor: pointer; padding: 8px; }
        .exp-op-main { flex: 1; min-width: 0; display: flex; flex-direction: column; }
        .exp-op-topbar {
          padding: 24px 40px; display: flex; justify-content: space-between; align-items: center; flex-shrink: 0;
        }
        .exp-op-topbar-right { display: flex; align-items: center; gap: 12px; }
        .exp-op-back {
          width: 40px; height: 40px; border-radius: 9999px; border: 1px solid #DDDDDD; background: #FFFFFF;
          display: inline-flex; align-items: center; justify-content: center; cursor: pointer; padding: 0;
        }
        .exp-op-back:hover { border-color: #222222; background: #F7F7F7; }
        .exp-op-step-meta { display: flex; align-items: center; gap: 8px; }
        .exp-op-step-title { font-size: 16px; font-weight: 700; color: #222222; }
        .exp-op-step-count { font-size: 15px; color: #717171; }
        .exp-op-save-exit {
          background: #F7F7F7; border: none; border-radius: 9999px; padding: 10px 20px;
          font-weight: 600; color: #222222; font-size: 14px; cursor: pointer; font-family: inherit;
        }
        .exp-op-save-exit:hover { background: #EBEBEB; }
        .exp-op-content {
          width: 100%; max-width: 700px; margin: 0 auto; padding: 60px 40px 140px;
          text-align: center; box-sizing: border-box;
        }
        .exp-op-heading { font-size: 32px; font-weight: 800; color: #222222; margin: 0 0 16px; line-height: 1.25; }
        .exp-op-subtitle { font-size: 16px; color: #717171; line-height: 1.7; margin: 0 0 40px; }
        .exp-op-stack { position: relative; width: 220px; height: 150px; margin: 0 auto; }
        .exp-op-card {
          position: absolute; width: 100px; height: 100px; background: #FFFFFF; border-radius: 16px;
          box-shadow: 0 10px 28px rgba(0,0,0,0.12); display: flex; align-items: center; justify-content: center;
        }
        .exp-op-card--facebook { top: 10px; left: 0; transform: rotate(-8deg); z-index: 1; }
        .exp-op-card--google { top: 0; left: 55px; transform: rotate(4deg); z-index: 2; }
        .exp-op-card--yelp { top: 35px; left: 95px; transform: rotate(-3deg); z-index: 3; }
        .exp-op-card--instagram { top: 48px; left: 28px; transform: rotate(7deg); z-index: 4; }
        .exp-op-links { width: 100%; max-width: 480px; margin: 32px auto 0; text-align: right; }
        .exp-op-link-row {
          display: flex; justify-content: space-between; align-items: center; gap: 12px;
          padding: 12px 0; border-bottom: 1px solid #EBEBEB;
        }
        .exp-op-link-main { display: flex; align-items: center; gap: 10px; min-width: 0; flex: 1; }
        .exp-op-link-icon {
          width: 32px; height: 32px; border-radius: 8px; background: #F7F7F7;
          display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0;
        }
        .exp-op-link-text {
          font-size: 15px; color: #222222; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
          direction: ltr; text-align: left;
        }
        .exp-op-link-delete { border: none; background: transparent; cursor: pointer; padding: 4px; flex-shrink: 0; }
        .exp-op-add-profile {
          border: none; border-radius: 10px; padding: 14px 32px; background: #222222; color: #FFFFFF;
          font-size: 16px; font-weight: 600; cursor: pointer; font-family: inherit; margin-top: 32px;
        }
        .exp-op-add-profile:hover { background: #333333; }
        .exp-op-add-form { width: 100%; max-width: 420px; margin: 32px auto 0; }
        .exp-op-url-input {
          width: 100%; border: 1px solid #DDDDDD; border-radius: 12px; padding: 14px 16px;
          font-size: 16px; color: #222222; font-family: inherit; outline: none; box-sizing: border-box;
          direction: ltr; text-align: left;
        }
        .exp-op-url-input:focus { border-color: #222222; }
        .exp-op-add-actions { display: flex; justify-content: flex-end; gap: 12px; margin-top: 12px; }
        .exp-op-add-cancel { border: none; background: transparent; color: #222222; font-weight: 600; cursor: pointer; font-family: inherit; }
        .exp-op-add-save {
          border: none; border-radius: 10px; padding: 10px 20px; background: #222222; color: #FFFFFF;
          font-weight: 600; cursor: pointer; font-family: inherit;
        }
        @media (max-width: 700px) { .exp-op-content { padding-left: 20px; padding-right: 20px; } }
      `}</style>
    </div>
  );
}
