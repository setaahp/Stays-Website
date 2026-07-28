import { TITLE_MAX_LENGTH } from '../constants';
import type { HostWizardForm } from '../types';
import { suggestTitles } from '../validation';

type Props = {
  form: HostWizardForm;
  onChange: (patch: Partial<HostWizardForm>) => void;
  error?: string | null;
};

export function TitleStep({ form, onChange, error }: Props) {
  const count = form.title.length;
  const suggestions = suggestTitles(form);

  return (
    <div className="host-wizard-stack">
      <label className="field">
        عنوان آگهی
        <input
          className={`input${error ? ' is-invalid' : ''}`}
          value={form.title}
          maxLength={TITLE_MAX_LENGTH}
          onChange={(e) => onChange({ title: e.target.value })}
          placeholder="آپارتمان دنج در تهران"
        />
        <span className={`host-wizard-char-count${count >= TITLE_MAX_LENGTH ? ' is-max' : ''}`}>
          {count} / {TITLE_MAX_LENGTH}
        </span>
      </label>
      {error && <p className="error host-wizard-field-error">{error}</p>}

      <div className="host-wizard-title-chips">
        <p className="muted host-wizard-title-chips__label">پیشنهاد عنوان:</p>
        <div className="host-wizard-title-chips__row">
          {suggestions.map((s) => (
            <button
              key={s}
              type="button"
              className="host-wizard-chip"
              onClick={() => onChange({ title: s })}
            >
              {s}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
