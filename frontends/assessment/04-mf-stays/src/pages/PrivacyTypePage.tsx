import { useSaveAndExit } from '../components/becomeHost';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';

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
        <a href="/" aria-label="صفحه اصلی">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="32" height="32" aria-hidden="true">
            <path d="M16 1C9.925 1 5 5.925 5 12c0 3.516 1.613 6.664 4.15 8.78L16 31l6.85-10.22C25.387 18.664 27 15.516 27 12c0-6.075-4.925-11-11-11zm0 15.5a4.5 4.5 0 1 1 0-9 4.5 4.5 0 0 1 0 9z" fill="#FF385C" />
          </svg>
        </a>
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

      {/* ── Footer ── */}
      <footer style={{ position: 'fixed', bottom: 0, left: 0, right: 0, backgroundColor: '#FFF' }}>
        {/* Progress bar — segment 1 filled */}
        <div style={{ display: 'flex', gap: 3, height: 4 }}>
          <div style={{ flex: 1, backgroundColor: '#222' }} />
          <div style={{ flex: 1, backgroundColor: '#DDD' }} />
          <div style={{ flex: 1, backgroundColor: '#DDD' }} />
        </div>
        <div style={{ padding: '20px 40px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <button
            onClick={() => navigate(`/become-a-host/${id}/structure`)}
            style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 15, fontWeight: 600, color: '#222', textDecoration: 'underline', fontFamily: 'inherit', padding: 0 }}
          >
            بازگشت
          </button>
          <button
            onClick={() => {
              sessionStorage.setItem('bh_privacy_type', selected);
              navigate(`/become-a-host/${id}/location`);
            }}
            style={{ backgroundColor: '#222', color: '#FFF', border: 'none', borderRadius: 12, padding: '14px 32px', fontSize: 16, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit', transition: 'background-color .15s' }}
            onMouseEnter={e => { e.currentTarget.style.backgroundColor = '#333'; }}
            onMouseLeave={e => { e.currentTarget.style.backgroundColor = '#222'; }}
          >
            بعدی
          </button>
        </div>
      </footer>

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
