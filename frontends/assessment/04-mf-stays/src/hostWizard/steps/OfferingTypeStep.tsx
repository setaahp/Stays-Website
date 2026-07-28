import type { OfferingType } from '../types';

type Props = {
  value: OfferingType | '';
  onChange: (value: OfferingType) => void;
};

const OPTIONS: Array<{
  value: OfferingType;
  label: string;
  hint: string;
  image: string;
}> = [
  {
    value: 'home',
    label: 'اقامتگاه',
    hint: 'جایی برای ماندن — آپارتمان، خانه، ویلا و بیشتر.',
    image:
      'https://images.unsplash.com/photo-1613490493576-7fde63acd811?auto=format&fit=crop&w=1200&q=80',
  },
  {
    value: 'experience',
    label: 'تجربه',
    hint: 'فعالیت و گشت‌وگذار با میزبان محلی.',
    image:
      'https://images.unsplash.com/photo-1556910103-1c02745aae4d?auto=format&fit=crop&w=1200&q=80',
  },
  {
    value: 'service',
    label: 'خدمت',
    hint: 'آشپزی، ماساژ، آموزش و خدمات دیگر.',
    image:
      'https://images.unsplash.com/photo-1542038784456-1ea8e935640e?auto=format&fit=crop&w=1200&q=80',
  },
];

function CheckBadge() {
  return (
    <span className="host-wizard-card__check" aria-hidden>
      <svg viewBox="0 0 20 20" width="14" height="14">
        <path
          d="M4 10.5 8.2 14.5 16 5.5"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
}

export function OfferingTypeStep({ value, onChange }: Props) {
  return (
    <div className="host-wizard-cards host-wizard-cards--3 host-wizard-cards--media" role="listbox" aria-label="نوع پیشنهاد">
      {OPTIONS.map((opt) => {
        const selected = value === opt.value;
        return (
          <button
            key={opt.value}
            type="button"
            role="option"
            aria-selected={selected}
            className={`host-wizard-card host-wizard-card--media${selected ? ' is-selected' : ''}`}
            onClick={() => onChange(opt.value)}
          >
            <span className="host-wizard-card__media">
              <img src={opt.image} alt="" loading="lazy" />
            </span>
            <span className="host-wizard-card__body">
              <strong>{opt.label}</strong>
              <span className="host-wizard-card__hint">{opt.hint}</span>
            </span>
            {selected && <CheckBadge />}
          </button>
        );
      })}
    </div>
  );
}
