import { useSaveAndExit } from '../components/becomeHost';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';

/* ── Property type data (Iran-relevant only) ── */
const PROPERTY_TYPES = [
  {
    id: 'house',
    label: 'خانه',
    icon: (
      <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" width="32" height="32">
        <path d="M3 13L16 4l13 9v15H3V13z" />
        <rect x="12" y="20" width="8" height="8" />
      </svg>
    ),
  },
  {
    id: 'apartment',
    label: 'آپارتمان',
    icon: (
      <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" width="32" height="32">
        <rect x="4" y="4" width="24" height="26" rx="1" />
        <line x1="4" y1="12" x2="28" y2="12" />
        <line x1="4" y1="20" x2="28" y2="20" />
        <rect x="13" y="22" width="6" height="8" />
        <rect x="8" y="6" width="4" height="4" /><rect x="20" y="6" width="4" height="4" />
        <rect x="8" y="14" width="4" height="4" /><rect x="20" y="14" width="4" height="4" />
      </svg>
    ),
  },
  {
    id: 'villa',
    label: 'ویلا',
    icon: (
      <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" width="32" height="32">
        <path d="M2 14L16 4l14 10v14H2V14z" />
        <line x1="10" y1="28" x2="10" y2="18" /><line x1="22" y1="28" x2="22" y2="18" />
        <rect x="13" y="19" width="6" height="9" />
        <rect x="5" y="16" width="5" height="5" /><rect x="22" y="16" width="5" height="5" />
        <path d="M10 4 Q16 1 22 4" />
      </svg>
    ),
  },
  {
    id: 'cabin',
    label: 'کلبه',
    icon: (
      <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" width="32" height="32">
        <path d="M4 14L16 5l12 9v13H4V14z" />
        <path d="M4 14 Q10 10 16 14 Q22 10 28 14" />
        <rect x="12" y="19" width="8" height="9" />
        <line x1="22" y1="8" x2="22" y2="4" /><rect x="20" y="2" width="4" height="3" rx="1" />
      </svg>
    ),
  },
  {
    id: 'farm',
    label: 'مزرعه',
    icon: (
      <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" width="32" height="32">
        <path d="M3 16L10 9l7 7V28H3V16z" />
        <path d="M10 9V28" />
        <path d="M17 16h12v12H17V16z" />
        <path d="M17 16l6-7 6 7" />
        <line x1="20" y1="22" x2="20" y2="28" /><line x1="23" y1="22" x2="23" y2="28" />
        <path d="M4 28 Q8 24 12 28" />
      </svg>
    ),
  },
  {
    id: 'guesthouse',
    label: 'اقامتگاه بوم‌گردی',
    icon: (
      <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" width="32" height="32">
        <path d="M5 16L16 6l11 10v12H5V16z" />
        <rect x="12" y="20" width="8" height="8" />
        <path d="M8 13 Q16 9 24 13" />
        <circle cx="25" cy="9" r="3" />
        <path d="M25 6V4M22 9H20M28 9H30M23 7l-1-1M27 7l1-1" strokeWidth="1.2" />
      </svg>
    ),
  },
  {
    id: 'hotel',
    label: 'هتل',
    icon: (
      <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" width="32" height="32">
        <rect x="4" y="6" width="24" height="22" rx="1" />
        <line x1="4" y1="14" x2="28" y2="14" />
        <line x1="14" y1="6" x2="14" y2="28" />
        <rect x="7" y="8" width="4" height="4" /><rect x="17" y="8" width="4" height="4" /><rect x="22" y="8" width="4" height="4" />
        <rect x="7" y="17" width="4" height="4" /><rect x="17" y="17" width="4" height="4" /><rect x="22" y="17" width="4" height="4" />
        <rect x="17" y="22" width="9" height="6" />
        <line x1="14" y1="2" x2="14" y2="6" />
        <line x1="11" y1="4" x2="17" y2="4" />
      </svg>
    ),
  },
  {
    id: 'camper',
    label: 'کمپر/کاروان',
    icon: (
      <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" width="32" height="32">
        <rect x="2" y="11" width="24" height="14" rx="2" />
        <path d="M26 15h4v6h-4" />
        <circle cx="8" cy="26" r="3" /><circle cx="20" cy="26" r="3" />
        <rect x="6" y="14" width="7" height="6" rx="1" />
        <line x1="17" y1="14" x2="17" y2="22" />
        <line x1="19" y1="16" x2="24" y2="16" /><line x1="19" y1="19" x2="24" y2="19" />
      </svg>
    ),
  },
  {
    id: 'tent',
    label: 'چادر',
    icon: (
      <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" width="32" height="32">
        <path d="M16 3L2 28h28L16 3z" />
        <path d="M16 3L9 28" />
        <path d="M16 3L23 28" />
        <path d="M13 22 Q16 19 19 22" />
        <line x1="16" y1="3" x2="16" y2="1" />
      </svg>
    ),
  },
  {
    id: 'tower',
    label: 'برج مسکونی',
    icon: (
      <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" width="32" height="32">
        <rect x="10" y="2" width="12" height="28" rx="1" />
        <line x1="10" y1="10" x2="22" y2="10" />
        <line x1="10" y1="18" x2="22" y2="18" />
        <rect x="13" y="4" width="3" height="3" /><rect x="16" y="4" width="3" height="3" />
        <rect x="13" y="12" width="3" height="3" /><rect x="16" y="12" width="3" height="3" />
        <rect x="13" y="20" width="3" height="3" /><rect x="16" y="20" width="3" height="3" />
        <rect x="13" y="26" width="6" height="4" />
        <path d="M8 28h16" />
      </svg>
    ),
  },
  {
    id: 'traditional',
    label: 'خانه سنتی',
    icon: (
      <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" width="32" height="32">
        <path d="M4 16L16 6l12 10v12H4V16z" />
        <path d="M4 16 Q10 12 16 16 Q22 12 28 16" />
        <rect x="12" y="20" width="8" height="8" />
        <path d="M10 16 Q10 13 13 13 Q16 13 16 16" />
        <path d="M16 16 Q16 13 19 13 Q22 13 22 16" />
        <line x1="8" y1="22" x2="11" y2="22" /><line x1="21" y1="22" x2="24" y2="22" />
      </svg>
    ),
  },
  {
    id: 'suite',
    label: 'سوئیت',
    icon: (
      <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" width="32" height="32">
        <rect x="3" y="8" width="26" height="18" rx="2" />
        <path d="M3 18h26" />
        <path d="M10 18v-4a4 4 0 0 1 8 0v4" />
        <rect x="7" y="22" width="5" height="4" rx="1" />
        <rect x="20" y="22" width="5" height="4" rx="1" />
        <path d="M3 24h4M25 24h4" />
        <circle cx="16" cy="13" r="1.5" />
      </svg>
    ),
  },
] as const;

