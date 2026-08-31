import { useSaveAndExit, WizardFooterBar } from '../components/becomeHost';
import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  BookOpen,
  Camera,
  Check,
  ChevronLeft,
  ClipboardList,
  Image as ImageIcon,
  LogOut,
  MapPin,
  Plus,
  Ticket,
  User,
  X,
} from 'lucide-react';

type QualKey = 'intro' | 'qualifications' | 'recognition';

type ExperienceCategoryId =
  | 'city-tour'
  | 'food-cooking'
  | 'art-culture'
  | 'nature-outdoor'
  | 'workshop'
  | 'music'
  | 'sports'
  | 'photography'
  | 'history-architecture'
  | 'nightlife';

type QualItem = {
  key: QualKey;
  title: string;
  description: string;
  modalTitle: string;
  required: boolean;
  maxLength: number;
};

const QUAL_ITEMS: QualItem[] = [
  {
    key: 'intro',
    title: 'معرفی',
    description: 'عنوان حرفه‌ای خود را اضافه کنید.',
    modalTitle: 'عنوان حرفه‌ای خود را اضافه کنید',
    required: true,
    maxLength: 40,
  },
  {
    key: 'qualifications',
    title: 'صلاحیت‌ها',
    description: 'آموزش و مدارک خود را اضافه کنید.',
    modalTitle: 'آموزش و مدارک خود را اضافه کنید',
    required: true,
    maxLength: 90,
  },
  {
    key: 'recognition',
    title: 'افتخارات (اختیاری)',
    description: 'یک دستاورد شغلی اضافه کنید.',
    modalTitle: 'یک دستاورد شغلی اضافه کنید',
    required: false,
    maxLength: 90,
  },
];

const INTRO_PLACEHOLDERS: Record<ExperienceCategoryId, string> = {
  'city-tour': 'راهنمای تور شهری و مکان‌های تاریخی',
  'food-cooking': 'آشپز و میزبان تجربه غذایی',
  'art-culture': 'راهنمای هنر و فرهنگ محلی',
  'nature-outdoor': 'راهنمای طبیعت و فضای باز',
  workshop: 'مدرس کارگاه‌های آموزشی',
  music: 'نوازنده و مدرس موسیقی',
  sports: 'مربی ورزش و تناسب اندام',
  photography: 'عکاس و راهنمای تور عکاسی',
  'history-architecture': 'راهنمای تاریخ و معماری',
  nightlife: 'راهنمای سرگرمی شبانه',
};

const QUAL_PLACEHOLDERS: Record<ExperienceCategoryId, string> = {
  'city-tour':
    'در رشته راهنمایی تور و میراث فرهنگی دوره‌های تخصصی گردشگری را گذرانده‌ام.',
  'food-cooking':
    'در آشپزی و میزبانی غذا آموزش دیده‌ام و گواهینامه‌های مرتبط را دریافت کرده‌ام.',
  'art-culture':
    'در هنر، فرهنگ و راهنمایی گالری‌ها آموزش‌های تخصصی را گذرانده‌ام.',
  'nature-outdoor':
    'گواهینامه راهنمایی طبیعت‌گردی و دوره‌های ایمنی فضای باز را گذرانده‌ام.',
  workshop:
    'در طراحی و اجرای کارگاه‌های آموزشی تجربه و آموزش‌های تخصصی دارم.',
  music: 'در موسیقی و اجرای زنده آموزش دیده‌ام و سابقه تدریس دارم.',
  sports: 'در مربیگری ورزشی و تناسب اندام مدرک و تجربه حرفه‌ای دارم.',
  photography:
    'در عکاسی حرفه‌ای و راهنمایی تور عکاسی آموزش‌ها و پروژه‌های متعددی داشته‌ام.',
  'history-architecture':
    'در تاریخ، معماری و راهنمایی میراث فرهنگی آموزش‌های تخصصی گذرانده‌ام.',
  nightlife:
    'در برنامه‌ریزی رویدادهای شبانه و راهنمایی تورهای شبانه تجربه دارم.',
};

