import { useEffect, useCallback, useState } from 'react';
import { fa } from '../i18n/fa';

type Props = {
  listingId: number;
  title: string;
  photos: string[];
};

export function ListingGallery({ title, photos }: Props) {
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState(0);
  const [fullscreen, setFullscreen] = useState(false);

  const count = photos.length;
  const side = photos.slice(1, 3).length ? photos.slice(1, 3) : [photos[0]!];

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

  return (
    <>
      <div className="detail-gallery detail-gallery--hero">
        <button
          type="button"
          className="detail-gallery__tile detail-gallery__tile--main"
          onClick={() => openAt(0)}
          aria-label={fa.detail.openPhotoTour}
        >
          <img className="detail-gallery__main" src={photos[0]} alt={title} />
        </button>
        <div className="detail-gallery__side">
          {side.map((p, i) => (
            <button
              key={`${p}-${i}`}
              type="button"
              className="detail-gallery__tile"
              onClick={() => openAt(i + 1)}
              aria-label={fa.detail.openPhotoTour}
            >
              <img src={p} alt="" />
            </button>
          ))}
        </div>
        {count > 1 && (
          <button
            type="button"
            className="detail-gallery__show-all btn btn-secondary btn-sm"
            onClick={() => openAt(0)}
          >
            {fa.detail.showAllPhotos}
          </button>
        )}
      </div>

      {open && (
        <div
          id="sabat-lightbox"
          className={`sabat-lightbox${fullscreen ? ' is-fullscreen' : ''}`}
          role="dialog"
          aria-modal="true"
          aria-label={fa.detail.photoTour}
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
            <img src={photos[index]} alt={`${title} — ${(index + 1).toLocaleString('fa-IR')}`} />
            <button type="button" className="sabat-lightbox__nav sabat-lightbox__nav--next" onClick={next} aria-label="بعدی">
              ‹
            </button>
          </div>

          <div className="sabat-lightbox__thumbs" role="list">
            {photos.map((p, i) => (
              <button
                key={`${p}-thumb-${i}`}
                type="button"
                className={`sabat-lightbox__thumb${i === index ? ' is-active' : ''}`}
                onClick={() => setIndex(i)}
                aria-label={`تصویر ${(i + 1).toLocaleString('fa-IR')}`}
                aria-current={i === index}
              >
                <img src={p} alt="" />
              </button>
            ))}
          </div>
        </div>
      )}
    </>
  );
}
