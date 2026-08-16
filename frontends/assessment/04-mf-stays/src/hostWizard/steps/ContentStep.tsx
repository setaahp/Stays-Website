import { TITLE_MAX_LENGTH } from '../constants';
import type { HostWizardForm } from '../types';
import { suggestTitles } from '../validation';
import { PhotosStep } from './PhotosStep';

type Props = {
  form: HostWizardForm;
  onChange: (patch: Partial<HostWizardForm>) => void;
  error?: string | null;
};

export function ContentStep({ form, onChange, error }: Props) {
  const suggestions = suggestTitles(form);
  const titleLen = form.title.trim().length;

  return (
    <div className="host-wizard-stack">
      <section className="host-wizard-section">
        <h3 className="host-wizard-section__title">عکس‌ها</h3>
        <p className="muted host-wizard-section__lead">حداقل ۳ عکس؛ اولین عکس جلد اقامتگاه است.</p>
        <PhotosStep form={form} onChange={onChange} error={error?.includes('عکس') ? error : null} />
      </section>

      <section className="host-wizard-section">
        <h3 className="host-wizard-section__title">عنوان</h3>
        <label className="field">
          <span className="host-wizard-title-meta">
            حداکثر {TITLE_MAX_LENGTH.toLocaleString('fa-IR')} نویسه
            <span className="muted">
              {titleLen.toLocaleString('fa-IR')}/{TITLE_MAX_LENGTH.toLocaleString('fa-IR')}
            </span>
          </span>
          <input
            className={`input${error?.includes('عنوان') ? ' is-invalid' : ''}`}
            value={form.title}
            maxLength={TITLE_MAX_LENGTH}
            onChange={(e) => onChange({ title: e.target.value })}
            placeholder="مثلاً ویلای جنگلی نزدیک رامسر"
          />
        </label>
        {suggestions.length > 0 && (
          <div className="host-wizard-title-suggestions">
            {suggestions.map((s) => (
              <button key={s} type="button" className="host-wizard-chip" onClick={() => onChange({ title: s })}>
                {s}
              </button>
            ))}
          </div>
        )}
      </section>

      <section className="host-wizard-section">
        <h3 className="host-wizard-section__title">توضیحات</h3>
        <label className="field">
          دربارهٔ اقامتگاه
          <textarea
            className={`input host-wizard-textarea${error?.includes('توضیح') ? ' is-invalid' : ''}`}
            rows={6}
            value={form.description}
            onChange={(e) =>
              onChange({
                description: e.target.value,
                description_space: e.target.value,
              })
            }
            placeholder="فضا، دسترسی، محله و نکات مهم را در یک متن بنویس…"
          />
        </label>
      </section>

      {error && !error.includes('عکس') && <p className="error host-wizard-field-error">{error}</p>}
    </div>
  );
}
