import { useSaveAndExit, WizardFooterBar } from '../components/becomeHost';
import { useMemo, useState, type ReactNode } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ChevronLeft,
  FileText,
  Image as ImageIcon,
  List,
  LogOut,
  MapPin,
  User,
} from 'lucide-react';

function getAvatarLetter(): string {
  try {
    const raw = sessionStorage.getItem('svc_host_name');
    if (raw?.trim()) return raw.trim().charAt(0);
  } catch {
    /* ignore */
  }
  return 'س';
}

function getServiceCategoryLabel(): string {
  try {
    const raw = sessionStorage.getItem('svc_category');
    if (!raw) return 'خدمات آرایش صورت';
    const parsed = JSON.parse(raw) as { label?: string };
    return parsed.label ? `خدمات ${parsed.label}` : 'خدمات آرایش صورت';
  } catch {
    return 'خدمات آرایش صورت';
  }
}

function LegalLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} className="svc-lq-link" onClick={e => e.preventDefault()}>
      {children}
    </a>
  );
}

export function ServiceLegalQuestionsPage() {
  const { id } = useParams();
  const saveAndExit = useSaveAndExit({ flow: 'service', step: 'legal-questions' });
  const navigate = useNavigate();
  const [avatarLetter] = useState(() => getAvatarLetter());
  const serviceLabel = useMemo(() => getServiceCategoryLabel(), []);

  function handleAgree() {
    sessionStorage.setItem('svc_legal_agreed', 'true');
    navigate(`/services/become-a-host/${id}/description`);
  }

  return (
    <div dir="rtl" className="svc-lq-root" style={{ fontFamily: "'Vazirmatn', Tahoma, sans-serif" }}>
      <aside className="svc-lq-sidebar" aria-label="مراحل">
        <a href="/" className="svc-lq-logo" aria-label="صفحه اصلی">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="28" height="28" aria-hidden="true">
            <path
              d="M16 1C9.925 1 5 5.925 5 12c0 3.516 1.613 6.664 4.15 8.78L16 31l6.85-10.22C25.387 18.664 27 15.516 27 12c0-6.075-4.925-11-11-11zm0 15.5a4.5 4.5 0 1 1 0-9 4.5 4.5 0 0 1 0 9z"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="1.8"
            />
          </svg>
        </a>
        <div className="svc-lq-sidebar-avatar" aria-hidden>{avatarLetter}</div>
        <nav className="svc-lq-steps">
          {[
            { icon: User, active: false },
            { icon: MapPin, active: false },
            { icon: ImageIcon, active: false },
            { icon: List, active: false },
            { icon: FileText, active: true },
          ].map((step, index) => {
            const Icon = step.icon;
            return (
              <button
                key={index}
                type="button"
                className={`svc-lq-step${step.active ? ' svc-lq-step--active' : ''}`}
                aria-current={step.active ? 'step' : undefined}
              >
                <Icon size={20} strokeWidth={1.8} />
              </button>
            );
          })}
        </nav>
        <button type="button" className="svc-lq-exit" onClick={() => navigate('/host/become')} aria-label="خروج">
          <LogOut size={24} color="#FFFFFF" strokeWidth={1.8} />
        </button>
      </aside>

      <div className="svc-lq-main">
        <header className="svc-lq-topbar">
          <div className="svc-lq-topbar-right">
            <button
              type="button"
              className="svc-lq-back"
              onClick={() => navigate(`/services/become-a-host/${id}/discounts`)}
              aria-label="بازگشت"
            >
              <ChevronLeft size={20} color="#222222" strokeWidth={2} style={{ transform: 'scaleX(-1)' }} />
            </button>
            <div className="svc-lq-step-meta">
              <span className="svc-lq-step-title">جزئیات</span>
              <span className="svc-lq-step-count">مرحله ۵ از ۶</span>
            </div>
          </div>
          <button type="button" className="svc-lq-save-exit" onClick={saveAndExit}>ذخیره و خروج</button>
        </header>

        <main className="svc-lq-content">
          <h1 className="svc-lq-heading">بررسی الزامات</h1>
          <p className="svc-lq-subtitle">
            تایید کنید که آگهی شما با استانداردها و الزامات ما مطابقت دارد.
          </p>

          <div className="svc-lq-body">
            <p>
              شما مفاد{' '}
              <LegalLink href="#">شرایط خدمات</LegalLink>،{' '}
              <LegalLink href="#">سیاست لغو رزرو میزبان</LegalLink>{' '}
              برای خدمات و تجربه‌ها را خوانده، درک کرده و پذیرفته‌اید. همچنین{' '}
              <LegalLink href="#">سیاست حریم خصوصی</LegalLink>{' '}
              را تایید می‌کنید.
            </p>
            <p>
              با انتخاب «موافقم»، به ساباط اجازه می‌دهید{' '}
              <LegalLink href="#">بررسی کیفیت و استاندارد</LegalLink>{' '}
              انجام دهد و تایید می‌کنید که شما و اشخاص ثالث استفاده‌شده در تجربه‌ها و خدمات،
              تمام مجوزها، اجازه‌نامه‌ها و بیمه مسئولیت تجاری لازم را حفظ خواهند کرد.
            </p>
            <p>
              شما تایید می‌کنید که با{' '}
              <LegalLink href="#">استانداردها و الزامات خدمات</LegalLink>،
              تمام قوانین و سایر الزامات قابل‌اجرا بر پیشنهاد خود، از جمله موارد مرتبط با ارائه{' '}
              {serviceLabel} مطابقت خواهید داشت.
            </p>
            <ul className="svc-lq-list">
              <li>
                <LegalLink href="#">{serviceLabel}</LegalLink>
              </li>
            </ul>
          </div>
        </main>

        <WizardFooterBar onNext={handleAgree} nextLabel="موافقم" />
      </div>

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Vazirmatn:wght@400;500;600;700;800&display=swap');
        .svc-lq-root { display: flex; min-height: 100vh; background: #FFFFFF; }
        .svc-lq-sidebar {
          width: 90px; flex-shrink: 0; min-height: 100vh; background: #111111;
          display: flex; flex-direction: column; align-items: center; padding: 24px 0; gap: 24px;
        }
        .svc-lq-logo { display: flex; align-items: center; justify-content: center; }
        .svc-lq-sidebar-avatar {
          width: 40px; height: 40px; border-radius: 9999px; background: #DCF5E3; color: #00A86B;
          font-size: 18px; font-weight: 700; display: inline-flex; align-items: center; justify-content: center;
        }
        .svc-lq-steps { display: flex; flex-direction: column; align-items: center; gap: 16px; }
        .svc-lq-step {
          width: 48px; height: 48px; border-radius: 9999px; border: none; background: transparent;
          color: #717171; display: inline-flex; align-items: center; justify-content: center; padding: 0;
        }
        .svc-lq-step--active { background: #2A2A2A; color: #FFFFFF; }
        .svc-lq-exit { margin-top: auto; border: none; background: transparent; cursor: pointer; padding: 8px; }
        .svc-lq-main { flex: 1; min-width: 0; display: flex; flex-direction: column; }
        .svc-lq-topbar {
          padding: 24px 40px; display: flex; justify-content: space-between; align-items: center; flex-shrink: 0;
        }
        .svc-lq-topbar-right { display: flex; align-items: center; gap: 12px; }
        .svc-lq-back {
          width: 40px; height: 40px; border-radius: 9999px; border: 1px solid #DDDDDD; background: #FFFFFF;
          display: inline-flex; align-items: center; justify-content: center; cursor: pointer; padding: 0;
        }
        .svc-lq-step-meta { display: flex; align-items: center; gap: 8px; }
        .svc-lq-step-title { font-size: 16px; font-weight: 700; color: #222222; }
        .svc-lq-step-count { font-size: 15px; color: #717171; }
        .svc-lq-save-exit {
          background: #F7F7F7; border: none; border-radius: 9999px; padding: 10px 20px;
          font-weight: 600; color: #222222; font-size: 14px; cursor: pointer; font-family: inherit;
        }
        .svc-lq-content {
          width: 100%; max-width: 800px; margin: 0 auto; padding: 60px 40px 140px;
          text-align: center; box-sizing: border-box;
        }
        .svc-lq-heading { font-size: 34px; font-weight: 800; color: #222222; margin: 0 0 12px; }
        .svc-lq-subtitle { font-size: 16px; color: #717171; margin: 0 0 32px; }
        .svc-lq-body {
          max-width: 700px; margin: 0 auto; text-align: right; font-size: 15px; color: #222222; line-height: 1.8;
        }
        .svc-lq-body p { margin: 0 0 20px; }
        .svc-lq-link { font-weight: 700; color: #222222; text-decoration: underline; }
        .svc-lq-list { margin: 0; padding-right: 20px; }
        .svc-lq-list li { margin-bottom: 8px; }
        @media (max-width: 700px) { .svc-lq-content { padding-left: 20px; padding-right: 20px; } }
      `}</style>
    </div>
  );
}
