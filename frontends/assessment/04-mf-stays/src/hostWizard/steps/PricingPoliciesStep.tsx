import { HOST_SERVICE_FEE_PCT, LOCAL_POLICY_OPTIONS } from '../constants';
import type { HostWizardForm, LocalPolicyValue } from '../types';

type Props = {
  form: HostWizardForm;
  onChange: (patch: Partial<HostWizardForm>) => void;
  error?: string | null;
};

function formatToman(n: number) {
  return Math.round(n).toLocaleString('fa-IR');
}

function PolicyRow({
  label,
  value,
  onChange,
}: {
  label: string;
  value: LocalPolicyValue;
  onChange: (v: LocalPolicyValue) => void;
}) {
  return (
    <div className="host-wizard-policy">
      <p className="host-wizard-policy__label">{label}</p>
      <div className="host-wizard-chip-grid host-wizard-chip-grid--compact" role="radiogroup" aria-label={label}>
        {LOCAL_POLICY_OPTIONS.map((opt) => (
          <button
            key={opt.value}
            type="button"
            role="radio"
            aria-checked={value === opt.value}
            className={`host-wizard-chip${value === opt.value ? ' is-selected' : ''}`}
            onClick={() => onChange(opt.value)}
          >
            {opt.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export function PricingPoliciesStep({ form, onChange, error }: Props) {
  const base = form.price_per_night || 0;
  const weekend = form.weekend_price ?? 0;
  const earn = Math.max(0, base * (1 - HOST_SERVICE_FEE_PCT));
  const weekendEarn = Math.max(0, weekend * (1 - HOST_SERVICE_FEE_PCT));

  const setPetsPolicy = (pets_policy: LocalPolicyValue) => {
    const nextAmenities = form.amenities.filter((a) => a !== 'pets_allowed');
    if (pets_policy === 'allowed') nextAmenities.push('pets_allowed');
    onChange({ pets_policy, amenities: nextAmenities });
  };

  return (
    <div className="host-wizard-stack">
      <section className="host-wizard-section">
        <h3 className="host-wizard-section__title">قیمت‌گذاری</h3>
        <label className="field">
          قیمت پایه هر شب (تومان)
          <input
            className={`input host-wizard-price-input${error?.includes('پایه') || error?.includes('قیمت') ? ' is-invalid' : ''}`}
            type="number"
            min={1}
            value={form.price_per_night}
            onChange={(e) => onChange({ price_per_night: Number(e.target.value) })}
          />
        </label>
        <p className="host-wizard-earn-preview muted">
          درآمد تقریبی شب عادی: حدود {formatToman(earn)} تومان (پس از کارمزد)
        </p>

        <label className="field">
          قیمت آخر هفته / ایام پیک (پنج‌شنبه و جمعه)
          <input
            className={`input host-wizard-price-input${error?.includes('آخر هفته') ? ' is-invalid' : ''}`}
            type="number"
            min={1}
            value={form.weekend_price ?? ''}
            placeholder="اختیاری — خالی = همان قیمت پایه"
            onChange={(e) => {
              const raw = e.target.value;
              onChange({ weekend_price: raw === '' ? null : Number(raw) });
            }}
          />
        </label>
        {form.weekend_price != null && form.weekend_price > 0 && (
          <p className="host-wizard-earn-preview muted">
            درآمد تقریبی آخر هفته: حدود {formatToman(weekendEarn)} تومان
          </p>
        )}
      </section>

      <section className="host-wizard-section">
        <h3 className="host-wizard-section__title">قوانین محلی</h3>

        <label className="host-wizard-check-row">
          <input
            type="checkbox"
            checked={form.requires_marriage_certificate}
            onChange={(e) => onChange({ requires_marriage_certificate: e.target.checked })}
          />
          <span>
            <strong>ارائه سند ازدواج الزامی است</strong>
            <span className="muted">برای مهمانان زوج؛ مطابق عرف برخی اقامتگاه‌های ایران</span>
          </span>
        </label>

        <PolicyRow
          label="برگزاری مهمانی / دورهمی"
          value={form.party_policy}
          onChange={(party_policy) => onChange({ party_policy })}
        />
        <PolicyRow label="حیوان خانگی" value={form.pets_policy} onChange={setPetsPolicy} />
      </section>

      {error && <p className="error host-wizard-field-error">{error}</p>}
    </div>
  );
}
