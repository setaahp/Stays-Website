import { useSaveAndExit, WizardFooterBar } from '../components/becomeHost';
import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ChevronLeft,
  ClipboardList,
  Image as ImageIcon,
  List,
  LogOut,
  MapPin,
  User,
} from 'lucide-react';

type ServiceCategoryId =
  | 'catering'
  | 'chef'
  | 'hair'
  | 'makeup'
  | 'massage'
  | 'training'
  | 'photography'
  | 'prepared-meals'
  | 'spa';

type SampleOffering = { title: string; price: number; thumb: string };

const INTRO_SAMPLES: Record<ServiceCategoryId, SampleOffering[]> = {
  makeup: [
    { title: 'آرایش ملایم طبیعی', price: 200_000, thumb: '#F8D7DA' },
    { title: 'آرایش گلامور', price: 350_000, thumb: '#E8C4C4' },
    { title: 'آرایش مخصوص رویداد', price: 600_000, thumb: '#D4A5A5' },
  ],
  hair: [
    { title: 'براشینگ و حالت‌دهی', price: 180_000, thumb: '#E8D5B7' },
    { title: 'رنگ و مش', price: 450_000, thumb: '#D9C4A9' },
    { title: 'شینیون مهمانی', price: 320_000, thumb: '#C9B59A' },
  ],
  chef: [
    { title: 'شام دو نفره', price: 850_000, thumb: '#FFE8CC' },
    { title: 'منوی مهمانی', price: 1_200_000, thumb: '#FFD6A5' },
    { title: 'کلاس آشپزی', price: 650_000, thumb: '#FFCB8E' },
  ],
  catering: [
    { title: 'پذیرایی ۱۰ نفر', price: 900_000, thumb: '#FFF1CC' },
    { title: 'بوفه مهمانی', price: 1_500_000, thumb: '#FFE4A3' },
    { title: 'ناهار شرکتی', price: 750_000, thumb: '#FFD88A' },
  ],
  massage: [
    { title: 'ماساژ آرامش‌بخش', price: 280_000, thumb: '#D8ECE4' },
    { title: 'ماساژ درمانی', price: 420_000, thumb: '#C5DFD5' },
    { title: 'ماساژ زوج', price: 550_000, thumb: '#B2D2C6' },
  ],
  training: [
    { title: 'جلسه شخصی ۶۰ دقیقه', price: 300_000, thumb: '#DDE8F5' },
    { title: 'برنامه ۴ جلسه‌ای', price: 1_100_000, thumb: '#C9D9F0' },
    { title: 'تمرین گروهی', price: 220_000, thumb: '#B5CBEB' },
  ],
  photography: [
    { title: 'عکاسی پرتره', price: 400_000, thumb: '#E5E5E5' },
    { title: 'عکاسی رویداد', price: 900_000, thumb: '#D4D4D4' },
    { title: 'پکیج آلبوم دیجیتال', price: 650_000, thumb: '#C3C3C3' },
  ],
  'prepared-meals': [
    { title: 'ناهار خانگی', price: 180_000, thumb: '#FFF0DB' },
    { title: 'منوی هفتگی', price: 950_000, thumb: '#FFE3C2' },
    { title: 'غذای رژیمی', price: 240_000, thumb: '#FFD6AA' },
  ],
  spa: [
    { title: 'پکیج اسپا پایه', price: 320_000, thumb: '#DFF5EE' },
    { title: 'مراقبت پوست', price: 480_000, thumb: '#CBEBE0' },
    { title: 'اسپای لوکس', price: 720_000, thumb: '#B7E1D2' },
  ],
};

const CARD_ROTATIONS = [-8, 0, 5];

function getCategoryId(): ServiceCategoryId {
  try {
    const raw = sessionStorage.getItem('svc_category');
    if (!raw) return 'makeup';
    const parsed = JSON.parse(raw) as { id?: string };
    const id = parsed.id as ServiceCategoryId;
    return INTRO_SAMPLES[id] ? id : 'makeup';
  } catch {
    return 'makeup';
  }
}

