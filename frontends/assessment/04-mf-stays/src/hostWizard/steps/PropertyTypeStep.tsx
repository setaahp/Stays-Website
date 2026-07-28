import { PROPERTY_TYPES } from '../constants';
import type { HostWizardForm } from '../types';
import type { ReactNode } from 'react';

type Props = {
  form: HostWizardForm;
  onChange: (patch: Partial<HostWizardForm>) => void;
  error?: string | null;
};

const ICONS: Record<string, ReactNode> = {
  house: (
    <svg viewBox="0 0 24 24" width="28" height="28" aria-hidden>
      <path
        d="M3 10.5L12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1v-9.5z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
      />
    </svg>
  ),
  apartment: (
    <svg viewBox="0 0 24 24" width="28" height="28" aria-hidden>
      <rect x="5" y="3" width="14" height="18" rx="1" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <path
        d="M9 7h2M13 7h2M9 11h2M13 11h2M9 15h6"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  ),
  guesthouse: (
    <svg viewBox="0 0 24 24" width="28" height="28" aria-hidden>
      <path d="M4 20V8l8-5 8 5v12" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <path d="M9 20v-5h6v5" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  ),
  hotel: (
    <svg viewBox="0 0 24 24" width="28" height="28" aria-hidden>
      <rect x="4" y="6" width="16" height="14" rx="1" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <path
        d="M8 10h2M14 10h2M8 14h2M14 14h2"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  ),
  villa: (
    <svg viewBox="0 0 24 24" width="28" height="28" aria-hidden>
      <path d="M2 20h20M5 20V9l7-5 7 5v11" fill="none" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  ),
  cabin: (
    <svg viewBox="0 0 24 24" width="28" height="28" aria-hidden>
      <path d="M4 20L12 6l8 14H4z" fill="none" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  ),
  townhouse: (
    <svg viewBox="0 0 24 24" width="28" height="28" aria-hidden>
      <path d="M3 20h8V12h2v8h8V9l-9-6-9 6v11z" fill="none" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  ),
};

export function PropertyTypeStep({ form, onChange, error }: Props) {
  return (
    <div className="host-wizard-stack">
      <div className="host-wizard-cards host-wizard-cards--3">
        {PROPERTY_TYPES.map((pt) => (
          <button
            key={pt.value}
            type="button"
            className={`host-wizard-card host-wizard-card--compact${form.property_type === pt.value ? ' is-selected' : ''}`}
            onClick={() => onChange({ property_type: pt.value })}
          >
            <span className="host-wizard-card__icon">{ICONS[pt.value]}</span>
            <strong>{pt.label}</strong>
            {form.property_type === pt.value && (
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
