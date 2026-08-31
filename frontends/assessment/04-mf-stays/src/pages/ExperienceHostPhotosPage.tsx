import { useSaveAndExit, WizardFooterBar, WizardFooterTextButton, WizardUploadAuthNotice } from '../components/becomeHost';
import { useEffect, useMemo, useRef, useState } from 'react';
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
import { getWizardPhotos, uploadHostPhoto, type HostPhoto } from '../becomeHost/uploadMedia';

const MIN_PHOTOS = 5;
const MAX_PHOTOS = 20;

type PhotoItem = {
  id: string;
  url: string;
  file?: File;
  status: 'uploading' | 'done' | 'error';
  errorMessage?: string;
  hostPhoto?: HostPhoto;
};

/** Persist listing photos — key must match readPhotos(session, 'exp') → exp_photos. */
function persistExperiencePhotos(photos: HostPhoto[]) {
  sessionStorage.setItem('exp_photos', JSON.stringify(photos));
  sessionStorage.setItem('exp_photos_count', String(photos.length));
}

function loadInitialPhotos(): PhotoItem[] {
  return getWizardPhotos('experience').map((p, i) => ({
    id: `saved-${i}-${p.url.slice(-12)}`,
    url: p.url,
    status: 'done',
    hostPhoto: p,
  }));
}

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

const CATEGORY_SAMPLE_IMAGES: Record<ExperienceCategoryId, [string, string]> = {
  'city-tour': [
    'linear-gradient(135deg, #DDE8F5 0%, #64B5F6 100%)',
    'linear-gradient(135deg, #E3F2FD 0%, #90CAF9 100%)',
  ],
  'food-cooking': [
    'linear-gradient(135deg, #FFE8CC 0%, #FFB347 100%)',
    'linear-gradient(135deg, #FFF8E1 0%, #FFD54F 100%)',
  ],
  'art-culture': [
    'linear-gradient(135deg, #F8D7DA 0%, #E8A0A8 100%)',
    'linear-gradient(135deg, #FCE4EC 0%, #F48FB1 100%)',
  ],
  'nature-outdoor': [
    'linear-gradient(135deg, #D8ECE4 0%, #81C784 100%)',
    'linear-gradient(135deg, #E8F5E9 0%, #A5D6A7 100%)',
  ],
  workshop: [
    'linear-gradient(135deg, #E8D5B7 0%, #C9A66B 100%)',
    'linear-gradient(135deg, #FFF3E0 0%, #FFCC80 100%)',
  ],
  music: [
    'linear-gradient(135deg, #E5D5F5 0%, #BA68C8 100%)',
    'linear-gradient(135deg, #F3E5F5 0%, #CE93D8 100%)',
  ],
  sports: [
    'linear-gradient(135deg, #DFF5EE 0%, #4DB6AC 100%)',
    'linear-gradient(135deg, #E0F2F1 0%, #80CBC4 100%)',
  ],
  photography: [
    'linear-gradient(135deg, #E5E5E5 0%, #9E9E9E 100%)',
    'linear-gradient(135deg, #EEEEEE 0%, #BDBDBD 100%)',
  ],
  'history-architecture': [
    'linear-gradient(135deg, #FFF1CC 0%, #FFD166 100%)',
    'linear-gradient(135deg, #FFECB3 0%, #FFB74D 100%)',
  ],
  nightlife: [
    'linear-gradient(135deg, #2A2A4A 0%, #6A5ACD 100%)',
    'linear-gradient(135deg, #3D3D6B 0%, #9370DB 100%)',
  ],
};

function getCategoryId(): ExperienceCategoryId {
  try {
    const raw = sessionStorage.getItem('exp_category');
    if (!raw) return 'art-culture';
    const parsed = JSON.parse(raw) as { id?: string };
    const id = parsed.id as ExperienceCategoryId;
    return CATEGORY_SAMPLE_IMAGES[id] ? id : 'art-culture';
  } catch {
    return 'art-culture';
  }
}

function getAvatarLetter(): string {
  try {
    const raw = sessionStorage.getItem('exp_host_name');
    if (raw?.trim()) return raw.trim().charAt(0);
  } catch {
    /* ignore */
  }
  return 'ت';
}

function toPersianDigits(value: string | number): string {
  return String(value).replace(/\d/g, d => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);
}

