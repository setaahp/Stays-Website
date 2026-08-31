import { useSaveAndExit } from '../components/becomeHost';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Check, Info } from 'lucide-react';

type SafetyKey = 'exteriorCamera' | 'noiseMonitor' | 'weapons';

const SAFETY_ITEMS: { id: SafetyKey; label: string }[] = [
  { id: 'exteriorCamera', label: 'دوربین امنیتی در فضای بیرونی وجود دارد' },
  { id: 'noiseMonitor', label: 'دستگاه سنجش سطح صدا وجود دارد' },
  { id: 'weapons', label: 'سلاح در محل وجود دارد' },
];

function SafetyCheckbox({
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
      onClick={onChange}
      className={`lg-checkbox${checked ? ' lg-checkbox--checked' : ''}`}
    >
      {checked ? <Check size={16} color="#FFFFFF" strokeWidth={3} aria-hidden /> : null}
    </button>
  );
}

export function LegalPage() {
  const { id } = useParams();
  const saveAndExit = useSaveAndExit({ flow: 'stay', step: 'legal' });
  const navigate = useNavigate();
  const [safety, setSafety] = useState<Record<SafetyKey, boolean>>({
    exteriorCamera: false,
    noiseMonitor: false,
    weapons: false,
  });

  function toggleSafety(key: SafetyKey) {
    setSafety(prev => ({ ...prev, [key]: !prev[key] }));
  }

  function handleNext() {
    sessionStorage.setItem('bh_legal_safety', JSON.stringify(safety));
    navigate(`/become-a-host/${id}/know-your-customer`);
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
          <button type="button" className="lg-pill-btn">سوالی دارید؟</button>
          <button type="button" className="lg-pill-btn" onClick={saveAndExit}>ذخیره و خروج</button>
        </div>
      </header>

      <main style={{ flex: 1, padding: '40px 40px 140px', maxWidth: 800, margin: '0 auto', width: '100%', boxSizing: 'border-box' }}>
        <h1 style={{ fontSize: 32, fontWeight: 700, color: '#222222', margin: '0 0 32px', lineHeight: 1.25 }}>
          جزئیات ایمنی را به اشتراک بگذارید
        </h1>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 24 }}>
          <h2 style={{ fontSize: 22, fontWeight: 700, color: '#222222', margin: 0 }}>
            آیا اقامتگاه شما موارد زیر را دارد؟
          </h2>
          <Info size={18} color="#717171" strokeWidth={1.8} aria-hidden />
        </div>

        <div>
          {SAFETY_ITEMS.map((item, index) => (
            <div
              key={item.id}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                padding: '20px 0',
                borderTop: index === 0 ? 'none' : '1px solid #EBEBEB',
              }}
            >
              <span style={{ fontSize: 17, color: '#222222', lineHeight: 1.5, paddingLeft: 16 }}>
                {item.label}
              </span>
              <SafetyCheckbox
                checked={safety[item.id]}
                onChange={() => toggleSafety(item.id)}
                label={item.label}
              />
            </div>
          ))}
        </div>

        <div style={{ margin: '32px 0', borderTop: '1px solid #EBEBEB' }} />

        <section>
          <h3 style={{ fontSize: 20, fontWeight: 700, color: '#222222', margin: '0 0 12px' }}>
            نکات مهم
          </h3>
          <p style={{ fontSize: 15, color: '#222222', lineHeight: 1.7, margin: '0 0 16px' }}>
            دوربین‌های امنیتی که فضای داخلی را زیر نظر دارند مجاز نیستند، حتی اگر خاموش باشند. تمام دوربین‌های امنیتی بیرونی باید اعلام شوند.
          </p>
          <p style={{ fontSize: 15, color: '#222222', lineHeight: 1.7, margin: 0 }}>
            لطفاً از{' '}
            <a href="#" onClick={e => e.preventDefault()} style={{ fontWeight: 700, color: '#222222', textDecoration: 'underline' }}>
              قوانین محلی
            </a>{' '}
            پیروی کنید و{' '}
            <a href="#" onClick={e => e.preventDefault()} style={{ fontWeight: 700, color: '#222222', textDecoration: 'underline' }}>
              سیاست ضد تبعیض
            </a>{' '}
            و{' '}
            <a href="#" onClick={e => e.preventDefault()} style={{ fontWeight: 700, color: '#222222', textDecoration: 'underline' }}>
              کارمزد مهمان و میزبان
            </a>{' '}
            را مطالعه کنید.
          </p>
        </section>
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
            onClick={() => navigate(`/become-a-host/${id}/discount`)}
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

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Vazirmatn:wght@400;500;600;700;800&display=swap');
        .lg-pill-btn {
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
        .lg-pill-btn:hover { background-color: #F7F7F7; }
        .lg-checkbox {
          flex-shrink: 0;
          width: 24px;
          height: 24px;
          border-radius: 6px;
          border: 1px solid #DDDDDD;
          background: #FFFFFF;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          padding: 0;
          transition: background-color .15s, border-color .15s;
        }
        .lg-checkbox--checked {
          background: #222222;
          border-color: #222222;
        }
      `}</style>
    </div>
  );
}
