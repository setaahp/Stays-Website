import { useSaveAndExit, WizardFooterBar } from '../components/becomeHost';
import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  BookOpen,
  Camera,
  Check,
  ChevronLeft,
  ClipboardList,
  Image as ImageIcon,
  LogOut,
  MapPin,
  Plus,
  Ticket,
  User,
  X,
} from 'lucide-react';

type DiscountId = 'limited-time' | 'early-bird' | 'group-3' | 'group-5';

type DiscountRow = {
  id: DiscountId;
  title: string;
  description: string;
  modalTitle: string;
  modalSubtitle: string;
};

const MAIN_DISCOUNTS: DiscountRow[] = [
  {
    id: 'limited-time',
    title: 'محدود به زمان',
    description:
      'برای ۹۰ روز آینده یک پیشنهاد ویژه ارائه دهید تا اولین مهمانان خود را ترغیب به رزرو کنید.',
    modalTitle: 'تخفیف محدود به زمان',
    modalSubtitle: 'برای تمام رزروهای ۹۰ روز اول اعمال می‌شود.',
  },
  {
    id: 'early-bird',
    title: 'رزرو زودهنگام',
    description: 'به مهمانانی که بیش از ۲ هفته زودتر رزرو می‌کنند قیمت پایین‌تری بدهید.',
    modalTitle: 'تخفیف رزرو زودهنگام',
    modalSubtitle: 'برای رزروهایی که بیش از ۲ هفته زودتر انجام می‌شوند اعمال می‌شود.',
  },
];

const GROUP_DISCOUNTS: DiscountRow[] = [
  {
    id: 'group-3',
    title: '۳ مهمان یا بیشتر',
    description: 'به گروه‌های کوچک‌تر تخفیف بدهید تا رزروهای بیشتری دریافت کنید.',
    modalTitle: 'تخفیف ۳ مهمان یا بیشتر',
    modalSubtitle: 'برای رزروهایی با ۳ مهمان یا بیشتر اعمال می‌شود.',
  },
  {
    id: 'group-5',
    title: '۵ مهمان یا بیشتر',
    description: 'به گروه‌های بزرگ‌تر تخفیف بیشتری ارائه دهید.',
    modalTitle: 'تخفیف ۵ مهمان یا بیشتر',
    modalSubtitle: 'برای رزروهایی با ۵ مهمان یا بیشتر اعمال می‌شود.',
  },
];

const SIDEBAR_STEPS = [
  { id: 'about', icon: User, active: false },
  { id: 'location', icon: MapPin, active: false },
  { id: 'photos', icon: ImageIcon, active: false },
  { id: 'itinerary', icon: BookOpen, active: false },
  { id: 'cover', icon: Camera, active: false },
  { id: 'details', icon: ClipboardList, active: true },
  { id: 'pricing', icon: Ticket, active: false },
] as const;

function toPersianDigits(value: string | number): string {
  return String(value).replace(/\d/g, d => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);
}

function toLatinDigits(value: string): string {
  return value.replace(/[۰-۹]/g, d => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)));
}

function formatPercent(value: number): string {
  return `٪${toPersianDigits(value)}`;
}

