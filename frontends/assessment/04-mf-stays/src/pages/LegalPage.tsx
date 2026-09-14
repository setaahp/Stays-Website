import { useSaveAndExit, WizardFooterBar } from '../components/becomeHost';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Check, Info } from 'lucide-react';
import { WizardBrandLink } from '../components/becomeHost/WizardBrandLink';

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
        <WizardBrandLink size={32} />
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

      <WizardFooterBar
        sidebarWidth={0}
        progress={{ filled: 3, total: 3 }}
        onBack={() => navigate(`/become-a-host/${id}/discount`)}
        onNext={handleNext}
      />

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
