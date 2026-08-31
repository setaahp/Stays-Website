import { useSaveAndExit, WizardFooterBar } from '../components/becomeHost';
import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Check,
  ChevronLeft,
  ClipboardList,
  Image as ImageIcon,
  List,
  LogOut,
  MapPin,
  Plus,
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
    const raw = sessionStorage.getItem('svc_host_name');
    if (raw?.trim()) return raw.trim().charAt(0);
  } catch {
    /* ignore */
  }
  return 'س';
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
    <div className="svc-dc-modal-overlay" role="presentation" onClick={onClose}>
      <div
        className="svc-dc-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="svc-dc-modal-title"
        onClick={e => e.stopPropagation()}
      >
        <button type="button" className="svc-dc-modal-close" onClick={onClose} aria-label="بستن">
          <X size={20} color="#717171" strokeWidth={2} />
        </button>

        <h2 id="svc-dc-modal-title" className="svc-dc-modal-title">
          {item.modalTitle}
        </h2>
        <p className="svc-dc-modal-subtitle">{item.modalSubtitle}</p>

        {editing ? (
          <input
            ref={inputRef}
            type="text"
            inputMode="numeric"
            value={toPersianDigits(percent)}
            onChange={e => setPercent(parsePercent(e.target.value))}
            onBlur={() => setEditing(false)}
            className="svc-dc-modal-percent-input"
            aria-label="درصد تخفیف"
          />
        ) : (
          <button type="button" className="svc-dc-modal-percent" onClick={() => setEditing(true)}>
            {formatPercent(percent)}
          </button>
        )}

        <footer className="svc-dc-modal-footer">
          <button type="button" className="svc-dc-modal-remove" onClick={onRemove}>
            حذف
          </button>
          <button
            type="button"
            disabled={!canSave}
            onClick={() => onSave(percent)}
            className={`svc-dc-modal-save${canSave ? ' svc-dc-modal-save--active' : ''}`}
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
    <button type="button" className="svc-dc-row" onClick={onOpen}>
      <div className="svc-dc-row-text">
        <span className="svc-dc-row-title">{row.title}</span>
        <span className="svc-dc-row-desc">{row.description}</span>
        {configured ? (
          <span className="svc-dc-row-badge">{formatPercent(percent)}</span>
        ) : null}
      </div>
      <span className={`svc-dc-row-action${configured ? ' svc-dc-row-action--done' : ''}`}>
        {configured ? <Check size={16} color="#222222" strokeWidth={2.5} /> : <Plus size={16} color="#222222" strokeWidth={2.4} />}
      </span>
    </button>
  );
}

