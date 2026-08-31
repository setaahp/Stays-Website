import { useSaveAndExit } from '../components/becomeHost';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { CircleHelp, MapPin, X } from 'lucide-react';

const WEEKEND_MIN = 0;
const WEEKEND_MAX = 100;

type ModalKind = 'base' | 'weekend' | null;

function toPersianDigits(value: string | number): string {
  return String(value).replace(/\d/g, d => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);
}

function formatNumberWithSeparators(amount: number): string {
  return Math.round(Math.max(0, amount)).toLocaleString('en-US');
}

function formatToman(amount: number): string {
  return `${toPersianDigits(formatNumberWithSeparators(amount))} تومان`;
}

function formatPositivePercent(value: number): string {
  return `+${toPersianDigits(String(Math.max(0, Math.round(value))))}٪`;
}

function parseDigits(raw: string): number {
  const latin = raw
    .replace(/[۰-۹]/g, d => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[^\d]/g, '');
  if (!latin) return 0;
  return Number(latin);
}

function clampWeekendPercent(value: number): number {
  if (Number.isNaN(value)) return 0;
  return Math.max(WEEKEND_MIN, Math.min(WEEKEND_MAX, Math.round(value)));
}

function ModalHeader({
  title,
  titleId,
  onClose,
}: {
  title: string;
  titleId: string;
  onClose: () => void;
}) {
  return (
    <div className="pr-modal-header">
      <button type="button" className="pr-modal-icon-btn" aria-label="راهنما">
        <CircleHelp size={24} color="#717171" strokeWidth={1.8} />
      </button>
      <h2 id={titleId} className="pr-modal-title">
        {title}
      </h2>
      <button type="button" className="pr-modal-icon-btn" aria-label="بستن" onClick={onClose}>
        <X size={20} color="#717171" strokeWidth={2} />
      </button>
    </div>
  );
}

function ModalFooter({ onDone }: { onDone: () => void }) {
  return (
    <div className="pr-modal-footer">
      <a
        href="#"
        onClick={e => e.preventDefault()}
        className="pr-modal-similar-link"
      >
        مشاهده آگهی‌های مشابه
      </a>
      <button type="button" className="pr-modal-done" onClick={onDone}>
        تایید
      </button>
    </div>
  );
}

