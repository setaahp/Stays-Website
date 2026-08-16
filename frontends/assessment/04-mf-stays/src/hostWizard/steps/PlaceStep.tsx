import { ENVIRONMENT_TYPES, PROPERTY_TYPES, ROOM_TYPES } from '../constants';
import type { EnvironmentType, HostWizardForm } from '../types';
import { LocationStep } from './LocationStep';
import type { ReactNode } from 'react';

type Props = {
  form: HostWizardForm;
  onChange: (patch: Partial<HostWizardForm>) => void;
  error?: string | null;
};

const PROPERTY_ICONS: Record<string, ReactNode> = {
  house: (
    <svg viewBox="0 0 24 24" aria-hidden>
      <path
        d="M3 10.5L12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1v-9.5z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
      />
    </svg>
  ),
  apartment: (
    <svg viewBox="0 0 24 24" aria-hidden>
      <rect x="5" y="3" width="14" height="18" rx="1" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <path d="M9 7h2M13 7h2M9 11h2M13 11h2M9 15h6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  ),
  guesthouse: (
    <svg viewBox="0 0 24 24" aria-hidden>
      <path d="M4 20V8l8-5 8 5v12" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <path d="M9 20v-5h6v5" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  ),
  hotel: (
    <svg viewBox="0 0 24 24" aria-hidden>
      <rect x="4" y="6" width="16" height="14" rx="1" fill="none" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  ),
  villa: (
    <svg viewBox="0 0 24 24" aria-hidden>
      <path d="M2 20h20M5 20V9l7-5 7 5v11" fill="none" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  ),
  cabin: (
    <svg viewBox="0 0 24 24" aria-hidden>
      <path d="M4 20L12 6l8 14H4z" fill="none" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  ),
  townhouse: (
    <svg viewBox="0 0 24 24" aria-hidden>
      <path d="M3 20V9l6-4 6 4v11M15 20V10l6-3v13" fill="none" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  ),
};

export function PlaceStep({ form, onChange, error }: Props) {
  return (
    <div className="host-wizard-stack host-wizard-place">
      <section className="host-wizard-section">
        <h3 className="host-wizard-section__title">نوع ملک</h3>
        <div className="host-wizard-cards host-wizard-cards--grid" role="listbox" aria-label="نوع ملک">
          {PROPERTY_TYPES.map((pt) => (
            <button
              key={pt.value}
              type="button"
              role="option"
              aria-selected={form.property_type === pt.value}
              className={`host-wizard-card${form.property_type === pt.value ? ' is-selected' : ''}`}
              onClick={() => onChange({ property_type: pt.value })}
            >
              <span className="host-wizard-card__icon">{PROPERTY_ICONS[pt.value]}</span>
              <strong>{pt.label}</strong>
            </button>
          ))}
        </div>
      </section>

      <section className="host-wizard-section">
        <h3 className="host-wizard-section__title">فضای مهمان</h3>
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
      </section>

      <section className="host-wizard-section">
        <h3 className="host-wizard-section__title">بافت منطقه</h3>
        <div className="host-wizard-chip-grid" role="listbox" aria-label="بافت منطقه">
          {ENVIRONMENT_TYPES.map((env) => (
            <button
              key={env.value}
              type="button"
              role="option"
              aria-selected={form.environment_type === env.value}
              className={`host-wizard-chip${form.environment_type === env.value ? ' is-selected' : ''}`}
              onClick={() => onChange({ environment_type: env.value as EnvironmentType })}
            >
              {env.label}
            </button>
          ))}
        </div>
      </section>

      <section className="host-wizard-section">
        <h3 className="host-wizard-section__title">موقعیت روی نقشه</h3>
        <LocationStep form={form} onChange={onChange} error={error} />
      </section>
    </div>
  );
}
