import type { ReactNode } from 'react';
import type { OfferingType } from '../types';

type Props = {
  value: OfferingType | '';
  onChange: (value: OfferingType) => void;
};

const OPTIONS: Array<{
  value: OfferingType;
  label: string;
  hint: string;
  icon: ReactNode;
}> = [
  {
    value: 'home',
    label: 'Home',
    hint: 'A place to stay — apartment, house, villa, and more.',
    icon: (
      <svg viewBox="0 0 48 48" aria-hidden>
        <path
          d="M8 22L24 8l16 14v16a2 2 0 0 1-2 2H10a2 2 0 0 1-2-2V22z"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <path d="M18 40V26h12v14" fill="none" stroke="currentColor" strokeWidth="2.5" />
      </svg>
    ),
  },
  {
    value: 'experience',
    label: 'Experience',
    hint: 'Activities and tours led by local hosts.',
    icon: (
      <svg viewBox="0 0 48 48" aria-hidden>
        <circle cx="24" cy="16" r="6" fill="none" stroke="currentColor" strokeWidth="2.5" />
        <path
          d="M12 38c0-6.6 5.4-12 12-12s12 5.4 12 12"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        <path d="M32 14l4-4M16 14l-4-4" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    value: 'service',
    label: 'Service',
    hint: 'Chef, massage, training, and other services.',
    icon: (
      <svg viewBox="0 0 48 48" aria-hidden>
        <path
          d="M14 20h20v22H14zM18 20V14a6 6 0 0 1 12 0v6"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <path d="M24 28v8M20 32h8" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
    ),
  },
];

export function OfferingTypeStep({ value, onChange }: Props) {
  return (
    <div className="host-wizard-cards host-wizard-cards--3">
      {OPTIONS.map((opt) => (
        <button
          key={opt.value}
          type="button"
          className={`host-wizard-card${value === opt.value ? ' is-selected' : ''}`}
          onClick={() => onChange(opt.value)}
        >
          <span className="host-wizard-card__icon">{opt.icon}</span>
          <strong>{opt.label}</strong>
          <span className="muted host-wizard-card__hint">{opt.hint}</span>
        </button>
      ))}
    </div>
  );
}
