import { en } from '../i18n/en';

export type GuestCounts = {
  adults: number;
  children: number;
  infants: number;
  pets: number;
};

export function formatWhoLabel(counts: GuestCounts) {
  const guests = counts.adults + counts.children;
  const parts: string[] = [];
  if (guests > 0) parts.push(`${guests} guest${guests === 1 ? '' : 's'}`);
  if (counts.infants > 0) parts.push(`${counts.infants} infant${counts.infants === 1 ? '' : 's'}`);
  if (counts.pets > 0) parts.push(`${counts.pets} pet${counts.pets === 1 ? '' : 's'}`);
  return parts.length ? parts.join(', ') : 'Add guests';
}

function CounterRow({
  label,
  hint,
  value,
  min,
  disabledPlus,
  onChange,
}: {
  label: string;
  hint?: string;
  value: number;
  min: number;
  disabledPlus?: boolean;
  onChange: (n: number) => void;
}) {
  return (
    <div className="guest-counter">
      <div>
        <strong>{label}</strong>
        {hint && <span className="guest-counter__hint muted">{hint}</span>}
      </div>
      <div className="guest-counter__controls">
        <button
          type="button"
          className="guest-counter__btn"
          disabled={value <= min}
          onClick={() => onChange(value - 1)}
          aria-label={`Decrease ${label}`}
        >
          −
        </button>
        <span className="guest-counter__value">{value}</span>
        <button
          type="button"
          className="guest-counter__btn"
          disabled={disabledPlus}
          onClick={() => onChange(value + 1)}
          aria-label={`Increase ${label}`}
        >
          +
        </button>
      </div>
    </div>
  );
}

type PanelProps = {
  counts: GuestCounts;
  onChange: (counts: GuestCounts) => void;
  maxGuests?: number;
};

export function GuestCountsPanel({ counts, onChange, maxGuests }: PanelProps) {
  const payingGuests = counts.adults + counts.children;
  const atMax = maxGuests != null && payingGuests >= maxGuests;

  const set = (patch: Partial<GuestCounts>) => onChange({ ...counts, ...patch });

  return (
    <>
      <CounterRow
        label={en.search.adults}
        hint={en.search.adultsHint}
        value={counts.adults}
        min={1}
        disabledPlus={atMax}
        onChange={(n) => set({ adults: n })}
      />
      <CounterRow
        label={en.search.children}
        hint={en.search.childrenHint}
        value={counts.children}
        min={0}
        disabledPlus={atMax}
        onChange={(n) => set({ children: n })}
      />
      <CounterRow
        label={en.search.infants}
        hint={en.search.infantsHint}
        value={counts.infants}
        min={0}
        onChange={(n) => set({ infants: n })}
      />
      <CounterRow
        label={en.search.pets}
        hint={en.search.petsHint}
        value={counts.pets}
        min={0}
        onChange={(n) => set({ pets: n })}
      />
    </>
  );
}

export function totalPayingGuests(counts: GuestCounts) {
  return counts.adults + counts.children;
}
