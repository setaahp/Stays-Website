import { useSaveAndExit, WizardFooterBar, WizardFooterTextButton } from '../components/becomeHost';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ChevronLeft,
  ClipboardList,
  Image as ImageIcon,
  Link2,
  List,
  LogOut,
  MapPin,
  Plus,
  User,
  X,
} from 'lucide-react';

const SIDEBAR_STEPS = [
  { id: 'about', icon: User, active: true },
  { id: 'location', icon: MapPin, active: false },
  { id: 'photos', icon: ImageIcon, active: false },
  { id: 'details', icon: List, active: false },
  { id: 'review', icon: ClipboardList, active: false },
] as const;

function getAvatarLetter(): string {
  try {
    const raw = sessionStorage.getItem('svc_host_name');
    if (raw?.trim()) return raw.trim().charAt(0);
  } catch {
    /* ignore */
  }
  return 'س';
}

function ServiceHostShell({
  backTo,
  children,
  footer,
  onSaveExit,
}: {
  backTo: string;
  children: React.ReactNode;
  footer: React.ReactNode;
  onSaveExit?: () => void;
}) {
  const navigate = useNavigate();
  const [avatarLetter] = useState(() => getAvatarLetter());

  return (
    <div dir="rtl" className="svc-flow-root" style={{ fontFamily: "'Vazirmatn', Tahoma, sans-serif" }}>
      <aside className="svc-flow-sidebar" aria-label="مراحل">
        <a href="/" className="svc-flow-logo" aria-label="صفحه اصلی">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="28" height="28" aria-hidden="true">
            <path
              d="M16 1C9.925 1 5 5.925 5 12c0 3.516 1.613 6.664 4.15 8.78L16 31l6.85-10.22C25.387 18.664 27 15.516 27 12c0-6.075-4.925-11-11-11zm0 15.5a4.5 4.5 0 1 1 0-9 4.5 4.5 0 0 1 0 9z"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="1.8"
            />
          </svg>
        </a>

        <div className="svc-flow-sidebar-avatar" aria-hidden>
          {avatarLetter}
        </div>

        <nav className="svc-flow-steps">
          {SIDEBAR_STEPS.map(step => {
            const Icon = step.icon;
            return (
              <button
                key={step.id}
                type="button"
                className={`svc-flow-step${step.active ? ' svc-flow-step--active' : ''}`}
                aria-current={step.active ? 'step' : undefined}
              >
                <Icon size={20} strokeWidth={1.8} />
              </button>
            );
          })}
        </nav>

        <button
          type="button"
          className="svc-flow-exit"
          onClick={() => navigate('/host/become')}
          aria-label="خروج"
        >
          <LogOut size={24} color="#FFFFFF" strokeWidth={1.8} />
        </button>
      </aside>

      <div className="svc-flow-main">
        <header className="svc-flow-topbar">
          <div className="svc-flow-topbar-right">
            <button
              type="button"
              className="svc-flow-back"
              onClick={() => navigate(backTo)}
              aria-label="بازگشت"
            >
              <ChevronLeft size={20} color="#222222" strokeWidth={2} style={{ transform: 'scaleX(-1)' }} />
            </button>
            <div className="svc-flow-step-meta">
              <span className="svc-flow-step-title">درباره شما</span>
              <span className="svc-flow-step-count">مرحله ۱ از ۶</span>
            </div>
          </div>
          <button type="button" className="svc-flow-save-exit" onClick={onSaveExit}>
            ذخیره و خروج
          </button>
        </header>

        {children}

        {footer}
      </div>

      <style>{`
        .svc-flow-root { display: flex; min-height: 100vh; background: #FFFFFF; }
        .svc-flow-sidebar {
          width: 90px; flex-shrink: 0; min-height: 100vh; background: #111111;
          display: flex; flex-direction: column; align-items: center; padding: 24px 0; gap: 24px;
        }
        .svc-flow-logo { display: flex; align-items: center; justify-content: center; }
        .svc-flow-sidebar-avatar {
          width: 40px; height: 40px; border-radius: 9999px; background: #DCF5E3; color: #00A86B;
          font-size: 18px; font-weight: 700; display: inline-flex; align-items: center; justify-content: center;
        }
        .svc-flow-steps { display: flex; flex-direction: column; align-items: center; gap: 16px; }
        .svc-flow-step {
          width: 48px; height: 48px; border-radius: 9999px; border: none; background: transparent;
          color: #717171; display: inline-flex; align-items: center; justify-content: center; padding: 0;
        }
        .svc-flow-step--active { background: #2A2A2A; color: #FFFFFF; }
        .svc-flow-exit {
          margin-top: auto; border: none; background: transparent; cursor: pointer; padding: 8px;
          display: inline-flex; align-items: center; justify-content: center;
        }
        .svc-flow-main { flex: 1; min-width: 0; display: flex; flex-direction: column; }
        .svc-flow-topbar {
          padding: 24px 40px; display: flex; justify-content: space-between; align-items: center; flex-shrink: 0;
        }
        .svc-flow-topbar-right { display: flex; align-items: center; gap: 12px; }
        .svc-flow-back {
          width: 40px; height: 40px; border-radius: 9999px; border: 1px solid #DDDDDD; background: #FFFFFF;
          display: inline-flex; align-items: center; justify-content: center; cursor: pointer; padding: 0;
        }
        .svc-flow-back:hover { border-color: #222222; background: #F7F7F7; }
        .svc-flow-step-meta { display: flex; align-items: center; gap: 8px; }
        .svc-flow-step-title { font-size: 16px; font-weight: 700; color: #222222; }
        .svc-flow-step-count { font-size: 15px; color: #717171; }
        .svc-flow-save-exit {
          background: #F7F7F7; border: none; border-radius: 9999px; padding: 10px 20px;
          font-weight: 600; color: #222222; font-size: 14px; cursor: pointer; font-family: inherit;
        }
        .svc-flow-save-exit:hover { background: #EBEBEB; }
      `}</style>
    </div>
  );
}

