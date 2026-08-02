import type { HostWizardForm } from '../types';

type Props = {
  form: HostWizardForm;
  onChange: (patch: Partial<HostWizardForm>) => void;
  error?: string | null;
};

const SPACE_MAX = 500;

function Counter({ value, max }: { value: string; max: number }) {
  return (
    <span className="host-wizard-char-count">
      {value.length} / {max}
    </span>
  );
}

export function DescriptionStep({ form, onChange, error }: Props) {
  const syncCombined = (patch: Partial<HostWizardForm>) => {
    const next = { ...form, ...patch };
    const description = [next.description_space, next.description_access, next.description_other]
      .map((s) => s.trim())
      .filter(Boolean)
      .join('\n\n');
    onChange({ ...patch, description });
  };

  return (
    <div className="host-wizard-stack">
      <label className="field">
        فضا
        <span className="muted host-wizard-field-hint">فضای اقامتگاه را توصیف کن — نور، دکوراسیون، حس کلی</span>
        <textarea
          className="input"
          rows={3}
          maxLength={SPACE_MAX}
          value={form.description_space}
          onChange={(e) => syncCombined({ description_space: e.target.value })}
          placeholder="مثلاً آپارتمان روشن با پنجره‌های بزرگ و بالکن رو به حیاط…"
        />
        <Counter value={form.description_space} max={SPACE_MAX} />
      </label>

      <label className="field">
        دسترسی مهمان
        <span className="muted host-wizard-field-hint">مهمان به چه فضاهایی دسترسی دارد؟</span>
        <textarea
          className="input"
          rows={3}
          maxLength={SPACE_MAX}
          value={form.description_access}
          onChange={(e) => syncCombined({ description_access: e.target.value })}
          placeholder="کل واحد در اختیار مهمان است؛ پارکینگ اختصاصی…"
        />
        <Counter value={form.description_access} max={SPACE_MAX} />
      </label>

      <label className="field">
        نکات دیگر
        <span className="muted host-wizard-field-hint">قوانین خانه، همسایگی، نکات مفید</span>
        <textarea
          className="input"
          rows={3}
          maxLength={SPACE_MAX}
          value={form.description_other}
          onChange={(e) => syncCombined({ description_other: e.target.value })}
          placeholder="ساکت بعد از ۲۲، حیوان خانگی مجاز نیست…"
        />
        <Counter value={form.description_other} max={SPACE_MAX} />
      </label>

      {error && <p className="error host-wizard-field-error">{error}</p>}
    </div>
  );
}
