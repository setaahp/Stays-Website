import { useSaveAndExit } from '../components/becomeHost';
import { useNavigate, useParams } from 'react-router-dom';

export function StandOutPage() {
  const { id } = useParams();
  const saveAndExit = useSaveAndExit({ flow: 'stay', step: 'stand-out' });
  const navigate = useNavigate();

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
          <button className="so-pill-btn">سوالی دارید؟</button>
          <button className="so-pill-btn" onClick={saveAndExit}>ذخیره و خروج</button>
        </div>
      </header>

      {/* ── Main ── */}
      <main style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '40px 40px 120px' }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 60, maxWidth: 1200, width: '100%', alignItems: 'center' }} className="so-grid">

          {/* RIGHT COLUMN — text */}
          <div>
            <p style={{ fontSize: 16, color: '#6A6A6A', margin: '0 0 16px' }}>مرحله ۲</p>
            <h1 style={{ fontSize: 'clamp(28px, 3.5vw, 44px)', fontWeight: 800, color: '#222', lineHeight: 1.2, margin: '0 0 24px' }}>
              متمایز کردن اقامتگاه شما
            </h1>
            <p style={{ fontSize: 17, color: '#222', lineHeight: 1.7, margin: 0, maxWidth: 480 }}>
              در این مرحله، برخی از امکاناتی که اقامتگاه شما ارائه می‌دهد را اضافه می‌کنید، به‌علاوه ۵ عکس یا بیشتر. سپس یک عنوان و توضیحات خواهید نوشت.
            </p>
          </div>

          {/* LEFT COLUMN — illustration with expand button */}
          <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
            <div style={{ position: 'relative', maxWidth: 550, width: '100%' }}>
              <InteriorIllustration />
              {/* Expand button — top-right of image */}
              <button
                aria-label="بزرگنمایی"
                style={{
                  position: 'absolute', top: 12, right: 12,
                  width: 40, height: 40, borderRadius: 10,
                  backgroundColor: '#FFF', border: 'none',
                  boxShadow: '0 2px 8px rgba(0,0,0,0.15)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  cursor: 'pointer', transition: 'box-shadow .15s',
                }}
                onMouseEnter={e => { e.currentTarget.style.boxShadow = '0 4px 16px rgba(0,0,0,0.2)'; }}
                onMouseLeave={e => { e.currentTarget.style.boxShadow = '0 2px 8px rgba(0,0,0,0.15)'; }}
              >
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#222" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="18" height="18">
                  <polyline points="15 3 21 3 21 9" />
                  <polyline points="9 21 3 21 3 15" />
                  <line x1="21" y1="3" x2="14" y2="10" />
                  <line x1="3" y1="21" x2="10" y2="14" />
                </svg>
              </button>
            </div>
          </div>
        </div>
      </main>

      {/* ── Footer ── */}
      <footer style={{ position: 'fixed', bottom: 0, left: 0, right: 0, backgroundColor: '#FFF' }}>
        {/* Progress bar — segments 1+2 filled */}
        <div style={{ display: 'flex', gap: 3, height: 4 }}>
          <div style={{ flex: 1, backgroundColor: '#222' }} />
          <div style={{ flex: 1, backgroundColor: '#222' }} />
          <div style={{ flex: 1, backgroundColor: '#DDD' }} />
        </div>
        <div style={{ padding: '24px 40px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <button
            onClick={() => navigate(`/become-a-host/${id}/occupancy`)}
            style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 15, fontWeight: 600, color: '#222', textDecoration: 'underline', fontFamily: 'inherit', padding: 0 }}
          >
            بازگشت
          </button>
          <button
            onClick={() => navigate(`/become-a-host/${id}/amenities`)}
            style={{ backgroundColor: '#222', color: '#FFF', border: 'none', borderRadius: 12, padding: '14px 32px', fontSize: 16, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit', transition: 'background-color .15s' }}
            onMouseEnter={e => { e.currentTarget.style.backgroundColor = '#333'; }}
            onMouseLeave={e => { e.currentTarget.style.backgroundColor = '#222'; }}
          >
            بعدی
          </button>
        </div>
      </footer>

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Vazirmatn:wght@400;500;700;800&display=swap');
        .so-pill-btn { border: 1px solid #222; border-radius: 9999px; padding: 10px 20px; background: transparent; color: #222; font-size: 14px; font-weight: 600; cursor: pointer; font-family: inherit; transition: background-color .15s; }
        .so-pill-btn:hover { background-color: #F7F7F7; }
        @media (max-width: 768px) { .so-grid { grid-template-columns: 1fr !important; gap: 40px !important; } }
      `}</style>
    </div>
  );
}

/* ── Isometric interior illustration ── */
function InteriorIllustration() {
  return (
    <svg viewBox="0 0 560 480" xmlns="http://www.w3.org/2000/svg" style={{ width: '100%', height: 'auto' }} aria-hidden="true">
      {/* Room floor */}
      <polygon points="40,380 280,260 520,380 280,500" fill="#F5F0E8" />
      {/* Left wall */}
      <polygon points="40,160 280,40 280,260 40,380" fill="#EDE8DF" />
      {/* Right wall */}
      <polygon points="280,40 520,160 520,380 280,260" fill="#E0DAD0" />

      {/* ── Left wall elements ── */}
      {/* Window left wall */}
      <polygon points="80,210 160,170 160,260 80,295" fill="#ADE8F4" stroke="#B8D8E0" strokeWidth="1" />
      <line x1="80" y1="252" x2="160" y2="215" stroke="#87CEEB" strokeWidth="1.5" />
      <line x1="120" y1="191" x2="120" y2="278" stroke="#87CEEB" strokeWidth="1.5" />
      {/* Window frame */}
      <polygon points="72,205 168,163 168,267 72,302" fill="none" stroke="#C8BFB0" strokeWidth="3" />

      {/* Picture on left wall */}
      <polygon points="90,300 170,265 170,310 90,342" fill="#FFB347" stroke="#C8BFB0" strokeWidth="1.5" />
      <polygon points="95,305 165,272 165,306 95,337" fill="#FF8C6B" />
      <ellipse cx="130" cy="305" rx="18" ry="12" fill="#FFD166" transform="rotate(-20,130,305)" />

      {/* ── Right wall elements ── */}
      {/* Window right wall */}
      <polygon points="400,170 480,210 480,295 400,260" fill="#ADE8F4" stroke="#B8D8E0" strokeWidth="1" />
      <line x1="400" y1="215" x2="480" y2="252" stroke="#87CEEB" strokeWidth="1.5" />
      <line x1="440" y1="191" x2="440" y2="278" stroke="#87CEEB" strokeWidth="1.5" />
      <polygon points="392,163 488,205 488,302 392,267" fill="none" stroke="#C8BFB0" strokeWidth="3" />

      {/* ── Furniture ── */}
      {/* Sofa — left side of room */}
      <polygon points="80,355 200,300 200,340 80,390" fill="#9B8EC4" />
      <polygon points="80,355 200,300 215,290 95,345" fill="#B8ACED" />
      <polygon points="80,355 95,345 95,375 80,385" fill="#7B6EA4" />
      <polygon points="200,300 215,290 215,325 200,335" fill="#7B6EA4" />

      {/* Coffee table */}
      <polygon points="180,370 270,330 295,345 205,385" fill="#C8A882" />
      <polygon points="180,370 205,385 205,395 180,380" fill="#A88860" />
      <polygon points="295,345 205,385 205,395 295,355" fill="#B89870" />
      {/* Items on table */}
      <ellipse cx="238" cy="356" rx="18" ry="10" fill="#FFD166" transform="rotate(-20,238,356)" />
      <circle cx="252" cy="350" r="5" fill="#FF8C6B" />

      {/* Armchair right */}
      <polygon points="370,340 450,300 450,335 370,372" fill="#E8A87C" />
      <polygon points="370,340 450,300 462,293 382,333" fill="#F0BF9A" />
      <polygon points="370,340 382,333 382,358 370,365" fill="#C88C5C" />

      {/* Bookshelf — right wall */}
      <polygon points="460,220 520,250 520,360 460,332" fill="#C8A882" />
      <line x1="460" y1="262" x2="520" y2="292" stroke="#A88860" strokeWidth="1.5" />
      <line x1="460" y1="297" x2="520" y2="326" stroke="#A88860" strokeWidth="1.5" />
      {/* Books */}
      {[0,1,2].map(i => (
        <polygon key={`b1-${i}`}
          points={`${462+i*7},${228+i*2} ${468+i*7},${231+i*2} ${468+i*7},${258+i*2} ${462+i*7},${255+i*2}`}
          fill={['#FF8C6B','#52B788','#FFD166'][i]} />
      ))}
      {[0,1,2].map(i => (
        <polygon key={`b2-${i}`}
          points={`${462+i*7},${266+i*2} ${468+i*7},${269+i*2} ${468+i*7},${292+i*2} ${462+i*7},${289+i*2}`}
          fill={['#ADE8F4','#FFB347','#B8ACED'][i]} />
      ))}

      {/* Plant — left corner */}
      <polygon points="55,360 70,353 70,388 55,393" fill="#8B6914" />
      <ellipse cx="62" cy="340" rx="20" ry="26" fill="#52B788" />
      <ellipse cx="52" cy="330" rx="14" ry="18" fill="#40916C" />
      <ellipse cx="72" cy="328" rx="14" ry="18" fill="#40916C" />

      {/* Rug */}
      <polygon points="140,400 280,335 420,400 280,460" fill="#E8C4A0" stroke="#D4A870" strokeWidth="1.5" />
      <polygon points="160,398 280,343 400,398 280,450" fill="none" stroke="#C89060" strokeWidth="1" />
      {/* Rug pattern dots */}
      {[[-40,10],[0,0],[40,10],[0,20]].map(([dx,dy],i) => (
        <circle key={`dot-${i}`} cx={280+dx} cy={393+dy} r="4" fill="#C89060" opacity="0.6" />
      ))}

      {/* Ceiling lamp */}
      <line x1="280" y1="40" x2="280" y2="100" stroke="#888" strokeWidth="2" />
      <ellipse cx="280" cy="108" rx="30" ry="12" fill="#FFD166" />
      <ellipse cx="280" cy="100" rx="26" ry="10" fill="#FFECAA" />
      {/* Light glow */}
      <ellipse cx="280" cy="200" rx="60" ry="30" fill="#FFFAED" opacity="0.3" />

      {/* Stairs hint — right back corner */}
      {[0,1,2,3].map(i => (
        <polygon key={`stair-${i}`}
          points={`${460-i*18},${160+i*20} ${520-i*18},${190+i*20} ${520-i*18},${205+i*20} ${460-i*18},${175+i*20}`}
          fill={i % 2 === 0 ? '#E8D5C0' : '#D4C0A8'} />
      ))}
    </svg>
  );
}
