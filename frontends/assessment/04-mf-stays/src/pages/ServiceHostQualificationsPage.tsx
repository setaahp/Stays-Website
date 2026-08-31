import { useSaveAndExit, WizardFooterBar } from '../components/becomeHost';
import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  Check,
  ChevronLeft,
  ClipboardList,
  Image as ImageIcon,
  List,
  LogOut,
  MapPin,
  Plus,
  User,
  X,
} from 'lucide-react';

type QualKey = 'experience' | 'degree' | 'highlight';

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

type QualItem = {
  key: QualKey;
  title: string;
  description: string;
  modalTitle: string;
  required: boolean;
};

const DEGREE_PLACEHOLDERS: Record<ServiceCategoryId, string> = {
  catering: 'در رشته کترینگ و مدیریت غذا در آموزشگاه فنی و حرفه‌ای تحصیل کردم.',
  chef: 'در رشته آشپزی حرفه‌ای در آموزشگاه فنی و حرفه‌ای تحصیل کردم.',
  hair: 'در رشته آرایشگری مو در آموزشگاه فنی و حرفه‌ای تحصیل کردم.',
  makeup: 'در رشته آرایشگری صورت در آموزشگاه فنی و حرفه‌ای تحصیل کردم.',
  massage: 'در رشته ماساژ درمانی در آموزشگاه فنی و حرفه‌ای تحصیل کردم.',
  training: 'در رشته مربیگری ورزشی در آموزشگاه فنی و حرفه‌ای تحصیل کردم.',
  photography: 'در رشته عکاسی حرفه‌ای در آموزشگاه فنی و حرفه‌ای تحصیل کردم.',
  'prepared-meals': 'در رشته تهیه غذای آماده در آموزشگاه فنی و حرفه‌ای تحصیل کردم.',
  spa: 'در رشته خدمات اسپا در آموزشگاه فنی و حرفه‌ای تحصیل کردم.',
};

const HIGHLIGHT_PLACEHOLDERS: Record<ServiceCategoryId, string> = {
  catering: 'رویدادهای پذیرایی رسمی را برای برندهای شناخته‌شده برگزار کرده‌ام.',
  chef: 'منوهای ویژه را برای رستوران‌ها و رویدادهای شناخته‌شده طراحی کرده‌ام.',
  hair: 'آموزش‌های زنده آرایش مو را برای برندهای شناخته‌شده زیبایی برگزار کرده‌ام.',
  makeup: 'آموزش‌های زنده آرایش را برای برندهای شناخته‌شده زیبایی برگزار کرده‌ام.',
  massage: 'کارگاه‌های تخصصی ماساژ را برای مراکز شناخته‌شده سلامت برگزار کرده‌ام.',
  training: 'برنامه‌های تمرینی ویژه را برای ورزشکاران و برندهای تناسب‌اندام اجرا کرده‌ام.',
  photography: 'پروژه‌های عکاسی را برای برندها و مجلات شناخته‌شده انجام داده‌ام.',
  'prepared-meals': 'منوهای غذایی آماده را برای برندهای شناخته‌شده تغذیه طراحی کرده‌ام.',
  spa: 'پروتکل‌های مراقبتی اسپا را برای مراکز شناخته‌شده زیبایی ارائه کرده‌ام.',
};

const QUAL_ITEMS: QualItem[] = [
  {
    key: 'experience',
    title: 'تجربه کاری',
    description: 'برجسته‌ترین شغل خود را اضافه کنید.',
    modalTitle: 'برجسته‌ترین شغل خود را اضافه کنید',
    required: true,
  },
  {
    key: 'degree',
    title: 'مدرک تحصیلی',
    description: 'مدرک یا دوره آموزشی خود را اضافه کنید.',
    modalTitle: 'مدرک یا دوره آموزشی خود را اضافه کنید',
    required: true,
  },
  {
    key: 'highlight',
    title: 'دستاورد شغلی (اختیاری)',
    description: 'افتخارات یا حضور رسانه‌ای خود را اضافه کنید.',
    modalTitle: 'افتخارات یا حضور رسانه‌ای خود را اضافه کنید',
    required: false,
  },
];

