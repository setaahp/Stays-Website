import { useSaveAndExit, WizardFooterBar } from '../components/becomeHost';
import { useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  BookOpen,
  ChevronDown,
  ChevronLeft,
  ChevronUp,
  ClipboardList,
  Image as ImageIcon,
  LogOut,
  MapPin,
  Pencil,
  Ticket,
  User,
  Users,
} from 'lucide-react';

const SIDEBAR_STEPS = [
  { id: 'about', icon: User, active: false },
  { id: 'location', icon: MapPin, active: false },
  { id: 'photos', icon: ImageIcon, active: false },
  { id: 'itinerary', icon: BookOpen, active: false },
  { id: 'group', icon: Users, active: false },
  { id: 'details', icon: ClipboardList, active: false },
  { id: 'pricing', icon: Ticket, active: true },
] as const;

function toPersianDigits(value: string | number): string {
  return String(value).replace(/\d/g, d => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);
}

function toLatinDigits(value: string): string {
  return value.replace(/[۰-۹]/g, d => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)));
}

function parsePriceInput(value: string): number {
  const digits = toLatinDigits(value).replace(/\D/g, '');
  if (!digits) return 0;
  return Number(digits);
}

function formatToman(amount: number): string {
  return toPersianDigits(amount.toLocaleString('en-US'));
}

