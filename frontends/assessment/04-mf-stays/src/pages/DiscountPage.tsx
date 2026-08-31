import { useSaveAndExit } from '../components/becomeHost';
import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Check, CircleHelp, X } from 'lucide-react';

type DiscountId = 'new-listing' | 'last-minute' | 'weekly' | 'monthly';

type DiscountOption = {
  id: DiscountId;
  defaultPercent: number;
  title: string;
  description: string;
};

const DISCOUNTS: DiscountOption[] = [
  {
    id: 'new-listing',
    defaultPercent: 20,
    title: 'تخفیف آگهی جدید',
    description: 'تا زمانی که آگهی شما به ۳ نظر برسد یا ۱۰ بار رزرو شود، فعال است.',
  },
  {
    id: 'last-minute',
    defaultPercent: 2,
    title: 'تخفیف لحظه آخری',
    description: 'برای اقامت‌هایی که ۱۴ روز یا کمتر قبل از ورود رزرو می‌شوند.',
  },
  {
    id: 'weekly',
    defaultPercent: 10,
    title: 'تخفیف هفتگی',
    description: 'برای اقامت‌های ۷ شب یا بیشتر.',
  },
  {
    id: 'monthly',
    defaultPercent: 25,
    title: 'تخفیف ماهانه',
    description: 'برای اقامت‌های ۲۸ شب یا بیشتر.',
  },
];

const DEFAULT_ENABLED: Record<DiscountId, boolean> = {
  'new-listing': true,
  'last-minute': true,
  weekly: true,
  monthly: true,
};

const DEFAULT_PERCENTS: Record<DiscountId, number> = {
  'new-listing': 20,
  'last-minute': 2,
  weekly: 10,
  monthly: 25,
};

const MODAL_MIN = 0;
const MODAL_MAX = 50;

function toPersianDigits(value: string | number): string {
  return String(value).replace(/\d/g, d => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);
}

function formatPercentBadge(value: number): string {
  return `٪${toPersianDigits(value)}`;
}

function parsePercent(raw: string): number {
  const latin = raw
    .replace(/[۰-۹]/g, d => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[^\d]/g, '');
  if (!latin) return 0;
  return Number(latin);
}

function clampModalPercent(value: number): number {
  if (Number.isNaN(value)) return 0;
  return Math.max(MODAL_MIN, Math.min(MODAL_MAX, Math.round(value)));
}

function getHelperText(id: DiscountId, percent: number): string {
  const badge = formatPercentBadge(percent);
  switch (id) {
    case 'new-listing':
      return `قیمت برای مهمانان آگهی جدید شما ${badge} کمتر خواهد بود.`;
    case 'last-minute':
      return `قیمت برای مهمانانی که در ۱۴ روز یا کمتر رزرو می‌کنند ${badge} کمتر خواهد بود.`;
    case 'weekly':
      return `قیمت برای اقامت‌های ۷ شب یا بیشتر ${badge} کمتر خواهد بود.`;
    case 'monthly':
      return `قیمت برای اقامت‌های ۲۸ شب یا بیشتر ${badge} کمتر خواهد بود.`;
  }
}

function DiscountToggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: () => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      onClick={e => {
        e.stopPropagation();
        onChange();
      }}
      className={`dc-toggle${checked ? ' dc-toggle--checked' : ''}`}
    >
      {checked ? <Check size={18} color="#FFFFFF" strokeWidth={3} aria-hidden /> : null}
    </button>
  );
}

