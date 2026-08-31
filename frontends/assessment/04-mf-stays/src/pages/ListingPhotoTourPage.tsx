import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { staysApi } from '../api/client';
import { useI18n } from '../i18n/LocaleContext';
import { buildPhotoTourSections } from '../utils/photoTour';
import { ListingPhoto } from '../components/ListingPhoto';

const FALLBACK = 'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?w=1200&q=80';

export function ListingPhotoTourPage() {
  const { m } = useI18n();
  const { id } = useParams();
  const nav = useNavigate();
  const location = useLocation();
  const startIndex = (location.state as { startIndex?: number } | null)?.startIndex ?? 0;
  const [title, setTitle] = useState('');
  const [city, setCity] = useState('');
  const [photos, setPhotos] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const scrolled = useRef(false);

  const sections = buildPhotoTourSections(photos);

  useEffect(() => {
    if (!id) return;
    staysApi
      .getListing(Number(id))
      .then((r) => {
        setTitle(r.data.title);
        setCity(r.data.city);
        setPhotos(r.data.photos?.length ? r.data.photos : [FALLBACK]);
      })
      .catch(() => setPhotos([FALLBACK]))
      .finally(() => setLoading(false));
  }, [id]);

  useEffect(() => {
    if (loading || scrolled.current) return;
    const el = document.getElementById(`photo-${startIndex}`);
    if (el) {
      el.scrollIntoView({ block: 'center', behavior: 'smooth' });
      scrolled.current = true;
    }
  }, [loading, photos.length, startIndex]);

  useEffect(() => {
    document.body.classList.add('photo-tour-open');
    return () => document.body.classList.remove('photo-tour-open');
  }, []);

  let photoCounter = 0;

  if (loading) {
    return (
      <div className="photo-tour">
        <header className="photo-tour__header">
          <button type="button" className="photo-tour__close" onClick={() => nav(-1)} aria-label={m.detail.back}>
            ×
          </button>
          <p className="muted">{m.detail.loading}</p>
        </header>
      </div>
    );
  }

  return (
    <div className="photo-tour" role="dialog" aria-label={m.detail.photoTour}>
      <header className="photo-tour__header">
        <button type="button" className="photo-tour__close" onClick={() => nav(-1)} aria-label={m.detail.back}>
          ×
        </button>
        <div className="photo-tour__header-text">
          <h1 className="photo-tour__title">{title}</h1>
          {city && <p className="photo-tour__subtitle muted">{city}</p>}
        </div>
        <span className="photo-tour__count muted">
          {photos.length} {photos.length === 1 ? 'photo' : 'photos'}
        </span>
      </header>

      <div className="photo-tour__body">
        {sections.map((section) => (
          <section key={section.label} className="photo-tour__section">
            <h2 className="photo-tour__section-title">{section.label}</h2>
            <div className="photo-tour__grid">
              {section.photos.map((photo) => {
                const i = photoCounter++;
                return (
                  <figure
                    key={`${photo.url}-${i}`}
                    id={`photo-${i}`}
                    className={`photo-tour__cell${photo.wide ? ' photo-tour__cell--wide' : ''}`}
                  >
                    <ListingPhoto
                      src={photo.url}
                      alt={`${section.label} — ${title}`}
                      loading={i < 3 ? 'eager' : 'lazy'}
                    />
                  </figure>
                );
              })}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
