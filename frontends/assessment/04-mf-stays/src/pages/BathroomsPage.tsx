import { useSaveAndExit } from '../components/becomeHost';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';

function Stepper({ value, onChange, min = 0 }: { value: number; onChange: (v: number) => void; min?: number }) {
  const atMin = value <= min;
  const btn = (disabled: boolean): React.CSSProperties => ({
    width: 36, height: 36, borderRadius: '50%',
    border: `1px solid ${disabled ? '#EBEBEB' : '#AAAAAA'}`,
    backgroundColor: '#FFF', color: disabled ? '#CCCCCC' : '#222',
    fontSize: 20, fontWeight: 400, cursor: disabled ? 'not-allowed' : 'pointer',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    padding: 0, lineHeight: 1, fontFamily: 'inherit',
    transition: 'border-color .15s, color .15s', flexShrink: 0,
  });
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
      <button onClick={() => { if (!atMin) onChange(value - 1); }} disabled={atMin} style={btn(atMin)} aria-label="کاهش"
        onMouseEnter={e => { if (!atMin) e.currentTarget.style.borderColor = '#222'; }}
        onMouseLeave={e => { if (!atMin) e.currentTarget.style.borderColor = '#AAAAAA'; }}>
        −
      </button>
      <span style={{ fontSize: 18, color: '#222', minWidth: 24, textAlign: 'center', fontVariantNumeric: 'tabular-nums' }}>
        {value}
      </span>
      <button onClick={() => onChange(value + 1)} style={btn(false)} aria-label="افزایش"
        onMouseEnter={e => { e.currentTarget.style.borderColor = '#222'; }}
        onMouseLeave={e => { e.currentTarget.style.borderColor = '#AAAAAA'; }}>
        +
      </button>
    </div>
  );
}

const ROWS = [
  { key: 'attached' as const, title: 'اختصاصی و متصل', desc: 'به اتاق مهمان متصل است و فقط برای اوست.' },
  { key: 'dedicated' as const, title: 'اختصاصی',        desc: 'اختصاصی است، اما از طریق فضای مشترک مانند راهرو قابل دسترسی است.' },
  { key: 'shared' as const,    title: 'مشترک',           desc: 'با افراد دیگر مشترک است.' },
];

export function BathroomsPage() {
  const { id } = useParams();
  const saveAndExit = useSaveAndExit({ flow: 'stay', step: 'bathrooms' });
  const navigate = useNavigate();
  const [counts, setCounts] = useState({ attached: 0, dedicated: 0, shared: 0 });

  const set = (key: keyof typeof counts) => (v: number) => setCounts(c => ({ ...c, [key]: v }));

  return (
    <div dir="rtl" style={{ minHeight: '100vh', backgroundColor: '#FFF', fontFamily: "'Vazirmatn', 'Vazir', Tahoma, sans-serif", display: 'flex', flexDirection: 'column' }}>
      {/* Header */}
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '24px 40px', flexShrink: 0 }}>
        <a href="/" aria-label="صفحه اصلی">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="32" height="32" aria-hidden="true">
            <path d="M16 1C9.925 1 5 5.925 5 12c0 3.516 1.613 6.664 4.15 8.78L16 31l6.85-10.22C25.387 18.664 27 15.516 27 12c0-6.075-4.925-11-11-11zm0 15.5a4.5 4.5 0 1 1 0-9 4.5 4.5 0 0 1 0 9z" fill="#FF385C" />
          </svg>
        </a>
        <div style={{ display: 'flex', gap: 12 }}>
          <button className="bp-pill-btn">سوالی دارید؟</button>
          <button className="bp-pill-btn" onClick={saveAndExit}>ذخیره و خروج</button>
        </div>
      </header>

      {/* Main */}
      <main style={{ flex: 1, padding: '40px 40px 140px', maxWidth: 800, margin: '0 auto', width: '100%', boxSizing: 'border-box' }}>
        <h1 style={{ fontSize: 'clamp(22px, 3vw, 32px)', fontWeight: 700, color: '#222', margin: '0 0 40px', lineHeight: 1.3 }}>
          چه نوع سرویس بهداشتی در اختیار مهمانان است؟
        </h1>

        <div>
          {ROWS.map((row, i) => (
            <div key={row.key}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', padding: '24px 0' }}>
                {/* Text — right in RTL */}
                <div style={{ flex: 1, paddingLeft: 24 }}>
                  <p style={{ fontSize: 20, fontWeight: 700, color: '#222', margin: '0 0 6px' }}>{row.title}</p>
                  <p style={{ fontSize: 15, color: '#717171', margin: 0, lineHeight: 1.5 }}>{row.desc}</p>
                </div>
                {/* Stepper — left in RTL */}
                <Stepper value={counts[row.key]} onChange={set(row.key)} min={0} />
              </div>
              {i < ROWS.length - 1 && <div style={{ height: 1, backgroundColor: '#EBEBEB' }} />}
            </div>
          ))}
        </div>
      </main>

      {/* Footer */}
      <footer style={{ position: 'fixed', bottom: 0, left: 0, right: 0, backgroundColor: '#FFF' }}>
        <div style={{ display: 'flex', gap: 3, height: 4 }}>
          <div style={{ flex: 1, backgroundColor: '#222' }} />
          <div style={{ flex: 1, backgroundColor: '#DDD' }} />
          <div style={{ flex: 1, backgroundColor: '#DDD' }} />
        </div>
        <div style={{ padding: '20px 40px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <button onClick={() => navigate(`/become-a-host/${id}/floor-plan`)}
            style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 15, fontWeight: 600, color: '#222', textDecoration: 'underline', fontFamily: 'inherit', padding: 0 }}>
            بازگشت
          </button>
          <button
            onClick={() => { sessionStorage.setItem('bh_bathrooms', JSON.stringify(counts)); navigate(`/become-a-host/${id}/occupancy`); }}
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
        .bp-pill-btn { border: 1px solid #222; border-radius: 9999px; padding: 10px 20px; background: transparent; color: #222; font-size: 14px; font-weight: 600; cursor: pointer; font-family: inherit; transition: background-color .15s; }
        .bp-pill-btn:hover { background-color: #F7F7F7; }
      `}</style>
    </div>
  );
}
