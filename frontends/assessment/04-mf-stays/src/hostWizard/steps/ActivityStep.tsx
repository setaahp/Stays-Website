import { findCategory, type CatalogCategory } from '../catalogs';

type Props = {
  catalog: CatalogCategory[];
  categoryId: string;
  preset: string;
  custom: string;
  onPresetChange: (id: string) => void;
  onCustomChange: (text: string) => void;
};

export function ActivityStep({
  catalog,
  categoryId,
  preset,
  custom,
  onPresetChange,
  onCustomChange,
}: Props) {
  const category = findCategory(catalog, categoryId);
  const activities = category?.activities ?? [];
  const useCustom = preset === 'custom' || (!!custom && !preset);

  return (
    <div className="host-wizard-stack">
      <p className="muted">
        {category ? `What exactly will guests do in «${category.label}»?` : 'Pick a category first.'}
      </p>
      <div className="host-wizard-cards host-wizard-cards--2">
        {activities.map((a) => (
          <button
            key={a.id}
            type="button"
            className={`host-wizard-card host-wizard-card--compact${preset === a.id && !custom ? ' is-selected' : ''}`}
            onClick={() => {
              onPresetChange(a.id);
              onCustomChange('');
            }}
          >
            <strong>{a.label}</strong>
          </button>
        ))}
        <button
          type="button"
          className={`host-wizard-card host-wizard-card--compact${preset === 'custom' || custom ? ' is-selected' : ''}`}
          onClick={() => onPresetChange('custom')}
        >
          <strong>Something else…</strong>
          <span className="muted host-wizard-card__hint">Describe your own activity</span>
        </button>
      </div>
      {(useCustom || preset === 'custom') && (
        <label className="field">
          Describe the activity
          <textarea
            className="input"
            rows={4}
            placeholder="e.g. Private sourdough workshop for couples"
            value={custom}
            onChange={(e) => onCustomChange(e.target.value)}
          />
        </label>
      )}
    </div>
  );
}
