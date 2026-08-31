import { useSaveAndExit, WizardFooterBar } from '../components/becomeHost';
import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ChevronLeft,
  Image as ImageIcon,
  List,
  LogOut,
  MapPin,
  ScrollText,
  User,
  UserCircle,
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

type TitleVariant = {
  id: string;
  titleTemplate: string;
  description: string;
};

const TITLE_TEMPLATES: Record<ServiceCategoryId, TitleVariant[]> = {
  makeup: [
    {
      id: 'modern',
      titleTemplate: 'استایل‌های زیبایی مدرن توسط {name}',
      description: 'من روی آرایشی تمرکز می‌کنم که از نظر بصری چشمگیر و امروزی است.',
    },
    {
      id: 'creative',
      titleTemplate: 'لوک‌های آرایش خلاقانه توسط {name}',
      description: 'من در هر آرایش یک لمس هنری ایجاد می‌کنم.',
    },
    {
      id: 'artistic',
      titleTemplate: 'طراحی‌های آرایش هنری توسط {name}',
      description: 'من به آرایش به‌عنوان یک شکل از هنر بصری نگاه می‌کنم.',
    },
  ],
  hair: [
    {
      id: 'modern',
      titleTemplate: 'استایل‌های مو مدرن توسط {name}',
      description: 'من روی مدل‌هایی تمرکز می‌کنم که امروزی و چشمگیر به نظر می‌رسند.',
    },
    {
      id: 'elegant',
      titleTemplate: 'آرایش موهای شیک توسط {name}',
      description: 'من برای هر مناسبت ظاهری ظریف و حرفه‌ای می‌سازم.',
    },
    {
      id: 'creative',
      titleTemplate: 'استایل‌های خلاقانه مو توسط {name}',
      description: 'من با بافت، رنگ و فرم، استایل‌هایی منحصربه‌فرد خلق می‌کنم.',
    },
  ],
  chef: [
    {
      id: 'professional',
      titleTemplate: 'غذاهای حرفه‌ای توسط {name}',
      description: 'من تجربه‌ای آشپزی با استانداردهای رستورانی ارائه می‌دهم.',
    },
    {
      id: 'home',
      titleTemplate: 'آشپزی خانگی اصیل توسط {name}',
      description: 'من طعم‌های گرم و خانگی را با مواد تازه آماده می‌کنم.',
    },
    {
      id: 'luxury',
      titleTemplate: 'منوهای لوکس توسط {name}',
      description: 'من برای مهمانان خاص، تجربه‌ای ممتاز و ظریف می‌سازم.',
    },
  ],
  catering: [
    {
      id: 'professional',
      titleTemplate: 'پذیرایی حرفه‌ای توسط {name}',
      description: 'من برای رویدادها، پذیرایی منظم و باکیفیت ارائه می‌دهم.',
    },
    {
      id: 'festive',
      titleTemplate: 'بوفه‌های جشن‌وار توسط {name}',
      description: 'من فضایی پرانرژی با منوی متنوع برای مهمانی‌ها می‌سازم.',
    },
    {
      id: 'premium',
      titleTemplate: 'خدمات پذیرایی ممتاز توسط {name}',
      description: 'من جزئیات اجرا و کیفیت را در هر رویداد در اولویت قرار می‌دهم.',
    },
  ],
  massage: [
    {
      id: 'relaxing',
      titleTemplate: 'ماساژ آرامش‌بخش توسط {name}',
      description: 'من به کاهش تنش و ایجاد حس سبکی در بدن تمرکز دارم.',
    },
    {
      id: 'therapeutic',
      titleTemplate: 'ماساژ درمانی توسط {name}',
      description: 'من با تکنیک‌های تخصصی به بهبود درد و خستگی کمک می‌کنم.',
    },
    {
      id: 'premium',
      titleTemplate: 'ماساژ لوکس توسط {name}',
      description: 'من تجربه‌ای آرام و ممتاز با توجه به جزئیات ارائه می‌دهم.',
    },
  ],
  training: [
    {
      id: 'personal',
      titleTemplate: 'تمرین شخصی توسط {name}',
      description: 'من برنامه‌ای متناسب با اهداف و سطح آمادگی شما طراحی می‌کنم.',
    },
    {
      id: 'intensive',
      titleTemplate: 'تمرینات فشرده توسط {name}',
      description: 'من برای پیشرفت سریع، جلسات پرانرژی و هدفمند برگزار می‌کنم.',
    },
    {
      id: 'balanced',
      titleTemplate: 'برنامه‌های متعادل تناسب‌اندام توسط {name}',
      description: 'من ترکیبی از قدرت، استقامت و انعطاف را در تمرین‌ها لحاظ می‌کنم.',
    },
  ],
  photography: [
    {
      id: 'natural',
      titleTemplate: 'عکاسی طبیعی توسط {name}',
      description: 'من لحظات واقعی و صمیمی را با نور طبیعی ثبت می‌کنم.',
    },
    {
      id: 'artistic',
      titleTemplate: 'عکاسی هنری توسط {name}',
      description: 'من با ترکیب‌بندی خلاقانه، تصاویر چشمگیر می‌سازم.',
    },
    {
      id: 'minimal',
      titleTemplate: 'عکاسی مینیمال توسط {name}',
      description: 'من با سادگی و تمرکز بر جزئیات، تصاویر تمیز خلق می‌کنم.',
    },
  ],
  'prepared-meals': [
    {
      id: 'home',
      titleTemplate: 'غذاهای خانگی آماده توسط {name}',
      description: 'من وعده‌های گرم و سالم را با طعم آشپزخانه خانگی آماده می‌کنم.',
    },
    {
      id: 'healthy',
      titleTemplate: 'وعده‌های سالم توسط {name}',
      description: 'من منوهای متعادل با مواد تازه و سبک پخت سالم ارائه می‌دهم.',
    },
    {
      id: 'premium',
      titleTemplate: 'غذاهای آماده ممتاز توسط {name}',
      description: 'من کیفیت بالا و بسته‌بندی مرتب را در هر سفارش تضمین می‌کنم.',
    },
  ],
  spa: [
    {
      id: 'relaxing',
      titleTemplate: 'خدمات اسپای آرامش‌بخش توسط {name}',
      description: 'من فضایی آرام برای رفع خستگی و تجدید انرژی ایجاد می‌کنم.',
    },
    {
      id: 'luxury',
      titleTemplate: 'پکیج‌های اسپای لوکس توسط {name}',
      description: 'من تجربه‌ای ممتاز با مراقبت‌های حرفه‌ای ارائه می‌دهم.',
    },
    {
      id: 'holistic',
      titleTemplate: 'مراقبت‌های جامع اسپا توسط {name}',
      description: 'من به تعادل بدن و ذهن با رویکردی کامل توجه می‌کنم.',
    },
  ],
};