export function ServiceDiscountsPage() {
  const { id } = useParams();
  const saveAndExit = useSaveAndExit({ flow: 'service', step: 'discounts' });
  const navigate = useNavigate();
  const [avatarLetter] = useState(() => getAvatarLetter());
  const [percents, setPercents] = useState<Partial<Record<DiscountId, number>>>({});
  const [activeRow, setActiveRow] = useState<DiscountRow | null>(null);

  function openRow(row: DiscountRow) {
    setActiveRow(row);
  }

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
    sessionStorage.setItem('svc_discounts', JSON.stringify(percents));
    navigate(`/services/become-a-host/${id}/legal-questions`);
  }

  return (
    <div dir="rtl" className="svc-dc-root" style={{ fontFamily: "'Vazirmatn', Tahoma, sans-serif" }}>
      <aside className="svc-dc-sidebar" aria-label="مراحل">
        <a href="/" className="svc-dc-logo" aria-label="صفحه اصلی">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="28" height="28" aria-hidden="true">
            <path
              d="M16 1C9.925 1 5 5.925 5 12c0 3.516 1.613 6.664 4.15 8.78L16 31l6.85-10.22C25.387 18.664 27 15.516 27 12c0-6.075-4.925-11-11-11zm0 15.5a4.5 4.5 0 1 1 0-9 4.5 4.5 0 0 1 0 9z"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="1.8"
            />
          </svg>
        </a>
        <div className="svc-dc-sidebar-avatar" aria-hidden>{avatarLetter}</div>
        <nav className="svc-dc-steps">
          {[
            { icon: User, active: false },
            { icon: MapPin, active: false },
            { icon: ImageIcon, active: true },
            { icon: List, active: true },
            { icon: ClipboardList, active: false },
          ].map((step, index) => {
            const Icon = step.icon;
            return (
              <button
                key={index}
                type="button"
                className={`svc-dc-step${step.active ? ' svc-dc-step--active' : ''}`}
                aria-current={step.active ? 'step' : undefined}
              >
                <Icon size={20} strokeWidth={1.8} />
              </button>
            );
          })}
        </nav>
        <button type="button" className="svc-dc-exit" onClick={() => navigate('/host/become')} aria-label="خروج">
          <LogOut size={24} color="#FFFFFF" strokeWidth={1.8} />
        </button>
      </aside>

      <div className="svc-dc-main">
        <header className="svc-dc-topbar">
          <div className="svc-dc-topbar-right">
            <button
              type="button"
              className="svc-dc-back"
              onClick={() => navigate(`/services/become-a-host/${id}/availability`)}
              aria-label="بازگشت"
            >
              <ChevronLeft size={20} color="#222222" strokeWidth={2} style={{ transform: 'scaleX(-1)' }} />
            </button>
            <div className="svc-dc-step-meta">
              <span className="svc-dc-step-title">پیشنهادها</span>
              <span className="svc-dc-step-count">مرحله ۵ از ۶</span>
            </div>
          </div>
          <button type="button" className="svc-dc-save-exit" onClick={saveAndExit}>ذخیره و خروج</button>
        </header>

        <main className="svc-dc-content">
          <h1 className="svc-dc-heading">افزودن تخفیف</h1>
          <p className="svc-dc-subtitle">
            اگر یک رزرو واجد شرایط بیش از یک تخفیف باشد،
            <br />
            ما به‌صورت خودکار بزرگ‌ترین تخفیف را اعمال می‌کنیم.
          </p>

          <div className="svc-dc-rows">
            {MAIN_DISCOUNTS.map(row => (
              <DiscountRowCard
                key={row.id}
                row={row}
                percent={percents[row.id] ?? null}
                onOpen={() => openRow(row)}
              />
            ))}
          </div>

          <section className="svc-dc-group-section">
            <h2 className="svc-dc-group-heading">تخفیف گروه‌های بزرگ</h2>
            <p className="svc-dc-group-subtitle">گروه‌های بزرگ‌تر را با ارائه تخفیف جذب کنید.</p>
            <div className="svc-dc-rows">
              {GROUP_DISCOUNTS.map(row => (
                <DiscountRowCard
                  key={row.id}
                  row={row}
                  percent={percents[row.id] ?? null}
                  onOpen={() => openRow(row)}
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
        .svc-dc-root { display: flex; min-height: 100vh; background: #FFFFFF; }
        .svc-dc-sidebar {
          width: 90px; flex-shrink: 0; min-height: 100vh; background: #111111;
          display: flex; flex-direction: column; align-items: center; padding: 24px 0; gap: 24px;
        }
        .svc-dc-logo { display: flex; align-items: center; justify-content: center; }
        .svc-dc-sidebar-avatar {
          width: 40px; height: 40px; border-radius: 9999px; background: #DCF5E3; color: #00A86B;
          font-size: 18px; font-weight: 700; display: inline-flex; align-items: center; justify-content: center;
        }
        .svc-dc-steps { display: flex; flex-direction: column; align-items: center; gap: 16px; }
        .svc-dc-step {
          width: 48px; height: 48px; border-radius: 9999px; border: none; background: transparent;
          color: #717171; display: inline-flex; align-items: center; justify-content: center; padding: 0;
        }
        .svc-dc-step--active { background: #2A2A2A; color: #FFFFFF; }
        .svc-dc-exit { margin-top: auto; border: none; background: transparent; cursor: pointer; padding: 8px; }
        .svc-dc-main { flex: 1; min-width: 0; display: flex; flex-direction: column; }
        .svc-dc-topbar {
          padding: 24px 40px; display: flex; justify-content: space-between; align-items: center; flex-shrink: 0;
        }
        .svc-dc-topbar-right { display: flex; align-items: center; gap: 12px; }
        .svc-dc-back {
          width: 40px; height: 40px; border-radius: 9999px; border: 1px solid #DDDDDD; background: #FFFFFF;
          display: inline-flex; align-items: center; justify-content: center; cursor: pointer; padding: 0;
        }
        .svc-dc-back:hover { border-color: #222222; background: #F7F7F7; }
        .svc-dc-step-meta { display: flex; align-items: center; gap: 8px; }
        .svc-dc-step-title { font-size: 16px; font-weight: 700; color: #222222; }
        .svc-dc-step-count { font-size: 15px; color: #717171; }
        .svc-dc-save-exit {
          background: #F7F7F7; border: none; border-radius: 9999px; padding: 10px 20px;
          font-weight: 600; color: #222222; font-size: 14px; cursor: pointer; font-family: inherit;
        }
        .svc-dc-content {
          width: 100%; max-width: 750px; margin: 0 auto; padding: 60px 40px 140px;
          text-align: center; box-sizing: border-box;
        }
        .svc-dc-heading { font-size: 34px; font-weight: 800; color: #222222; margin: 0 0 12px; }
        .svc-dc-subtitle { font-size: 16px; color: #717171; line-height: 1.6; margin: 0 0 32px; }
        .svc-dc-rows { display: flex; flex-direction: column; gap: 16px; text-align: right; }
        .svc-dc-row {
          width: 100%; border: 1px solid #DDDDDD; border-radius: 16px; padding: 24px;
          background: #FFFFFF; display: flex; align-items: center; justify-content: space-between; gap: 16px;
          cursor: pointer; font-family: inherit; text-align: right; transition: border-color .15s;
        }
        .svc-dc-row:hover { border-color: #222222; }
        .svc-dc-row-text { display: flex; flex-direction: column; gap: 6px; min-width: 0; flex: 1; }
        .svc-dc-row-title { font-size: 18px; font-weight: 700; color: #222222; }
        .svc-dc-row-desc { font-size: 15px; color: #717171; line-height: 1.5; }
        .svc-dc-row-badge { font-size: 14px; font-weight: 700; color: #222222; }
        .svc-dc-row-action {
          width: 32px; height: 32px; border-radius: 9999px; border: 1px solid #DDDDDD; background: #FFFFFF;
          display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0;
        }
        .svc-dc-row-action--done { background: #F7F7F7; }
        .svc-dc-group-section { margin-top: 40px; text-align: right; }
        .svc-dc-group-heading { font-size: 20px; font-weight: 700; color: #222222; margin: 0 0 4px; }
        .svc-dc-group-subtitle { font-size: 15px; color: #717171; margin: 0 0 20px; }
        .svc-dc-modal-overlay {
          position: fixed; inset: 0; background: rgba(0,0,0,0.4); z-index: 1000;
          display: flex; align-items: center; justify-content: center; padding: 24px;
        }
        .svc-dc-modal {
          position: relative; width: 100%; max-width: 550px; background: #FFFFFF; border-radius: 24px;
          padding: 32px; box-shadow: 0 24px 64px rgba(0,0,0,0.18); text-align: center; box-sizing: border-box;
        }
        .svc-dc-modal-close {
          position: absolute; top: 24px; left: 24px; border: none; background: transparent; cursor: pointer; padding: 4px;
        }
        .svc-dc-modal-title { margin: 0 0 8px; font-size: 20px; font-weight: 700; color: #222222; }
        .svc-dc-modal-subtitle { margin: 0 0 32px; font-size: 14px; color: #717171; line-height: 1.6; }
        .svc-dc-modal-percent, .svc-dc-modal-percent-input {
          border: none; background: transparent; font-size: 48px; font-weight: 800; color: #222222;
          font-family: inherit; margin-bottom: 32px; width: 100%; text-align: center; outline: none;
        }
        .svc-dc-modal-percent { cursor: pointer; }
        .svc-dc-modal-footer {
          border-top: 1px solid #EBEBEB; padding-top: 20px; display: flex; justify-content: space-between; align-items: center;
        }
        .svc-dc-modal-remove {
          border: none; background: transparent; color: #222222; font-size: 15px; font-weight: 600;
          cursor: pointer; font-family: inherit; text-decoration: underline; padding: 0;
        }
        .svc-dc-modal-save {
          border: none; border-radius: 10px; padding: 12px 32px; background: #EBEBEB; color: #B0B0B0;
          font-size: 16px; font-weight: 600; cursor: not-allowed; font-family: inherit;
        }
        .svc-dc-modal-save--active { background: #222222; color: #FFFFFF; cursor: pointer; }
        .svc-dc-modal-save--active:hover { background: #333333; }
        @media (max-width: 700px) { .svc-dc-content { padding-left: 20px; padding-right: 20px; } }
      `}</style>
    </div>
  );
}
