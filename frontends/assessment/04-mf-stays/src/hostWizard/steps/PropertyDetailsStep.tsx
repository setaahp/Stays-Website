import { PROPERTY_TYPES, ROOM_TYPES } from '../constants';
import type { HostWizardForm } from '../types';

type Props = {
  form: HostWizardForm;
  onChange: (patch: Partial<HostWizardForm>) => void;
};

export function PropertyDetailsStep({ form, onChange }: Props) {
  return (
    <div className="host-wizard-stack">
      <section>
        <h2 className="host-wizard__subtitle">کدام مورد جای تو را بهتر توصیف می‌کند؟</h2>
        <div className="host-wizard-cards host-wizard-cards--3">
          {PROPERTY_TYPES.map((pt) => (
            <button
              key={pt.value}
              type="button"
              className={`host-wizard-card host-wizard-card--compact${form.property_type === pt.value ? ' is-selected' : ''}`}
              onClick={() => onChange({ property_type: pt.value })}
            >
              <strong>{pt.label}</strong>
            </button>
          ))}
        </div>
      </section>

      <section>
        <h2 className="host-wizard__subtitle">مهمان چه فضایی در اختیار دارد؟</h2>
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
            </button>
          ))}
        </div>
      </section>

      <label className="field">
        عنوان آگهی <span className="muted">(اختیاری — بعداً پیشنهاد می‌دهیم)</span>
        <input
          className="input"
          value={form.title}
          onChange={(e) => onChange({ title: e.target.value })}
          placeholder="آپارتمان دنج در تهران"
        />
      </label>

      <label className="field">
        توضیحات
        <textarea
          className="input"
          rows={4}
          value={form.description}
          onChange={(e) => onChange({ description: e.target.value })}
          placeholder="چه چیزی جای تو را خاص می‌کند؟"
        />
      </label>
    </div>
  );
}
