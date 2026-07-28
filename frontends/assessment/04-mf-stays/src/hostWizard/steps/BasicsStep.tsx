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
        <span className="zw-filters-stepper__value">{value}</span>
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

export function BasicsStep({ form, onChange, error }: Props) {
  return (
    <div className="host-wizard-stack">
      <StepperRow
        label="مهمان‌ها"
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
        label="حمام"
        value={form.baths}
        min={1}
        onChange={(baths) => onChange({ baths })}
      />
      {error && <p className="error host-wizard-field-error">{error}</p>}
    </div>
  );
}
