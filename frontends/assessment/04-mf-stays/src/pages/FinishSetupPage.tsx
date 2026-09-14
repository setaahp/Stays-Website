import { useSaveAndExit, WizardFooterBar } from '../components/becomeHost';
import { useNavigate, useParams } from 'react-router-dom';
import { WizardBrandLink } from '../components/becomeHost/WizardBrandLink';

export function FinishSetupPage() {
  const { id } = useParams();
  const saveAndExit = useSaveAndExit({ flow: 'stay', step: 'finish-setup' });
  const navigate = useNavigate();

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
          <button type="button" className="fs-pill-btn">
            سوالی دارید؟
          </button>
          <button type="button" className="fs-pill-btn" onClick={saveAndExit}>
            ذخیره و خروج
          </button>
        </div>
      </header>

      <main style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '40px 40px 120px' }}>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: 60,
            maxWidth: 1200,
            width: '100%',
            alignItems: 'center',
            padding: '0 40px',
            boxSizing: 'border-box',
          }}
          className="fs-grid"
        >
          <div>
            <p style={{ fontSize: 16, color: '#6A6A6A', margin: '0 0 16px' }}>مرحله ۳</p>
            <h1 style={{ fontSize: 'clamp(28px, 3.5vw, 44px)', fontWeight: 800, color: '#222222', lineHeight: 1.2, margin: '0 0 24px' }}>
              تکمیل و انتشار آگهی
            </h1>
            <p style={{ fontSize: 17, color: '#222222', lineHeight: 1.7, margin: 0, maxWidth: 480 }}>
              در نهایت، تنظیمات رزرو را انتخاب می‌کنید، قیمت‌گذاری را تنظیم می‌کنید و آگهی خود را منتشر می‌کنید.
            </p>
          </div>

          <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
            <IsometricHouseIllustration />
          </div>
        </div>
      </main>

      <WizardFooterBar
        sidebarWidth={0}
        progress={{ filled: 2, total: 3 }}
        onBack={() => navigate(`/become-a-host/${id}/description`)}
        onNext={() => navigate(`/become-a-host/${id}/instant-book`)}
      />

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Vazirmatn:wght@400;500;600;700;800&display=swap');
        .fs-pill-btn {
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
        .fs-pill-btn:hover { background-color: #F7F7F7; }
        @media (max-width: 768px) {
          .fs-grid { grid-template-columns: 1fr !important; gap: 40px !important; }
        }
      `}</style>
    </div>
  );
}

function IsometricHouseIllustration() {
  return (
    <svg
      viewBox="0 0 520 480"
      xmlns="http://www.w3.org/2000/svg"
      style={{ maxWidth: 550, width: '100%', height: 'auto' }}
      aria-hidden="true"
    >
      <ellipse cx="260" cy="420" rx="210" ry="40" fill="#F0EDE8" />
      <polygon points="100,320 260,240 260,400 100,400" fill="#FFDDD2" />
      <polygon points="260,240 420,320 420,400 260,400" fill="#FFB8A0" />
      <polygon points="80,290 260,200 260,240 100,320" fill="#FF8C6B" />
      <polygon points="260,200 440,290 420,320 260,240" fill="#E8623A" />
      <line x1="80" y1="290" x2="440" y2="290" stroke="#D4532A" strokeWidth="2" />
      <rect x="170" y="330" width="50" height="70" rx="6" fill="#C17B5A" />
      <circle cx="212" cy="367" r="4" fill="#A0522D" />
      <rect x="108" y="295" width="44" height="36" rx="4" fill="#ADE8F4" />
      <line x1="130" y1="295" x2="130" y2="331" stroke="#87CEEB" strokeWidth="1.5" />
      <line x1="108" y1="313" x2="152" y2="313" stroke="#87CEEB" strokeWidth="1.5" />
      <rect x="300" y="275" width="60" height="44" rx="4" fill="#ADE8F4" />
      <line x1="330" y1="275" x2="330" y2="319" stroke="#87CEEB" strokeWidth="1.5" />
      <line x1="300" y1="297" x2="360" y2="297" stroke="#87CEEB" strokeWidth="1.5" />
      <rect x="340" y="210" width="26" height="60" rx="3" fill="#C17B5A" />
      <rect x="335" y="205" width="36" height="12" rx="3" fill="#A0522D" />
      <rect x="60" y="355" width="12" height="45" rx="4" fill="#8B6914" />
      <polygon points="66,260 90,330 42,330" fill="#52B788" />
      <polygon points="66,280 95,345 37,345" fill="#40916C" />
      <polygon points="66,300 98,358 34,358" fill="#2D6A4F" />
      <ellipse cx="410" cy="390" rx="30" ry="18" fill="#52B788" />
      <ellipse cx="435" cy="383" rx="22" ry="15" fill="#40916C" />
      <polygon points="150,400 240,400 220,430 170,430" fill="#D4C5B0" />
      <circle cx="135" cy="400" r="5" fill="#FF8C6B" />
      <circle cx="155" cy="408" r="4" fill="#FFB347" />
      <circle cx="125" cy="410" r="3" fill="#FF8C6B" />
      <ellipse cx="100" cy="130" rx="45" ry="22" fill="#F0F4FF" />
      <ellipse cx="130" cy="118" rx="32" ry="20" fill="#F0F4FF" />
      <ellipse cx="68" cy="122" rx="28" ry="18" fill="#F0F4FF" />
      <ellipse cx="390" cy="100" rx="38" ry="18" fill="#F0F4FF" />
      <ellipse cx="415" cy="90" rx="26" ry="17" fill="#F0F4FF" />
      <ellipse cx="365" cy="93" rx="24" ry="15" fill="#F0F4FF" />
      <circle cx="440" cy="60" r="28" fill="#FFD166" />
      {[0, 45, 90, 135, 180, 225, 270, 315].map((deg, i) => {
        const r = (Math.PI * deg) / 180;
        const x1 = 440 + 34 * Math.cos(r);
        const y1 = 60 + 34 * Math.sin(r);
        const x2 = 440 + 44 * Math.cos(r);
        const y2 = 60 + 44 * Math.sin(r);
        return (
          <line
            key={i}
            x1={x1}
            y1={y1}
            x2={x2}
            y2={y2}
            stroke="#FFD166"
            strokeWidth="3"
            strokeLinecap="round"
          />
        );
      })}
    </svg>
  );
}
