import { useSaveAndExit } from '../components/becomeHost';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';

type AmenityItem = { id: string; label: string; icon: React.ReactNode };

const SECTION1: AmenityItem[] = [
  { id: 'wifi', label: 'وای‌فای', icon: <WifiIcon /> },
  { id: 'tv', label: 'تلویزیون', icon: <TvIcon /> },
  { id: 'kitchen', label: 'آشپزخانه', icon: <KitchenIcon /> },
  { id: 'washer', label: 'ماشین لباسشویی', icon: <WasherIcon /> },
  { id: 'free-parking', label: 'پارکینگ رایگان', icon: <ParkingIcon /> },
  { id: 'paid-parking', label: 'پارکینگ پولی', icon: <PaidParkingIcon /> },
  { id: 'ac', label: 'تهویه مطبوع', icon: <AcIcon /> },
  { id: 'workspace', label: 'فضای کاری اختصاصی', icon: <WorkspaceIcon /> },
];

const SECTION2: AmenityItem[] = [
  { id: 'pool', label: 'استخر', icon: <PoolIcon /> },
  { id: 'hot-tub', label: 'جکوزی', icon: <HotTubIcon /> },
  { id: 'patio', label: 'حیاط/تراس', icon: <PatioIcon /> },
  { id: 'bbq', label: 'کباب‌پز', icon: <BbqIcon /> },
  { id: 'outdoor-dining', label: 'فضای غذاخوری بیرونی', icon: <OutdoorDiningIcon /> },
  { id: 'fire-pit', label: 'آتشدان', icon: <FirePitIcon /> },
  { id: 'pool-table', label: 'میز بیلیارد', icon: <PoolTableIcon /> },
  { id: 'fireplace', label: 'شومینه داخلی', icon: <FireplaceIcon /> },
  { id: 'piano', label: 'پیانو', icon: <PianoIcon /> },
  { id: 'gym', label: 'تجهیزات ورزشی', icon: <GymIcon /> },
  { id: 'lake', label: 'دسترسی به دریاچه', icon: <LakeIcon /> },
  { id: 'beach', label: 'دسترسی به ساحل', icon: <BeachIcon /> },
];

const SECTION3: AmenityItem[] = [
  { id: 'smoke-alarm', label: 'دتکتور دود', icon: <SmokeAlarmIcon /> },
  { id: 'first-aid', label: 'جعبه کمک‌های اولیه', icon: <FirstAidIcon /> },
  { id: 'fire-extinguisher', label: 'کپسول آتش‌نشانی', icon: <FireExtinguisherIcon /> },
  { id: 'co-alarm', label: 'دتکتور مونوکسید کربن', icon: <CoAlarmIcon /> },
];

function AmenityCard({
  item,
  selected,
  onToggle,
}: {
  item: AmenityItem;
  selected: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      style={{
        border: selected ? '2px solid #222' : '1px solid #DDD',
        borderRadius: 12,
        padding: 24,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'flex-start',
        gap: 16,
        cursor: 'pointer',
        backgroundColor: '#FFF',
        outline: 'none',
        textAlign: 'right',
        fontFamily: 'inherit',
        transition: 'border-color .15s',
        minHeight: 120,
      }}
      onMouseEnter={e => { if (!selected) e.currentTarget.style.borderColor = '#717171'; }}
      onMouseLeave={e => { if (!selected) e.currentTarget.style.borderColor = '#DDD'; }}
    >
      <span style={{ color: '#222' }}>{item.icon}</span>
      <span style={{ fontSize: 16, fontWeight: 600, color: '#222', lineHeight: 1.35 }}>{item.label}</span>
    </button>
  );
}

function AmenitySection({
  title,
  items,
  selected,
  onToggle,
  marginTop = 0,
}: {
  title: string;
  items: AmenityItem[];
  selected: Set<string>;
  onToggle: (id: string) => void;
  marginTop?: number;
}) {
  return (
    <section style={{ marginTop }}>
      <h2 style={{ fontSize: 22, fontWeight: 700, color: '#222', margin: '0 0 20px', lineHeight: 1.3 }}>
        {title}
      </h2>
      <div className="am-grid">
        {items.map(item => (
          <AmenityCard
            key={item.id}
            item={item}
            selected={selected.has(item.id)}
            onToggle={() => onToggle(item.id)}
          />
        ))}
      </div>
    </section>
  );
}

