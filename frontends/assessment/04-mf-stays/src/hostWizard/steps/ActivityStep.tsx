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
        {category
          ? `در «${category.label}» مهمان‌ها دقیقاً چه کاری انجام می‌دهند؟`
          : 'اول یک دسته‌بندی انتخاب کن.'}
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
          <strong>چیز دیگری…</strong>
          <span className="muted host-wizard-card__hint">فعالیت خودت را توصیف کن</span>
        </button>
      </div>
      {(useCustom || preset === 'custom') && (
        <label className="field">
          توضیح فعالیت
          <textarea
            className="input"
            rows={4}
            placeholder="مثلاً کارگاه خصوصی نان خمیرترش برای زوج‌ها"
            value={custom}
            onChange={(e) => onCustomChange(e.target.value)}
          />
        </label>
      )}
    </div>
  );
}