const RECOGNITION_PLACEHOLDERS: Record<ExperienceCategoryId, string> = {
  'city-tour': 'تورهای شهری ویژه را برای مهمانان بین‌المللی برگزار کرده‌ام.',
  'food-cooking': 'تجربه‌های غذایی ویژه را برای رویدادها و برندهای شناخته‌شده اجرا کرده‌ام.',
  'art-culture': 'تورهای هنری و فرهنگی را برای موزه‌ها و گالری‌ها راه‌اندازی کرده‌ام.',
  'nature-outdoor': 'تجربه راهنمایی پرواز و تورهای هوایی را برای مهمانان داشته‌ام.',
  workshop: 'کارگاه‌های آموزشی پرطرفدار را برای گروه‌های مختلف برگزار کرده‌ام.',
  music: 'اجراهای زنده و کارگاه‌های موسیقی را در رویدادهای شناخته‌شده داشته‌ام.',
  sports: 'برنامه‌های ورزشی ویژه را برای ورزشکاران و گروه‌ها طراحی کرده‌ام.',
  photography: 'تورهای عکاسی را برای عکاسان حرفه‌ای و علاقه‌مندان برگزار کرده‌ام.',
  'history-architecture':
    'تورهای تاریخی را برای مؤسسات فرهنگی و گردشگران بین‌المللی اجرا کرده‌ام.',
  nightlife: 'تورهای شبانه و رویدادهای زنده را برای برندها هماهنگ کرده‌ام.',
};

const SUB_INTRO_OVERRIDES: Record<string, string> = {
  flying: 'کارگردان و راهنمای پرواز',
  'water-sport': 'مربی و راهنمای ورزش‌های آبی',
  wildlife: 'راهنمای حیات‌وحش و طبیعت',
  outdoor: 'راهنمای تجربه فضای باز',
  'cooking-class': 'آشپز و مدرس کلاس آشپزی',
  'food-tour': 'راهنمای تور غذا و طعم‌های محلی',
  'urban-photo-tour': 'عکاس و راهنمای تور عکاسی شهری',
  'nature-photo-tour': 'عکاس و راهنمای تور عکاسی طبیعت',
  'live-concert': 'نوازنده و مجری کنسرت زنده',
  'bar-tour': 'راهنمای تور بارها و شب‌زندگی',
};

const SIDEBAR_STEPS = [
  { id: 'about', icon: User, active: true },
  { id: 'location', icon: MapPin, active: false },
  { id: 'photos', icon: ImageIcon, active: false },
  { id: 'description', icon: BookOpen, active: false },
  { id: 'cover', icon: Camera, active: false },
  { id: 'details', icon: ClipboardList, active: false },
  { id: 'pricing', icon: Ticket, active: false },
] as const;

function isExperienceCategoryId(value: string): value is ExperienceCategoryId {
  return value in INTRO_PLACEHOLDERS;
}

function getSelection(): { categoryId: ExperienceCategoryId; subId: string | null } {
  try {
    const subRaw = sessionStorage.getItem('exp_subcategory');
    if (subRaw) {
      const sub = JSON.parse(subRaw) as { id?: string; categoryId?: string };
      const categoryId =
        sub.categoryId && isExperienceCategoryId(sub.categoryId) ? sub.categoryId : 'city-tour';
      return { categoryId, subId: sub.id ?? null };
    }
  } catch {
    /* ignore */
  }
  try {
    const raw = sessionStorage.getItem('exp_category');
    if (raw) {
      const parsed = JSON.parse(raw) as { id?: string };
      const categoryId =
        parsed.id && isExperienceCategoryId(parsed.id) ? parsed.id : 'city-tour';
      return { categoryId, subId: null };
    }
  } catch {
    /* ignore */
  }
  return { categoryId: 'city-tour', subId: null };
}

function getModalPlaceholder(
  key: QualKey,
  categoryId: ExperienceCategoryId,
  subId: string | null,
): string {
  if (key === 'intro') {
    if (subId && SUB_INTRO_OVERRIDES[subId]) return SUB_INTRO_OVERRIDES[subId];
    return INTRO_PLACEHOLDERS[categoryId];
  }
  if (key === 'qualifications') return QUAL_PLACEHOLDERS[categoryId];
  return RECOGNITION_PLACEHOLDERS[categoryId];
}

