import { useSaveAndExit, WizardFooterBar } from '../components/becomeHost';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { CalendarCheck, Zap } from 'lucide-react';
import { WizardBrandLink } from '../components/becomeHost/WizardBrandLink';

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
        <WizardBrandLink size={32} />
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

      <WizardFooterBar
        sidebarWidth={0}
        progress={{ filled: 3, total: 3 }}
        onBack={() => navigate(`/become-a-host/${id}/finish-setup`)}
        onNext={handleNext}
      />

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
