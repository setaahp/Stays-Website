import { useSaveAndExit, WizardFooterBar } from '../components/becomeHost';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { WizardBrandLink } from '../components/becomeHost/WizardBrandLink';

const OPTIONS = [
  {
    id: 'me',
    label: 'من',
    icon: (
      <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" width="28" height="28">
        <circle cx="16" cy="10" r="6" />
        <path d="M4 28c0-6.6 5.4-12 12-12s12 5.4 12 12" />
      </svg>
    ),
  },
  {
    id: 'family',
    label: 'خانواده‌ام',
    icon: (
      <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" width="28" height="28">
        <circle cx="12" cy="10" r="5" />
        <path d="M2 28c0-5.5 4.5-10 10-10s10 4.5 10 10" />
        <circle cx="25" cy="11" r="4" />
        <path d="M19 28c0-4.4 2.7-8 7-9" />
      </svg>
    ),
  },
  {
    id: 'other-guests',
    label: 'سایر مهمانان',
    icon: (
      <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" width="28" height="28">
        <circle cx="11" cy="10" r="5" />
        <path d="M1 28c0-5.5 4.5-10 10-10" />
        <circle cx="21" cy="10" r="5" />
        <path d="M31 28c0-5.5-4.5-10-10-10" />
        <path d="M11 18c1.5-.6 3.2-1 5-1s3.5.4 5 1" />
        <path d="M16 28v-4" strokeDasharray="2 2" />
      </svg>
    ),
  },
  {
    id: 'roommates',
    label: 'هم‌خانه‌ای‌ها',
    icon: (
      <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" width="28" height="28">
        <circle cx="10" cy="9" r="4.5" />
        <circle cx="22" cy="9" r="4.5" />
        <path d="M2 28c0-4.4 3.6-8 8-8" />
        <path d="M30 28c0-4.4-3.6-8-8-8" />
        <path d="M10 20c1.8-.6 3.8-1 6-1s4.2.4 6 1" />
        <path d="M16 28v-5" />
      </svg>
    ),
  },
] as const;

type OccupancyId = typeof OPTIONS[number]['id'];

export function OccupancyPage() {
  const { id } = useParams();
  const saveAndExit = useSaveAndExit({ flow: 'stay', step: 'occupancy' });
  const navigate = useNavigate();
  const [selected, setSelected] = useState<Set<OccupancyId>>(new Set());

  function toggle(opt: OccupancyId) {
    setSelected(prev => {
      const next = new Set(prev);
      next.has(opt) ? next.delete(opt) : next.add(opt);
      return next;
    });
  }

  return (
    <div dir="rtl" style={{ minHeight: '100vh', backgroundColor: '#FFF', fontFamily: "'Vazirmatn', 'Vazir', Tahoma, sans-serif", display: 'flex', flexDirection: 'column' }}>
      {/* Header */}
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '24px 40px', flexShrink: 0 }}>
        <WizardBrandLink size={32} />
        <div style={{ display: 'flex', gap: 12 }}>
          <button className="op-pill-btn">سوالی دارید؟</button>
          <button className="op-pill-btn" onClick={saveAndExit}>ذخیره و خروج</button>
        </div>
      </header>

      {/* Main */}
      <main style={{ flex: 1, padding: '40px 40px 140px', maxWidth: 900, margin: '0 auto', width: '100%', boxSizing: 'border-box' }}>
        <h1 style={{ fontSize: 'clamp(24px, 3vw, 32px)', fontWeight: 700, color: '#222', margin: '0 0 12px', lineHeight: 1.25 }}>
          چه کسان دیگری ممکن است آنجا باشند؟
        </h1>
        <p style={{ fontSize: 16, color: '#717171', margin: '0 0 32px', lineHeight: 1.6 }}>
          مهمانان باید بدانند آیا در طول اقامت خود با افراد دیگری روبه‌رو خواهند شد یا خیر.
        </p>

        <div className="op-grid">
          {OPTIONS.map(opt => {
            const isSel = selected.has(opt.id);
            return (
              <button
                key={opt.id}
                onClick={() => toggle(opt.id)}
                style={{
                  border: isSel ? '2px solid #222' : '1px solid #DDD',
                  borderRadius: 12, padding: 24, minHeight: 160,
                  display: 'flex', flexDirection: 'column', justifyContent: 'center',
                  alignItems: 'flex-start', gap: 16,
                  cursor: 'pointer', backgroundColor: '#FFF',
                  outline: 'none', textAlign: 'right', fontFamily: 'inherit',
                  transition: 'border-color .15s',
                }}
                onMouseEnter={e => { if (!isSel) e.currentTarget.style.borderColor = '#717171'; }}
                onMouseLeave={e => { if (!isSel) e.currentTarget.style.borderColor = '#DDD'; }}
              >
                <span style={{ color: '#222' }}>{opt.icon}</span>
                <span style={{ fontSize: 16, fontWeight: 600, color: '#222' }}>{opt.label}</span>
              </button>
            );
          })}
        </div>

        <p style={{ fontSize: 15, color: '#717171', marginTop: 32, lineHeight: 1.6 }}>
          این اطلاعات را در آگهی و نتایج جستجوی شما نمایش خواهیم داد.
        </p>
      </main>

      <WizardFooterBar
        sidebarWidth={0}
        progress={{ filled: 1, total: 3 }}
        onBack={() => navigate(`/become-a-host/${id}/bathrooms`)}
        onNext={() => {
          sessionStorage.setItem('bh_occupancy', JSON.stringify([...selected]));
          navigate(`/become-a-host/${id}/stand-out`);
        }}
      />

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Vazirmatn:wght@400;500;600;700;800&display=swap');
        .op-pill-btn { border: 1px solid #222; border-radius: 9999px; padding: 10px 20px; background: transparent; color: #222; font-size: 14px; font-weight: 600; cursor: pointer; font-family: inherit; transition: background-color .15s; }
        .op-pill-btn:hover { background-color: #F7F7F7; }
        .op-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; }
        @media (max-width: 640px) { .op-grid { grid-template-columns: repeat(2, 1fr); } }
        @media (max-width: 400px) { .op-grid { grid-template-columns: 1fr; } }
      `}</style>
    </div>
  );
}
