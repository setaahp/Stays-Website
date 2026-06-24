import { AmenityIcon, amenityLabel } from '../../components/AmenityIcon';
import { AMENITY_KEYS } from '../constants';
import type { HostWizardForm } from '../types';

type Props = {
  form: HostWizardForm;
  onChange: (patch: Partial<HostWizardForm>) => void;
};

export function AmenitiesStep({ form, onChange }: Props) {
  const toggle = (key: string) => {
    const next = form.amenities.includes(key)
      ? form.amenities.filter((a) => a !== key)
      : [...form.amenities, key];
    onChange({ amenities: next });
  };

  return (
    <div className="host-wizard-amenities">
      {AMENITY_KEYS.map((key) => {
        const selected = form.amenities.includes(key);
        return (
          <label key={key} className={`host-wizard-amenity${selected ? ' is-selected' : ''}`}>
            <input type="checkbox" checked={selected} onChange={() => toggle(key)} />
            <AmenityIcon name={key} />
            <span>{amenityLabel(key)}</span>
          </label>
        );
      })}
    </div>
  );
}
