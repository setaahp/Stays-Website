import { useSaveAndExit, WizardFooterBar } from '../components/becomeHost';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { WizardBrandLink } from '../components/becomeHost/WizardBrandLink';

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
        <WizardBrandLink size={32} />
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

      <WizardFooterBar
        sidebarWidth={0}
        progress={{ filled: 1, total: 3 }}
        onBack={() => navigate(`/become-a-host/${id}/floor-plan`)}
        onNext={() => {
          sessionStorage.setItem('bh_bathrooms', JSON.stringify(counts));
          navigate(`/become-a-host/${id}/occupancy`);
        }}
      />

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Vazirmatn:wght@400;500;600;700;800&display=swap');
        .bp-pill-btn { border: 1px solid #222; border-radius: 9999px; padding: 10px 20px; background: transparent; color: #222; font-size: 14px; font-weight: 600; cursor: pointer; font-family: inherit; transition: background-color .15s; }
        .bp-pill-btn:hover { background-color: #F7F7F7; }
      `}</style>
    </div>
  );
}
