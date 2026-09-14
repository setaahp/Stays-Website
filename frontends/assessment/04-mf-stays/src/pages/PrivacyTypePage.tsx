import { useSaveAndExit, WizardFooterBar } from '../components/becomeHost';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { WizardBrandLink } from '../components/becomeHost/WizardBrandLink';

type PrivacyType = 'entire' | 'room' | 'shared';

const OPTIONS: {
  id: PrivacyType;
  title: string;
  description: string;
  icon: React.ReactNode;
}[] = [
  {
    id: 'entire',
    title: 'کل مکان',
    description: 'مهمانان کل مکان را در اختیار خود خواهند داشت.',
    icon: (
      <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" width="28" height="28">
        <path d="M3 13L16 4l13 9v15H3V13z" />
        <rect x="12" y="20" width="8" height="8" />
        <rect x="6" y="14" width="5" height="5" />
        <rect x="21" y="14" width="5" height="5" />
      </svg>
    ),
  },
  {
    id: 'room',
    title: 'یک اتاق',
    description: 'مهمانان اتاق خود را در یک خانه خواهند داشت، به‌علاوه دسترسی به فضاهای مشترک.',
    icon: (
      <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" width="28" height="28">
        <rect x="4" y="4" width="24" height="24" rx="1" />
        <path d="M14 28V16a2 2 0 0 1 4 0v12" />
        <circle cx="15" cy="16" r="1.2" fill="currentColor" stroke="none" />
        <line x1="4" y1="12" x2="13" y2="12" />
        <line x1="19" y1="12" x2="28" y2="12" />
      </svg>
    ),
  },
  {
    id: 'shared',
    title: 'یک اتاق مشترک در هاستل',
    description: 'مهمانان در یک اتاق مشترک در هاستلی که به‌صورت حرفه‌ای اداره می‌شود و ۲۴/۷ کارکنان دارد، می‌خوابند.',
    icon: (
      <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" width="28" height="28">
        <circle cx="11" cy="9" r="4" />
        <circle cx="21" cy="9" r="4" />
        <path d="M3 28c0-4.4 3.6-8 8-8s8 3.6 8 8" />
        <path d="M21 20c2.4 0 8 1.2 8 8" strokeDasharray="2 2" />
      </svg>
    ),
  },
];

export function PrivacyTypePage() {
  const { id } = useParams();
  const saveAndExit = useSaveAndExit({ flow: 'stay', step: 'privacy-type' });
  const navigate = useNavigate();
  const [selected, setSelected] = useState<PrivacyType>('entire');

  return (
    <div
      dir="rtl"
      style={{
        minHeight: '100vh',
        backgroundColor: '#FFF',
        fontFamily: "'Vazirmatn', 'Vazir', Tahoma, sans-serif",
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      {/* ── Header ── */}
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '24px 40px', flexShrink: 0 }}>
        <WizardBrandLink size={32} />
        <div style={{ display: 'flex', gap: 12 }}>
          <button className="pt-pill-btn">سوالی دارید؟</button>
          <button className="pt-pill-btn" onClick={saveAndExit}>ذخیره و خروج</button>
        </div>
      </header>

      {/* ── Main ── */}
      <main style={{ flex: 1, padding: '40px 40px 140px', maxWidth: 800, margin: '0 auto', width: '100%', boxSizing: 'border-box' }}>
        <h1 style={{ fontSize: 'clamp(24px, 3vw, 32px)', fontWeight: 700, color: '#222', margin: '0 0 40px', lineHeight: 1.25 }}>
          مهمانان چه نوع مکانی خواهند داشت؟
        </h1>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {OPTIONS.map(opt => {
            const isSel = selected === opt.id;
            return (
              <button
                key={opt.id}
                onClick={() => setSelected(opt.id)}
                style={{
                  display: 'flex',
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '24px 28px',
                  border: isSel ? '2px solid #222' : '1px solid #DDD',
                  borderRadius: 12,
                  backgroundColor: isSel ? '#F7F7F7' : '#FFF',
                  cursor: 'pointer',
                  textAlign: 'right',
                  fontFamily: 'inherit',
                  outline: 'none',
                  transition: 'border-color .15s, background-color .15s',
                  width: '100%',
                }}
                onMouseEnter={e => { if (!isSel) e.currentTarget.style.borderColor = '#717171'; }}
                onMouseLeave={e => { if (!isSel) e.currentTarget.style.borderColor = '#DDD'; }}
              >
                {/* Text side (right in RTL) */}
                <div style={{ flex: 1 }}>
                  <p style={{ fontSize: 18, fontWeight: 700, color: '#222', margin: '0 0 6px' }}>{opt.title}</p>
                  <p style={{ fontSize: 15, color: '#717171', margin: 0, lineHeight: 1.5 }}>{opt.description}</p>
                </div>

                {/* Icon side (left in RTL) */}
                <div style={{ flexShrink: 0, marginRight: 24, color: '#222' }}>
                  {opt.icon}
                </div>
              </button>
            );
          })}
        </div>
      </main>

      <WizardFooterBar
        sidebarWidth={0}
        progress={{ filled: 1, total: 3 }}
        onBack={() => navigate(`/become-a-host/${id}/structure`)}
        onNext={() => {
          sessionStorage.setItem('bh_privacy_type', selected);
          navigate(`/become-a-host/${id}/location`);
        }}
      />

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Vazirmatn:wght@400;500;600;700;800&display=swap');
        .pt-pill-btn {
          border: 1px solid #222;
          border-radius: 9999px;
          padding: 10px 20px;
          background: transparent;
          color: #222;
          font-size: 14px;
          font-weight: 600;
          cursor: pointer;
          font-family: inherit;
          transition: background-color .15s;
        }
        .pt-pill-btn:hover { background-color: #F7F7F7; }
      `}</style>
    </div>
  );
}
