type Props = {
  value: string;
  onChange: (v: string) => void;
  offeringLabel: string;
};

export function NotesStep({ value, onChange, offeringLabel }: Props) {
  return (
    <div className="host-wizard-stack">
      <p className="muted">
        Optional — tell guests anything else about your {offeringLabel}: what to bring, language, accessibility,
        etc.
      </p>
      <label className="field">
        Additional details
        <textarea
          className="input"
          rows={6}
          placeholder="Guests should wear comfortable shoes. We speak Persian and English."
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      </label>
    </div>
  );
}