export function ExperienceHostPhotosPage() {
  const { id } = useParams();
  const saveAndExit = useSaveAndExit({ flow: 'experience', step: 'photos' });
  const navigate = useNavigate();
  const [avatarLetter] = useState(() => getAvatarLetter());
  const categoryId = useMemo(() => getCategoryId(), []);
  const [photos, setPhotos] = useState<PhotoItem[]>(() => loadInitialPhotos());
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const photosRef = useRef(photos);
  photosRef.current = photos;

  const sampleImages = CATEGORY_SAMPLE_IMAGES[categoryId];
  const uploadedCount = photos.filter(p => p.status === 'done').length;
  const isUploading = photos.some(p => p.status === 'uploading');
  const canProceed = uploadedCount >= MIN_PHOTOS && !isUploading;

  useEffect(() => {
    return () => {
      photosRef.current.forEach(p => {
        if (p.url.startsWith('blob:')) URL.revokeObjectURL(p.url);
      });
    };
  }, []);

  async function addFiles(files: FileList | null) {
    if (!files?.length) return;
    const fileList = Array.from(files);
    const hasNonImage = fileList.some(file => !file.type.startsWith('image/'));
    setUploadError(hasNonImage ? 'فقط فایل تصویری مجاز است' : null);
    const remaining = MAX_PHOTOS - photos.filter(p => p.status === 'done').length;
    const toUpload = fileList
      .filter(file => file.type.startsWith('image/'))
      .slice(0, Math.max(0, remaining));
    if (!toUpload.length) return;

    for (const file of toUpload) {
      const itemId = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
      const blobUrl = URL.createObjectURL(file);
      setPhotos(prev => [...prev, { id: itemId, url: blobUrl, file, status: 'uploading' }]);

      try {
        const hostPhoto = await uploadHostPhoto(file);
        URL.revokeObjectURL(blobUrl);
        setPhotos(prev => {
          const next = prev.map(p =>
            p.id === itemId
              ? { ...p, url: hostPhoto.url, status: 'done' as const, hostPhoto, file: undefined }
              : p,
          );
          persistExperiencePhotos(
            next.filter(p => p.status === 'done' && p.hostPhoto).map(p => p.hostPhoto!),
          );
          return next;
        });
      } catch (e) {
        const msg = e instanceof Error ? e.message : 'آپلود تصویر ممکن نشد.';
        setUploadError(msg);
        setPhotos(prev =>
          prev.map(p => (p.id === itemId ? { ...p, status: 'error' as const, errorMessage: msg } : p)),
        );
      }
    }
  }

  function removePhoto(photoId: string) {
    setPhotos(prev => {
      const target = prev.find(p => p.id === photoId);
      if (target?.url.startsWith('blob:')) URL.revokeObjectURL(target.url);
      const next = prev.filter(p => p.id !== photoId);
      persistExperiencePhotos(
        next.filter(p => p.status === 'done' && p.hostPhoto).map(p => p.hostPhoto!),
      );
      return next;
    });
    setUploadError(null);
  }

  function handleNext() {
    if (!canProceed) return;
    navigate(`/experiences/become-a-host/${id}/description`);
  }

  return (
    <div dir="rtl" className="exp-ph-root" style={{ fontFamily: "'Vazirmatn', Tahoma, sans-serif" }}>
      <aside className="exp-ph-sidebar" aria-label="مراحل">
        <a href="/" className="exp-ph-logo" aria-label="صفحه اصلی">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="28" height="28" aria-hidden="true">
            <path
              d="M16 1C9.925 1 5 5.925 5 12c0 3.516 1.613 6.664 4.15 8.78L16 31l6.85-10.22C25.387 18.664 27 15.516 27 12c0-6.075-4.925-11-11-11zm0 15.5a4.5 4.5 0 1 1 0-9 4.5 4.5 0 0 1 0 9z"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="1.8"
            />
          </svg>
        </a>
        <div className="exp-ph-sidebar-avatar" aria-hidden>{avatarLetter}</div>
        <nav className="exp-ph-steps">
          {[
            { icon: User, active: false },
            { icon: MapPin, active: false },
            { icon: ImageIcon, active: true },
            { icon: List, active: false },
            { icon: ClipboardList, active: false },
          ].map((step, index) => {
            const Icon = step.icon;
            return (
              <button
                key={index}
                type="button"
                className={`exp-ph-step${step.active ? ' exp-ph-step--active' : ''}`}
                aria-current={step.active ? 'step' : undefined}
              >
                <Icon size={20} strokeWidth={1.8} />
              </button>
            );
          })}
        </nav>
        <button type="button" className="exp-ph-exit" onClick={() => navigate('/host/become')} aria-label="خروج">
          <LogOut size={24} color="#FFFFFF" strokeWidth={1.8} />
        </button>
      </aside>

      <div className="exp-ph-main">
        <header className="exp-ph-topbar">
          <div className="exp-ph-topbar-right">
            <button
              type="button"
              className="exp-ph-back"
              onClick={() => navigate(`/experiences/become-a-host/${id}/discounts`)}
              aria-label="بازگشت"
            >
              <ChevronLeft size={20} color="#222222" strokeWidth={2} style={{ transform: 'scaleX(-1)' }} />
            </button>
            <div className="exp-ph-step-meta">
              <span className="exp-ph-step-title">عکس‌ها</span>
              <span className="exp-ph-step-count">مرحله ۷ از ۸</span>
            </div>
          </div>
          <button type="button" className="exp-ph-save-exit" onClick={saveAndExit}>ذخیره و خروج</button>
        </header>

        <main className="exp-ph-content">
          <WizardUploadAuthNotice />
          <h1 className="exp-ph-heading">
            عکس‌هایی که تجربه‌ی شما را
            <br />
            نشان می‌دهد اضافه کنید
          </h1>
          <p className="exp-ph-subtitle">حداقل ۵ عکس اضافه کنید.</p>

          {uploadError && (
            <p role="alert" className="exp-ph-error">{uploadError}</p>
          )}

          {isUploading && (
            <p className="exp-ph-uploading">در حال آپلود عکس‌ها…</p>
          )}

          {photos.length === 0 ? (
            <div className="exp-ph-empty">
              <div className="exp-ph-stack">
                <div
                  className="exp-ph-stack-card exp-ph-stack-card--left"
                  style={{ background: sampleImages[0] }}
                  aria-hidden
                />
                <div
                  className="exp-ph-stack-card exp-ph-stack-card--right"
                  style={{ background: sampleImages[1] }}
                  aria-hidden
                />
              </div>
              <button
                type="button"
                className="exp-ph-add-btn"
                onClick={() => fileInputRef.current?.click()}
              >
                افزودن
              </button>
            </div>
          ) : (
            <>
              <div className="exp-ph-grid">
                {photos.map(photo => (
                  <div key={photo.id} className="exp-ph-thumb-wrap">
                    <img src={photo.url} alt="" className="exp-ph-thumb" />
                    {photo.status === 'uploading' && (
                      <div className="exp-ph-thumb-overlay" aria-live="polite">در حال آپلود…</div>
                    )}
                    {photo.status === 'error' && (
                      <div className="exp-ph-thumb-overlay exp-ph-thumb-overlay--error" role="alert">
                        {photo.errorMessage ?? 'خطا'}
                      </div>
                    )}
                    <button
                      type="button"
                      className="exp-ph-delete"
                      onClick={() => removePhoto(photo.id)}
                      aria-label="حذف عکس"
                      disabled={photo.status === 'uploading'}
                    >
                      ×
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  className="exp-ph-add-tile"
                  onClick={() => fileInputRef.current?.click()}
                  aria-label="افزودن عکس"
                >
                  +
                </button>
              </div>
              <p className="exp-ph-count">
                {toPersianDigits(uploadedCount)} / {toPersianDigits(5)} عکس
              </p>
            </>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            multiple
            hidden
            onChange={e => {
              addFiles(e.target.files);
              e.target.value = '';
            }}
          />
        </main>

        <WizardFooterBar
          left={<WizardFooterTextButton />}
          onNext={handleNext}
          nextDisabled={!canProceed}
        />
      </div>

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Vazirmatn:wght@400;500;600;700;800&display=swap');
        .exp-ph-root { display: flex; min-height: 100vh; background: #FFFFFF; }
        .exp-ph-sidebar {
          width: 90px; flex-shrink: 0; min-height: 100vh; background: #111111;
          display: flex; flex-direction: column; align-items: center; padding: 24px 0; gap: 24px;
        }
        .exp-ph-logo { display: flex; align-items: center; justify-content: center; }
        .exp-ph-sidebar-avatar {
          width: 40px; height: 40px; border-radius: 9999px; background: #DCF5E3; color: #00A86B;
          font-size: 18px; font-weight: 700; display: inline-flex; align-items: center; justify-content: center;
        }
        .exp-ph-steps { display: flex; flex-direction: column; align-items: center; gap: 16px; }
        .exp-ph-step {
          width: 48px; height: 48px; border-radius: 9999px; border: none; background: transparent;
          color: #717171; display: inline-flex; align-items: center; justify-content: center; padding: 0;
        }
        .exp-ph-step--active { background: #2A2A2A; color: #FFFFFF; }
        .exp-ph-exit { margin-top: auto; border: none; background: transparent; cursor: pointer; padding: 8px; }
        .exp-ph-main { flex: 1; min-width: 0; display: flex; flex-direction: column; }
        .exp-ph-topbar {
          padding: 24px 40px; display: flex; justify-content: space-between; align-items: center; flex-shrink: 0;
        }
        .exp-ph-topbar-right { display: flex; align-items: center; gap: 12px; }
        .exp-ph-back {
          width: 40px; height: 40px; border-radius: 9999px; border: 1px solid #DDDDDD; background: #FFFFFF;
          display: inline-flex; align-items: center; justify-content: center; cursor: pointer; padding: 0;
        }
        .exp-ph-back:hover { border-color: #222222; background: #F7F7F7; }
        .exp-ph-step-meta { display: flex; align-items: center; gap: 8px; }
        .exp-ph-step-title { font-size: 16px; font-weight: 700; color: #222222; }
        .exp-ph-step-count { font-size: 15px; color: #717171; }
        .exp-ph-save-exit {
          background: #F7F7F7; border: none; border-radius: 9999px; padding: 10px 20px;
          font-weight: 600; color: #222222; font-size: 14px; cursor: pointer; font-family: inherit;
        }
        .exp-ph-save-exit:hover { background: #EBEBEB; }
        .exp-ph-content {
          width: 100%; max-width: 700px; margin: 0 auto; padding: 60px 40px 140px;
          text-align: center; box-sizing: border-box;
        }
        .exp-ph-heading {
          font-size: 32px; font-weight: 800; color: #222222; margin: 0 0 12px; line-height: 1.3;
        }
        .exp-ph-subtitle { font-size: 16px; color: #717171; margin: 0 0 40px; }
        .exp-ph-error { font-size: 14px; color: #C13515; margin: -24px 0 16px; line-height: 1.5; }
        .exp-ph-uploading { font-size: 14px; color: #717171; margin: -24px 0 16px; }
        .exp-ph-empty { position: relative; padding-bottom: 24px; }
        .exp-ph-stack {
          position: relative; height: 260px; max-width: 420px; margin: 0 auto;
        }
        .exp-ph-stack-card {
          position: absolute; width: 220px; height: 280px; border-radius: 16px;
          box-shadow: 0 12px 32px rgba(0,0,0,0.12);
        }
        .exp-ph-stack-card--left {
          left: 50%; top: 0; transform: translateX(calc(-50% - 40px)) rotate(-6deg); z-index: 1;
        }
        .exp-ph-stack-card--right {
          left: 50%; top: 12px; transform: translateX(calc(-50% + 40px)) rotate(4deg); z-index: 2;
        }
        .exp-ph-add-btn {
          position: relative; z-index: 3; margin-top: -28px;
          border: none; border-radius: 10px; padding: 12px 28px; background: #222222; color: #FFFFFF;
          font-size: 16px; font-weight: 600; cursor: pointer; font-family: inherit;
          box-shadow: 0 4px 16px rgba(0,0,0,0.18);
        }
        .exp-ph-add-btn:hover { background: #333333; }
        .exp-ph-grid {
          display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; text-align: initial;
        }
        .exp-ph-thumb-wrap { position: relative; aspect-ratio: 1; border-radius: 12px; overflow: hidden; }
        .exp-ph-thumb { width: 100%; height: 100%; object-fit: cover; display: block; }
        .exp-ph-thumb-overlay {
          position: absolute; inset: 0; display: flex; align-items: center; justify-content: center;
          background: rgba(0,0,0,0.45); color: #FFFFFF; font-size: 13px; font-weight: 600;
          text-align: center; padding: 8px;
        }
        .exp-ph-thumb-overlay--error { background: rgba(193,53,21,0.85); }
        .exp-ph-delete {
          position: absolute; top: 8px; left: 8px; width: 28px; height: 28px; border-radius: 9999px;
          border: none; background: rgba(255,255,255,0.92); color: #222222; cursor: pointer; font-size: 18px;
        }
        .exp-ph-delete:disabled { cursor: not-allowed; opacity: 0.5; }
        .exp-ph-add-tile {
          aspect-ratio: 1; border-radius: 12px; border: 1px dashed #DDDDDD; background: #F7F7F7;
          font-size: 32px; color: #717171; cursor: pointer; font-family: inherit;
        }
        .exp-ph-count { margin-top: 16px; font-size: 14px; color: #717171; }
        @media (max-width: 700px) {
          .exp-ph-content { padding-left: 20px; padding-right: 20px; }
          .exp-ph-grid { grid-template-columns: repeat(2, 1fr); }
        }
      `}</style>
    </div>
  );
}