export function AmenitiesPage() {
  const { id } = useParams();
  const saveAndExit = useSaveAndExit({ flow: 'stay', step: 'amenities' });
  const navigate = useNavigate();
  const [selected, setSelected] = useState<Set<string>>(new Set());

  function toggle(id: string) {
    setSelected(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }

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
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '24px 40px', flexShrink: 0, position: 'sticky', top: 0, backgroundColor: '#FFF', zIndex: 10 }}>
        <a href="/" aria-label="صفحه اصلی">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="32" height="32" aria-hidden="true">
            <path d="M16 1C9.925 1 5 5.925 5 12c0 3.516 1.613 6.664 4.15 8.78L16 31l6.85-10.22C25.387 18.664 27 15.516 27 12c0-6.075-4.925-11-11-11zm0 15.5a4.5 4.5 0 1 1 0-9 4.5 4.5 0 0 1 0 9z" fill="#FF385C" />
          </svg>
        </a>
        <div style={{ display: 'flex', gap: 12 }}>
          <button type="button" className="am-pill-btn">سوالی دارید؟</button>
          <button type="button" className="am-pill-btn" onClick={saveAndExit}>ذخیره و خروج</button>
        </div>
      </header>

      <main style={{ flex: 1, padding: '40px 40px 140px', maxWidth: 900, margin: '0 auto', width: '100%', boxSizing: 'border-box' }}>
        <h1 style={{ fontSize: 'clamp(24px, 3vw, 32px)', fontWeight: 700, color: '#222', margin: '0 0 12px', lineHeight: 1.25 }}>
          به مهمانان بگویید اقامتگاه شما چه امکاناتی دارد
        </h1>
        <p style={{ fontSize: 16, color: '#717171', margin: '0 0 40px', lineHeight: 1.6 }}>
          می‌توانید پس از انتشار آگهی، امکانات بیشتری اضافه کنید.
        </p>

        <AmenitySection
          title="مهمانان کدام‌یک از این موارد را بیشتر می‌پسندند؟"
          items={SECTION1}
          selected={selected}
          onToggle={toggle}
        />
        <AmenitySection
          title="آیا مکان شما موارد زیر را دارد؟"
          items={SECTION2}
          selected={selected}
          onToggle={toggle}
          marginTop={48}
        />
        <AmenitySection
          title="آیا از موارد ایمنی زیر برخوردار هستید؟"
          items={SECTION3}
          selected={selected}
          onToggle={toggle}
          marginTop={48}
        />
      </main>

      <footer style={{ position: 'fixed', bottom: 0, left: 0, right: 0, backgroundColor: '#FFF', zIndex: 10 }}>
        <div style={{ display: 'flex', gap: 3, height: 4 }}>
          <div style={{ flex: 1, backgroundColor: '#222' }} />
          <div style={{ flex: 1, backgroundColor: '#222' }} />
          <div style={{ flex: 1, backgroundColor: '#DDD' }} />
        </div>
        <div style={{ padding: '20px 40px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <button
            type="button"
            onClick={() => navigate(`/become-a-host/${id}/stand-out`)}
            style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 15, fontWeight: 600, color: '#222', textDecoration: 'underline', fontFamily: 'inherit', padding: 0 }}
          >
            بازگشت
          </button>
          <button
            type="button"
            onClick={() => {
              sessionStorage.setItem('bh_amenities', JSON.stringify([...selected]));
              navigate(`/become-a-host/${id}/photos`);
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
        .am-pill-btn { border: 1px solid #222; border-radius: 9999px; padding: 10px 20px; background: transparent; color: #222; font-size: 14px; font-weight: 600; cursor: pointer; font-family: inherit; transition: background-color .15s; }
        .am-pill-btn:hover { background-color: #F7F7F7; }
        .am-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; }
        @media (max-width: 768px) { .am-grid { grid-template-columns: repeat(2, 1fr); } }
        @media (max-width: 480px) { .am-grid { grid-template-columns: 1fr; } }
      `}</style>
    </div>
  );
}

/* ── Line icons (~28px) ── */
const iconProps = { viewBox: '0 0 32 32', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, width: 28, height: 28 };

function WifiIcon() {
  return (
    <svg {...iconProps}>
      <path d="M16 24a2 2 0 1 0 0 .01" />
      <path d="M8 18c4-3 12-3 16 0" />
      <path d="M4 14c6-5 18-5 24 0" />
      <path d="M1 10c8-6 22-6 30 0" />
    </svg>
  );
}
function TvIcon() {
  return (
    <svg {...iconProps}>
      <rect x="4" y="8" width="24" height="16" rx="2" />
      <line x1="12" y1="28" x2="20" y2="28" />
      <line x1="16" y1="24" x2="16" y2="28" />
    </svg>
  );
}
function KitchenIcon() {
  return (
    <svg {...iconProps}>
      <rect x="6" y="4" width="20" height="24" rx="2" />
      <line x1="6" y1="14" x2="26" y2="14" />
      <circle cx="12" cy="9" r="1.5" fill="currentColor" stroke="none" />
      <circle cx="20" cy="9" r="1.5" fill="currentColor" stroke="none" />
      <rect x="10" y="18" width="12" height="6" rx="1" />
    </svg>
  );
}
function WasherIcon() {
  return (
    <svg {...iconProps}>
      <rect x="6" y="4" width="20" height="24" rx="2" />
      <circle cx="16" cy="17" r="7" />
      <circle cx="16" cy="17" r="3" />
      <circle cx="10" cy="8" r="1" fill="currentColor" stroke="none" />
    </svg>
  );
}
function ParkingIcon() {
  return (
    <svg {...iconProps}>
      <rect x="4" y="10" width="24" height="16" rx="2" />
      <path d="M12 14h4a3 3 0 0 1 0 6h-4V14z" />
      <line x1="12" y1="14" x2="12" y2="22" />
    </svg>
  );
}
function PaidParkingIcon() {
  return (
    <svg {...iconProps}>
      <rect x="4" y="10" width="24" height="16" rx="2" />
      <path d="M12 14h3a2.5 2.5 0 0 1 0 5h-3V14z" />
      <line x1="12" y1="14" x2="12" y2="22" />
      <text x="22" y="20" fontSize="8" fill="currentColor" stroke="none" fontWeight="700">$</text>
    </svg>
  );
}
function AcIcon() {
  return (
    <svg {...iconProps}>
      <rect x="4" y="10" width="24" height="12" rx="2" />
      <path d="M8 16h16" />
      <path d="M16 22v4M12 24h8" />
      <path d="M10 13l2 2M22 13l-2 2" />
    </svg>
  );
}
function WorkspaceIcon() {
  return (
    <svg {...iconProps}>
      <rect x="4" y="14" width="24" height="4" rx="1" />
      <path d="M8 18v8M24 18v8" />
      <rect x="10" y="6" width="12" height="8" rx="1" />
    </svg>
  );
}
function PoolIcon() {
  return (
    <svg {...iconProps}>
      <ellipse cx="16" cy="20" rx="12" ry="6" />
      <path d="M8 14c2-2 4-2 6 0s4 2 6 0 4-2 6 0" />
      <path d="M10 10h12M12 6h8" />
    </svg>
  );
}
function HotTubIcon() {
  return (
    <svg {...iconProps}>
      <ellipse cx="16" cy="22" rx="10" ry="5" />
      <path d="M10 18c1-2 3-2 4 0M18 18c1-2 3-2 4 0" />
      <path d="M12 12v2M16 10v4M20 12v2" />
    </svg>
  );
}
function PatioIcon() {
  return (
    <svg {...iconProps}>
      <path d="M4 26h24" />
      <path d="M8 26V14l8-6 8 6v12" />
      <rect x="12" y="18" width="8" height="8" />
    </svg>
  );
}
function BbqIcon() {
  return (
    <svg {...iconProps}>
      <ellipse cx="16" cy="22" rx="10" ry="4" />
      <path d="M10 22v4M22 22v4" />
      <path d="M12 14c0-4 8-4 8 0" />
      <path d="M14 10l2-4 2 4" />
    </svg>
  );
}
function OutdoorDiningIcon() {
  return (
    <svg {...iconProps}>
      <ellipse cx="16" cy="18" rx="10" ry="5" />
      <path d="M8 18v6M24 18v6" />
      <path d="M12 12h8M14 8h4" />
    </svg>
  );
}
function FirePitIcon() {
  return (
    <svg {...iconProps}>
      <circle cx="16" cy="20" r="8" />
      <path d="M16 14c-2 2-2 4 0 6 2-2 2-4 0-6z" />
      <path d="M12 24h8" />
    </svg>
  );
}
function PoolTableIcon() {
  return (
    <svg {...iconProps}>
      <rect x="4" y="14" width="24" height="10" rx="2" />
      <circle cx="10" cy="19" r="2" />
      <circle cx="22" cy="19" r="2" />
      <path d="M8 24v4M24 24v4" />
    </svg>
  );
}
function FireplaceIcon() {
  return (
    <svg {...iconProps}>
      <rect x="8" y="8" width="16" height="20" rx="1" />
      <path d="M12 20c0-3 2-5 4-5s4 2 4 5" />
      <path d="M14 18l2-3 2 3" />
    </svg>
  );
}
function PianoIcon() {
  return (
    <svg {...iconProps}>
      <rect x="4" y="12" width="24" height="14" rx="1" />
      <line x1="8" y1="12" x2="8" y2="26" />
      <line x1="12" y1="12" x2="12" y2="26" />
      <line x1="16" y1="12" x2="16" y2="26" />
      <line x1="20" y1="12" x2="20" y2="26" />
      <line x1="24" y1="12" x2="24" y2="26" />
    </svg>
  );
}
function GymIcon() {
  return (
    <svg {...iconProps}>
      <rect x="6" y="12" width="4" height="8" rx="1" />
      <rect x="22" y="12" width="4" height="8" rx="1" />
      <line x1="10" y1="16" x2="22" y2="16" />
    </svg>
  );
}
function LakeIcon() {
  return (
    <svg {...iconProps}>
      <path d="M4 20c4-4 8-4 12 0s8 4 12 0" />
      <path d="M8 14l4-6 4 4 4-4 4 6" />
    </svg>
  );
}
function BeachIcon() {
  return (
    <svg {...iconProps}>
      <path d="M4 24h24" />
      <circle cx="24" cy="8" r="4" />
      <path d="M8 24c2-6 6-10 10-10" />
      <path d="M12 20l2-4 2 2 2-3" />
    </svg>
  );
}
function SmokeAlarmIcon() {
  return (
    <svg {...iconProps}>
      <circle cx="16" cy="16" r="10" />
      <path d="M16 10v4M16 20h.01" />
      <path d="M12 8l-2-2M20 8l2-2" />
    </svg>
  );
}
function FirstAidIcon() {
  return (
    <svg {...iconProps}>
      <rect x="6" y="8" width="20" height="18" rx="2" />
      <path d="M16 12v8M12 16h8" />
    </svg>
  );
}
function FireExtinguisherIcon() {
  return (
    <svg {...iconProps}>
      <rect x="12" y="10" width="8" height="16" rx="1" />
      <path d="M14 6h4v4h-4z" />
      <line x1="16" y1="6" x2="16" y2="4" />
      <path d="M10 14h2M20 14h2" />
    </svg>
  );
}
function CoAlarmIcon() {
  return (
    <svg {...iconProps}>
      <rect x="8" y="10" width="16" height="14" rx="2" />
      <text x="16" y="21" fontSize="7" fill="currentColor" stroke="none" textAnchor="middle" fontWeight="700">CO</text>
      <circle cx="16" cy="6" r="2" />
    </svg>
  );
}
