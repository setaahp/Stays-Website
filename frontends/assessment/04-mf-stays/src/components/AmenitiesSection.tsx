import { AmenityIcon, amenityLabel } from './AmenityIcon';
import { groupAmenities } from '../utils/amenityGroups';

type Props = {
  amenities: string[];
};

export function AmenitiesSection({ amenities }: Props) {
  const groups = groupAmenities(amenities);
  if (!groups.length) return <p className="muted">No amenities listed.</p>;

  return (
    <div className="amenity-groups">
      {groups.map((g) => (
        <div key={g.title} className="amenity-group">
          <h3 className="amenity-group__title">{g.title}</h3>
          <ul className="amenity-group__list">
            {g.items.map((a) => (
              <li key={a} className="amenity-item">
                <AmenityIcon name={a} className="amenity-item__icon" />
                <span>{amenityLabel(a)}</span>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}