type PropertyId = typeof PROPERTY_TYPES[number]['id'];

export function StructurePage() {
  const { id } = useParams();
  const saveAndExit = useSaveAndExit({ flow: 'stay', step: 'structure' });
  const navigate = useNavigate();
  const [selected, setSelected] = useState<PropertyId | null>(null);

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
          <button className="sp-pill-btn">سوالی دارید؟</button>
          <button className="sp-pill-btn" onClick={saveAndExit}>ذخیره و خروج</button>
        </div>
      </header>

      {/* ── Main ── */}
      <main style={{ flex: 1, padding: '40px 40px 140px', maxWidth: 960, margin: '0 auto', width: '100%' }}>
        <h1 style={{ fontSize: 'clamp(26px, 3vw, 36px)', fontWeight: 800, color: '#222', margin: '0 0 12px', lineHeight: 1.2 }}>
          کدام یک از موارد زیر بهترین توصیف از ملک شما است؟
        </h1>
        <p style={{ fontSize: 16, color: '#6A6A6A', margin: '0 0 32px' }}>
          یک مورد را انتخاب کنید
        </p>

        {/* Property type grid */}
        <div className="sp-grid">
          {PROPERTY_TYPES.map(pt => {
            const isSelected = selected === pt.id;
            return (
              <button
                key={pt.id}
                onClick={() => setSelected(pt.id)}
                style={{
                  border: isSelected ? '2px solid #222' : '1px solid #DDD',
                  borderRadius: 12,
                  padding: 24,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'flex-start',
                  gap: 16,
                  cursor: 'pointer',
                  backgroundColor: isSelected ? '#F7F7F7' : '#FFF',
                  transition: 'border-color .15s, background-color .15s',
                  outline: 'none',
                  textAlign: 'right',
                  fontFamily: 'inherit',
                  minHeight: 120,
                }}
                onMouseEnter={e => {
                  if (!isSelected) e.currentTarget.style.borderColor = '#222';
                }}
                onMouseLeave={e => {
                  if (!isSelected) e.currentTarget.style.borderColor = '#DDD';
                }}
              >
                <span style={{ color: '#222' }}>{pt.icon}</span>
                <span style={{ fontSize: 15, fontWeight: 600, color: '#222', lineHeight: 1.3 }}>{pt.label}</span>
              </button>
            );
          })}
        </div>
      </main>

      {/* ── Footer ── */}
      <footer style={{ position: 'fixed', bottom: 0, left: 0, right: 0, backgroundColor: '#FFF' }}>
        {/* Progress bar */}
        <div style={{ display: 'flex', gap: 3, height: 4 }}>
          <div style={{ flex: 1, backgroundColor: '#222' }} />
          <div style={{ flex: 1, backgroundColor: '#DDD' }} />
          <div style={{ flex: 1, backgroundColor: '#DDD' }} />
        </div>
        <div style={{ padding: '20px 40px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <button
            onClick={() => navigate(`/become-a-host/${id}/about-your-place`)}
            style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 15, fontWeight: 600, color: '#222', textDecoration: 'underline', fontFamily: 'inherit', padding: 0 }}
          >
            بازگشت
          </button>
          <button
            onClick={() => {
              if (!selected) return;
              const label = PROPERTY_TYPES.find(pt => pt.id === selected)?.label ?? selected;
              sessionStorage.setItem('bh_property_type', JSON.stringify({ id: selected, label }));
              navigate(`/become-a-host/${id}/privacy-type`);
            }}
            disabled={!selected}
            style={{
              backgroundColor: selected ? '#222' : '#EBEBEB',
              color: selected ? '#FFF' : '#B0B0B0',
              border: 'none', borderRadius: 12, padding: '14px 32px',
              fontSize: 16, fontWeight: 600, cursor: selected ? 'pointer' : 'not-allowed',
              fontFamily: 'inherit', transition: 'background-color .15s',
            }}
            onMouseEnter={e => { if (selected) e.currentTarget.style.backgroundColor = '#333'; }}
            onMouseLeave={e => { if (selected) e.currentTarget.style.backgroundColor = '#222'; }}
          >
            بعدی
          </button>
        </div>
      </footer>

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Vazirmatn:wght@400;500;600;700;800&display=swap');

        .sp-pill-btn {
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
        .sp-pill-btn:hover { background-color: #F7F7F7; }

        .sp-grid {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 16px;
        }

        @media (max-width: 768px) {
          .sp-grid { grid-template-columns: repeat(2, 1fr); }
        }
        @media (max-width: 480px) {
          .sp-grid { grid-template-columns: 1fr; }
        }
      `}</style>
    </div>
  );
}
