type Props = {
  value: string;
  onChange: (v: string) => void;
  offeringLabel: string;
};

const OFFERING_FA: Record<string, string> = {
  experience: 'تجربه',
  service: 'خدمت',
};

export function NotesStep({ value, onChange, offeringLabel }: Props) {
  const label = OFFERING_FA[offeringLabel] ?? offeringLabel;
  return (
    <div className="host-wizard-stack">
      <p className="muted">
        اختیاری — هر چیزی دربارهٔ {label} که مهمان باید بداند: چه بیاورد، زبان، دسترسی‌پذیری و غیره.
      </p>
      <label className="field">
        جزئیات بیشتر
        <textarea
          className="input"
          rows={6}
          placeholder="کفش راحت بپوشید. فارسی و انگلیسی صحبت می‌کنیم."
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      </label>
    </div>
  );
}