function parsePercent(raw: string): number {
  const latin = toLatinDigits(raw).replace(/\D/g, '');
  if (!latin) return 0;
  return Math.min(50, Math.max(0, Number(latin)));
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

function loadDiscounts(): Partial<Record<DiscountId, number>> {
  try {
    const raw = sessionStorage.getItem('exp_discounts');
    if (raw) return JSON.parse(raw) as Partial<Record<DiscountId, number>>;
  } catch {
    /* ignore */
  }
  return {};
}

function DiscountEditModal({
  item,
  initialPercent,
  onClose,
  onSave,
  onRemove,
}: {
  item: DiscountRow;
  initialPercent: number;
  onClose: () => void;
  onSave: (percent: number) => void;
  onRemove: () => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [percent, setPercent] = useState(initialPercent);
  const [editing, setEditing] = useState(false);
  const canSave = percent > 0;

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  useEffect(() => {
    if (editing) inputRef.current?.focus();
  }, [editing]);

  return (
    <div className="exp-dc-modal-overlay" role="presentation" onClick={onClose}>
      <div
        className="exp-dc-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="exp-dc-modal-title"
        onClick={e => e.stopPropagation()}
      >
        <button type="button" className="exp-dc-modal-close" onClick={onClose} aria-label="بستن">
          <X size={20} color="#717171" strokeWidth={2} />
        </button>

        <h2 id="exp-dc-modal-title" className="exp-dc-modal-title">
          {item.modalTitle}
        </h2>
        <p className="exp-dc-modal-subtitle">{item.modalSubtitle}</p>

        {editing ? (
          <input
            ref={inputRef}
            type="text"
            inputMode="numeric"
            value={toPersianDigits(percent)}
            onChange={e => setPercent(parsePercent(e.target.value))}
            onBlur={() => setEditing(false)}
            className="exp-dc-modal-percent-input"
            aria-label="درصد تخفیف"
          />
        ) : (
          <button type="button" className="exp-dc-modal-percent" onClick={() => setEditing(true)}>
            {formatPercent(percent)}
          </button>
        )}

        <footer className="exp-dc-modal-footer">
          <button type="button" className="exp-dc-modal-remove" onClick={onRemove}>
            حذف
          </button>
          <button
            type="button"
            disabled={!canSave}
            onClick={() => onSave(percent)}
            className={`exp-dc-modal-save${canSave ? ' exp-dc-modal-save--active' : ''}`}
          >
            ذخیره
          </button>
        </footer>
      </div>
    </div>
  );
}

function DiscountRowCard({
  row,
  percent,
  onOpen,
}: {
  row: DiscountRow;
  percent: number | null;
  onOpen: () => void;
}) {
  const configured = percent !== null && percent > 0;

  return (
    <button type="button" className="exp-dc-row" onClick={onOpen}>
      <div className="exp-dc-row-text">
        <span className="exp-dc-row-title">{row.title}</span>
        <span className="exp-dc-row-desc">{row.description}</span>
        {configured ? <span className="exp-dc-row-badge">{formatPercent(percent)}</span> : null}
      </div>
      <span className={`exp-dc-row-action${configured ? ' exp-dc-row-action--done' : ''}`}>
        {configured ? (
          <Check size={16} color="#222222" strokeWidth={2.5} />
        ) : (
          <Plus size={16} color="#222222" strokeWidth={2.4} />
        )}
      </span>
    </button>
  );
}

export function ExperienceDiscountsPage() {
  const { id } = useParams();
  const saveAndExit = useSaveAndExit({ flow: 'experience', step: 'discounts' });
  const navigate = useNavigate();
  const [avatarLetter] = useState(() => getAvatarLetter());
  const [percents, setPercents] = useState<Partial<Record<DiscountId, number>>>(() => loadDiscounts());
  const [activeRow, setActiveRow] = useState<DiscountRow | null>(null);

  function closeModal() {
    setActiveRow(null);
  }

  function handleSave(percent: number) {
    if (!activeRow) return;
    setPercents(prev => ({ ...prev, [activeRow.id]: percent }));
    closeModal();
  }

  function handleRemove() {
    if (!activeRow) return;
    setPercents(prev => {
      const next = { ...prev };
      delete next[activeRow.id];
      return next;
    });
    closeModal();
  }

  function handleNext() {
    sessionStorage.setItem('exp_discounts', JSON.stringify(percents));
    navigate(`/experiences/become-a-host/${id}/photos`);
  }

  return (
    <div dir="rtl" className="exp-dc-root" style={{ fontFamily: "'Vazirmatn', Tahoma, sans-serif" }}>
      <aside className="exp-dc-sidebar" aria-label="مراحل">
        <a href="/" className="exp-dc-logo" aria-label="صفحه اصلی">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="28" height="28" aria-hidden="true">
            <path
              d="M16 1C9.925 1 5 5.925 5 12c0 3.516 1.613 6.664 4.15 8.78L16 31l6.85-10.22C25.387 18.664 27 15.516 27 12c0-6.075-4.925-11-11-11zm0 15.5a4.5 4.5 0 1 1 0-9 4.5 4.5 0 0 1 0 9z"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="1.8"
            />
          </svg>
        </a>
        <div className="exp-dc-sidebar-avatar" aria-hidden>
          {avatarLetter}
        </div>
        <nav className="exp-dc-steps">
          {SIDEBAR_STEPS.map(step => {
            const Icon = step.icon;
            return (
              <button
                key={step.id}
                type="button"
                className={`exp-dc-step${step.active ? ' exp-dc-step--active' : ''}`}
                aria-current={step.active ? 'step' : undefined}
                aria-label={step.id}
              >
                <Icon size={20} strokeWidth={1.8} />
              </button>
            );
          })}
        </nav>
        <button type="button" className="exp-dc-exit" onClick={() => navigate('/host/become')} aria-label="خروج">
          <LogOut size={24} color="#FFFFFF" strokeWidth={1.8} />
        </button>
      </aside>

      <div className="exp-dc-main">
        <header className="exp-dc-topbar">
          <div className="exp-dc-topbar-right">
            <button
              type="button"
              className="exp-dc-back"
              onClick={() => navigate(`/experiences/become-a-host/${id}/included-items`)}
              aria-label="بازگشت"
            >
              <ChevronLeft size={20} color="#222222" strokeWidth={2} style={{ transform: 'scaleX(-1)' }} />
            </button>
            <div className="exp-dc-step-meta">
              <span className="exp-dc-step-title">جزئیات</span>
              <span className="exp-dc-step-count">مرحله ۶ از ۷</span>
            </div>
          </div>
          <button type="button" className="exp-dc-save-exit" onClick={saveAndExit}>
            ذخیره و خروج
          </button>
        </header>

        <main className="exp-dc-content">
          <h1 className="exp-dc-heading">افزودن تخفیف</h1>
          <p className="exp-dc-subtitle">
            اگر یک رزرو واجد شرایط بیش از یک تخفیف باشد،
            <br />
            ما به‌صورت خودکار بزرگ‌ترین تخفیف را اعمال می‌کنیم.
          </p>

          <div className="exp-dc-rows">
            {MAIN_DISCOUNTS.map(row => (
              <DiscountRowCard
                key={row.id}
                row={row}
                percent={percents[row.id] ?? null}
                onOpen={() => setActiveRow(row)}
              />
            ))}
          </div>

          <section className="exp-dc-group-section">
            <h2 className="exp-dc-group-heading">تخفیف گروه‌های بزرگ</h2>
            <p className="exp-dc-group-subtitle">گروه‌های بزرگ‌تر را با ارائه تخفیف جذب کنید.</p>
            <div className="exp-dc-rows">
              {GROUP_DISCOUNTS.map(row => (
                <DiscountRowCard
                  key={row.id}
                  row={row}
                  percent={percents[row.id] ?? null}
                  onOpen={() => setActiveRow(row)}
                />
              ))}
            </div>
          </section>
        </main>

        <WizardFooterBar onNext={handleNext} />
      </div>

      {activeRow ? (
        <DiscountEditModal
          item={activeRow}
          initialPercent={percents[activeRow.id] ?? 0}
          onClose={closeModal}
          onSave={handleSave}
          onRemove={handleRemove}
        />
      ) : null}

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Vazirmatn:wght@400;500;600;700;800&display=swap');
        .exp-dc-root { display: flex; min-height: 100vh; background: #FFFFFF; }
        .exp-dc-sidebar {
          width: 90px; flex-shrink: 0; min-height: 100vh; background: #111111;
          display: flex; flex-direction: column; align-items: center; padding: 24px 0; gap: 24px;
        }
        .exp-dc-logo { display: flex; align-items: center; justify-content: center; }
        .exp-dc-sidebar-avatar {
          width: 40px; height: 40px; border-radius: 9999px; background: #DCF5E3; color: #00A86B;
          font-size: 18px; font-weight: 700; display: inline-flex; align-items: center; justify-content: center;
        }
        .exp-dc-steps { display: flex; flex-direction: column; align-items: center; gap: 16px; }
        .exp-dc-step {
          width: 44px; height: 44px; border-radius: 9999px; border: none; background: transparent;
          color: #717171; display: inline-flex; align-items: center; justify-content: center; padding: 0;
        }
        .exp-dc-step--active { background: #2A2A2A; color: #FFFFFF; }
        .exp-dc-exit { margin-top: auto; border: none; background: transparent; cursor: pointer; padding: 8px; }
        .exp-dc-main { flex: 1; min-width: 0; display: flex; flex-direction: column; }
        .exp-dc-topbar {
          padding: 24px 40px; display: flex; justify-content: space-between; align-items: center; flex-shrink: 0;
        }
        .exp-dc-topbar-right { display: flex; align-items: center; gap: 12px; }
        .exp-dc-back {
          width: 40px; height: 40px; border-radius: 9999px; border: 1px solid #DDDDDD; background: #FFFFFF;
          display: inline-flex; align-items: center; justify-content: center; cursor: pointer; padding: 0;
        }
        .exp-dc-back:hover { border-color: #222222; background: #F7F7F7; }
        .exp-dc-step-meta { display: flex; align-items: center; gap: 8px; }
        .exp-dc-step-title { font-size: 16px; font-weight: 700; color: #222222; }
        .exp-dc-step-count { font-size: 15px; color: #717171; }
        .exp-dc-save-exit {
          background: #F7F7F7; border: none; border-radius: 9999px; padding: 10px 20px;
          font-weight: 600; color: #222222; font-size: 14px; cursor: pointer; font-family: inherit;
        }
        .exp-dc-save-exit:hover { background: #EBEBEB; }
        .exp-dc-content {
          width: 100%; max-width: 750px; margin: 0 auto; padding: 60px 40px 140px;
          text-align: center; box-sizing: border-box;
        }
        .exp-dc-heading { font-size: 34px; font-weight: 800; color: #222222; margin: 0 0 12px; }
        .exp-dc-subtitle { font-size: 16px; color: #717171; line-height: 1.6; margin: 0 0 32px; }
        .exp-dc-rows { display: flex; flex-direction: column; gap: 16px; text-align: right; }
        .exp-dc-row {
          width: 100%; border: 1px solid #DDDDDD; border-radius: 16px; padding: 24px;
          background: #FFFFFF; display: flex; align-items: center; justify-content: space-between; gap: 16px;
          cursor: pointer; font-family: inherit; text-align: right; transition: border-color .15s;
        }
        .exp-dc-row:hover { border-color: #222222; }
        .exp-dc-row-text { display: flex; flex-direction: column; gap: 6px; min-width: 0; flex: 1; }
        .exp-dc-row-title { font-size: 18px; font-weight: 700; color: #222222; }
        .exp-dc-row-desc { font-size: 15px; color: #717171; line-height: 1.5; }
        .exp-dc-row-badge { font-size: 14px; font-weight: 700; color: #222222; }
        .exp-dc-row-action {
          width: 32px; height: 32px; border-radius: 9999px; border: 1px solid #DDDDDD; background: #FFFFFF;
          display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0;
        }
        .exp-dc-row-action--done { background: #F7F7F7; }
        .exp-dc-group-section { margin-top: 40px; text-align: right; }
        .exp-dc-group-heading { font-size: 20px; font-weight: 700; color: #222222; margin: 0 0 4px; }
        .exp-dc-group-subtitle { font-size: 15px; color: #717171; margin: 0 0 20px; }
        .exp-dc-modal-overlay {
          position: fixed; inset: 0; background: rgba(0,0,0,0.4); z-index: 1000;
          display: flex; align-items: center; justify-content: center; padding: 24px;
        }
        .exp-dc-modal {
          position: relative; width: 100%; max-width: 550px; background: #FFFFFF; border-radius: 24px;
          padding: 32px; box-shadow: 0 24px 64px rgba(0,0,0,0.18); text-align: center; box-sizing: border-box;
        }
        .exp-dc-modal-close {
          position: absolute; top: 24px; left: 24px; border: none; background: transparent; cursor: pointer; padding: 4px;
        }
        .exp-dc-modal-title { margin: 0 0 8px; font-size: 20px; font-weight: 700; color: #222222; }
        .exp-dc-modal-subtitle { margin: 0 0 32px; font-size: 14px; color: #717171; line-height: 1.6; }
        .exp-dc-modal-percent, .exp-dc-modal-percent-input {
          border: none; background: transparent; font-size: 48px; font-weight: 800; color: #222222;
          font-family: inherit; margin-bottom: 32px; width: 100%; text-align: center; outline: none;
        }
        .exp-dc-modal-percent { cursor: pointer; }
        .exp-dc-modal-footer {
          border-top: 1px solid #EBEBEB; padding-top: 20px; display: flex; justify-content: space-between; align-items: center;
        }
        .exp-dc-modal-remove {
          border: none; background: transparent; color: #222222; font-size: 15px; font-weight: 600;
          cursor: pointer; font-family: inherit; text-decoration: underline; padding: 0;
        }
        .exp-dc-modal-save {
          border: none; border-radius: 10px; padding: 12px 32px; background: #EBEBEB; color: #B0B0B0;
          font-size: 16px; font-weight: 600; cursor: not-allowed; font-family: inherit;
        }
        .exp-dc-modal-save--active { background: #222222; color: #FFFFFF; cursor: pointer; }
        .exp-dc-modal-save--active:hover { background: #333333; }
        @media (max-width: 700px) { .exp-dc-content { padding-left: 20px; padding-right: 20px; } }
      `}</style>
    </div>
  );
}
