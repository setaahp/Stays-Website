import { AmenityIcon, amenityLabel } from '../../components/AmenityIcon';
import { POPULAR_AMENITY_KEYS } from '../constants';
import { amenityCatalogGroups } from '../../utils/amenityCatalog';
import type { HostWizardForm } from '../types';
import { useI18n } from '../../i18n/LocaleContext';

type Props = {
  form: HostWizardForm;
  onChange: (patch: Partial<HostWizardForm>) => void;
  error?: string | null;
};

export function AmenitiesStep({ form, onChange, error }: Props) {
  const { m } = useI18n();
  const groups = amenityCatalogGroups();

  const toggle = (key: string) => {
    const next = form.amenities.includes(key)
      ? form.amenities.filter((a) => a !== key)
      : [...form.amenities, key];
    onChange({ amenities: next });
  };

  const categoryTitle = (key: string) => {
    const cats = m.detail.amenityCategories as Record<string, string> | undefined;
    return cats?.[key] ?? key;
  };

  return (
    <div className="host-wizard-stack">
      <section>
        <h2 className="host-wizard__subtitle">امکانات محبوب</h2>
        <div className="host-wizard-amenities">
          {POPULAR_AMENITY_KEYS.map((key) => {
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
      </section>

      {groups.map((group) => (
        <section key={group.titleKey}>
          <h2 className="host-wizard__subtitle">{categoryTitle(group.titleKey)}</h2>
          <div className="host-wizard-amenities">
            {group.keys.map((key) => {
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
        </section>
      ))}

      {error && <p className="error host-wizard-field-error">{error}</p>}
    </div>
  );
}