const MAX_CUSTOM_LENGTH = 50;

function getCategoryId(): ServiceCategoryId {
  try {
    const raw = sessionStorage.getItem('svc_category');
    if (!raw) return 'makeup';
    const parsed = JSON.parse(raw) as { id?: string };
    const id = parsed.id as ServiceCategoryId;
    return TITLE_TEMPLATES[id] ? id : 'makeup';
  } catch {
    return 'makeup';
  }
}

function getHostName(): string {
  try {
    const raw = sessionStorage.getItem('svc_host_name');
    if (raw?.trim()) return raw.trim();
  } catch {
    /* ignore */
  }
  return 'میزبان';
}

function getAvatarLetter(name: string): string {
  return name.charAt(0) || 'س';
}

function fillTemplate(template: string, name: string): string {
  return template.replace(/\{name\}/g, name);
}

function toPersianDigits(value: string | number): string {
  return String(value).replace(/\d/g, d => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);
}

export function ServiceDescriptionPage() {
  const { id } = useParams();
  const saveAndExit = useSaveAndExit({ flow: 'service', step: 'description' });
  const navigate = useNavigate();
  const hostName = useMemo(() => getHostName(), []);
  const categoryId = useMemo(() => getCategoryId(), []);
  const variants = useMemo(
    () =>
      TITLE_TEMPLATES[categoryId].map(variant => ({
        ...variant,
        title: fillTemplate(variant.titleTemplate, hostName),
      })),
    [categoryId, hostName],
  );

  const [avatarLetter] = useState(() => getAvatarLetter(hostName));
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [customOpen, setCustomOpen] = useState(false);
  const [customTitle, setCustomTitle] = useState('');

  const canProceed = selectedIndex !== null || customTitle.trim().length > 0;
  const atCustomLimit = customTitle.length >= MAX_CUSTOM_LENGTH;

  function selectCard(index: number) {
    setSelectedIndex(index);
    setCustomOpen(false);
    setCustomTitle('');
  }

  function openCustomInput() {
    setCustomOpen(true);
    setSelectedIndex(null);
  }

  function handleNext() {
    if (!canProceed) return;
    const title =
      selectedIndex !== null
        ? variants[selectedIndex].title
        : customTitle.trim();
    const description =
      selectedIndex !== null ? variants[selectedIndex].description : '';

    sessionStorage.setItem(
      'svc_listing_title',
      JSON.stringify({
        title,
        description,
        source: selectedIndex !== null ? 'template' : 'custom',
        variantId: selectedIndex !== null ? variants[selectedIndex].id : null,
      }),
    );
    navigate(`/services/become-a-host/${id}/review`);
  }

  return (
    <div dir="rtl" className="svc-desc-root" style={{ fontFamily: "'Vazirmatn', Tahoma, sans-serif" }}>
      <aside className="svc-desc-sidebar" aria-label="مراحل">
        <a href="/" className="svc-desc-logo" aria-label="صفحه اصلی">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="28" height="28" aria-hidden="true">
            <path
              d="M16 1C9.925 1 5 5.925 5 12c0 3.516 1.613 6.664 4.15 8.78L16 31l6.85-10.22C25.387 18.664 27 15.516 27 12c0-6.075-4.925-11-11-11zm0 15.5a4.5 4.5 0 1 1 0-9 4.5 4.5 0 0 1 0 9z"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="1.8"
            />
          </svg>
        </a>
        <div className="svc-desc-sidebar-avatar" aria-hidden>
          {avatarLetter}
        </div>
        <nav className="svc-desc-steps">
          {[
            { icon: User, active: false },
            { icon: MapPin, active: false },
            { icon: ImageIcon, active: false },
            { icon: List, active: false },
            { icon: ScrollText, active: true },
          ].map((step, index) => {
            const Icon = step.icon;
            return (
              <button
                key={index}
                type="button"
                className={`svc-desc-step${step.active ? ' svc-desc-step--active' : ''}`}
                aria-current={step.active ? 'step' : undefined}
              >
                <Icon size={20} strokeWidth={1.8} />
              </button>
            );
          })}
        </nav>
        <button type="button" className="svc-desc-exit" onClick={() => navigate('/host/become')} aria-label="خروج">
          <LogOut size={24} color="#FFFFFF" strokeWidth={1.8} />
        </button>
      </aside>

      <div className="svc-desc-main">
        <header className="svc-desc-topbar">
          <div className="svc-desc-topbar-right">
            <button
              type="button"
              className="svc-desc-back"
              onClick={() => navigate(`/services/become-a-host/${id}/legal-questions`)}
              aria-label="بازگشت"
            >
              <ChevronLeft size={20} color="#222222" strokeWidth={2} style={{ transform: 'scaleX(-1)' }} />
            </button>
            <div className="svc-desc-step-meta">
              <span className="svc-desc-step-title">سرویس</span>
              <span className="svc-desc-step-count">مرحله ۶ از ۶</span>
            </div>
          </div>
          <button type="button" className="svc-desc-save-exit" onClick={saveAndExit}>
            ذخیره و خروج
          </button>
        </header>

        <main className="svc-desc-content">
          <h1 className="svc-desc-heading">
            یکی را انتخاب کنید
            <br />
            یا خودتان بسازید
          </h1>

          <div className="svc-desc-grid">
            {variants.map((variant, index) => {
              const selected = selectedIndex === index;
              return (
                <button
                  key={variant.id}
                  type="button"
                  onClick={() => selectCard(index)}
                  className={`svc-desc-card${selected ? ' svc-desc-card--selected' : ''}`}
                  aria-pressed={selected}
                >
                  <span className="svc-desc-card-avatar">
                    <UserCircle size={32} color="#DDDDDD" strokeWidth={1.5} />
                  </span>
                  <span className="svc-desc-card-title">{variant.title}</span>
                  <span className="svc-desc-card-desc">{variant.description}</span>
                </button>
              );
            })}
          </div>

          <button type="button" className="svc-desc-custom-link" onClick={openCustomInput}>
            یا عنوان خودتان را بنویسید
          </button>

          {customOpen ? (
            <div className="svc-desc-custom-wrap">
              <textarea
                value={customTitle}
                onChange={e => {
                  if (e.target.value.length <= MAX_CUSTOM_LENGTH) setCustomTitle(e.target.value);
                }}
                maxLength={MAX_CUSTOM_LENGTH}
                dir="rtl"
                className="svc-desc-textarea"
                placeholder="عنوان سرویس خود را بنویسید..."
                aria-label="عنوان سفارشی"
                autoFocus
              />
              <p className={`svc-desc-char-count${atCustomLimit ? ' svc-desc-char-count--limit' : ''}`}>
                {toPersianDigits(customTitle.length)}/{toPersianDigits(MAX_CUSTOM_LENGTH)}
              </p>
            </div>
          ) : null}
        </main>

        <WizardFooterBar onNext={handleNext} nextDisabled={!canProceed} />
      </div>

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Vazirmatn:wght@400;500;600;700;800&display=swap');

        .svc-desc-root { display: flex; min-height: 100vh; background: #FFFFFF; }
        .svc-desc-sidebar {
          width: 90px; flex-shrink: 0; min-height: 100vh; background: #111111;
          display: flex; flex-direction: column; align-items: center; padding: 24px 0; gap: 24px;
        }
        .svc-desc-logo { display: flex; align-items: center; justify-content: center; }
        .svc-desc-sidebar-avatar {
          width: 40px; height: 40px; border-radius: 9999px; background: #DCF5E3; color: #00A86B;
          font-size: 18px; font-weight: 700; display: inline-flex; align-items: center; justify-content: center;
        }
        .svc-desc-steps { display: flex; flex-direction: column; align-items: center; gap: 16px; }
        .svc-desc-step {
          width: 48px; height: 48px; border-radius: 9999px; border: none; background: transparent;
          color: #717171; display: inline-flex; align-items: center; justify-content: center; padding: 0;
        }
        .svc-desc-step--active { background: #2A2A2A; color: #FFFFFF; }
        .svc-desc-exit { margin-top: auto; border: none; background: transparent; cursor: pointer; padding: 8px; }
        .svc-desc-main { flex: 1; min-width: 0; display: flex; flex-direction: column; }
        .svc-desc-topbar {
          padding: 24px 40px; display: flex; justify-content: space-between; align-items: center; flex-shrink: 0;
        }
        .svc-desc-topbar-right { display: flex; align-items: center; gap: 12px; }
        .svc-desc-back {
          width: 40px; height: 40px; border-radius: 9999px; border: 1px solid #DDDDDD; background: #FFFFFF;
          display: inline-flex; align-items: center; justify-content: center; cursor: pointer; padding: 0;
        }
        .svc-desc-back:hover { border-color: #222222; background: #F7F7F7; }
        .svc-desc-step-meta { display: flex; align-items: center; gap: 8px; }
        .svc-desc-step-title { font-size: 16px; font-weight: 700; color: #222222; }
        .svc-desc-step-count { font-size: 15px; color: #717171; }
        .svc-desc-save-exit {
          background: #F7F7F7; border: none; border-radius: 9999px; padding: 10px 20px;
          font-weight: 600; color: #222222; font-size: 14px; cursor: pointer; font-family: inherit;
        }
        .svc-desc-save-exit:hover { background: #EBEBEB; }

        .svc-desc-content {
          width: 100%; max-width: 1300px; margin: 0 auto; padding: 60px 40px 140px;
          text-align: center; box-sizing: border-box;
        }
        .svc-desc-heading {
          font-size: 34px; font-weight: 800; color: #222222; line-height: 1.3; margin: 0 0 48px;
        }
        .svc-desc-grid {
          display: grid; grid-template-columns: repeat(3, 1fr); gap: 24px; text-align: center;
        }
        .svc-desc-card {
          background: #FFFFFF; border: 1px solid #EBEBEB; border-radius: 20px; padding: 32px 24px;
          box-shadow: 0 4px 16px rgba(0,0,0,0.04); display: flex; flex-direction: column; align-items: center;
          cursor: pointer; font-family: inherit; transition: border-color .15s, box-shadow .15s;
        }
        .svc-desc-card:hover {
          border-color: #DDDDDD; box-shadow: 0 8px 24px rgba(0,0,0,0.08);
        }
        .svc-desc-card:hover .svc-desc-card-title { color: #222222; }
        .svc-desc-card--selected {
          border-width: 2px; border-color: #222222; box-shadow: 0 8px 24px rgba(0,0,0,0.08);
        }
        .svc-desc-card-avatar {
          width: 64px; height: 64px; border-radius: 9999px; border: 2px solid #DDDDDD;
          display: inline-flex; align-items: center; justify-content: center; margin-bottom: 20px;
        }
        .svc-desc-card-title {
          font-size: 24px; font-weight: 800; color: #717171; line-height: 1.35; transition: color .15s;
        }
        .svc-desc-card--selected .svc-desc-card-title { color: #222222; }
        .svc-desc-card-desc {
          font-size: 14px; color: #B0B0B0; line-height: 1.5; margin-top: 12px;
        }
        .svc-desc-custom-link {
          margin-top: 40px; border: none; background: transparent; color: #222222; font-size: 16px;
          font-weight: 600; text-decoration: underline; cursor: pointer; font-family: inherit; padding: 0;
        }
        .svc-desc-custom-wrap {
          max-width: 720px; margin: 24px auto 0; text-align: right;
        }
        .svc-desc-textarea {
          width: 100%; min-height: 160px; padding: 20px; border: 1px solid #DDDDDD; border-radius: 12px;
          font-size: 18px; color: #222222; background: #FFFFFF; font-family: inherit; line-height: 1.5;
          resize: vertical; outline: none; box-sizing: border-box; transition: border-color .15s, box-shadow .15s;
        }
        .svc-desc-textarea:focus {
          border-color: #222222; box-shadow: 0 0 0 3px rgba(34,34,34,0.08);
        }
        .svc-desc-char-count {
          margin: 12px 0 0; font-size: 14px; color: #717171; text-align: left; font-variant-numeric: tabular-nums;
        }
        .svc-desc-char-count--limit { color: #C13515; }
        @media (max-width: 960px) {
          .svc-desc-grid { grid-template-columns: 1fr; }
        }
        @media (max-width: 700px) {
          .svc-desc-content { padding-left: 20px; padding-right: 20px; }
          .svc-desc-heading { font-size: 28px; }
        }
      `}</style>
    </div>
  );
}
