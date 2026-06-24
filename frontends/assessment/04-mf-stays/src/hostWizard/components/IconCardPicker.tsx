import type { CatalogCategory } from '../catalogs';

type Props = {
  options: CatalogCategory[];
  value: string;
  onChange: (id: string) => void;
  columns?: 2 | 3;
};

export function IconCardPicker({ options, value, onChange, columns = 3 }: Props) {
  return (
    <div className={`host-wizard-cards host-wizard-cards--${columns}`}>
      {options.map((opt) => (
        <button
          key={opt.id}
          type="button"
          className={`host-wizard-card${value === opt.id ? ' is-selected' : ''}`}
          onClick={() => onChange(opt.id)}
        >
          {opt.icon}
          <strong>{opt.label}</strong>
          <span className="muted host-wizard-card__hint">{opt.hint}</span>
        </button>
      ))}
    </div>
  );
}