function BasePriceModal({
  value,
  onConfirm,
  onClose,
}: {
  value: number;
  onConfirm: (next: number) => void;
  onClose: () => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState(value);

  useEffect(() => {
    setDraft(value);
    requestAnimationFrame(() => inputRef.current?.focus());
  }, [value]);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  function handleChange(raw: string) {
    setDraft(parseDigits(raw));
  }

  function handleConfirm() {
    onConfirm(Math.max(0, draft));
    onClose();
  }

  return (
    <div className="pr-modal-overlay" role="presentation" onClick={onClose}>
      <div
        className="pr-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="pr-base-modal-title"
        onClick={e => e.stopPropagation()}
      >
        <ModalHeader title="قیمت پایه" titleId="pr-base-modal-title" onClose={onClose} />

        <div className="pr-modal-value-wrap">
          <input
            ref={inputRef}
            type="text"
            inputMode="numeric"
            value={`${toPersianDigits(formatNumberWithSeparators(draft))} تومان`}
            onChange={e => handleChange(e.target.value)}
            onFocus={e => e.currentTarget.select()}
            className="pr-modal-price-input"
            aria-label="قیمت پایه به تومان"
          />
        </div>

        <div className="pr-modal-decor-bar" aria-hidden />

        <ModalFooter onDone={handleConfirm} />
      </div>
    </div>
  );
}

function WeekendAdjustmentModal({
  basePrice,
  value,
  onConfirm,
  onClose,
}: {
  basePrice: number;
  value: number;
  onConfirm: (next: number) => void;
  onClose: () => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState(clampWeekendPercent(value));
  const [editingNumber, setEditingNumber] = useState(false);
  const [numberDraft, setNumberDraft] = useState('');

  const weekendPrice = useMemo(
    () => basePrice * (1 + draft / 100),
    [basePrice, draft],
  );

  useEffect(() => {
    setDraft(clampWeekendPercent(value));
  }, [value]);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  function updateDraft(next: number) {
    setDraft(clampWeekendPercent(next));
  }

  function beginNumberEdit() {
    setNumberDraft(String(draft));
    setEditingNumber(true);
    requestAnimationFrame(() => inputRef.current?.select());
  }

  function commitNumberEdit() {
    updateDraft(parseDigits(numberDraft));
    setEditingNumber(false);
  }

  function handleConfirm() {
    onConfirm(draft);
    onClose();
  }

  return (
    <div className="pr-modal-overlay" role="presentation" onClick={onClose}>
      <div
        className="pr-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="pr-weekend-modal-title"
        onClick={e => e.stopPropagation()}
      >
        <ModalHeader title="تعدیل قیمت آخر هفته" titleId="pr-weekend-modal-title" onClose={onClose} />

        <div className="pr-modal-value-wrap">
          {editingNumber ? (
            <div className="pr-modal-percent-edit-row">
              <span className="pr-modal-percent-prefix">+</span>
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
                className="pr-modal-percent-input"
                aria-label="درصد تعدیل آخر هفته"
              />
              <span className="pr-modal-percent-suffix">٪</span>
            </div>
          ) : (
            <button type="button" className="pr-modal-percent-display" onClick={beginNumberEdit}>
              {formatPositivePercent(draft)}
            </button>
          )}
        </div>

        <p className="pr-modal-helper">
          {formatToman(weekendPrice)} برای پنجشنبه و جمعه
        </p>

        <div className="pr-slider-wrap">
          <div
            className="pr-slider-track-fill"
            style={{ width: `${(draft / WEEKEND_MAX) * 100}%` }}
            aria-hidden
          />
          <input
            type="range"
            min={WEEKEND_MIN}
            max={WEEKEND_MAX}
            step={1}
            value={draft}
            onChange={e => updateDraft(Number(e.target.value))}
            className="pr-slider"
            aria-label="اسلایدر درصد تعدیل آخر هفته"
          />
        </div>

        <ModalFooter onDone={handleConfirm} />
      </div>
    </div>
  );
}

function loadStayPricing(): { basePrice: number; weekendPercent: number } {
  try {
    const raw = sessionStorage.getItem('bh_pricing');
    if (raw) {
      const parsed = JSON.parse(raw) as { basePrice?: number; weekendPercent?: number };
      return {
        basePrice:
          typeof parsed.basePrice === 'number' && parsed.basePrice > 0 ? parsed.basePrice : 0,
        weekendPercent:
          typeof parsed.weekendPercent === 'number' ? clampWeekendPercent(parsed.weekendPercent) : 0,
      };
    }
  } catch {
    /* ignore */
  }
  return { basePrice: 0, weekendPercent: 0 };
}

export function PricingPage() {
  const { id } = useParams();
  const saveAndExit = useSaveAndExit({ flow: 'stay', step: 'pricing' });
  const navigate = useNavigate();

  const [basePrice, setBasePrice] = useState(() => loadStayPricing().basePrice);
  const [weekendPercent, setWeekendPercent] = useState(() => loadStayPricing().weekendPercent);
  const [openModal, setOpenModal] = useState<ModalKind>(null);
  const [priceError, setPriceError] = useState<string | null>(null);
  const canProceed = basePrice > 0;

  const weekendPrice = useMemo(
    () => basePrice * (1 + weekendPercent / 100),
    [basePrice, weekendPercent],
  );

  function handleNext() {
    if (!canProceed) {
      setPriceError('قیمت پایه را وارد کنید.');
      return;
    }
    setPriceError(null);
    sessionStorage.setItem(
      'bh_pricing',
      JSON.stringify({ basePrice, weekendPercent, weekendPrice }),
    );
    navigate(`/become-a-host/${id}/discount`);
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
          <button type="button" className="pr-pill-btn">
            سوالی دارید؟
          </button>
          <button type="button" className="pr-pill-btn" onClick={saveAndExit}>
            ذخیره و خروج
          </button>
        </div>
      </header>

      <main style={{ flex: 1, padding: '40px 40px 140px', maxWidth: 800, margin: '0 auto', width: '100%', boxSizing: 'border-box' }}>
        <h1 style={{ fontSize: 32, fontWeight: 700, color: '#222222', margin: '0 0 12px', lineHeight: 1.25 }}>
          حالا قیمت خود را تعیین کنید
        </h1>
        <p style={{ fontSize: 16, color: '#717171', lineHeight: 1.5, margin: '0 0 8px' }}>
          این پیشنهادها بر اساس تقاضای مهمانان برای آگهی‌های مشابه است.
        </p>
        <p style={{ margin: '0 0 32px' }}>
          <a
            href="#"
            onClick={e => e.preventDefault()}
            style={{ fontSize: 16, fontWeight: 700, color: '#222222', textDecoration: 'underline' }}
          >
            بیشتر بدانید
          </a>
        </p>

        {priceError ? (
          <p role="alert" style={{ color: '#C13515', fontSize: 14, margin: '0 0 16px' }}>
            {priceError}
          </p>
        ) : null}

        <button
          type="button"
          className="pr-card"
          onClick={() => {
            setPriceError(null);
            setOpenModal('base');
          }}
          aria-label="ویرایش قیمت پایه"
        >
          <div style={{ fontSize: 15, color: '#717171', marginBottom: 8 }}>قیمت پایه</div>
          <div className="pr-price-display">
            {basePrice > 0 ? formatToman(basePrice) : '۰ تومان'}
          </div>
        </button>

        <button
          type="button"
          className="pr-card pr-card--weekend"
          onClick={() => setOpenModal('weekend')}
          aria-label="ویرایش تعدیل قیمت آخر هفته"
        >
          <div style={{ flex: 1, textAlign: 'right' }}>
            <div style={{ fontSize: 15, color: '#717171', marginBottom: 8 }}>تعدیل قیمت آخر هفته</div>
            <div className="pr-percent-display">{formatPositivePercent(weekendPercent)}</div>
          </div>
          <p style={{ fontSize: 14, color: '#717171', margin: 0, maxWidth: 220, lineHeight: 1.5, textAlign: 'left' }}>
            {formatToman(weekendPrice)} برای پنجشنبه و جمعه
          </p>
        </button>

        <div style={{ marginTop: 24, display: 'flex', justifyContent: 'center' }}>
          <button type="button" className="pr-similar-btn">
            <MapPin size={18} color="#FF385C" strokeWidth={2.2} aria-hidden />
            <span>مشاهده آگهی‌های مشابه</span>
          </button>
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
            onClick={() => navigate(`/become-a-host/${id}/instant-book`)}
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
            disabled={!canProceed}
            style={{
              backgroundColor: canProceed ? '#222222' : '#DDDDDD',
              color: '#FFFFFF',
              border: 'none',
              borderRadius: 12,
              padding: '14px 32px',
              fontSize: 16,
              fontWeight: 600,
              cursor: canProceed ? 'pointer' : 'not-allowed',
              fontFamily: 'inherit',
              transition: 'background-color .15s',
            }}
            onMouseEnter={e => {
              if (canProceed) e.currentTarget.style.backgroundColor = '#333333';
            }}
            onMouseLeave={e => {
              if (canProceed) e.currentTarget.style.backgroundColor = '#222222';
            }}
          >
            بعدی
          </button>
        </div>
      </footer>

      {openModal === 'base' ? (
        <BasePriceModal
          value={basePrice}
          onConfirm={setBasePrice}
          onClose={() => setOpenModal(null)}
        />
      ) : null}

      {openModal === 'weekend' ? (
        <WeekendAdjustmentModal
          basePrice={basePrice}
          value={weekendPercent}
          onConfirm={setWeekendPercent}
          onClose={() => setOpenModal(null)}
        />
      ) : null}

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Vazirmatn:wght@400;500;600;700;800&display=swap');

        .pr-pill-btn {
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
        .pr-pill-btn:hover { background-color: #F7F7F7; }

        .pr-card {
          width: 100%;
          border: 1px solid #DDDDDD;
          border-radius: 12px;
          padding: 28px;
          margin-bottom: 16px;
          background: #FFFFFF;
          cursor: pointer;
          font-family: inherit;
          text-align: right;
          transition: border-color .15s, box-shadow .15s;
        }
        .pr-card:hover {
          border-color: #222222;
          box-shadow: 0 2px 8px rgba(0,0,0,0.06);
        }
        .pr-card--weekend {
          display: flex;
          flex-direction: row;
          justify-content: space-between;
          align-items: center;
          gap: 24px;
        }

        .pr-price-display {
          font-size: 40px;
          font-weight: 800;
          color: #222222;
          line-height: 1.2;
        }
        .pr-percent-display {
          font-size: 32px;
          font-weight: 800;
          color: #222222;
          line-height: 1.2;
        }

        .pr-similar-btn {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          background: #FFFFFF;
          border: 1px solid #DDDDDD;
          border-radius: 9999px;
          padding: 14px 24px;
          font-size: 15px;
          font-weight: 600;
          color: #222222;
          cursor: pointer;
          font-family: inherit;
          box-shadow: 0 1px 3px rgba(0,0,0,0.08);
          transition: border-color .15s, box-shadow .15s;
        }
        .pr-similar-btn:hover {
          border-color: #222222;
          box-shadow: 0 2px 8px rgba(0,0,0,0.1);
        }

        .pr-modal-overlay {
          position: fixed;
          inset: 0;
          background: rgba(0, 0, 0, 0.4);
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 24px;
          z-index: 1000;
        }

        .pr-modal {
          width: 100%;
          max-width: 550px;
          background: #FFFFFF;
          border-radius: 24px;
          padding: 32px;
          text-align: center;
          box-shadow: 0 16px 48px rgba(0, 0, 0, 0.18);
          font-family: inherit;
        }

        .pr-modal-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          margin-bottom: 24px;
        }

        .pr-modal-icon-btn {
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
        .pr-modal-icon-btn:hover {
          background: #F7F7F7;
        }

        .pr-modal-title {
          flex: 1;
          margin: 0;
          font-size: 18px;
          font-weight: 700;
          color: #222222;
          line-height: 1.4;
        }

        .pr-modal-value-wrap {
          margin: 24px 0;
        }

        .pr-modal-price-input {
          width: 100%;
          border: none;
          background: transparent;
          font-size: 44px;
          font-weight: 800;
          color: #222222;
          font-family: inherit;
          text-align: center;
          outline: none;
          padding: 0;
          caret-color: #222222;
        }

        .pr-modal-decor-bar {
          width: 60px;
          height: 6px;
          border-radius: 9999px;
          background: #EBEBEB;
          margin: 0 auto 32px;
        }

        .pr-modal-percent-display {
          border: none;
          background: transparent;
          font-size: 44px;
          font-weight: 800;
          color: #222222;
          font-family: inherit;
          cursor: pointer;
          padding: 0;
        }
        .pr-modal-percent-display:hover {
          opacity: 0.85;
        }

        .pr-modal-percent-edit-row {
          display: inline-flex;
          align-items: baseline;
          justify-content: center;
          gap: 2px;
          font-size: 44px;
          font-weight: 800;
          color: #222222;
        }
        .pr-modal-percent-prefix,
        .pr-modal-percent-suffix {
          font-size: 44px;
          font-weight: 800;
          color: #222222;
        }
        .pr-modal-percent-input {
          width: 120px;
          border: none;
          border-bottom: 2px solid #222222;
          background: transparent;
          font-size: 44px;
          font-weight: 800;
          color: #222222;
          font-family: inherit;
          text-align: center;
          outline: none;
          padding: 0 0 2px;
          caret-color: #222222;
        }

        .pr-modal-helper {
          margin: 0 0 24px;
          font-size: 15px;
          color: #717171;
          line-height: 1.6;
        }

        .pr-slider-wrap {
          position: relative;
          height: 20px;
          display: flex;
          align-items: center;
          margin: 0 4px 32px;
        }
        .pr-slider-wrap::before {
          content: '';
          position: absolute;
          inset-inline: 0;
          height: 4px;
          background: #DDDDDD;
          border-radius: 9999px;
          top: 50%;
          transform: translateY(-50%);
        }
        .pr-slider-track-fill {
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
        .pr-slider {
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
        .pr-slider::-webkit-slider-runnable-track {
          height: 4px;
          background: transparent;
        }
        .pr-slider::-webkit-slider-thumb {
          -webkit-appearance: none;
          width: 20px;
          height: 20px;
          border-radius: 50%;
          background: #FFFFFF;
          border: 1px solid #DDDDDD;
          box-shadow: 0 2px 6px rgba(0, 0, 0, 0.15);
          margin-top: -8px;
        }
        .pr-slider::-moz-range-track {
          height: 4px;
          background: transparent;
          border: none;
        }
        .pr-slider::-moz-range-thumb {
          width: 20px;
          height: 20px;
          border-radius: 50%;
          background: #FFFFFF;
          border: 1px solid #DDDDDD;
          box-shadow: 0 2px 6px rgba(0, 0, 0, 0.15);
        }

        .pr-modal-footer {
          display: flex;
          justify-content: space-between;
          align-items: center;
          border-top: 1px solid #EBEBEB;
          padding-top: 20px;
          gap: 16px;
        }

        .pr-modal-similar-link {
          color: #222222;
          font-weight: 600;
          text-decoration: underline;
          font-size: 15px;
        }

        .pr-modal-done {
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
        .pr-modal-done:hover {
          background: #333333;
        }
      `}</style>
    </div>
  );
}
