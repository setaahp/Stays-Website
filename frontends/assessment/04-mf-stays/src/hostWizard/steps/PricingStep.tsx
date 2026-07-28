import { HOST_SERVICE_FEE_PCT } from '../constants';
import type { HostWizardForm } from '../types';

type Props = {
  form: HostWizardForm;
  onChange: (patch: Partial<HostWizardForm>) => void;
  error?: string | null;
};

function formatToman(n: number) {
  return Math.round(n).toLocaleString('fa-IR');
}

export function PricingStep({ form, onChange, error }: Props) {
  const offering = form.offering_type || 'home';
  const isExperience = offering === 'experience';
  const isService = offering === 'service';
  const base = form.price_per_night || 0;
  const earn = Math.max(0, base * (1 - HOST_SERVICE_FEE_PCT));

  if (isExperience) {
    return (
      <div className="host-wizard-stack">
        <label className="field">
          قیمت هر نفر (تومان)
          <input
            className={`input host-wizard-price-input${error ? ' is-invalid' : ''}`}
            type="number"
            min={1}
            value={form.price_per_night}
            onChange={(e) => onChange({ price_per_night: Number(e.target.value) })}
          />
        </label>
        <p className="host-wizard-earn-preview muted">
          درآمد تقریبی تو: حدود {formatToman(earn)} تومان به‌ازای هر نفر (پس از کارمزد)
        </p>
        <label className="field">
          حداکثر مهمان در هر جلسه
          <input
            className="input"
            type="number"
            min={1}
            value={form.max_guests}
            onChange={(e) => {
              const n = Number(e.target.value);
              onChange({ max_guests: n, session_capacity: n });
            }}
          />
        </label>
        <label className="field">
          شروع اولین جلسه
          <input
            className="input"
            type="datetime-local"
            value={form.session_starts_at}
            onChange={(e) => onChange({ session_starts_at: e.target.value })}
          />
        </label>
        {error && <p className="error host-wizard-field-error">{error}</p>}
      </div>
    );
  }

  if (isService) {
    return (
      <div className="host-wizard-stack">
        <label className="field">
          قیمت هر جلسه (تومان)
          <input
            className={`input host-wizard-price-input${error ? ' is-invalid' : ''}`}
            type="number"
            min={1}
            value={form.price_per_night}
            onChange={(e) => onChange({ price_per_night: Number(e.target.value) })}
          />
        </label>
        <p className="host-wizard-earn-preview muted">
          درآمد تقریبی تو: حدود {formatToman(earn)} تومان به‌ازای هر جلسه
        </p>
        {error && <p className="error host-wizard-field-error">{error}</p>}
      </div>
    );
  }

  return (
    <div className="host-wizard-stack">
      <label className="field">
        قیمت پایه هر شب (تومان)
        <input
          className={`input host-wizard-price-input${error ? ' is-invalid' : ''}`}
          type="number"
          min={1}
          value={form.price_per_night}
          onChange={(e) => onChange({ price_per_night: Number(e.target.value) })}
        />
      </label>
      <p className="host-wizard-earn-preview">
        درآمد تقریبی تو: حدود <strong>{formatToman(earn)}</strong> تومان در شب (پس از کارمزد سرویس)
      </p>

      <label className="field">
        هزینه نظافت (تومان)
        <input
          className="input"
          type="number"
          min={0}
          value={form.cleaning_fee}
          onChange={(e) => onChange({ cleaning_fee: Number(e.target.value) })}
        />
      </label>

      <label className="field">
        قیمت آخر هفته (اختیاری)
        <input
          className="input"
          type="number"
          min={0}
          value={form.weekend_price ?? ''}
          placeholder="خالی = همان قیمت پایه"
          onChange={(e) =>
            onChange({
              weekend_price: e.target.value === '' ? null : Number(e.target.value),
            })
          }
        />
      </label>

      <label className="host-wizard-toggle">
        <input
          type="checkbox"
          checked={form.smart_pricing}
          onChange={(e) => onChange({ smart_pricing: e.target.checked })}
        />
        <span>
          <strong>قیمت‌گذاری هوشمند</strong>
          <span className="muted"> تنظیم خودکار قیمت بین حداقل و حداکثر</span>
        </span>
      </label>

      {form.smart_pricing && (
        <div className="host-wizard-pricing-grid">
          <label className="field">
            حداقل قیمت
            <input
              className="input"
              type="number"
              min={1}
              value={form.smart_pricing_min || ''}
              onChange={(e) => onChange({ smart_pricing_min: Number(e.target.value) })}
            />
          </label>
          <label className="field">
            حداکثر قیمت
            <input
              className="input"
              type="number"
              min={1}
              value={form.smart_pricing_max || ''}
              onChange={(e) => onChange({ smart_pricing_max: Number(e.target.value) })}
            />
          </label>
        </div>
      )}

      {error && <p className="error host-wizard-field-error">{error}</p>}
    </div>
  );
}