function toPersianDigits(value: string | number): string {
  return String(value).replace(/\d/g, d => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);
}

function formatToman(amount: number): string {
  return `${toPersianDigits(amount.toLocaleString('en-US'))} تومان`;
}

function getAvatarLetter(): string {
  try {
    const raw = sessionStorage.getItem('svc_host_name');
    if (raw?.trim()) return raw.trim().charAt(0);
  } catch {
    /* ignore */
  }
  return 'س';
}

export function ServiceOfferingsIntroPage() {
  const { id } = useParams();
  const saveAndExit = useSaveAndExit({ flow: 'service', step: 'offerings-intro' });
  const navigate = useNavigate();
  const [avatarLetter] = useState(() => getAvatarLetter());
  const categoryId = useMemo(() => getCategoryId(), []);
  const samples = INTRO_SAMPLES[categoryId];

  return (
    <div dir="rtl" className="svc-oi-root" style={{ fontFamily: "'Vazirmatn', Tahoma, sans-serif" }}>
      <aside className="svc-oi-sidebar" aria-label="مراحل">
        <a href="/" className="svc-oi-logo" aria-label="صفحه اصلی">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="28" height="28" aria-hidden="true">
            <path
              d="M16 1C9.925 1 5 5.925 5 12c0 3.516 1.613 6.664 4.15 8.78L16 31l6.85-10.22C25.387 18.664 27 15.516 27 12c0-6.075-4.925-11-11-11zm0 15.5a4.5 4.5 0 1 1 0-9 4.5 4.5 0 0 1 0 9z"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="1.8"
            />
          </svg>
        </a>
        <div className="svc-oi-sidebar-avatar" aria-hidden>{avatarLetter}</div>
        <nav className="svc-oi-steps">
          {[
            { icon: User, active: false },
            { icon: MapPin, active: false },
            { icon: ImageIcon, active: false },
            { icon: List, active: true },
            { icon: ClipboardList, active: false },
          ].map((step, index) => {
            const Icon = step.icon;
            return (
              <button
                key={index}
                type="button"
                className={`svc-oi-step${step.active ? ' svc-oi-step--active' : ''}`}
                aria-current={step.active ? 'step' : undefined}
              >
                <Icon size={20} strokeWidth={1.8} />
              </button>
            );
          })}
        </nav>
        <button type="button" className="svc-oi-exit" onClick={() => navigate('/host/become')} aria-label="خروج">
          <LogOut size={24} color="#FFFFFF" strokeWidth={1.8} />
        </button>
      </aside>

      <div className="svc-oi-main">
        <header className="svc-oi-topbar">
          <div className="svc-oi-topbar-right">
            <button
              type="button"
              className="svc-oi-back"
              onClick={() => navigate(`/services/become-a-host/${id}/location-step2`)}
              aria-label="بازگشت"
            >
              <ChevronLeft size={20} color="#222222" strokeWidth={2} style={{ transform: 'scaleX(-1)' }} />
            </button>
            <span className="svc-oi-step-title">لیست خدمات</span>
          </div>
          <button type="button" className="svc-oi-save-exit" onClick={saveAndExit}>ذخیره و خروج</button>
        </header>

        <main className="svc-oi-content">
          <div className="svc-oi-cards-stage">
            {samples.map((sample, index) => (
              <div
                key={sample.title}
                className="svc-oi-mock-card"
                style={{
                  left: `calc(50% + ${[-28, 0, 28][index]}px)`,
                  transform: `translateX(-50%) rotate(${CARD_ROTATIONS[index]}deg)`,
                  zIndex: index + 1,
                }}
              >
                <span className="svc-oi-mock-thumb" style={{ background: sample.thumb }} aria-hidden />
                <span className="svc-oi-mock-text">
                  <span className="svc-oi-mock-title">{sample.title}</span>
                  <span className="svc-oi-mock-price">{formatToman(sample.price)}</span>
                </span>
              </div>
            ))}
          </div>

          <h1 className="svc-oi-heading">بسته‌های خدمات خود را ایجاد کنید</h1>
          <p className="svc-oi-subtitle">
            این‌ها چیزهایی هستند که مهمانان رزرو می‌کنند.
            <br />
            شما یک عکس، جزئیات و قیمت اضافه خواهید کرد.
          </p>
        </main>

        <WizardFooterBar onNext={() => navigate(`/services/become-a-host/${id}/photos`)} />
      </div>

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Vazirmatn:wght@400;500;600;700;800&display=swap');
        .svc-oi-root { display: flex; min-height: 100vh; background: #FFFFFF; }
        .svc-oi-sidebar {
          width: 90px; flex-shrink: 0; min-height: 100vh; background: #111111;
          display: flex; flex-direction: column; align-items: center; padding: 24px 0; gap: 24px;
        }
        .svc-oi-logo { display: flex; align-items: center; justify-content: center; }
        .svc-oi-sidebar-avatar {
          width: 40px; height: 40px; border-radius: 9999px; background: #DCF5E3; color: #00A86B;
          font-size: 18px; font-weight: 700; display: inline-flex; align-items: center; justify-content: center;
        }
        .svc-oi-steps { display: flex; flex-direction: column; align-items: center; gap: 16px; }
        .svc-oi-step {
          width: 48px; height: 48px; border-radius: 9999px; border: none; background: transparent;
          color: #717171; display: inline-flex; align-items: center; justify-content: center; padding: 0;
        }
        .svc-oi-step--active { background: #2A2A2A; color: #FFFFFF; }
        .svc-oi-exit { margin-top: auto; border: none; background: transparent; cursor: pointer; padding: 8px; }
        .svc-oi-main { flex: 1; min-width: 0; display: flex; flex-direction: column; }
        .svc-oi-topbar {
          padding: 24px 40px; display: flex; justify-content: space-between; align-items: center; flex-shrink: 0;
        }
        .svc-oi-topbar-right { display: flex; align-items: center; gap: 12px; }
        .svc-oi-back {
          width: 40px; height: 40px; border-radius: 9999px; border: 1px solid #DDDDDD; background: #FFFFFF;
          display: inline-flex; align-items: center; justify-content: center; cursor: pointer; padding: 0;
        }
        .svc-oi-back:hover { border-color: #222222; background: #F7F7F7; }
        .svc-oi-step-title { font-size: 16px; font-weight: 700; color: #222222; }
        .svc-oi-save-exit {
          background: #F7F7F7; border: none; border-radius: 9999px; padding: 10px 20px;
          font-weight: 600; color: #222222; font-size: 14px; cursor: pointer; font-family: inherit;
        }
        .svc-oi-save-exit:hover { background: #EBEBEB; }
        .svc-oi-content {
          width: 100%; max-width: 800px; margin: 0 auto; padding: 40px 40px 140px;
          text-align: center; box-sizing: border-box;
        }
        .svc-oi-cards-stage {
          position: relative; height: 180px; max-width: 520px; margin: 0 auto 8px;
        }
        .svc-oi-mock-card {
          position: absolute; top: 50%; width: min(100%, 340px); margin-top: -40px;
          transform-origin: center;
          background: #FFFFFF; border-radius: 16px; box-shadow: 0 8px 28px rgba(0,0,0,0.1);
          padding: 16px 20px; display: flex; align-items: center; gap: 16px; text-align: right;
        }
        .svc-oi-mock-thumb {
          width: 56px; height: 56px; border-radius: 9999px; flex-shrink: 0;
        }
        .svc-oi-mock-text { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
        .svc-oi-mock-title {
          font-size: 18px; font-weight: 700; color: #222222; font-style: italic;
        }
        .svc-oi-mock-price { font-size: 15px; color: #717171; }
        .svc-oi-heading {
          font-size: 44px; font-weight: 800; color: #222222; margin: 32px 0 16px; line-height: 1.2;
        }
        .svc-oi-subtitle {
          font-size: 17px; color: #717171; line-height: 1.6; margin: 0;
        }
        @media (max-width: 700px) {
          .svc-oi-content { padding-left: 20px; padding-right: 20px; }
          .svc-oi-heading { font-size: 32px; }
        }
      `}</style>
    </div>
  );
}