function getSelectedCategoryId(): ServiceCategoryId {
  try {
    const raw = sessionStorage.getItem('svc_category');
    if (!raw) return 'makeup';
    const parsed = JSON.parse(raw) as { id?: string };
    const id = parsed.id as ServiceCategoryId;
    return DEGREE_PLACEHOLDERS[id] ? id : 'makeup';
  } catch {
    return 'makeup';
  }
}

function getModalPlaceholder(key: QualKey, categoryId: ServiceCategoryId): string {
  if (key === 'degree') return DEGREE_PLACEHOLDERS[categoryId];
  if (key === 'highlight') return HIGHLIGHT_PLACEHOLDERS[categoryId];
  return 'آرایشگر پرو مدل‌های یک طراح مد برتر بودم.';
}
const MAX_LENGTH = 90;

const SIDEBAR_STEPS = [
  { id: 'about', icon: User, active: true },
  { id: 'location', icon: MapPin, active: false },
  { id: 'photos', icon: ImageIcon, active: false },
  { id: 'details', icon: List, active: false },
  { id: 'review', icon: ClipboardList, active: false },
] as const;

function toPersianDigits(value: string | number): string {
  return String(value).replace(/\d/g, d => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);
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

function QualModal({
  item,
  placeholder,
  initialValue,
  onClose,
  onSave,
}: {
  item: QualItem;
  placeholder: string;
  initialValue: string;
  onClose: () => void;
  onSave: (value: string) => void;
}) {
  const [text, setText] = useState(initialValue);
  const remaining = MAX_LENGTH - text.length;
  const canSave = text.trim().length > 0;

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div className="svc-qual-overlay" role="presentation" onClick={onClose}>
      <div
        className="svc-qual-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="svc-qual-modal-title"
        onClick={e => e.stopPropagation()}
      >
        <button type="button" className="svc-qual-modal-close" onClick={onClose} aria-label="بستن">
          <X size={22} color="#717171" strokeWidth={2} />
        </button>

        <h2 id="svc-qual-modal-title" className="svc-qual-modal-title">
          {item.modalTitle}
        </h2>

        <textarea
          value={text}
          onChange={e => {
            if (e.target.value.length <= MAX_LENGTH) setText(e.target.value);
          }}
          maxLength={MAX_LENGTH}
          placeholder={placeholder}
          className="svc-qual-textarea"
          aria-label={item.modalTitle}
          autoFocus
        />

        <p className="svc-qual-counter">
          {toPersianDigits(remaining)}/۹۰ کاراکتر باقی‌مانده
        </p>

        <div className="svc-qual-modal-footer">
          <button type="button" className="svc-qual-cancel" onClick={onClose}>
            لغو
          </button>
          <button
            type="button"
            className={`svc-qual-save${canSave ? ' svc-qual-save--active' : ''}`}
            disabled={!canSave}
            onClick={() => {
              onSave(text.trim());
              onClose();
            }}
          >
            ذخیره
          </button>
        </div>
      </div>
    </div>
  );
}