function DiscountEditModal({
  item,
  value,
  onChange,
  onClose,
}: {
  item: DiscountOption;
  value: number;
  onChange: (next: number) => void;
  onClose: () => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState(value);
  const [editingNumber, setEditingNumber] = useState(false);
  const [numberDraft, setNumberDraft] = useState('');

  useEffect(() => {
    setDraft(clampModalPercent(value));
  }, [value, item.id]);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  function updateDraft(next: number) {
    setDraft(clampModalPercent(next));
  }

  function beginNumberEdit() {
    setNumberDraft(String(draft));
    setEditingNumber(true);
    requestAnimationFrame(() => inputRef.current?.select());
  }

  function commitNumberEdit() {
    updateDraft(parsePercent(numberDraft));
    setEditingNumber(false);
  }

  function handleConfirm() {
    onChange(draft);
    onClose();
  }

  return (
    <div
      className="dc-modal-overlay"
      role="presentation"
      onClick={onClose}
    >
      <div
        className="dc-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="dc-modal-title"
        onClick={e => e.stopPropagation()}
      >
        <div className="dc-modal-header">
          <button type="button" className="dc-modal-icon-btn" aria-label="راهنما">
            <CircleHelp size={22} color="#222222" strokeWidth={1.8} />
          </button>
          <h2 id="dc-modal-title" className="dc-modal-title">
            {item.title}
          </h2>
          <button type="button" className="dc-modal-icon-btn" aria-label="بستن" onClick={onClose}>
            <X size={22} color="#222222" strokeWidth={2} />
          </button>
        </div>

        <div className="dc-modal-percent-wrap">
          {editingNumber ? (
            <input
              ref={inputRef}
              type="text"
              inputMode="numeric"
              value={numberDraft}
              onChange={e => setNumberDraft(e.target.value.replace(/[^\d۰-۹]/g, ''))}
              onBlur={commitNumberEdit}
              onKeyDown={e => {
                if (e.key === 'Enter') commitNumberEdit();
                if (e.key === 'Escape') setEditingNumber(false);
              }}
              className="dc-modal-percent-input"
              aria-label="درصد تخفیف"
            />
          ) : (
            <button type="button" className="dc-modal-percent-display" onClick={beginNumberEdit}>
              {formatPercentBadge(draft)}
            </button>
          )}
        </div>

        <div className="dc-slider-wrap">
          <div
            className="dc-slider-track-fill"
            style={{ width: `${(draft / MODAL_MAX) * 100}%` }}
            aria-hidden
          />
          <input
            type="range"
            min={MODAL_MIN}
            max={MODAL_MAX}
            step={1}
            value={draft}
            onChange={e => updateDraft(Number(e.target.value))}
            className="dc-slider"
            aria-label="اسلایدر درصد تخفیف"
          />
        </div>

        <p className="dc-modal-helper">{getHelperText(item.id, draft)}</p>

        <div className="dc-modal-footer">
          <span aria-hidden />
          <button type="button" className="dc-modal-done" onClick={handleConfirm}>
            تایید
          </button>
        </div>
      </div>
    </div>
  );
}

export function DiscountPage() {
  const { id } = useParams();
  const saveAndExit = useSaveAndExit({ flow: 'stay', step: 'discount' });
  const navigate = useNavigate();
  const [enabled, setEnabled] = useState<Record<DiscountId, boolean>>(DEFAULT_ENABLED);
  const [percents, setPercents] = useState<Record<DiscountId, number>>(DEFAULT_PERCENTS);
  const [editingItem, setEditingItem] = useState<DiscountOption | null>(null);

  function toggleDiscount(discountId: DiscountId) {
    setEnabled(prev => ({ ...prev, [discountId]: !prev[discountId] }));
  }

  function setPercent(discountId: DiscountId, next: number) {
    setPercents(prev => ({ ...prev, [discountId]: clampModalPercent(next) }));
  }

  function openModal(item: DiscountOption) {
    setEditingItem(item);
  }

  function closeModal() {
    setEditingItem(null);
  }

  function handleNext() {
    sessionStorage.setItem(
      'bh_discounts',
      JSON.stringify(
        DISCOUNTS.map(item => ({
          id: item.id,
          enabled: enabled[item.id],
          percent: percents[item.id],
        })),
      ),
    );
    navigate(`/become-a-host/${id}/legal`);
  }

  return (
    <div
      dir="rtl"
      style={{
        minHeight: '100vh',
        backgroundColor: '#FFFFFF',
        fontFamily: "'Vazirmatn', Tahoma, sans-serif",
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '24px 40px', flexShrink: 0 }}>
        <a href="/" aria-label="صفحه اصلی">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="32" height="32" aria-hidden="true">
            <path
              d="M16 1C9.925 1 5 5.925 5 12c0 3.516 1.613 6.664 4.15 8.78L16 31l6.85-10.22C25.387 18.664 27 15.516 27 12c0-6.075-4.925-11-11-11zm0 15.5a4.5 4.5 0 1 1 0-9 4.5 4.5 0 0 1 0 9z"
              fill="#FF385C"
            />
          </svg>
        </a>
        <div style={{ display: 'flex', gap: 12 }}>
          <button type="button" className="dc-pill-btn">
            سوالی دارید؟
          </button>
          <button type="button" className="dc-pill-btn" onClick={saveAndExit}>
            ذخیره و خروج
          </button>
        </div>
      </header>

      <main
        style={{
          flex: 1,
          padding: '40px 40px 160px',
          maxWidth: 800,
          margin: '0 auto',
          width: '100%',
          boxSizing: 'border-box',
          overflowY: 'auto',
        }}
      >
        <h1 style={{ fontSize: 32, fontWeight: 700, color: '#222222', margin: '0 0 12px', lineHeight: 1.25 }}>
          افزودن تخفیف
        </h1>
        <p style={{ fontSize: 16, color: '#717171', margin: '0 0 32px', lineHeight: 1.6 }}>
          کمک کنید اقامتگاه شما زودتر رزرو شود و اولین نظرات خود را کسب کنید.
        </p>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {DISCOUNTS.map(item => {
            const isChecked = enabled[item.id];
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => openModal(item)}
                className="dc-card-btn"
                aria-label={`ویرایش ${item.title}`}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 16, flex: 1, minWidth: 0 }}>
                  <span className="dc-percent-badge">{formatPercentBadge(percents[item.id])}</span>
                  <div style={{ minWidth: 0, textAlign: 'right' }}>
                    <div style={{ fontSize: 18, fontWeight: 700, color: '#222222', marginBottom: 4 }}>
                      {item.title}
                    </div>
                    <p style={{ fontSize: 14, color: '#717171', margin: 0, lineHeight: 1.5 }}>
                      {item.description}
                    </p>
                  </div>
                </div>

                <DiscountToggle
                  checked={isChecked}
                  onChange={() => toggleDiscount(item.id)}
                  label={item.title}
                />
              </button>
            );
          })}
        </div>
      </main>

      <footer style={{ position: 'fixed', bottom: 0, left: 0, right: 0, backgroundColor: '#FFFFFF' }}>
        <div style={{ display: 'flex', gap: 3, height: 4 }}>
          <div style={{ flex: 1, backgroundColor: '#222222' }} />
          <div style={{ flex: 1, backgroundColor: '#222222' }} />
          <div style={{ flex: 1, backgroundColor: '#222222' }} />
        </div>
        <div style={{ padding: '20px 40px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <button
            type="button"
            onClick={() => navigate(`/become-a-host/${id}/pricing`)}
            style={{
              background: 'none',
              border: 'none',
              cursor: 'pointer',
              fontSize: 15,
              fontWeight: 600,
              color: '#222222',
              textDecoration: 'underline',
              fontFamily: 'inherit',
              padding: 0,
            }}
          >
            بازگشت
          </button>
          <button
            type="button"
            onClick={handleNext}
            style={{
              backgroundColor: '#222222',
              color: '#FFFFFF',
              border: 'none',
              borderRadius: 12,
              padding: '14px 32px',
              fontSize: 16,
              fontWeight: 600,
              cursor: 'pointer',
              fontFamily: 'inherit',
              transition: 'background-color .15s',
            }}
            onMouseEnter={e => { e.currentTarget.style.backgroundColor = '#333333'; }}
            onMouseLeave={e => { e.currentTarget.style.backgroundColor = '#222222'; }}
          >
            بعدی
          </button>
        </div>
      </footer>

      {editingItem ? (
        <DiscountEditModal
          item={editingItem}
          value={percents[editingItem.id]}
          onChange={next => setPercent(editingItem.id, next)}
          onClose={closeModal}
        />
      ) : null}

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Vazirmatn:wght@400;500;600;700;800&display=swap');

        .dc-pill-btn {
          border: 1px solid #222222;
          border-radius: 9999px;
          padding: 10px 20px;
          background: transparent;
          color: #222222;
          font-size: 14px;
          font-weight: 600;
          cursor: pointer;
          font-family: inherit;
          transition: background-color .15s;
        }
        .dc-pill-btn:hover { background-color: #F7F7F7; }

        .dc-card-btn {
          width: 100%;
          background-color: #F7F7F7;
          border: none;
          border-radius: 16px;
          padding: 24px 28px;
          display: flex;
          flex-direction: row;
          justify-content: space-between;
          align-items: center;
          gap: 20px;
          cursor: pointer;
          font-family: inherit;
          text-align: inherit;
          transition: box-shadow .15s, background-color .15s;
        }
        .dc-card-btn:hover {
          background-color: #F2F2F2;
          box-shadow: 0 2px 8px rgba(0,0,0,0.06);
        }

        .dc-toggle {
          flex-shrink: 0;
          width: 32px;
          height: 32px;
          border-radius: 8px;
          border: 1px solid #DDDDDD;
          background: #FFFFFF;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          padding: 0;
          transition: background-color .15s, border-color .15s;
        }
        .dc-toggle--checked {
          background: #222222;
          border-color: #222222;
        }
        .dc-toggle:hover {
          border-color: #717171;
        }
        .dc-toggle--checked:hover {
          border-color: #222222;
          background: #333333;
        }

        .dc-percent-badge {
          flex-shrink: 0;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          border: 1px solid #222222;
          background-color: #FFFFFF;
          border-radius: 10px;
          padding: 10px 16px;
          font-size: 18px;
          font-weight: 700;
          color: #222222;
          min-width: 72px;
          text-align: center;
        }

        .dc-modal-overlay {
          position: fixed;
          inset: 0;
          background: rgba(0, 0, 0, 0.4);
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 24px;
          z-index: 1000;
        }

        .dc-modal {
          width: 100%;
          max-width: 550px;
          background: #FFFFFF;
          border-radius: 24px;
          padding: 32px;
          text-align: center;
          box-shadow: 0 16px 48px rgba(0, 0, 0, 0.18);
          font-family: inherit;
        }

        .dc-modal-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          margin-bottom: 8px;
        }

        .dc-modal-icon-btn {
          width: 36px;
          height: 36px;
          border: none;
          background: transparent;
          border-radius: 9999px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          padding: 0;
          flex-shrink: 0;
        }
        .dc-modal-icon-btn:hover {
          background: #F7F7F7;
        }

        .dc-modal-title {
          flex: 1;
          margin: 0;
          font-size: 18px;
          font-weight: 700;
          color: #222222;
          line-height: 1.4;
        }

        .dc-modal-percent-wrap {
          margin: 24px 0;
        }

        .dc-modal-percent-display,
        .dc-modal-percent-input {
          border: none;
          background: transparent;
          font-size: 44px;
          font-weight: 800;
          color: #222222;
          font-family: inherit;
          text-align: center;
          width: 100%;
          outline: none;
          padding: 0;
        }
        .dc-modal-percent-display {
          cursor: pointer;
        }
        .dc-modal-percent-display:hover {
          opacity: 0.85;
        }
        .dc-modal-percent-input {
          border-bottom: 2px solid #222222;
        }

        .dc-slider-wrap {
          position: relative;
          height: 20px;
          display: flex;
          align-items: center;
          margin: 0 4px;
        }

        .dc-slider-track-fill {
          position: absolute;
          right: 0;
          left: auto;
          height: 4px;
          background: #222222;
          border-radius: 9999px;
          pointer-events: none;
          top: 50%;
          transform: translateY(-50%);
          max-width: 100%;
        }

        .dc-slider-wrap::before {
          content: '';
          position: absolute;
          inset-inline: 0;
          height: 4px;
          background: #DDDDDD;
          border-radius: 9999px;
          top: 50%;
          transform: translateY(-50%);
        }

        .dc-slider {
          position: relative;
          z-index: 1;
          width: 100%;
          height: 20px;
          margin: 0;
          background: transparent;
          -webkit-appearance: none;
          appearance: none;
          cursor: pointer;
        }

        .dc-slider::-webkit-slider-runnable-track {
          height: 4px;
          background: transparent;
        }

        .dc-slider::-webkit-slider-thumb {
          -webkit-appearance: none;
          width: 20px;
          height: 20px;
          border-radius: 50%;
          background: #FFFFFF;
          border: 1px solid #DDDDDD;
          box-shadow: 0 2px 6px rgba(0, 0, 0, 0.15);
          margin-top: -8px;
        }

        .dc-slider::-moz-range-track {
          height: 4px;
          background: transparent;
          border: none;
        }

        .dc-slider::-moz-range-thumb {
          width: 20px;
          height: 20px;
          border-radius: 50%;
          background: #FFFFFF;
          border: 1px solid #DDDDDD;
          box-shadow: 0 2px 6px rgba(0, 0, 0, 0.15);
        }

        .dc-modal-helper {
          margin: 16px 0 0;
          font-size: 15px;
          color: #717171;
          line-height: 1.6;
        }

        .dc-modal-footer {
          margin-top: 24px;
          padding-top: 20px;
          border-top: 1px solid #EBEBEB;
          display: flex;
          justify-content: space-between;
          align-items: center;
        }

        .dc-modal-done {
          border: none;
          border-radius: 10px;
          padding: 12px 32px;
          background: #222222;
          color: #FFFFFF;
          font-size: 16px;
          font-weight: 600;
          cursor: pointer;
          font-family: inherit;
          transition: background-color .15s;
        }
        .dc-modal-done:hover {
          background: #333333;
        }
      `}</style>
    </div>
  );
}
