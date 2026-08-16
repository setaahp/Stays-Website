import { IRANIAN_AMENITY_OPTIONS } from '../constants';
import type { HostWizardForm } from '../types';

type Props = {
  form: HostWizardForm;
  onChange: (patch: Partial<HostWizardForm>) => void;
  error?: string | null;
};

function StepperRow({
  label,
  value,
  min = 0,
  max = 50,
  onChange,
}: {
  label: string;
  value: number;
  min?: number;
  max?: number;
  onChange: (n: number) => void;
}) {
  return (
    <div className="zw-filters-stepper host-wizard-stepper-row">
      <span className="zw-filters-stepper__label">{label}</span>
      <div className="zw-filters-stepper__controls">
        <button
          type="button"
          className="zw-filters-stepper__btn"
          disabled={value <= min}
          onClick={() => onChange(Math.max(min, value - 1))}
          aria-label="-"
        >
          −
        </button>
        <span className="zw-filters-stepper__value">{value.toLocaleString('fa-IR')}</span>
        <button
          type="button"
          className="zw-filters-stepper__btn"
          disabled={value >= max}
          onClick={() => onChange(Math.min(max, value + 1))}
          aria-label="+"
        >
          +
        </button>
      </div>
    </div>
  );
}

export function CapacityAmenitiesStep({ form, onChange, error }: Props) {
  const toggleAmenity = (key: string) => {
    const has = form.amenities.includes(key);
    onChange({
      amenities: has ? form.amenities.filter((a) => a !== key) : [...form.amenities, key],
    });
  };

  return (
    <div className="host-wizard-stack">
      <section className="host-wizard-section">
        <h3 className="host-wizard-section__title">ظرفیت</h3>
        <StepperRow
          label="حداکثر مهمان"
          value={form.max_guests}
          min={1}
          onChange={(max_guests) => onChange({ max_guests })}
        />
        <StepperRow
          label="اتاق خواب"
          value={form.bedrooms}
          min={0}
          onChange={(bedrooms) => onChange({ bedrooms })}
        />
        <StepperRow label="تخت" value={form.beds} min={1} onChange={(beds) => onChange({ beds })} />
        <StepperRow
          label="حمام / سرویس"
          value={form.baths}
          min={1}
          onChange={(baths) => onChange({ baths })}
        />
      </section>

      <section className="host-wizard-section">
        <h3 className="host-wizard-section__title">امکانات محلی</h3>
        <p className="muted host-wizard-section__lead">موارد پرکاربرد اقامتگاه‌های ایران را انتخاب کن.</p>
        <div className="host-wizard-amenity-grid" role="group" aria-label="امکانات">
          {IRANIAN_AMENITY_OPTIONS.map((opt) => {
            const selected = form.amenities.includes(opt.key);
            return (
              <button
                key={opt.key}
                type="button"
                className={`host-wizard-amenity-tile${selected ? ' is-selected' : ''}`}
                aria-pressed={selected}
                onClick={() => toggleAmenity(opt.key)}
              >
                <span className="host-wizard-amenity-tile__check" aria-hidden>
                  {selected ? '✓' : ''}
                </span>
                <strong>{opt.label}</strong>
              </button>
            );
          })}
        </div>
      </section>

      {error && <p className="error host-wizard-field-error">{error}</p>}
    </div>
  );
}