export function ServiceOnlineProfilesPage() {
  const { id } = useParams();
  const saveAndExit = useSaveAndExit({
    flow: 'service',
    step: 'online-profiles',
    beforeSave: () => sessionStorage.setItem('svc_online_profiles', JSON.stringify(links)),
  });
  const navigate = useNavigate();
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
    sessionStorage.setItem('svc_online_profiles', JSON.stringify(links));
    navigate(`/services/become-a-host/${id}/business-type`);
  }

  return (
    <ServiceHostShell
      backTo={`/services/become-a-host/${id}/host-qualifications`}
      onSaveExit={saveAndExit}
      footer={
        <WizardFooterBar
          left={<WizardFooterTextButton onClick={goNext}>رد کردن</WizardFooterTextButton>}
          onNext={goNext}
        />
      }
    >
      <main className="svc-op-content">
        <h1 className="svc-op-heading">پروفایل‌های آنلاین خود را اضافه کنید</h1>
        <p className="svc-op-subtitle">
          برای کمک به تایید مهارت‌های شما، لینک نظرات، هرگونه پوشش رسانه‌ای، و وب‌سایت حرفه‌ای خود را اضافه کنید.
          مهمانان این موارد را نخواهند دید.
        </p>

        <div className="svc-op-box">
          {links.length > 0 ? (
            <div className="svc-op-links">
              {links.map((link, index) => (
                <div key={`${link}-${index}`} className="svc-op-link-row">
                  <div className="svc-op-link-main">
                    <span className="svc-op-link-icon">
                      <Link2 size={16} color="#222222" strokeWidth={2} />
                    </span>
                    <span className="svc-op-link-text">{link}</span>
                  </div>
                  <button
                    type="button"
                    className="svc-op-link-delete"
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
            <div className="svc-op-add-form">
              <input
                type="url"
                value={draftUrl}
                onChange={e => setDraftUrl(e.target.value)}
                placeholder="https://"
                className="svc-op-url-input"
                aria-label="آدرس لینک"
                autoFocus
                onKeyDown={e => {
                  if (e.key === 'Enter') addLink();
                  if (e.key === 'Escape') setAdding(false);
                }}
              />
              <div className="svc-op-add-actions">
                <button type="button" className="svc-op-add-cancel" onClick={() => setAdding(false)}>
                  لغو
                </button>
                <button type="button" className="svc-op-add-save" onClick={addLink}>
                  افزودن
                </button>
              </div>
            </div>
          ) : (
            <button type="button" className="svc-op-add-btn" onClick={() => setAdding(true)}>
              <span className="svc-op-add-icon">
                <Plus size={18} color="#222222" strokeWidth={2.4} />
              </span>
              <span>افزودن لینک</span>
            </button>
          )}
        </div>
      </main>

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Vazirmatn:wght@400;500;600;700;800&display=swap');

        .svc-op-content {
          width: 100%; max-width: 700px; margin: 0 auto; padding: 60px 40px 140px;
          text-align: center; box-sizing: border-box;
        }
        .svc-op-heading {
          font-size: 32px; font-weight: 800; color: #222222; margin: 0 0 16px; line-height: 1.25;
        }
        .svc-op-subtitle {
          font-size: 16px; color: #717171; line-height: 1.7; margin: 0 0 40px;
        }
        .svc-op-box {
          border: 1px dashed #DDDDDD; background: #F7F7F7; border-radius: 16px; min-height: 350px;
          padding: 32px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 16px;
        }
        .svc-op-links { width: 100%; margin-bottom: 8px; }
        .svc-op-link-row {
          display: flex; justify-content: space-between; align-items: center; gap: 12px;
          padding: 12px 0; border-bottom: 1px solid #EBEBEB; text-align: right;
        }
        .svc-op-link-main { display: flex; align-items: center; gap: 10px; min-width: 0; flex: 1; }
        .svc-op-link-icon {
          width: 32px; height: 32px; border-radius: 8px; background: #FFFFFF;
          display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0;
        }
        .svc-op-link-text {
          font-size: 15px; color: #222222; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
          direction: ltr; text-align: left;
        }
        .svc-op-link-delete {
          border: none; background: transparent; cursor: pointer; padding: 4px; flex-shrink: 0;
        }
        .svc-op-add-btn {
          border: none; background: transparent; cursor: pointer; display: inline-flex; align-items: center;
          gap: 12px; font-size: 16px; font-weight: 600; color: #222222; font-family: inherit;
        }
        .svc-op-add-icon {
          width: 40px; height: 40px; border-radius: 9999px; border: 1px solid #DDDDDD; background: #FFFFFF;
          display: inline-flex; align-items: center; justify-content: center;
        }
        .svc-op-add-form { width: 100%; max-width: 420px; }
        .svc-op-url-input {
          width: 100%; border: 1px solid #DDDDDD; border-radius: 12px; padding: 14px 16px;
          font-size: 16px; color: #222222; font-family: inherit; outline: none; box-sizing: border-box;
          direction: ltr; text-align: left;
        }
        .svc-op-url-input:focus { border-color: #222222; }
        .svc-op-add-actions { display: flex; justify-content: flex-end; gap: 12px; margin-top: 12px; }
        .svc-op-add-cancel {
          border: none; background: transparent; color: #222222; font-weight: 600; cursor: pointer; font-family: inherit;
        }
        .svc-op-add-save {
          border: none; border-radius: 10px; padding: 10px 20px; background: #222222; color: #FFFFFF;
          font-weight: 600; cursor: pointer; font-family: inherit;
        }
      `}</style>
    </ServiceHostShell>
  );
}
