import { ROOM_TYPES } from '../constants';
import type { HostWizardForm } from '../types';

type Props = {
  form: HostWizardForm;
  onChange: (patch: Partial<HostWizardForm>) => void;
  error?: string | null;
};

export function PlacementStep({ form, onChange, error }: Props) {
  return (
    <div className="host-wizard-stack">
      <div className="host-wizard-cards host-wizard-cards--1">
        {ROOM_TYPES.map((rt) => (
          <button
            key={rt.value}
            type="button"
            className={`host-wizard-card host-wizard-card--row${form.room_type === rt.value ? ' is-selected' : ''}`}
            onClick={() => onChange({ room_type: rt.value })}
          >
            <div>
              <strong>{rt.label}</strong>
              <span className="muted host-wizard-card__hint">{rt.hint}</span>
            </div>
            {form.room_type === rt.value && (
              <span className="host-wizard-card__check" aria-hidden>
                ✓
              </span>
            )}
          </button>
        ))}
      </div>
      {error && <p className="error host-wizard-field-error">{error}</p>}
    </div>
  );
}
