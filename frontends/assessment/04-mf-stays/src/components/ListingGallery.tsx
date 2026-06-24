import { useNavigate } from 'react-router-dom';
import { en } from '../i18n/en';

type Props = {
  listingId: number;
  title: string;
  photos: string[];
};

export function ListingGallery({ listingId, title, photos }: Props) {
  const nav = useNavigate();

  const openTour = (startIndex = 0) => {
    nav(`/listing/${listingId}/photos`, { state: { startIndex } });
  };

  const side = photos.slice(1, 3).length ? photos.slice(1, 3) : [photos[0]!];

  return (
    <div className="detail-gallery detail-gallery--hero">
      <button
        type="button"
        className="detail-gallery__tile detail-gallery__tile--main"
        onClick={() => openTour(0)}
        aria-label={en.detail.openPhotoTour}
      >
        <img className="detail-gallery__main" src={photos[0]} alt={title} />
      </button>
      <div className="detail-gallery__side">
        {side.map((p, i) => (
          <button
            key={`${p}-${i}`}
            type="button"
            className="detail-gallery__tile"
            onClick={() => openTour(i + 1)}
            aria-label={en.detail.openPhotoTour}
          >
            <img src={p} alt="" />
          </button>
        ))}
      </div>
      {photos.length > 1 && (
        <button type="button" className="detail-gallery__show-all btn btn-outline btn-sm" onClick={() => openTour(0)}>
          ⊞ {en.detail.showAllPhotos}
        </button>
      )}
    </div>
  );
}
