import { useSaveAndExit, WizardFooterBar } from '../components/becomeHost';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  BookOpen,
  Bus,
  Camera,
  Car,
  ChevronLeft,
  ClipboardList,
  Gift,
  Image as ImageIcon,
  LogOut,
  MapPin,
  Package,
  ParkingCircle,
  Sandwich,
  Ticket,
  User,
  Utensils,
  Wine,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

const SIDEBAR_STEPS = [
  { id: 'about', icon: User, active: false },
  { id: 'location', icon: MapPin, active: false },
  { id: 'photos', icon: ImageIcon, active: false },
  { id: 'itinerary', icon: BookOpen, active: false },
  { id: 'cover', icon: Camera, active: false },
  { id: 'details', icon: ClipboardList, active: true },
  { id: 'pricing', icon: Ticket, active: false },
] as const;

const INCLUDED_ITEMS: { id: string; label: string; icon: LucideIcon }[] = [
  { id: 'attraction-tickets', label: 'بلیط بازدید', icon: Ticket },
  { id: 'full-meal', label: 'وعده غذایی کامل', icon: Utensils },
  { id: 'light-bites', label: 'میان‌وعده سبک', icon: Sandwich },
  { id: 'specialty-drinks', label: 'نوشیدنی ویژه', icon: Wine },
  { id: 'pickup-dropoff', label: 'رفت و برگشت', icon: Car },
  { id: 'public-transit', label: 'هزینه حمل‌ونقل عمومی', icon: Bus },
  { id: 'parking', label: 'پارکینگ', icon: ParkingCircle },
  { id: 'equipment-rentals', label: 'اجاره تجهیزات', icon: Package },
  { id: 'keepsakes', label: 'یادگاری منحصربه‌فرد', icon: Gift },
];

function getAvatarLetter(): string {
  try {
    const raw = sessionStorage.getItem('exp_host_name') || sessionStorage.getItem('svc_host_name');
    if (raw?.trim()) return raw.trim().charAt(0);
  } catch {
    /* ignore */
  }
  return 'م';
}

