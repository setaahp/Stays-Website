import { useSaveAndExit, WizardFooterBar } from '../components/becomeHost';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { WizardBrandLink } from '../components/becomeHost/WizardBrandLink';

function Stepper({
  value,
  onChange,
  min = 1,
}: {
  value: number;
  onChange: (v: number) => void;
  min?: number;
}) {
  const atMin = value <= min;

  const btnStyle = (disabled: boolean): React.CSSProperties => ({
    width: 36,
    height: 36,
    borderRadius: '50%',
    border: `1px solid ${disabled ? '#EBEBEB' : '#AAAAAA'}`,
    backgroundColor: '#FFF',
    color: disabled ? '#CCCCCC' : '#222',
    fontSize: 20,
    fontWeight: 400,
    cursor: disabled ? 'not-allowed' : 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 0,
    lineHeight: 1,
    fontFamily: 'inherit',
    transition: 'border-color .15s, color .15s',
    flexShrink: 0,
  });

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
      <button
        onClick={() => { if (!atMin) onChange(value - 1); }}
        disabled={atMin}
        style={btnStyle(atMin)}
        aria-label="کاهش"
        onMouseEnter={e => { if (!atMin) e.currentTarget.style.borderColor = '#222'; }}
        onMouseLeave={e => { if (!atMin) e.currentTarget.style.borderColor = '#AAAAAA'; }}
      >
        −
      </button>
      <span style={{ fontSize: 18, color: '#222', minWidth: 24, textAlign: 'center', fontVariantNumeric: 'tabular-nums' }}>
        {value}
      </span>
      <button
        onClick={() => onChange(value + 1)}
        style={btnStyle(false)}
        aria-label="افزایش"
        onMouseEnter={e => { e.currentTarget.style.borderColor = '#222'; }}
        onMouseLeave={e => { e.currentTarget.style.borderColor = '#AAAAAA'; }}
      >
        +
      </button>
    </div>
  );
}

function StepperRow({
  label,
  value,
  onChange,
  noDivider = false,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  noDivider?: boolean;
}) {
  return (
    <>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          padding: '20px 0',
        }}
      >
        <span style={{ fontSize: 18, color: '#222', fontWeight: 500 }}>{label}</span>
        <Stepper value={value} onChange={onChange} />
      </div>
      {!noDivider && <div style={{ height: 1, backgroundColor: '#EBEBEB' }} />}
    </>
  );
}

export function FloorPlanPage() {
  const { id } = useParams();
  const saveAndExit = useSaveAndExit({ flow: 'stay', step: 'floor-plan' });
  const navigate = useNavigate();

  const [guests, setGuests] = useState(2);
  const [bedrooms, setBedrooms] = useState(1);
  const [beds, setBeds] = useState(1);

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
          <button className="fp-pill-btn">سوالی دارید؟</button>
          <button className="fp-pill-btn" onClick={saveAndExit}>ذخیره و خروج</button>
        </div>
      </header>

      {/* ── Main ── */}
      <main style={{ flex: 1, padding: '40px 40px 140px', maxWidth: 800, margin: '0 auto', width: '100%', boxSizing: 'border-box' }}>
        <h1 style={{ fontSize: 'clamp(24px, 3vw, 32px)', fontWeight: 700, color: '#222', margin: '0 0 40px', lineHeight: 1.25 }}>
          بیایید با اطلاعات پایه شروع کنیم
        </h1>

        <h2 style={{ fontSize: 'clamp(20px, 2.5vw, 24px)', fontWeight: 700, color: '#222', margin: '0 0 32px', lineHeight: 1.3 }}>
          چند نفر می‌توانند اینجا اقامت کنند؟
        </h2>

        <div>
          <StepperRow label="مهمانان" value={guests} onChange={setGuests} />
          <StepperRow label="اتاق‌خواب" value={bedrooms} onChange={setBedrooms} />
          <StepperRow label="تخت" value={beds} onChange={setBeds} noDivider />
        </div>
      </main>

      <WizardFooterBar
        sidebarWidth={0}
        progress={{ filled: 1, total: 3 }}
        onBack={() => navigate(`/become-a-host/${id}/location`)}
        onNext={() => {
          sessionStorage.setItem('bh_floor_plan', JSON.stringify({ guests, bedrooms, beds }));
          navigate(`/become-a-host/${id}/bathrooms`);
        }}
      />

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Vazirmatn:wght@400;500;600;700;800&display=swap');
        .fp-pill-btn {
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
        .fp-pill-btn:hover { background-color: #F7F7F7; }
      `}</style>
    </div>
  );
}
