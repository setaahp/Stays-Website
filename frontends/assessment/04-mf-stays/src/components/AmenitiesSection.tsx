import { AmenityIcon, amenityLabel } from './AmenityIcon';
import { groupAmenities } from '../utils/amenityGroups';

type Props = {
  amenities: string[];
};

export function AmenitiesSection({ amenities }: Props) {
  const groups = groupAmenities(amenities);
  if (!groups.length) return <p className="muted">No amenities listed.</p>;

  const flat = groups.flatMap((g) => g.items);

  return (
    <div className="amenity-groups">
      <ul className="amenity-group__list amenity-group__list--flat">
        {flat.map((a) => (
          <li key={a} className="amenity-item">
            <AmenityIcon name={a} className="amenity-item__icon" />
            <span>{amenityLabel(a)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