function loadSelected(): string[] {
  try {
    const raw = sessionStorage.getItem('exp_included_items');
    if (raw) {
      const parsed = JSON.parse(raw) as string[];
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    /* ignore */
  }
  return [];
}

export function ExperienceIncludedItemsPage() {
  const { id } = useParams();
  const saveAndExit = useSaveAndExit({ flow: 'experience', step: 'included-items' });
  const navigate = useNavigate();
  const [avatarLetter] = useState(() => getAvatarLetter());
  const [selected, setSelected] = useState<string[]>(() => loadSelected());

  function toggleItem(itemId: string) {
    setSelected(prev =>
      prev.includes(itemId) ? prev.filter(id => id !== itemId) : [...prev, itemId],
    );
  }

  function handleNext() {
    sessionStorage.setItem('exp_included_items', JSON.stringify(selected));
    navigate(`/experiences/become-a-host/${id}/discounts`);
  }

  return (
    <div dir="rtl" className="exp-ii-root" style={{ fontFamily: "'Vazirmatn', Tahoma, sans-serif" }}>
      <aside className="exp-ii-sidebar" aria-label="مراحل">
        <a href="/" className="exp-ii-logo" aria-label="صفحه اصلی">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="28" height="28" aria-hidden="true">
            <path
              d="M16 1C9.925 1 5 5.925 5 12c0 3.516 1.613 6.664 4.15 8.78L16 31l6.85-10.22C25.387 18.664 27 15.516 27 12c0-6.075-4.925-11-11-11zm0 15.5a4.5 4.5 0 1 1 0-9 4.5 4.5 0 0 1 0 9z"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="1.8"
            />
          </svg>
        </a>
        <div className="exp-ii-sidebar-avatar" aria-hidden>
          {avatarLetter}
        </div>
        <nav className="exp-ii-steps">
          {SIDEBAR_STEPS.map(step => {
            const Icon = step.icon;
            return (
              <button
                key={step.id}
                type="button"
                className={`exp-ii-step${step.active ? ' exp-ii-step--active' : ''}`}
                aria-current={step.active ? 'step' : undefined}
                aria-label={step.id}
              >
                <Icon size={20} strokeWidth={1.8} />
              </button>
            );
          })}
        </nav>
        <button type="button" className="exp-ii-exit" onClick={() => navigate('/host/become')} aria-label="خروج">
          <LogOut size={24} color="#FFFFFF" strokeWidth={1.8} />
        </button>
      </aside>

      <div className="exp-ii-main">
        <header className="exp-ii-topbar">
          <div className="exp-ii-topbar-right">
            <button
              type="button"
              className="exp-ii-back"
              onClick={() => navigate(`/experiences/become-a-host/${id}/legal-questions`)}
              aria-label="بازگشت"
            >
              <ChevronLeft size={20} color="#222222" strokeWidth={2} style={{ transform: 'scaleX(-1)' }} />
            </button>
            <div className="exp-ii-step-meta">
              <span className="exp-ii-step-title">جزئیات</span>
              <span className="exp-ii-step-count">مرحله ۶ از ۷</span>
            </div>
          </div>
          <button type="button" className="exp-ii-save-exit" onClick={saveAndExit}>
            ذخیره و خروج
          </button>
        </header>

        <main className="exp-ii-content">
          <h1 className="exp-ii-heading">آنچه شامل می‌شود را مشخص کنید</h1>
          <p className="exp-ii-subtitle">دقیقاً به مهمانان بگویید چه چیزی در قیمت گنجانده شده است.</p>

          <div className="exp-ii-grid">
            {INCLUDED_ITEMS.map(item => {
              const Icon = item.icon;
              const isSelected = selected.includes(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`exp-ii-card${isSelected ? ' exp-ii-card--selected' : ''}`}
                  onClick={() => toggleItem(item.id)}
                  aria-pressed={isSelected}
                >
                  <Icon size={28} color="#222222" strokeWidth={1.8} />
                  <span className="exp-ii-card-label">{item.label}</span>
                </button>
              );
            })}
          </div>
        </main>

        <WizardFooterBar onNext={handleNext} />
      </div>

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Vazirmatn:wght@400;500;600;700;800&display=swap');
        .exp-ii-root { display: flex; min-height: 100vh; background: #FFFFFF; }
        .exp-ii-sidebar {
          width: 90px; flex-shrink: 0; min-height: 100vh; background: #111111;
          display: flex; flex-direction: column; align-items: center; padding: 24px 0; gap: 24px;
        }
        .exp-ii-logo { display: flex; align-items: center; justify-content: center; }
        .exp-ii-sidebar-avatar {
          width: 40px; height: 40px; border-radius: 9999px; background: #DCF5E3; color: #00A86B;
          font-size: 18px; font-weight: 700; display: inline-flex; align-items: center; justify-content: center;
        }
        .exp-ii-steps { display: flex; flex-direction: column; align-items: center; gap: 16px; }
        .exp-ii-step {
          width: 44px; height: 44px; border-radius: 9999px; border: none; background: transparent;
          color: #717171; display: inline-flex; align-items: center; justify-content: center; padding: 0;
        }
        .exp-ii-step--active { background: #2A2A2A; color: #FFFFFF; }
        .exp-ii-exit { margin-top: auto; border: none; background: transparent; cursor: pointer; padding: 8px; }
        .exp-ii-main { flex: 1; min-width: 0; display: flex; flex-direction: column; }
        .exp-ii-topbar {
          padding: 24px 40px; display: flex; justify-content: space-between; align-items: center; flex-shrink: 0;
        }
        .exp-ii-topbar-right { display: flex; align-items: center; gap: 12px; }
        .exp-ii-back {
          width: 40px; height: 40px; border-radius: 9999px; border: 1px solid #DDDDDD; background: #FFFFFF;
          display: inline-flex; align-items: center; justify-content: center; cursor: pointer; padding: 0;
        }
        .exp-ii-back:hover { border-color: #222222; background: #F7F7F7; }
        .exp-ii-step-meta { display: flex; align-items: center; gap: 8px; }
        .exp-ii-step-title { font-size: 16px; font-weight: 700; color: #222222; }
        .exp-ii-step-count { font-size: 15px; color: #717171; }
        .exp-ii-save-exit {
          background: #F7F7F7; border: none; border-radius: 9999px; padding: 10px 20px;
          font-weight: 600; color: #222222; font-size: 14px; cursor: pointer; font-family: inherit;
        }
        .exp-ii-save-exit:hover { background: #EBEBEB; }
        .exp-ii-content {
          width: 100%; max-width: 800px; margin: 0 auto; padding: 60px 40px 140px;
          text-align: center; box-sizing: border-box;
        }
        .exp-ii-heading {
          font-size: 34px; font-weight: 800; color: #222222; line-height: 1.25; margin: 0 0 12px;
        }
        .exp-ii-subtitle {
          font-size: 16px; color: #717171; line-height: 1.6; margin: 0 0 32px;
        }
        .exp-ii-grid {
          display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px;
        }
        .exp-ii-card {
          border: 1px solid #DDDDDD; border-radius: 12px; padding: 24px; background: #FFFFFF;
          display: flex; flex-direction: column; align-items: center; gap: 16px; cursor: pointer;
          font-family: inherit; transition: border-color .15s;
        }
        .exp-ii-card:hover { border-color: #717171; }
        .exp-ii-card--selected { border-width: 2px; border-color: #222222; }
        .exp-ii-card-label { font-size: 16px; font-weight: 600; color: #222222; text-align: center; line-height: 1.4; }
        @media (max-width: 700px) {
          .exp-ii-content { padding-left: 20px; padding-right: 20px; }
          .exp-ii-heading { font-size: 28px; }
          .exp-ii-grid { grid-template-columns: repeat(2, 1fr); }
        }
      `}</style>
    </div>
  );
}
