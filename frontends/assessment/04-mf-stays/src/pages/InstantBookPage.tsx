import { useSaveAndExit } from '../components/becomeHost';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { CalendarCheck, Zap } from 'lucide-react';

type BookingMode = 'approve-first' | 'instant';

const OPTIONS: {
  id: BookingMode;
  title: string;
  description: string;
  recommended?: boolean;
  icon: React.ReactNode;
}[] = [
  {
    id: 'approve-first',
    title: 'تایید ۵ رزرو اول خود',
    recommended: true,
    description:
      'با بررسی درخواست‌های رزرو شروع کنید، سپس به رزرو فوری تغییر دهید تا مهمانان بتوانند به‌صورت خودکار رزرو کنند.',
    icon: <CalendarCheck size={28} strokeWidth={1.8} color="#222222" aria-hidden />,
  },
  {
    id: 'instant',
    title: 'استفاده از رزرو فوری',
    description: 'به مهمانان اجازه دهید به‌صورت خودکار رزرو کنند.',
    icon: <Zap size={28} strokeWidth={1.8} color="#222222" aria-hidden />,
  },
];

export function InstantBookPage() {
  const { id } = useParams();
  const saveAndExit = useSaveAndExit({ flow: 'stay', step: 'instant-book' });
  const navigate = useNavigate();
  const [selected, setSelected] = useState<BookingMode>('approve-first');

  function handleNext() {
    sessionStorage.setItem('bh_booking_mode', selected);
    navigate(`/become-a-host/${id}/pricing`);
  }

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
        <a href="/" aria-label="صفحه اصلی">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="32" height="32" aria-hidden="true">
            <path
              d="M16 1C9.925 1 5 5.925 5 12c0 3.516 1.613 6.664 4.15 8.78L16 31l6.85-10.22C25.387 18.664 27 15.516 27 12c0-6.075-4.925-11-11-11zm0 15.5a4.5 4.5 0 1 1 0-9 4.5 4.5 0 0 1 0 9z"
              fill="#FF385C"
            />
          </svg>
        </a>
        <div style={{ display: 'flex', gap: 12 }}>
          <button type="button" className="ib-pill-btn">
            سوالی دارید؟
          </button>
          <button type="button" className="ib-pill-btn" onClick={saveAndExit}>
            ذخیره و خروج
          </button>
        </div>
      </header>

      <main style={{ flex: 1, padding: '40px 40px 140px', maxWidth: 800, margin: '0 auto', width: '100%', boxSizing: 'border-box' }}>
        <h1 style={{ fontSize: 32, fontWeight: 700, color: '#222222', margin: '0 0 12px', lineHeight: 1.25 }}>
          تنظیمات رزرو خود را انتخاب کنید
        </h1>
        <p style={{ fontSize: 16, color: '#717171', margin: '0 0 32px', lineHeight: 1.6 }}>
          می‌توانید این را در هر زمان تغییر دهید.{' '}
          <a
            href="#"
            onClick={e => e.preventDefault()}
            style={{ fontWeight: 700, color: '#222222', textDecoration: 'underline' }}
          >
            بیشتر بدانید
          </a>
        </p>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {OPTIONS.map(option => {
            const isSelected = selected === option.id;
            return (
              <button
                key={option.id}
                type="button"
                onClick={() => setSelected(option.id)}
                style={{
                  display: 'flex',
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                  alignItems: 'flex-start',
                  gap: 20,
                  border: isSelected ? '2px solid #222222' : '1px solid #DDDDDD',
                  borderRadius: 12,
                  padding: '24px 28px',
                  backgroundColor: isSelected ? '#F7F7F7' : '#FFFFFF',
                  cursor: 'pointer',
                  textAlign: 'right',
                  fontFamily: 'inherit',
                  transition: 'border-color .15s, background-color .15s',
                  width: '100%',
                }}
                onMouseEnter={e => {
                  if (!isSelected) e.currentTarget.style.borderColor = '#717171';
                }}
                onMouseLeave={e => {
                  if (!isSelected) e.currentTarget.style.borderColor = '#DDDDDD';
                }}
                aria-pressed={isSelected}
              >
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 18, fontWeight: 700, color: '#222222', marginBottom: 4 }}>
                    {option.title}
                  </div>
                  {option.recommended ? (
                    <div style={{ fontSize: 13, fontWeight: 600, color: '#00A86B', marginBottom: 8 }}>
                      پیشنهادی
                    </div>
                  ) : null}
                  <p style={{ fontSize: 15, color: '#717171', lineHeight: 1.5, margin: 0 }}>
                    {option.description}
                  </p>
                </div>
                <span style={{ flexShrink: 0, display: 'flex' }}>{option.icon}</span>
              </button>
            );
          })}
        </div>
      </main>

      <footer style={{ position: 'fixed', bottom: 0, left: 0, right: 0, backgroundColor: '#FFFFFF' }}>
        <div style={{ display: 'flex', gap: 3, height: 4 }}>
          <div style={{ flex: 1, backgroundColor: '#222222' }} />
          <div style={{ flex: 1, backgroundColor: '#222222' }} />
          <div style={{ flex: 1, backgroundColor: '#222222' }} />
        </div>
        <div style={{ padding: '20px 40px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <button
            type="button"
            onClick={() => navigate(`/become-a-host/${id}/finish-setup`)}
            style={{
              background: 'none',
              border: 'none',
              cursor: 'pointer',
              fontSize: 15,
              fontWeight: 600,
              color: '#222222',
              textDecoration: 'underline',
              fontFamily: 'inherit',
              padding: 0,
            }}
          >
            بازگشت
          </button>
          <button
            type="button"
            onClick={handleNext}
            style={{
              backgroundColor: '#222222',
              color: '#FFFFFF',
              border: 'none',
              borderRadius: 12,
              padding: '14px 32px',
              fontSize: 16,
              fontWeight: 600,
              cursor: 'pointer',
              fontFamily: 'inherit',
              transition: 'background-color .15s',
            }}
            onMouseEnter={e => { e.currentTarget.style.backgroundColor = '#333333'; }}
            onMouseLeave={e => { e.currentTarget.style.backgroundColor = '#222222'; }}
          >
            بعدی
          </button>
        </div>
      </footer>

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Vazirmatn:wght@400;500;600;700;800&display=swap');
        .ib-pill-btn {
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
        .ib-pill-btn:hover { background-color: #F7F7F7; }
      `}</style>
    </div>
  );
}