export function ServiceHostQualificationsPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const saveAndExit = useSaveAndExit({ flow: 'service', step: 'host-qualifications' });
  const navigate = useNavigate();

  if (!sessionStorage.getItem('svc_host_name')) {
    const name = user?.full_name?.trim();
    if (name) sessionStorage.setItem('svc_host_name', name);
  }

  const [avatarLetter] = useState(() => getAvatarLetter());
  const [categoryId] = useState(() => getSelectedCategoryId());
  const [values, setValues] = useState<Record<QualKey, string>>({
    experience: '',
    degree: '',
    highlight: '',
  });
  const [openKey, setOpenKey] = useState<QualKey | null>(null);

  const openItem = QUAL_ITEMS.find(item => item.key === openKey) ?? null;
  const canProceed = values.experience.trim().length > 0 && values.degree.trim().length > 0;

  function handleSave(key: QualKey, value: string) {
    setValues(prev => ({ ...prev, [key]: value }));
  }

  function handleNext() {
    if (!canProceed) return;
    sessionStorage.setItem('svc_qualifications', JSON.stringify(values));
    navigate(`/services/become-a-host/${id}/online-profiles`);
  }

  return (
    <div
      dir="rtl"
      className="svc-qual-root"
      style={{ fontFamily: "'Vazirmatn', Tahoma, sans-serif" }}
    >
      <aside className="svc-qual-sidebar" aria-label="مراحل">
        <a href="/" className="svc-qual-logo" aria-label="صفحه اصلی">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="28" height="28" aria-hidden="true">
            <path
              d="M16 1C9.925 1 5 5.925 5 12c0 3.516 1.613 6.664 4.15 8.78L16 31l6.85-10.22C25.387 18.664 27 15.516 27 12c0-6.075-4.925-11-11-11zm0 15.5a4.5 4.5 0 1 1 0-9 4.5 4.5 0 0 1 0 9z"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="1.8"
            />
          </svg>
        </a>

        <nav className="svc-qual-steps">
          {SIDEBAR_STEPS.map(step => {
            const Icon = step.icon;
            return (
              <button
                key={step.id}
                type="button"
                className={`svc-qual-step${step.active ? ' svc-qual-step--active' : ''}`}
                aria-current={step.active ? 'step' : undefined}
              >
                <Icon size={20} strokeWidth={1.8} />
              </button>
            );
          })}
        </nav>

        <button
          type="button"
          className="svc-qual-exit"
          onClick={() => navigate('/host/become')}
          aria-label="خروج"
        >
          <LogOut size={24} color="#FFFFFF" strokeWidth={1.8} />
        </button>
      </aside>

      <div className="svc-qual-main">
        <header className="svc-qual-topbar">
          <div className="svc-qual-topbar-right">
            <button
              type="button"
              className="svc-qual-back"
              onClick={() => navigate(`/services/become-a-host/${id}/host-experience`)}
              aria-label="بازگشت"
            >
              <ChevronLeft size={20} color="#222222" strokeWidth={2} style={{ transform: 'scaleX(-1)' }} />
            </button>
            <div className="svc-qual-step-meta">
              <span className="svc-qual-step-title">درباره شما</span>
              <span className="svc-qual-step-count">مرحله ۱ از ۶</span>
            </div>
          </div>
          <button type="button" className="svc-qual-save-exit" onClick={saveAndExit}>
            ذخیره و خروج
          </button>
        </header>

        <main className="svc-qual-content">
          <div className="svc-qual-avatar" aria-hidden>
            {avatarLetter}
          </div>

          <h1 className="svc-qual-heading">مدارک خود را به اشتراک بگذارید</h1>
          <p className="svc-qual-subtitle">به مهمانان کمک کنید شما را بهتر بشناسند.</p>

          <div className="svc-qual-rows">
            {QUAL_ITEMS.map(item => {
              const saved = values[item.key].trim();
              const done = saved.length > 0;
              return (
                <button
                  key={item.key}
                  type="button"
                  className="svc-qual-row"
                  onClick={() => setOpenKey(item.key)}
                >
                  <div className="svc-qual-row-main">
                    <span className={`svc-qual-row-icon${done ? ' svc-qual-row-icon--done' : ''}`}>
                      {done ? (
                        <Check size={16} color="#FFFFFF" strokeWidth={3} />
                      ) : (
                        <Plus size={16} color="#222222" strokeWidth={2.4} />
                      )}
                    </span>
                    <span className="svc-qual-row-text">
                      <strong>{item.title}</strong>
                      <span>{done ? saved : item.description}</span>
                    </span>
                  </div>
                  <ChevronLeft size={20} color="#717171" strokeWidth={2} />
                </button>
              );
            })}
          </div>

          <p className="svc-qual-tips-wrap">
            <a href="#" onClick={e => e.preventDefault()} className="svc-qual-tips">
              نکات بیشتر
            </a>
          </p>
        </main>

        <WizardFooterBar onNext={handleNext} nextDisabled={!canProceed} />
      </div>

      {openItem ? (
        <QualModal
          item={openItem}
          placeholder={getModalPlaceholder(openItem.key, categoryId)}
          initialValue={values[openItem.key]}
          onClose={() => setOpenKey(null)}
          onSave={value => handleSave(openItem.key, value)}
        />
      ) : null}

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Vazirmatn:wght@400;500;600;700;800&display=swap');

        .svc-qual-root {
          display: flex;
          min-height: 100vh;
          background: #FFFFFF;
        }

        .svc-qual-sidebar {
          width: 90px;
          flex-shrink: 0;
          min-height: 100vh;
          background: #111111;
          display: flex;
          flex-direction: column;
          align-items: center;
          padding: 24px 0;
          gap: 32px;
          box-sizing: border-box;
        }

        .svc-qual-logo {
          display: flex;
          align-items: center;
          justify-content: center;
        }

        .svc-qual-steps {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 16px;
        }

        .svc-qual-step {
          width: 48px;
          height: 48px;
          border-radius: 9999px;
          border: none;
          background: transparent;
          color: #717171;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          cursor: default;
          padding: 0;
        }
        .svc-qual-step--active {
          background: #2A2A2A;
          color: #FFFFFF;
        }

        .svc-qual-exit {
          margin-top: auto;
          border: none;
          background: transparent;
          cursor: pointer;
          padding: 8px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
        }
        .svc-qual-exit:hover { opacity: 0.85; }

        .svc-qual-main {
          flex: 1;
          min-width: 0;
          display: flex;
          flex-direction: column;
          background: #FFFFFF;
        }

        .svc-qual-topbar {
          padding: 24px 40px;
          display: flex;
          justify-content: space-between;
          align-items: center;
          flex-shrink: 0;
        }

        .svc-qual-topbar-right {
          display: flex;
          align-items: center;
          gap: 12px;
        }

        .svc-qual-back {
          width: 40px;
          height: 40px;
          border-radius: 9999px;
          border: 1px solid #DDDDDD;
          background: #FFFFFF;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          padding: 0;
        }
        .svc-qual-back:hover {
          border-color: #222222;
          background: #F7F7F7;
        }

        .svc-qual-step-meta {
          display: flex;
          align-items: center;
          gap: 8px;
        }
        .svc-qual-step-title {
          font-size: 16px;
          font-weight: 700;
          color: #222222;
        }
        .svc-qual-step-count {
          font-size: 15px;
          color: #717171;
        }

        .svc-qual-save-exit {
          background: #F7F7F7;
          border: none;
          border-radius: 9999px;
          padding: 10px 20px;
          font-weight: 600;
          color: #222222;
          font-size: 14px;
          cursor: pointer;
          font-family: inherit;
        }
        .svc-qual-save-exit:hover { background: #EBEBEB; }

        .svc-qual-content {
          width: 100%;
          max-width: 650px;
          margin: 0 auto;
          padding: 40px 40px 140px;
          text-align: center;
          box-sizing: border-box;
        }

        .svc-qual-avatar {
          width: 90px;
          height: 90px;
          border-radius: 9999px;
          background: #DCF5E3;
          color: #00A86B;
          font-size: 36px;
          font-weight: 700;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          margin: 0 auto;
        }

        .svc-qual-heading {
          font-size: 32px;
          font-weight: 800;
          color: #222222;
          margin: 24px 0 8px;
          line-height: 1.25;
        }

        .svc-qual-subtitle {
          font-size: 16px;
          color: #717171;
          margin: 0 0 32px;
        }

        .svc-qual-rows {
          display: flex;
          flex-direction: column;
          gap: 16px;
          text-align: right;
        }

        .svc-qual-row {
          width: 100%;
          background: #F7F7F7;
          border: none;
          border-radius: 16px;
          padding: 20px 24px;
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 16px;
          cursor: pointer;
          font-family: inherit;
          text-align: right;
          transition: background-color .15s;
        }
        .svc-qual-row:hover { background: #EFEFEF; }

        .svc-qual-row-main {
          display: flex;
          align-items: center;
          gap: 14px;
          min-width: 0;
          flex: 1;
        }

        .svc-qual-row-icon {
          width: 32px;
          height: 32px;
          border-radius: 9999px;
          border: 1px solid #DDDDDD;
          background: #FFFFFF;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
        }
        .svc-qual-row-icon--done {
          background: #222222;
          border-color: #222222;
        }

        .svc-qual-row-text {
          display: flex;
          flex-direction: column;
          gap: 4px;
          min-width: 0;
        }
        .svc-qual-row-text strong {
          font-size: 18px;
          font-weight: 700;
          color: #222222;
        }
        .svc-qual-row-text span {
          font-size: 14px;
          color: #717171;
          line-height: 1.45;
          display: -webkit-box;
          -webkit-line-clamp: 2;
          -webkit-box-orient: vertical;
          overflow: hidden;
        }

        .svc-qual-tips-wrap {
          margin: 40px 0 0;
          text-align: right;
        }
        .svc-qual-tips {
          color: #222222;
          font-weight: 600;
          text-decoration: underline;
          font-size: 15px;
        }

        .svc-qual-overlay {
          position: fixed;
          inset: 0;
          background: rgba(0,0,0,0.4);
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 24px;
          z-index: 1000;
        }

        .svc-qual-modal {
          position: relative;
          width: 100%;
          max-width: 650px;
          background: #FFFFFF;
          border-radius: 24px;
          padding: 40px;
          box-shadow: 0 16px 48px rgba(0,0,0,0.18);
          text-align: center;
          box-sizing: border-box;
          font-family: inherit;
        }

        .svc-qual-modal-close {
          position: absolute;
          top: 24px;
          left: 24px;
          width: 36px;
          height: 36px;
          border: none;
          background: transparent;
          border-radius: 9999px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          padding: 0;
        }
        .svc-qual-modal-close:hover { background: #F7F7F7; }

        .svc-qual-modal-title {
          margin: 0 0 32px;
          font-size: 26px;
          font-weight: 700;
          color: #222222;
          line-height: 1.3;
        }

        .svc-qual-textarea {
          width: 100%;
          min-height: 200px;
          border: none;
          outline: none;
          resize: vertical;
          font-size: 18px;
          color: #222222;
          font-family: inherit;
          line-height: 1.6;
          text-align: right;
          background: transparent;
          box-sizing: border-box;
        }
        .svc-qual-textarea::placeholder {
          color: #B0B0B0;
        }

        .svc-qual-counter {
          margin: 16px 0 0;
          font-size: 14px;
          color: #717171;
          text-align: right;
        }

        .svc-qual-modal-footer {
          margin-top: 24px;
          padding-top: 20px;
          border-top: 1px solid #EBEBEB;
          display: flex;
          justify-content: space-between;
          align-items: center;
        }

        .svc-qual-cancel {
          border: none;
          background: transparent;
          color: #222222;
          font-size: 15px;
          font-weight: 600;
          cursor: pointer;
          font-family: inherit;
          text-decoration: underline;
          padding: 0;
        }

        .svc-qual-save {
          border: none;
          border-radius: 10px;
          padding: 12px 32px;
          background: #EBEBEB;
          color: #B0B0B0;
          font-size: 16px;
          font-weight: 600;
          cursor: not-allowed;
          font-family: inherit;
        }
        .svc-qual-save--active {
          background: #222222;
          color: #FFFFFF;
          cursor: pointer;
        }
        .svc-qual-save--active:hover { background: #333333; }

        @media (max-width: 700px) {
          .svc-qual-sidebar { width: 72px; }
          .svc-qual-topbar,
          .svc-qual-content { padding-left: 20px; padding-right: 20px; }
        }
      `}</style>
    </div>
  );
}