function toPersianDigits(value: string | number): string {
  return String(value).replace(/\d/g, d => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);
}

function getAvatarLetter(): string {
  try {
    const raw = sessionStorage.getItem('exp_host_name') || sessionStorage.getItem('svc_host_name');
    if (raw?.trim()) return raw.trim().charAt(0);
  } catch {
    /* ignore */
  }
  return 'م';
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
  const remaining = item.maxLength - text.length;
  const canSave = text.trim().length > 0;
  const maxLabel = item.maxLength === 40 ? '۴۰' : '۹۰';

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [onClose]);

  return (
    <div className="exp-qual-overlay" role="presentation" onClick={onClose}>
      <div
        className="exp-qual-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="exp-qual-modal-title"
        onClick={e => e.stopPropagation()}
      >
        <button type="button" className="exp-qual-modal-close" onClick={onClose} aria-label="بستن">
          <X size={22} color="#717171" strokeWidth={2} />
        </button>

        <h2 id="exp-qual-modal-title" className="exp-qual-modal-title">
          {item.modalTitle}
        </h2>

        <textarea
          value={text}
          onChange={e => {
            if (e.target.value.length <= item.maxLength) setText(e.target.value);
          }}
          maxLength={item.maxLength}
          placeholder={placeholder}
          className="exp-qual-textarea"
          aria-label={item.modalTitle}
          autoFocus
        />

        <p className="exp-qual-counter">
          {toPersianDigits(remaining)}/{maxLabel} کاراکتر باقی‌مانده
        </p>

        <div className="exp-qual-modal-footer">
          <button type="button" className="exp-qual-tips-link" onClick={e => e.preventDefault()}>
            نکات بیشتر
          </button>
          <button
            type="button"
            className={`exp-qual-save${canSave ? ' exp-qual-save--active' : ''}`}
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

export function ExperienceHostQualificationsPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const saveAndExit = useSaveAndExit({ flow: 'experience', step: 'host-qualifications' });
  const navigate = useNavigate();

  if (!sessionStorage.getItem('exp_host_name')) {
    const name = user?.full_name?.trim();
    if (name) sessionStorage.setItem('exp_host_name', name);
  }

  const [avatarLetter] = useState(() => getAvatarLetter());
  const [selection] = useState(() => getSelection());
  const [values, setValues] = useState<Record<QualKey, string>>({
    intro: '',
    qualifications: '',
    recognition: '',
  });
  const [openKey, setOpenKey] = useState<QualKey | null>(null);

  const openItem = QUAL_ITEMS.find(item => item.key === openKey) ?? null;
  const canProceed =
    values.intro.trim().length > 0 && values.qualifications.trim().length > 0;

  function handleSave(key: QualKey, value: string) {
    setValues(prev => ({ ...prev, [key]: value }));
  }

  function handleNext() {
    if (!canProceed) return;
    sessionStorage.setItem('exp_qualifications', JSON.stringify(values));
    navigate(`/experiences/become-a-host/${id}/online-profiles`);
  }

  return (
    <div dir="rtl" className="exp-qual-root" style={{ fontFamily: "'Vazirmatn', Tahoma, sans-serif" }}>
      <aside className="exp-qual-sidebar" aria-label="مراحل">
        <a href="/" className="exp-qual-logo" aria-label="صفحه اصلی">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="28" height="28" aria-hidden="true">
            <path
              d="M16 1C9.925 1 5 5.925 5 12c0 3.516 1.613 6.664 4.15 8.78L16 31l6.85-10.22C25.387 18.664 27 15.516 27 12c0-6.075-4.925-11-11-11zm0 15.5a4.5 4.5 0 1 1 0-9 4.5 4.5 0 0 1 0 9z"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="1.8"
            />
          </svg>
        </a>

        <nav className="exp-qual-steps">
          {SIDEBAR_STEPS.map(step => {
            const Icon = step.icon;
            return (
              <button
                key={step.id}
                type="button"
                className={`exp-qual-step${step.active ? ' exp-qual-step--active' : ''}`}
                aria-current={step.active ? 'step' : undefined}
                aria-label={step.id}
              >
                <Icon size={20} strokeWidth={1.8} />
              </button>
            );
          })}
        </nav>

        <button
          type="button"
          className="exp-qual-exit"
          onClick={() => navigate('/host/become')}
          aria-label="خروج"
        >
          <LogOut size={24} color="#FFFFFF" strokeWidth={1.8} />
        </button>
      </aside>

      <div className="exp-qual-main">
        <header className="exp-qual-topbar">
          <div className="exp-qual-topbar-right">
            <button
              type="button"
              className="exp-qual-back"
              onClick={() => navigate(`/experiences/become-a-host/${id}/host-experience`)}
              aria-label="بازگشت"
            >
              <ChevronLeft size={20} color="#222222" strokeWidth={2} style={{ transform: 'scaleX(-1)' }} />
            </button>
            <div className="exp-qual-step-meta">
              <span className="exp-qual-step-title">درباره شما</span>
              <span className="exp-qual-step-count">مرحله ۱ از ۷</span>
            </div>
          </div>
          <button type="button" className="exp-qual-save-exit" onClick={saveAndExit}>
            ذخیره و خروج
          </button>
        </header>

        <main className="exp-qual-content">
          <div className="exp-qual-avatar" aria-hidden>
            {avatarLetter}
          </div>

          <h1 className="exp-qual-heading">تخصص خود را نشان دهید</h1>
          <p className="exp-qual-subtitle">
            به مهمانان نشان دهید چرا میزبان خوبی برای این تجربه هستید.
          </p>

          <div className="exp-qual-rows">
            {QUAL_ITEMS.map(item => {
              const saved = values[item.key].trim();
              const done = saved.length > 0;
              return (
                <button
                  key={item.key}
                  type="button"
                  className="exp-qual-row"
                  onClick={() => setOpenKey(item.key)}
                >
                  <div className="exp-qual-row-main">
                    <span className={`exp-qual-row-icon${done ? ' exp-qual-row-icon--done' : ''}`}>
                      {done ? (
                        <Check size={16} color="#FFFFFF" strokeWidth={3} />
                      ) : (
                        <Plus size={16} color="#222222" strokeWidth={2.4} />
                      )}
                    </span>
                    <span className="exp-qual-row-text">
                      <strong>{item.title}</strong>
                      <span>{done ? saved : item.description}</span>
                    </span>
                  </div>
                  <ChevronLeft
                    size={20}
                    color="#717171"
                    strokeWidth={2}
                    style={{ transform: 'scaleX(-1)', flexShrink: 0 }}
                    aria-hidden
                  />
                </button>
              );
            })}
          </div>

          <p className="exp-qual-tips-wrap">
            <button type="button" className="exp-qual-tips" onClick={e => e.preventDefault()}>
              نکات بیشتر
            </button>
          </p>
        </main>

        <WizardFooterBar onNext={handleNext} nextDisabled={!canProceed} />
      </div>

      {openItem ? (
        <QualModal
          item={openItem}
          placeholder={getModalPlaceholder(openItem.key, selection.categoryId, selection.subId)}
          initialValue={values[openItem.key]}
          onClose={() => setOpenKey(null)}
          onSave={value => handleSave(openItem.key, value)}
        />
      ) : null}

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Vazirmatn:wght@400;500;600;700;800&display=swap');

        .exp-qual-root {
          display: flex;
          min-height: 100vh;
          background: #FFFFFF;
        }

        .exp-qual-sidebar {
          width: 90px;
          flex-shrink: 0;
          min-height: 100vh;
          background: #111111;
          display: flex;
          flex-direction: column;
          align-items: center;
          padding: 24px 0;
          gap: 24px;
          box-sizing: border-box;
        }

        .exp-qual-logo {
          display: flex;
          align-items: center;
          justify-content: center;
        }

        .exp-qual-steps {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 16px;
        }

        .exp-qual-step {
          width: 44px;
          height: 44px;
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
        .exp-qual-step--active {
          background: #2A2A2A;
          color: #FFFFFF;
        }

        .exp-qual-exit {
          margin-top: auto;
          border: none;
          background: transparent;
          cursor: pointer;
          padding: 8px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
        }
        .exp-qual-exit:hover { opacity: 0.85; }

        .exp-qual-main {
          flex: 1;
          min-width: 0;
          display: flex;
          flex-direction: column;
          background: #FFFFFF;
        }

        .exp-qual-topbar {
          padding: 24px 40px;
          display: flex;
          justify-content: space-between;
          align-items: center;
          flex-shrink: 0;
        }

        .exp-qual-topbar-right {
          display: flex;
          align-items: center;
          gap: 12px;
        }

        .exp-qual-back {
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
        .exp-qual-back:hover {
          border-color: #222222;
          background: #F7F7F7;
        }

        .exp-qual-step-meta {
          display: flex;
          align-items: center;
          gap: 8px;
        }
        .exp-qual-step-title {
          font-size: 16px;
          font-weight: 700;
          color: #222222;
        }
        .exp-qual-step-count {
          font-size: 15px;
          color: #717171;
        }

        .exp-qual-save-exit {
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
        .exp-qual-save-exit:hover { background: #EBEBEB; }

        .exp-qual-content {
          width: 100%;
          max-width: 650px;
          margin: 0 auto;
          padding: 40px 40px 140px;
          text-align: center;
          box-sizing: border-box;
        }

        .exp-qual-avatar {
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

        .exp-qual-heading {
          font-size: 32px;
          font-weight: 800;
          color: #222222;
          margin: 24px 0 8px;
          line-height: 1.25;
        }

        .exp-qual-subtitle {
          font-size: 16px;
          color: #717171;
          margin: 0 0 32px;
        }

        .exp-qual-rows {
          display: flex;
          flex-direction: column;
          gap: 16px;
          text-align: right;
        }

        .exp-qual-row {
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
        .exp-qual-row:hover { background: #EFEFEF; }

        .exp-qual-row-main {
          display: flex;
          align-items: center;
          gap: 14px;
          min-width: 0;
          flex: 1;
        }

        .exp-qual-row-icon {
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
        .exp-qual-row-icon--done {
          background: #222222;
          border-color: #222222;
        }

        .exp-qual-row-text {
          display: flex;
          flex-direction: column;
          gap: 4px;
          min-width: 0;
        }
        .exp-qual-row-text strong {
          font-size: 18px;
          font-weight: 700;
          color: #222222;
        }
        .exp-qual-row-text span {
          font-size: 14px;
          color: #717171;
          line-height: 1.45;
          display: -webkit-box;
          -webkit-line-clamp: 2;
          -webkit-box-orient: vertical;
          overflow: hidden;
        }

        .exp-qual-tips-wrap {
          margin: 40px 0 0;
          text-align: right;
        }
        .exp-qual-tips {
          border: none;
          background: none;
          padding: 0;
          color: #222222;
          font-weight: 600;
          text-decoration: underline;
          font-size: 15px;
          cursor: pointer;
          font-family: inherit;
        }

        .exp-qual-overlay {
          position: fixed;
          inset: 0;
          background: rgba(0,0,0,0.4);
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 24px;
          z-index: 1000;
        }

        .exp-qual-modal {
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

        .exp-qual-modal-close {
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
        .exp-qual-modal-close:hover { background: #F7F7F7; }

        .exp-qual-modal-title {
          margin: 0 0 32px;
          font-size: 26px;
          font-weight: 700;
          color: #222222;
          line-height: 1.3;
        }

        .exp-qual-textarea {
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
        .exp-qual-textarea::placeholder {
          color: #B0B0B0;
        }

        .exp-qual-counter {
          margin: 16px 0 0;
          font-size: 14px;
          color: #717171;
          text-align: right;
        }

        .exp-qual-modal-footer {
          margin-top: 24px;
          padding-top: 20px;
          border-top: 1px solid #EBEBEB;
          display: flex;
          justify-content: space-between;
          align-items: center;
        }

        .exp-qual-tips-link {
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

        .exp-qual-save {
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
        .exp-qual-save--active {
          background: #222222;
          color: #FFFFFF;
          cursor: pointer;
        }
        .exp-qual-save--active:hover { background: #333333; }

        @media (max-width: 700px) {
          .exp-qual-sidebar { width: 72px; }
          .exp-qual-topbar,
          .exp-qual-content { padding-left: 20px; padding-right: 20px; }
        }
      `}</style>
    </div>
  );
}
