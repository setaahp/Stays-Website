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
import iranRegions from '../data/iran-cities.json';
import { readSessionJson, resolveWizardProvinceCity } from '../components/becomeHost/wizardLocation';

type Region = { province: string; cities: string[] };
type BusinessChoice = 'yes' | 'no' | null;

const REGIONS = iranRegions as Region[];
const PROVINCES = [...new Set(REGIONS.map(region => region.province))];

const SIDEBAR_STEPS = [
  { id: 'about', icon: User, active: true },
  { id: 'location', icon: MapPin, active: false },
  { id: 'photos', icon: ImageIcon, active: false },
  { id: 'details', icon: List, active: false },
  { id: 'review', icon: ClipboardList, active: false },
] as const;

function toLatinDigits(value: string): string {
  return value.replace(/[۰-۹]/g, d => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)));
}

function digitsOnly(value: string): string {
  return toLatinDigits(value).replace(/\D/g, '');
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

function loadInitialAddress() {
  const saved = readSessionJson<{
    province?: string;
    city?: string;
    streetAddress?: string;
    unit?: string;
    postalCode?: string;
  }>('svc_business_type');
  const { city, province } = resolveWizardProvinceCity({ flow: 'service', saved });
  return {
    province,
    city,
    streetAddress: saved?.streetAddress ?? '',
    unit: saved?.unit ?? '',
    postalCode: saved?.postalCode ?? '',
  };
}

export function ServiceBusinessTypePage() {
  const { id } = useParams();
  const saveAndExit = useSaveAndExit({ flow: 'service', step: 'business-type' });
  const navigate = useNavigate();
  const [avatarLetter] = useState(() => getAvatarLetter());
  const [initialAddress] = useState(() => loadInitialAddress());

  const [province, setProvince] = useState(initialAddress.province);
  const [city, setCity] = useState(initialAddress.city);
  const [streetAddress, setStreetAddress] = useState(initialAddress.streetAddress);
  const [unit, setUnit] = useState(initialAddress.unit);
  const [postalCode, setPostalCode] = useState(initialAddress.postalCode);
  const [businessChoice, setBusinessChoice] = useState<BusinessChoice>(null);

  const cities = useMemo(
    () => REGIONS.find(region => region.province === province)?.cities ?? [],
    [province],
  );

  const canProceed =
    province.trim().length > 0 &&
    city.trim().length > 0 &&
    streetAddress.trim().length > 0 &&
    digitsOnly(postalCode).length === 10 &&
    businessChoice !== null;

  function handleProvinceChange(nextProvince: string) {
    setProvince(nextProvince);
    setCity('');
  }

  function handleNext() {
    if (!canProceed) return;
    sessionStorage.setItem(
      'svc_business_type',
      JSON.stringify({
        province,
        city,
        streetAddress: streetAddress.trim(),
        unit: unit.trim(),
        postalCode: digitsOnly(postalCode),
        isBusiness: businessChoice === 'yes',
      }),
    );
    navigate(`/services/become-a-host/${id}/location-step2`);
  }

  return (
    <div dir="rtl" className="svc-bt-root" style={{ fontFamily: "'Vazirmatn', Tahoma, sans-serif" }}>
      <aside className="svc-bt-sidebar" aria-label="مراحل">
        <a href="/" className="svc-bt-logo" aria-label="صفحه اصلی">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="28" height="28" aria-hidden="true">
            <path
              d="M16 1C9.925 1 5 5.925 5 12c0 3.516 1.613 6.664 4.15 8.78L16 31l6.85-10.22C25.387 18.664 27 15.516 27 12c0-6.075-4.925-11-11-11zm0 15.5a4.5 4.5 0 1 1 0-9 4.5 4.5 0 0 1 0 9z"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="1.8"
            />
          </svg>
        </a>

        <div className="svc-bt-sidebar-avatar" aria-hidden>
          {avatarLetter}
        </div>

        <nav className="svc-bt-steps">
          {SIDEBAR_STEPS.map(step => {
            const Icon = step.icon;
            return (
              <button
                key={step.id}
                type="button"
                className={`svc-bt-step${step.active ? ' svc-bt-step--active' : ''}`}
                aria-current={step.active ? 'step' : undefined}
              >
                <Icon size={20} strokeWidth={1.8} />
              </button>
            );
          })}
        </nav>

        <button
          type="button"
          className="svc-bt-exit"
          onClick={() => navigate('/host/become')}
          aria-label="خروج"
        >
          <LogOut size={24} color="#FFFFFF" strokeWidth={1.8} />
        </button>
      </aside>

      <div className="svc-bt-main">
        <header className="svc-bt-topbar">
          <div className="svc-bt-topbar-right">
            <button
              type="button"
              className="svc-bt-back"
              onClick={() => navigate(`/services/become-a-host/${id}/online-profiles`)}
              aria-label="بازگشت"
            >
              <ChevronLeft size={20} color="#222222" strokeWidth={2} style={{ transform: 'scaleX(-1)' }} />
            </button>
            <div className="svc-bt-step-meta">
              <span className="svc-bt-step-title">درباره شما</span>
              <span className="svc-bt-step-count">مرحله ۱ از ۶</span>
            </div>
          </div>
          <button type="button" className="svc-bt-save-exit" onClick={saveAndExit}>
            ذخیره و خروج
          </button>
        </header>

        <main className="svc-bt-content">
          <div className="svc-bt-intro">
            <h1 className="svc-bt-heading">
              کمی بیشتر درباره
              <br />
              خودتان به ما بگویید
            </h1>
            <p className="svc-bt-subtitle">
              این اطلاعات برای انطباق با مقررات مالی و جلوگیری از تقلب الزامی است.
            </p>
          </div>

          <section className="svc-bt-section">
            <h2 className="svc-bt-section-title">آدرس محل سکونت شما چیست؟</h2>
            <p className="svc-bt-section-note">مهمانان این اطلاعات را نخواهند دید.</p>

            <div className="svc-bt-field-group">
              <div className="svc-bt-group-field svc-bt-group-field--divider">
                <label className="svc-bt-field-label">استان</label>
                <select
                  value={province}
                  onChange={e => handleProvinceChange(e.target.value)}
                  className="svc-bt-select"
                  aria-label="استان"
                >
                  <option value="">انتخاب استان</option>
                  {PROVINCES.map(item => (
                    <option key={item} value={item}>{item}</option>
                  ))}
                </select>
              </div>
              <div className="svc-bt-group-field svc-bt-group-field--divider">
                <label className="svc-bt-field-label">شهر</label>
                <select
                  value={city}
                  onChange={e => setCity(e.target.value)}
                  className="svc-bt-select"
                  aria-label="شهر"
                  disabled={!province}
                >
                  <option value="">انتخاب شهر</option>
                  {cities.map(item => (
                    <option key={item} value={item}>{item}</option>
                  ))}
                </select>
              </div>
              <div className="svc-bt-group-field svc-bt-group-field--divider">
                <label className="svc-bt-field-label">آدرس (خیابان، کوچه، پلاک)</label>
                <input
                  type="text"
                  value={streetAddress}
                  onChange={e => setStreetAddress(e.target.value)}
                  className="svc-bt-input"
                  aria-label="آدرس"
                />
              </div>
              <div className="svc-bt-group-field svc-bt-group-field--divider">
                <label className="svc-bt-field-label">واحد (اختیاری)</label>
                <input
                  type="text"
                  value={unit}
                  onChange={e => setUnit(e.target.value)}
                  className="svc-bt-input"
                  aria-label="واحد"
                />
              </div>
              <div className="svc-bt-group-field">
                <label className="svc-bt-field-label">کد پستی</label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={10}
                  value={postalCode}
                  onChange={e => setPostalCode(digitsOnly(e.target.value).slice(0, 10))}
                  className="svc-bt-input"
                  aria-label="کد پستی"
                />
              </div>
            </div>
          </section>

          <section className="svc-bt-section svc-bt-section--divider">
            <h2 className="svc-bt-section-title">آیا به‌عنوان یک کسب‌وکار میزبانی می‌کنید؟</h2>
            <p className="svc-bt-section-note">
              این یعنی کسب‌وکار شما احتمالاً نزد دولت یا مراجع رسمی ثبت شده است.{' '}
              <a href="#" onClick={e => e.preventDefault()} className="svc-bt-link">
                جزئیات بیشتر
              </a>
            </p>

            <div className="svc-bt-choice-grid">
              {(['yes', 'no'] as const).map(option => {
                const selected = businessChoice === option;
                return (
                  <button
                    key={option}
                    type="button"
                    onClick={() => setBusinessChoice(option)}
                    className={`svc-bt-choice${selected ? ' svc-bt-choice--selected' : ''}`}
                    aria-pressed={selected}
                  >
                    {option === 'yes' ? 'بله' : 'خیر'}
                  </button>
                );
              })}
            </div>
          </section>
        </main>

        <WizardFooterBar onNext={handleNext} nextDisabled={!canProceed} />
      </div>

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Vazirmatn:wght@400;500;600;700;800&display=swap');

        .svc-bt-root { display: flex; min-height: 100vh; background: #FFFFFF; }
        .svc-bt-sidebar {
          width: 90px; flex-shrink: 0; min-height: 100vh; background: #111111;
          display: flex; flex-direction: column; align-items: center; padding: 24px 0; gap: 24px;
        }
        .svc-bt-logo { display: flex; align-items: center; justify-content: center; }
        .svc-bt-sidebar-avatar {
          width: 40px; height: 40px; border-radius: 9999px; background: #DCF5E3; color: #00A86B;
          font-size: 18px; font-weight: 700; display: inline-flex; align-items: center; justify-content: center;
        }
        .svc-bt-steps { display: flex; flex-direction: column; align-items: center; gap: 16px; }
        .svc-bt-step {
          width: 48px; height: 48px; border-radius: 9999px; border: none; background: transparent;
          color: #717171; display: inline-flex; align-items: center; justify-content: center; padding: 0;
        }
        .svc-bt-step--active { background: #2A2A2A; color: #FFFFFF; }
        .svc-bt-exit {
          margin-top: auto; border: none; background: transparent; cursor: pointer; padding: 8px;
          display: inline-flex; align-items: center; justify-content: center;
        }
        .svc-bt-main { flex: 1; min-width: 0; display: flex; flex-direction: column; }
        .svc-bt-topbar {
          padding: 24px 40px; display: flex; justify-content: space-between; align-items: center; flex-shrink: 0;
        }
        .svc-bt-topbar-right { display: flex; align-items: center; gap: 12px; }
        .svc-bt-back {
          width: 40px; height: 40px; border-radius: 9999px; border: 1px solid #DDDDDD; background: #FFFFFF;
          display: inline-flex; align-items: center; justify-content: center; cursor: pointer; padding: 0;
        }
        .svc-bt-back:hover { border-color: #222222; background: #F7F7F7; }
        .svc-bt-step-meta { display: flex; align-items: center; gap: 8px; }
        .svc-bt-step-title { font-size: 16px; font-weight: 700; color: #222222; }
        .svc-bt-step-count { font-size: 15px; color: #717171; }
        .svc-bt-save-exit {
          background: #F7F7F7; border: none; border-radius: 9999px; padding: 10px 20px;
          font-weight: 600; color: #222222; font-size: 14px; cursor: pointer; font-family: inherit;
        }
        .svc-bt-save-exit:hover { background: #EBEBEB; }

        .svc-bt-content {
          width: 100%; max-width: 700px; margin: 0 auto; padding: 60px 40px 140px; box-sizing: border-box;
        }
        .svc-bt-intro { text-align: center; margin-bottom: 40px; }
        .svc-bt-heading {
          font-size: 32px; font-weight: 800; color: #222222; margin: 0 0 16px; line-height: 1.25;
        }
        .svc-bt-subtitle {
          font-size: 16px; color: #717171; line-height: 1.6; margin: 0;
        }
        .svc-bt-section { text-align: right; }
        .svc-bt-section--divider {
          margin-top: 32px; padding-top: 32px; border-top: 1px solid #EBEBEB;
        }
        .svc-bt-section-title {
          font-size: 20px; font-weight: 700; color: #222222; margin: 0 0 6px;
        }
        .svc-bt-section-note {
          font-size: 14px; color: #717171; margin: 0 0 20px; line-height: 1.6;
        }
        .svc-bt-link {
          font-weight: 700; color: #222222; text-decoration: underline;
        }
        .svc-bt-field-group {
          border: 1px solid #DDDDDD; border-radius: 12px; overflow: hidden; background: #FFFFFF;
        }
        .svc-bt-group-field { padding: 16px 20px; }
        .svc-bt-group-field--divider { border-bottom: 1px solid #EBEBEB; }
        .svc-bt-field-label {
          display: block; font-size: 13px; color: #717171; margin-bottom: 6px;
        }
        .svc-bt-select,
        .svc-bt-input {
          width: 100%; border: none; background: transparent; font-size: 16px; color: #222222;
          font-family: inherit; outline: none; padding: 0; text-align: right;
        }
        .svc-bt-choice-grid {
          display: grid; grid-template-columns: 1fr 1fr; gap: 16px;
        }
        .svc-bt-choice {
          border: 1px solid #DDDDDD; border-radius: 12px; padding: 20px; font-size: 18px; font-weight: 700;
          color: #222222; text-align: center; cursor: pointer; background: #FFFFFF; font-family: inherit;
          transition: border-color .15s, background-color .15s;
        }
        .svc-bt-choice:hover { border-color: #222222; }
        .svc-bt-choice--selected {
          border-width: 2px; border-color: #222222; background: #F7F7F7;
        }
        @media (max-width: 700px) {
          .svc-bt-content { padding-left: 20px; padding-right: 20px; }
          .svc-bt-choice-grid { grid-template-columns: 1fr; }
        }
      `}</style>
    </div>
  );
}
