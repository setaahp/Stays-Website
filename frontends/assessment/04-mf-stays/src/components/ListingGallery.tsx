import { useEffect, useCallback, useMemo, useState } from 'react';
import { useI18n } from '../i18n/LocaleContext';
import { ensureGalleryPhotos, GALLERY_FILLER_PHOTOS } from '../utils/ensureGalleryPhotos';

type Props = {
  listingId: number;
  title: string;
  photos: string[];
};

const AREA = ['a', 'b', 'c', 'd', 'e'] as const;

export function ListingGallery({ title, photos }: Props) {
  const { m } = useI18n();
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState(0);
  const [fullscreen, setFullscreen] = useState(false);
  /** URLs that failed to load — drop them so the mosaic never shows empty tiles */
  const [broken, setBroken] = useState<Set<string>>(() => new Set());

  const displayPhotos = useMemo(
    () => ensureGalleryPhotos(photos, broken),
    [photos, broken],
  );

  const count = displayPhotos.length;
  const mosaic = displayPhotos.slice(0, 5);
  const n = mosaic.length;

  const markBroken = useCallback((src: string) => {
    setBroken((prev) => {
      if (prev.has(src)) return prev;
      const next = new Set(prev);
      next.add(src);
      return next;
    });
  }, []);

  const openAt = (i: number) => {
    setIndex(Math.max(0, Math.min(i, count - 1)));
    setOpen(true);
  };

  const close = () => {
    setOpen(false);
    setFullscreen(false);
    if (document.fullscreenElement) {
      void document.exitFullscreen();
    }
  };

  const prev = useCallback(() => {
    setIndex((i) => (i - 1 + count) % count);
  }, [count]);

  const next = useCallback(() => {
    setIndex((i) => (i + 1) % count);
  }, [count]);

  const toggleFullscreen = async () => {
    const el = document.getElementById('sabat-lightbox');
    if (!el) return;
    if (!document.fullscreenElement) {
      await el.requestFullscreen().catch(() => undefined);
      setFullscreen(true);
    } else {
      await document.exitFullscreen().catch(() => undefined);
      setFullscreen(false);
    }
  };

  useEffect(() => {
    setBroken(new Set());
  }, [photos]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
      if (e.key === 'ArrowLeft') next();
      if (e.key === 'ArrowRight') prev();
    };
    const onFs = () => setFullscreen(Boolean(document.fullscreenElement));
    window.addEventListener('keydown', onKey);
    document.addEventListener('fullscreenchange', onFs);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('fullscreenchange', onFs);
      document.body.style.overflow = '';
    };
  }, [open, next, prev]);

  useEffect(() => {
    if (index >= count) setIndex(0);
  }, [count, index]);

  if (n === 0) return null;

  return (
    <>
      <div className={`detail-gallery detail-gallery--mosaic detail-gallery--n${n}`}>
        {mosaic.map((src, i) => {
          const area = AREA[i]!;
          return (
            <button
              key={`${src}-${i}`}
              type="button"
              className={`detail-gallery__tile detail-gallery__tile--${area}${i === 0 ? ' detail-gallery__tile--main' : ''}`}
              onClick={() => openAt(i)}
              aria-label={m.detail.openPhotoTour}
            >
              <img
                className={i === 0 ? 'detail-gallery__main' : undefined}
                src={src}
                alt={i === 0 ? title : ''}
                loading={i === 0 ? 'eager' : 'lazy'}
                onError={() => markBroken(src)}
              />
            </button>
          );
        })}

        {count > 1 && (
          <button
            type="button"
            className="detail-gallery__show-all"
            onClick={() => openAt(0)}
          >
            {m.detail.showAllPhotos}
          </button>
        )}
      </div>

      {open && (
        <div
          id="sabat-lightbox"
          className={`sabat-lightbox${fullscreen ? ' is-fullscreen' : ''}`}
          role="dialog"
          aria-modal="true"
          aria-label={m.detail.photoTour}
        >
          <div className="sabat-lightbox__top">
            <span className="sabat-lightbox__count">
              {(index + 1).toLocaleString('fa-IR')} / {count.toLocaleString('fa-IR')}
            </span>
            <div className="sabat-lightbox__actions">
              <button type="button" className="btn btn-ghost sabat-lightbox__btn" onClick={() => void toggleFullscreen()}>
                {fullscreen ? 'خروج از تمام‌صفحه' : 'تمام‌صفحه'}
              </button>
              <button type="button" className="btn btn-ghost sabat-lightbox__btn" onClick={close}>
                بستن
              </button>
            </div>
          </div>

          <div className="sabat-lightbox__stage">
            <button type="button" className="sabat-lightbox__nav sabat-lightbox__nav--prev" onClick={prev} aria-label="قبلی">
              ›
            </button>
            <img
              src={displayPhotos[index] ?? GALLERY_FILLER_PHOTOS[0]}
              alt={`${title} — ${(index + 1).toLocaleString('fa-IR')}`}
              onError={() => {
                const src = displayPhotos[index];
                if (src) markBroken(src);
              }}
            />
            <button type="button" className="sabat-lightbox__nav sabat-lightbox__nav--next" onClick={next} aria-label="بعدی">
              ‹
            </button>
          </div>

          <div className="sabat-lightbox__thumbs" role="list">
            {displayPhotos.map((p, i) => (
              <button
                key={`${p}-thumb-${i}`}
                type="button"
                className={`sabat-lightbox__thumb${i === index ? ' is-active' : ''}`}
                onClick={() => setIndex(i)}
                aria-label={`تصویر ${(i + 1).toLocaleString('fa-IR')}`}
                aria-current={i === index}
              >
                <img src={p} alt="" onError={() => markBroken(p)} />
              </button>
            ))}
          </div>
        </div>
      )}
    </>
  );
}
