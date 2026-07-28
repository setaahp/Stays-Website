import { useState } from 'react';
import { AmenityIcon, amenityLabel } from '../AmenityIcon';
import { groupAmenitiesForDetail } from '../../utils/amenityCatalog';
import { useI18n } from '../../i18n/LocaleContext';
import { DetailModal } from './DetailModal';

const PREVIEW = 10;

type Props = {
  amenities: string[];
};

export function ListingAmenitiesPanel({ amenities }: Props) {
  const { m, t } = useI18n();
  const [open, setOpen] = useState(false);
  const groups = groupAmenitiesForDetail(amenities);
  const flat = amenities.slice(0, PREVIEW);
  const categoryLabels = m.detail.amenityCategories as Record<string, string>;

  if (!amenities.length) {
    return (
      <section className="detail-section">
        <h2>{m.detail.amenities}</h2>
        <p className="muted">{m.detail.noAmenities}</p>
      </section>
    );
  }

  return (
    <section className="detail-section">
      <h2>{m.detail.amenities}</h2>
      <ul className="zw-detail-amenities-preview">
        {flat.map((a) => (
          <li key={a} className="amenity-item">
            <AmenityIcon name={a} className="amenity-item__icon" />
            <span>{amenityLabel(a)}</span>
          </li>
        ))}
      </ul>
      {amenities.length > PREVIEW && (
        <button type="button" className="btn btn-outline btn-sm detail-amenities-more" onClick={() => setOpen(true)}>
          {t(m.detail.showAllAmenities, { count: amenities.length })}
        </button>
      )}

      <DetailModal open={open} title={m.detail.amenities} onClose={() => setOpen(false)} className="zw-detail-modal--amenities">
        <div className="amenity-groups zw-detail-amenities-modal">
          {groups.map((g) => (
            <section key={g.titleKey} className="amenity-group">
              <h3 className="amenity-group__title">{categoryLabels[g.titleKey] ?? g.title}</h3>
              <ul className="amenity-group__list">
                {g.items.map((a) => (
                  <li key={a} className="amenity-item">
                    <AmenityIcon name={a} className="amenity-item__icon" />
                    <span>{amenityLabel(a)}</span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </DetailModal>
    </section>
  );
}
