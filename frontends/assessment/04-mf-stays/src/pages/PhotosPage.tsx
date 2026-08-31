import { useSaveAndExit } from '../components/becomeHost';
import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { getWizardPhotos, uploadHostPhoto, type HostPhoto } from '../becomeHost/uploadMedia';

const MIN_PHOTOS = 5;
const MAX_PHOTOS = 10;

type PhotoItem = {
  id: string;
  url: string;
  file?: File;
  status: 'uploading' | 'done' | 'error';
  errorMessage?: string;
  hostPhoto?: HostPhoto;
};
type PendingItem = { id: string; url: string; file: File };

function persistStayPhotos(photos: HostPhoto[]) {
  sessionStorage.setItem('bh_photos', JSON.stringify(photos));
  sessionStorage.setItem('bh_photos_count', String(photos.length));
}

function loadInitialPhotos(): PhotoItem[] {
  return getWizardPhotos('stay').map((p, i) => ({
    id: `saved-${i}-${p.url.slice(-12)}`,
    url: p.url,
    status: 'done',
    hostPhoto: p,
  }));
}

function getPropertyTypeLabel(): string | null {
  const raw = sessionStorage.getItem('bh_property_type');
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as { label?: string };
    if (parsed?.label) return parsed.label;
  } catch {
    /* plain string label */
  }
  return raw.trim() || null;
}

