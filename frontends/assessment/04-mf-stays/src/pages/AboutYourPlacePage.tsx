import { useSaveAndExit } from '../components/becomeHost';
import { useNavigate, useParams } from 'react-router-dom';

export function AboutYourPlacePage() {
  const navigate = useNavigate();
  const { id } = useParams();
  const saveAndExit = useSaveAndExit({ flow: 'stay', step: 'about-your-place' });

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
      <header
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          padding: '24px 40px',
          flexShrink: 0,
        }}
      >
        {/* Left side in RTL = logo */}
        <a href="/" aria-label="صفحه اصلی ساباط">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="32" height="32" aria-hidden="true">
            <path
              d="M16 1C9.925 1 5 5.925 5 12c0 3.516 1.613 6.664 4.15 8.78L16 31l6.85-10.22C25.387 18.664 27 15.516 27 12c0-6.075-4.925-11-11-11zm0 15.5a4.5 4.5 0 1 1 0-9 4.5 4.5 0 0 1 0 9z"
              fill="#FF385C"
            />
          </svg>
        </a>

        {/* Right side in RTL = pill buttons */}
        <div style={{ display: 'flex', gap: 12 }}>
          <button className="ayp-pill-btn">سوالی دارید؟</button>
          <button className="ayp-pill-btn" onClick={saveAndExit}>ذخیره و خروج</button>
        </div>
      </header>

      {/* ── Main content ── */}
      <main
        style={{
          flex: 1,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '40px 40px 120px',
        }}
      >
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: 60,
            maxWidth: 1200,
            width: '100%',
            alignItems: 'center',
          }}
          className="ayp-grid"
        >
          {/* RIGHT COLUMN — text (first in DOM = right in RTL) */}
          <div>
            <p
              style={{
                fontSize: 16,
                color: '#6A6A6A',
                marginBottom: 16,
                margin: '0 0 16px',
              }}
            >
              مرحله ۱
            </p>
            <h1
              style={{
                fontSize: 'clamp(28px, 3.5vw, 44px)',
                fontWeight: 800,
                color: '#222',
                lineHeight: 1.2,
                margin: '0 0 24px',
              }}
            >
              درباره ملک خود به ما بگویید
            </h1>
            <p
              style={{
                fontSize: 17,
                color: '#222',
                lineHeight: 1.7,
                margin: 0,
                maxWidth: 480,
              }}
            >
              در این مرحله، از شما می‌پرسیم چه نوع ملکی دارید و آیا مهمانان کل مکان را رزرو می‌کنند یا فقط یک اتاق. سپس موقعیت مکانی و تعداد مهمانانی که می‌توانند اقامت کنند را از شما می‌پرسیم.
            </p>
          </div>

          {/* LEFT COLUMN — illustration (second in DOM = left in RTL) */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'center',
              alignItems: 'center',
            }}
          >
            <IsometricHouseIllustration />
          </div>
        </div>
      </main>

      {/* ── Footer ── */}
      <footer
        style={{
          position: 'fixed',
          bottom: 0,
          left: 0,
          right: 0,
          backgroundColor: '#FFF',
          borderTop: 'none',
        }}
      >
        {/* Progress bar — 3 segments */}
        <div style={{ display: 'flex', gap: 3, height: 4 }}>
          <div style={{ flex: 1, backgroundColor: '#222' }} />
          <div style={{ flex: 1, backgroundColor: '#DDD' }} />
          <div style={{ flex: 1, backgroundColor: '#DDD' }} />
        </div>

        {/* Next button row */}
        <div
          style={{
            padding: '24px 40px',
            display: 'flex',
            justifyContent: 'flex-end',
          }}
        >
          <button
            onClick={() => navigate(`/become-a-host/${id}/structure`)}
            style={{
              backgroundColor: '#222',
              color: '#FFF',
              border: 'none',
              borderRadius: 12,
              padding: '14px 32px',
              fontSize: 16,
              fontWeight: 600,
              cursor: 'pointer',
              fontFamily: 'inherit',
              transition: 'background-color .15s',
            }}
            onMouseEnter={e => { e.currentTarget.style.backgroundColor = '#333'; }}
            onMouseLeave={e => { e.currentTarget.style.backgroundColor = '#222'; }}
          >
            بعدی
          </button>
        </div>
      </footer>

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Vazirmatn:wght@400;500;700;800&display=swap');

        .ayp-pill-btn {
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
        .ayp-pill-btn:hover {
          background-color: #F7F7F7;
        }

        @media (max-width: 768px) {
          .ayp-grid {
            grid-template-columns: 1fr !important;
            gap: 40px !important;
          }
        }
      `}</style>
    </div>
  );
}

/* ── Isometric house SVG illustration ── */
function IsometricHouseIllustration() {
  return (
    <svg
      viewBox="0 0 520 480"
      xmlns="http://www.w3.org/2000/svg"
      style={{ maxWidth: 520, width: '100%', height: 'auto' }}
      aria-hidden="true"
    >
      {/* Floor / ground */}
      <ellipse cx="260" cy="420" rx="210" ry="40" fill="#F0EDE8" />

      {/* Main house body — front face */}
      <polygon points="100,320 260,240 260,400 100,400" fill="#FFDDD2" />
      {/* Main house body — side face */}
      <polygon points="260,240 420,320 420,400 260,400" fill="#FFB8A0" />
      {/* Roof left */}
      <polygon points="80,290 260,200 260,240 100,320" fill="#FF8C6B" />
      {/* Roof right */}
      <polygon points="260,200 440,290 420,320 260,240" fill="#E8623A" />
      {/* Roof ridge */}
      <line x1="80" y1="290" x2="440" y2="290" stroke="#D4532A" strokeWidth="2" />

      {/* Door */}
      <rect x="170" y="330" width="50" height="70" rx="6" fill="#C17B5A" />
      <circle cx="212" cy="367" r="4" fill="#A0522D" />

      {/* Front window left */}
      <rect x="108" y="295" width="44" height="36" rx="4" fill="#ADE8F4" />
      <line x1="130" y1="295" x2="130" y2="331" stroke="#87CEEB" strokeWidth="1.5" />
      <line x1="108" y1="313" x2="152" y2="313" stroke="#87CEEB" strokeWidth="1.5" />

      {/* Side window */}
      <rect x="300" y="275" width="60" height="44" rx="4" fill="#ADE8F4" />
      <line x1="330" y1="275" x2="330" y2="319" stroke="#87CEEB" strokeWidth="1.5" />
      <line x1="300" y1="297" x2="360" y2="297" stroke="#87CEEB" strokeWidth="1.5" />

      {/* Chimney */}
      <rect x="340" y="210" width="26" height="60" rx="3" fill="#C17B5A" />
      <rect x="335" y="205" width="36" height="12" rx="3" fill="#A0522D" />

      {/* Tree trunk */}
      <rect x="60" y="355" width="12" height="45" rx="4" fill="#8B6914" />
      {/* Tree crown layers */}
      <polygon points="66,260 90,330 42,330" fill="#52B788" />
      <polygon points="66,280 95,345 37,345" fill="#40916C" />
      <polygon points="66,300 98,358 34,358" fill="#2D6A4F" />

      {/* Small bush right */}
      <ellipse cx="410" cy="390" rx="30" ry="18" fill="#52B788" />
      <ellipse cx="435" cy="383" rx="22" ry="15" fill="#40916C" />

      {/* Path to door */}
      <polygon points="150,400 240,400 220,430 170,430" fill="#D4C5B0" />

      {/* Decorative dots / flowers */}
      <circle cx="135" cy="400" r="5" fill="#FF8C6B" />
      <circle cx="155" cy="408" r="4" fill="#FFB347" />
      <circle cx="125" cy="410" r="3" fill="#FF8C6B" />

      {/* Cloud 1 */}
      <ellipse cx="100" cy="130" rx="45" ry="22" fill="#F0F4FF" />
      <ellipse cx="130" cy="118" rx="32" ry="20" fill="#F0F4FF" />
      <ellipse cx="68" cy="122" rx="28" ry="18" fill="#F0F4FF" />

      {/* Cloud 2 */}
      <ellipse cx="390" cy="100" rx="38" ry="18" fill="#F0F4FF" />
      <ellipse cx="415" cy="90" rx="26" ry="17" fill="#F0F4FF" />
      <ellipse cx="365" cy="93" rx="24" ry="15" fill="#F0F4FF" />

      {/* Sun */}
      <circle cx="440" cy="60" r="28" fill="#FFD166" />
      {[0,45,90,135,180,225,270,315].map((deg, i) => {
        const r = Math.PI * deg / 180;
        const x1 = 440 + 34 * Math.cos(r);
        const y1 = 60 + 34 * Math.sin(r);
        const x2 = 440 + 44 * Math.cos(r);
        const y2 = 60 + 44 * Math.sin(r);
        return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#FFD166" strokeWidth="3" strokeLinecap="round" />;
      })}
    </svg>
  );
}