function calcServiceFee(price: number): number {
  return Math.round((price * 0.03) / 1000) * 1000;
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

function loadPrice(): number {
  try {
    const raw = sessionStorage.getItem('exp_pricing');
    if (raw) {
      const parsed = JSON.parse(raw) as { pricePerGuest?: number };
      if (typeof parsed.pricePerGuest === 'number' && parsed.pricePerGuest >= 0) {
        return parsed.pricePerGuest;
      }
    }
  } catch {
    /* ignore */
  }
  return 0;
}

export function ExperiencePricingPage() {
  const { id } = useParams();
  const saveAndExit = useSaveAndExit({ flow: 'experience', step: 'pricing' });
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);
  const [avatarLetter] = useState(() => getAvatarLetter());
  const [price, setPrice] = useState(() => loadPrice());
  const [editing, setEditing] = useState(false);
  const [expanded, setExpanded] = useState(false);

  const serviceFee = useMemo(() => calcServiceFee(price), [price]);
  const earnings = useMemo(() => Math.max(0, price - serviceFee), [price, serviceFee]);
  const canProceed = price > 0;

  function handlePriceChange(raw: string) {
    setPrice(parsePriceInput(raw));
  }

  function handleNext() {
    if (!canProceed) return;
    sessionStorage.setItem(
      'exp_pricing',
      JSON.stringify({
        pricePerGuest: price,
        serviceFee,
        earningsPerGuest: earnings,
      }),
    );
    navigate(`/experiences/become-a-host/${id}/legal-questions`);
  }

  return (
    <div dir="rtl" className="exp-pr-root" style={{ fontFamily: "'Vazirmatn', Tahoma, sans-serif" }}>
      <aside className="exp-pr-sidebar" aria-label="مراحل">
        <a href="/" className="exp-pr-logo" aria-label="صفحه اصلی">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="28" height="28" aria-hidden="true">
            <path
              d="M16 1C9.925 1 5 5.925 5 12c0 3.516 1.613 6.664 4.15 8.78L16 31l6.85-10.22C25.387 18.664 27 15.516 27 12c0-6.075-4.925-11-11-11zm0 15.5a4.5 4.5 0 1 1 0-9 4.5 4.5 0 0 1 0 9z"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="1.8"
            />
          </svg>
        </a>
        <div className="exp-pr-sidebar-avatar" aria-hidden>
          {avatarLetter}
        </div>
        <nav className="exp-pr-steps">
          {SIDEBAR_STEPS.map(step => {
            const Icon = step.icon;
            return (
              <button
                key={step.id}
                type="button"
                className={`exp-pr-step${step.active ? ' exp-pr-step--active' : ''}`}
                aria-current={step.active ? 'step' : undefined}
                aria-label={step.id}
              >
                <Icon size={20} strokeWidth={1.8} />
              </button>
            );
          })}
        </nav>
        <button type="button" className="exp-pr-exit" onClick={() => navigate('/host/become')} aria-label="خروج">
          <LogOut size={24} color="#FFFFFF" strokeWidth={1.8} />
        </button>
      </aside>

      <div className="exp-pr-main">
        <header className="exp-pr-topbar">
          <div className="exp-pr-topbar-right">
            <button
              type="button"
              className="exp-pr-back"
              onClick={() => navigate(`/experiences/become-a-host/${id}/group-size`)}
              aria-label="بازگشت"
            >
              <ChevronLeft size={20} color="#222222" strokeWidth={2} style={{ transform: 'scaleX(-1)' }} />
            </button>
            <div className="exp-pr-step-meta">
              <span className="exp-pr-step-title">قیمت‌گذاری</span>
              <span className="exp-pr-step-count">مرحله ۶ از ۷</span>
            </div>
          </div>
          <button type="button" className="exp-pr-save-exit" onClick={saveAndExit}>
            ذخیره و خروج
          </button>
        </header>

        <main className="exp-pr-content">
          <h1 className="exp-pr-heading">قیمت هر نفر را تعیین کنید</h1>
          <p className="exp-pr-subtitle">این قیمت برای هر مهمان در این تجربه اعمال می‌شود.</p>

          <div className="exp-pr-price-row">
            {editing ? (
              <input
                ref={inputRef}
                type="text"
                inputMode="numeric"
                value={price > 0 ? formatToman(price) : ''}
                onChange={e => handlePriceChange(e.target.value)}
                onBlur={() => setEditing(false)}
                className="exp-pr-price-input"
                aria-label="قیمت هر نفر"
                autoFocus
              />
            ) : (
              <button
                type="button"
                className="exp-pr-price-display"
                onClick={() => setEditing(true)}
                aria-label="ویرایش قیمت"
              >
                {price > 0 ? `${formatToman(price)} تومان` : '۰ تومان'}
              </button>
            )}
            <button
              type="button"
              className="exp-pr-edit-icon"
              onClick={() => {
                setEditing(true);
                window.setTimeout(() => inputRef.current?.focus(), 0);
              }}
              aria-label="ویرایش قیمت"
            >
              <Pencil size={18} color="#717171" strokeWidth={2} />
            </button>
          </div>

          <button
            type="button"
            className="exp-pr-toggle"
            onClick={() => setExpanded(prev => !prev)}
          >
            {expanded ? 'نمایش کمتر' : 'نمایش بیشتر'}
            {expanded ? (
              <ChevronUp size={16} color="#222222" strokeWidth={2} />
            ) : (
              <ChevronDown size={16} color="#222222" strokeWidth={2} />
            )}
          </button>

          {expanded ? (
            <>
              <div className="exp-pr-breakdown">
                <div className="exp-pr-row">
                  <span>قیمت هر نفر</span>
                  <span>{formatToman(price)} تومان</span>
                </div>
                <div className="exp-pr-row exp-pr-row--fee">
                  <span>کارمزد خدمات ساباط</span>
                  <span>−{formatToman(serviceFee)} تومان</span>
                </div>
                <div className="exp-pr-divider" />
                <div className="exp-pr-row exp-pr-row--earn">
                  <span>درآمد شما به ازای هر مهمان</span>
                  <span>{formatToman(earnings)} تومان</span>
                </div>
              </div>
              <p className="exp-pr-note">
                کارمزد خدمات به ما کمک می‌کند پشتیبانی مشتری ۲۴/۷ و امکانات ایمنی رزرو را ارائه دهیم. این
                کارمزد از قیمتی که مهمانان پرداخت می‌کنند کسر نمی‌شود، بلکه از درآمد میزبان محاسبه می‌شود.
              </p>
            </>
          ) : null}
        </main>

        <WizardFooterBar onNext={handleNext} nextDisabled={!canProceed} />
      </div>

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Vazirmatn:wght@400;500;600;700;800&display=swap');

        .exp-pr-root { display: flex; min-height: 100vh; background: #FFFFFF; }
        .exp-pr-sidebar {
          width: 90px; flex-shrink: 0; min-height: 100vh; background: #111111;
          display: flex; flex-direction: column; align-items: center; padding: 24px 0; gap: 24px;
        }
        .exp-pr-logo { display: flex; align-items: center; justify-content: center; }
        .exp-pr-sidebar-avatar {
          width: 40px; height: 40px; border-radius: 9999px; background: #DCF5E3; color: #00A86B;
          font-size: 18px; font-weight: 700; display: inline-flex; align-items: center; justify-content: center;
        }
        .exp-pr-steps { display: flex; flex-direction: column; align-items: center; gap: 16px; }
        .exp-pr-step {
          width: 44px; height: 44px; border-radius: 9999px; border: none; background: transparent;
          color: #717171; display: inline-flex; align-items: center; justify-content: center; padding: 0;
        }
        .exp-pr-step--active { background: #2A2A2A; color: #FFFFFF; }
        .exp-pr-exit { margin-top: auto; border: none; background: transparent; cursor: pointer; padding: 8px; }
        .exp-pr-main { flex: 1; min-width: 0; display: flex; flex-direction: column; }
        .exp-pr-topbar {
          padding: 24px 40px; display: flex; justify-content: space-between; align-items: center; flex-shrink: 0;
        }
        .exp-pr-topbar-right { display: flex; align-items: center; gap: 12px; }
        .exp-pr-back {
          width: 40px; height: 40px; border-radius: 9999px; border: 1px solid #DDDDDD; background: #FFFFFF;
          display: inline-flex; align-items: center; justify-content: center; cursor: pointer; padding: 0;
        }
        .exp-pr-back:hover { border-color: #222222; background: #F7F7F7; }
        .exp-pr-step-meta { display: flex; align-items: center; gap: 8px; }
        .exp-pr-step-title { font-size: 16px; font-weight: 700; color: #222222; }
        .exp-pr-step-count { font-size: 15px; color: #717171; }
        .exp-pr-save-exit {
          background: #F7F7F7; border: none; border-radius: 9999px; padding: 10px 20px;
          font-weight: 600; color: #222222; font-size: 14px; cursor: pointer; font-family: inherit;
        }
        .exp-pr-save-exit:hover { background: #EBEBEB; }
        .exp-pr-content {
          width: 100%; max-width: 650px; margin: 0 auto; padding: 60px 40px 140px;
          text-align: center; box-sizing: border-box;
        }
        .exp-pr-heading {
          font-size: 32px; font-weight: 800; color: #222222; line-height: 1.25; margin: 0 0 12px;
        }
        .exp-pr-subtitle {
          font-size: 16px; color: #717171; line-height: 1.6; margin: 0 0 40px;
        }
        .exp-pr-price-row {
          display: flex; align-items: center; justify-content: center; gap: 8px; margin-bottom: 8px;
        }
        .exp-pr-price-display, .exp-pr-price-input {
          border: none; background: transparent; font-size: 48px; font-weight: 800; color: #222222;
          font-family: inherit; text-align: center; outline: none; min-width: 200px; cursor: pointer;
        }
        .exp-pr-price-input { cursor: text; width: min(100%, 420px); }
        .exp-pr-edit-icon {
          border: none; background: transparent; cursor: pointer; padding: 4px;
          display: inline-flex; align-items: center; justify-content: center;
        }
        .exp-pr-toggle {
          border: none; background: transparent; color: #222222; font-size: 15px; font-weight: 600;
          cursor: pointer; font-family: inherit; text-decoration: underline; margin-bottom: 16px;
          display: inline-flex; align-items: center; gap: 6px; padding: 0;
        }
        .exp-pr-breakdown {
          border: 1px solid #DDDDDD; border-radius: 12px; padding: 20px; text-align: right;
          max-width: 450px; margin: 0 auto;
        }
        .exp-pr-row {
          display: flex; justify-content: space-between; align-items: center; gap: 16px;
          font-size: 15px; color: #222222; padding: 8px 0;
        }
        .exp-pr-row--fee { color: #717171; }
        .exp-pr-row--earn { font-weight: 700; }
        .exp-pr-divider { border-top: 1px solid #EBEBEB; margin: 8px 0; }
        .exp-pr-note {
          max-width: 450px; margin: 12px auto 0; font-size: 13px; color: #717171; line-height: 1.7; text-align: right;
        }
        @media (max-width: 700px) {
          .exp-pr-content { padding-left: 20px; padding-right: 20px; }
          .exp-pr-heading { font-size: 28px; }
          .exp-pr-price-display, .exp-pr-price-input { font-size: 36px; }
        }
      `}</style>
    </div>
  );
}