/* ── Upload photos modal ── */
function UploadPhotosModal({
  onClose,
  onConfirm,
}: {
  onClose: () => void;
  onConfirm: (files: File[]) => void;
}) {
  const overlayRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const pendingRef = useRef<PendingItem[]>([]);
  const [pending, setPending] = useState<PendingItem[]>([]);
  const [pickError, setPickError] = useState<string | null>(null);

  pendingRef.current = pending;

  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onClose]);

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
      pendingRef.current.forEach(p => URL.revokeObjectURL(p.url));
    };
  }, []);

  function addFiles(files: FileList | null) {
    if (!files?.length) return;
    const next: PendingItem[] = [];
    let sawNonImage = false;
    Array.from(files).forEach(file => {
      if (!file.type.startsWith('image/')) {
        sawNonImage = true;
        return;
      }
      next.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
        url: URL.createObjectURL(file),
        file,
      });
    });
    if (sawNonImage) setPickError('فقط فایل تصویری مجاز است');
    else setPickError(null);
    if (next.length) setPending(prev => [...prev, ...next]);
  }

  function removePending(id: string) {
    setPending(prev => {
      const target = prev.find(p => p.id === id);
      if (target) URL.revokeObjectURL(target.url);
      return prev.filter(p => p.id !== id);
    });
  }

  function handleConfirm() {
    if (!pending.length) return;
    onConfirm(pending.map(p => p.file));
    pending.forEach(p => URL.revokeObjectURL(p.url));
    setPending([]);
    onClose();
  }

  const countLabel = pending.length === 0
    ? 'هیچ موردی انتخاب نشده'
    : `${pending.length} مورد انتخاب شده`;

  return (
    <div
      ref={overlayRef}
      onClick={e => { if (e.target === overlayRef.current) onClose(); }}
      style={{
        position: 'fixed', inset: 0, zIndex: 1000,
        backgroundColor: 'rgba(0,0,0,0.4)',
        display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24,
      }}
    >
      <div
        dir="rtl"
        role="dialog"
        aria-modal="true"
        aria-labelledby="upload-photos-title"
        style={{
          backgroundColor: '#FFF',
          borderRadius: 24,
          maxWidth: 700,
          width: '100%',
          maxHeight: '85vh',
          display: 'flex',
          flexDirection: 'column',
          boxShadow: '0 24px 64px rgba(0,0,0,0.18), 0 4px 16px rgba(0,0,0,0.10)',
          fontFamily: "'Vazirmatn', Tahoma, sans-serif",
          overflow: 'hidden',
        }}
      >
        {/* Header */}
        <div style={{
          padding: '24px 32px',
          borderBottom: '1px solid #EBEBEB',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexShrink: 0,
        }}>
          {/* Close — left in RTL */}
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن"
            style={{
              background: 'none', border: 'none', cursor: 'pointer', padding: 6,
              borderRadius: 8, color: '#717171', display: 'flex', alignItems: 'center',
              transition: 'color .15s', flexShrink: 0,
            }}
            onMouseEnter={e => { e.currentTarget.style.color = '#222'; }}
            onMouseLeave={e => { e.currentTarget.style.color = '#717171'; }}
          >
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" width="20" height="20">
              <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>

          {/* Center title + subtitle */}
          <div style={{ textAlign: 'center', flex: 1, padding: '0 16px' }}>
            <h2 id="upload-photos-title" style={{ fontSize: 18, fontWeight: 700, color: '#222', margin: 0 }}>
              آپلود عکس
            </h2>
            <p style={{ fontSize: 13, color: '#717171', margin: '4px 0 0' }}>{countLabel}</p>
          </div>

          {/* + add — right in RTL */}
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            aria-label="افزودن عکس"
            style={{
              background: 'none', border: 'none', cursor: 'pointer', padding: 6,
              borderRadius: 8, color: '#222', display: 'flex', alignItems: 'center',
              transition: 'background-color .15s', flexShrink: 0,
            }}
            onMouseEnter={e => { e.currentTarget.style.backgroundColor = '#F7F7F7'; }}
            onMouseLeave={e => { e.currentTarget.style.backgroundColor = 'transparent'; }}
          >
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" width="22" height="22">
              <line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" />
            </svg>
          </button>
        </div>

        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          multiple
          style={{ display: 'none' }}
          onChange={e => {
            addFiles(e.target.files);
            e.target.value = '';
          }}
        />

        {/* Body */}
        <div style={{ flex: 1, overflowY: 'auto', padding: 32 }}>
          {pickError && (
            <p role="alert" style={{ fontSize: 14, color: '#C13515', margin: '0 0 16px', lineHeight: 1.5 }}>
              {pickError}
            </p>
          )}
          {pending.length === 0 ? (
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              style={{
                width: '100%',
                minHeight: 280,
                border: '2px dashed #DDD',
                borderRadius: 16,
                backgroundColor: '#FAFAFA',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 12,
                cursor: 'pointer',
                fontFamily: 'inherit',
                transition: 'background-color .15s, border-color .15s',
              }}
              onMouseEnter={e => { e.currentTarget.style.backgroundColor = '#F7F7F7'; e.currentTarget.style.borderColor = '#717171'; }}
              onMouseLeave={e => { e.currentTarget.style.backgroundColor = '#FAFAFA'; e.currentTarget.style.borderColor = '#DDD'; }}
            >
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#717171" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" width="40" height="40">
                <rect x="3" y="3" width="18" height="18" rx="2" />
                <circle cx="8.5" cy="8.5" r="1.5" />
                <path d="M21 15l-5-5L5 21" />
              </svg>
              <span style={{ fontSize: 16, fontWeight: 600, color: '#222' }}>انتخاب عکس از دستگاه</span>
              <span style={{ fontSize: 14, color: '#717171' }}>یا روی + در بالا کلیک کنید</span>
            </button>
          ) : (
            <div className="ph-modal-grid">
              {pending.map(item => (
                <div key={item.id} className="ph-thumb-wrap">
                  <img src={item.url} alt="" className="ph-thumb" />
                  <button
                    type="button"
                    className="ph-delete ph-delete-visible"
                    onClick={() => removePending(item.id)}
                    aria-label="حذف"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" width="14" height="14">
                      <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
                    </svg>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <div style={{
          padding: '20px 32px',
          borderTop: '1px solid #EBEBEB',
          display: 'flex',
          justifyContent: 'flex-end',
          flexShrink: 0,
        }}>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={pending.length === 0}
            style={{
              backgroundColor: pending.length ? '#222' : '#EBEBEB',
              color: pending.length ? '#FFF' : '#B0B0B0',
              border: 'none',
              borderRadius: 12,
              padding: '14px 28px',
              fontSize: 16,
              fontWeight: 600,
              cursor: pending.length ? 'pointer' : 'not-allowed',
              fontFamily: 'inherit',
              transition: 'background-color .15s',
            }}
            onMouseEnter={e => { if (pending.length) e.currentTarget.style.backgroundColor = '#333'; }}
            onMouseLeave={e => { if (pending.length) e.currentTarget.style.backgroundColor = '#222'; }}
          >
            انجام شد
          </button>
        </div>
      </div>
    </div>
  );
}

export function PhotosPage() {
  const { id } = useParams();
  const saveAndExit = useSaveAndExit({ flow: 'stay', step: 'photos' });
  const navigate = useNavigate();
  const photosRef = useRef<PhotoItem[]>([]);
  const [photos, setPhotos] = useState<PhotoItem[]>(() => loadInitialPhotos());
  const [modalOpen, setModalOpen] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [propertyLabel] = useState(() => getPropertyTypeLabel());

  photosRef.current = photos;

  const title = propertyLabel
    ? `چند عکس از ${propertyLabel} اضافه کنید`
    : 'چند عکس از اقامتگاه خود اضافه کنید';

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

  async function addFilesFromList(files: File[]) {
    if (!files.length) return;
    setUploadError(null);
    const remaining = MAX_PHOTOS - photos.filter(p => p.status === 'done').length;
    const toUpload = files.filter(f => f.type.startsWith('image/')).slice(0, Math.max(0, remaining));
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
          persistStayPhotos(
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
      persistStayPhotos(
        next.filter(p => p.status === 'done' && p.hostPhoto).map(p => p.hostPhoto!),
      );
      return next;
    });
    setUploadError(null);
  }

  function openUploadModal() {
    setModalOpen(true);
  }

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
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '24px 40px', flexShrink: 0 }}>
        <a href="/" aria-label="صفحه اصلی">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="32" height="32" aria-hidden="true">
            <path d="M16 1C9.925 1 5 5.925 5 12c0 3.516 1.613 6.664 4.15 8.78L16 31l6.85-10.22C25.387 18.664 27 15.516 27 12c0-6.075-4.925-11-11-11zm0 15.5a4.5 4.5 0 1 1 0-9 4.5 4.5 0 0 1 0 9z" fill="#FF385C" />
          </svg>
        </a>
        <div style={{ display: 'flex', gap: 12 }}>
          <button type="button" className="ph-pill-btn">سوالی دارید؟</button>
          <button type="button" className="ph-pill-btn" onClick={saveAndExit}>ذخیره و خروج</button>
        </div>
      </header>

      <main style={{ flex: 1, padding: '40px 40px 140px', maxWidth: 800, margin: '0 auto', width: '100%', boxSizing: 'border-box' }}>
        <h1 style={{ fontSize: 'clamp(24px, 3vw, 32px)', fontWeight: 700, color: '#222', margin: '0 0 12px', lineHeight: 1.25 }}>
          {title}
        </h1>
        <p style={{ fontSize: 16, color: '#717171', margin: '0 0 32px', lineHeight: 1.6 }}>
          برای شروع به ۵ عکس نیاز دارید. می‌توانید بعداً عکس بیشتری اضافه کنید یا تغییراتی ایجاد کنید.
        </p>

        {uploadError && (
          <p role="alert" style={{ fontSize: 14, color: '#C13515', margin: '0 0 16px', lineHeight: 1.5 }}>
            {uploadError}
          </p>
        )}

        {isUploading && (
          <p style={{ fontSize: 14, color: '#717171', margin: '0 0 16px' }}>
            در حال آپلود عکس‌ها…
          </p>
        )}

        {photos.length === 0 ? (
          <div
            style={{
              border: '2px dashed #DDD',
              borderRadius: 16,
              backgroundColor: '#FAFAFA',
              minHeight: 500,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <button
              type="button"
              onClick={openUploadModal}
              style={{
                borderRadius: 9999,
                backgroundColor: '#FFF',
                border: '1px solid #222',
                padding: '14px 28px',
                fontWeight: 600,
                color: '#222',
                fontSize: 16,
                cursor: 'pointer',
                fontFamily: 'inherit',
                boxShadow: '0 2px 8px rgba(0,0,0,0.08)',
                transition: 'background-color .15s',
              }}
              onMouseEnter={e => { e.currentTarget.style.backgroundColor = '#F7F7F7'; }}
              onMouseLeave={e => { e.currentTarget.style.backgroundColor = '#FFF'; }}
            >
              افزودن عکس
            </button>
          </div>
        ) : (
          <div className="ph-grid">
            {photos.map(photo => (
              <div key={photo.id} className="ph-thumb-wrap">
                <img src={photo.url} alt="" className="ph-thumb" />
                {photo.status === 'uploading' && (
                  <div className="ph-thumb-overlay" aria-live="polite">در حال آپلود…</div>
                )}
                {photo.status === 'error' && (
                  <div className="ph-thumb-overlay ph-thumb-overlay--error" role="alert">
                    {photo.errorMessage ?? 'خطا'}
                  </div>
                )}
                <button
                  type="button"
                  className="ph-delete"
                  onClick={() => removePhoto(photo.id)}
                  aria-label="حذف عکس"
                  disabled={photo.status === 'uploading'}
                >
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" width="14" height="14">
                    <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
                  </svg>
                </button>
              </div>
            ))}
            <button type="button" className="ph-add-tile" onClick={openUploadModal} aria-label="افزودن عکس بیشتر">
              <span style={{ fontSize: 28, lineHeight: 1, color: '#717171' }}>+</span>
              <span style={{ fontSize: 14, fontWeight: 600, color: '#222' }}>افزودن عکس</span>
            </button>
          </div>
        )}

        {uploadedCount > 0 && (
          <p style={{ fontSize: 14, color: '#717171', marginTop: 16, textAlign: 'center' }}>
            {uploadedCount} / ۵ عکس
          </p>
        )}
      </main>

      <footer style={{ position: 'fixed', bottom: 0, left: 0, right: 0, backgroundColor: '#FFF' }}>
        <div style={{ display: 'flex', gap: 3, height: 4 }}>
          <div style={{ flex: 1, backgroundColor: '#222' }} />
          <div style={{ flex: 1, backgroundColor: '#222' }} />
          <div style={{ flex: 1, backgroundColor: '#DDD' }} />
        </div>
        <div style={{ padding: '20px 40px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <button
            type="button"
            onClick={() => navigate(`/become-a-host/${id}/amenities`)}
            style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 15, fontWeight: 600, color: '#222', textDecoration: 'underline', fontFamily: 'inherit', padding: 0 }}
          >
            بازگشت
          </button>
          <button
            type="button"
            disabled={!canProceed}
            onClick={() => {
              if (!canProceed) return;
              navigate(`/become-a-host/${id}/title`);
            }}
            style={{
              backgroundColor: canProceed ? '#222' : '#EBEBEB',
              color: canProceed ? '#FFF' : '#B0B0B0',
              border: 'none',
              borderRadius: 12,
              padding: '14px 32px',
              fontSize: 16,
              fontWeight: 600,
              cursor: canProceed ? 'pointer' : 'not-allowed',
              fontFamily: 'inherit',
              transition: 'background-color .15s',
            }}
            onMouseEnter={e => { if (canProceed) e.currentTarget.style.backgroundColor = '#333'; }}
            onMouseLeave={e => { if (canProceed) e.currentTarget.style.backgroundColor = '#222'; }}
          >
            بعدی
          </button>
        </div>
      </footer>

      {modalOpen && (
        <UploadPhotosModal
          onClose={() => setModalOpen(false)}
          onConfirm={addFilesFromList}
        />
      )}

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Vazirmatn:wght@400;500;600;700;800&display=swap');
        .ph-pill-btn { border: 1px solid #222; border-radius: 9999px; padding: 10px 20px; background: transparent; color: #222; font-size: 14px; font-weight: 600; cursor: pointer; font-family: inherit; transition: background-color .15s; }
        .ph-pill-btn:hover { background-color: #F7F7F7; }

        .ph-grid, .ph-modal-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; }
        @media (max-width: 640px) { .ph-grid, .ph-modal-grid { grid-template-columns: repeat(2, 1fr); } }

        .ph-thumb-wrap {
          position: relative;
          aspect-ratio: 1;
          border-radius: 12px;
          overflow: hidden;
          background: #FAFAFA;
        }
        .ph-thumb {
          width: 100%;
          height: 100%;
          object-fit: cover;
          display: block;
        }
        .ph-delete {
          position: absolute;
          top: 8px;
          right: 8px;
          width: 28px;
          height: 28px;
          border-radius: 50%;
          border: none;
          background: rgba(255,255,255,0.95);
          color: #222;
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          opacity: 0;
          transition: opacity .15s;
          box-shadow: 0 1px 4px rgba(0,0,0,0.15);
        }
        .ph-thumb-wrap:hover .ph-delete { opacity: 1; }
        .ph-delete-visible { opacity: 1; }
        .ph-delete:disabled { cursor: not-allowed; opacity: 0.5; }

        .ph-thumb-overlay {
          position: absolute;
          inset: 0;
          display: flex;
          align-items: center;
          justify-content: center;
          background: rgba(0,0,0,0.45);
          color: #FFF;
          font-size: 13px;
          font-weight: 600;
          text-align: center;
          padding: 8px;
        }
        .ph-thumb-overlay--error { background: rgba(193,53,21,0.85); }

        .ph-add-tile {
          aspect-ratio: 1;
          border: 2px dashed #DDD;
          border-radius: 12px;
          background: #FAFAFA;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 8px;
          cursor: pointer;
          font-family: inherit;
          transition: background-color .15s, border-color .15s;
        }
        .ph-add-tile:hover { background: #F7F7F7; border-color: #717171; }
      `}</style>
    </div>
  );
}
