import { getLocaleCode, getMessages, useI18n } from '../i18n/LocaleContext';
import { t } from '../i18n/fa';

export type GuestCounts = {
  adults: number;
  children: number;
  infants: number;
  pets: number;
};

function num(n: number) {
  return n.toLocaleString(getLocaleCode() === 'fa' ? 'fa-IR' : 'en-US');
}

export function formatWhoLabel(counts: GuestCounts) {
  const m = getMessages();
  const guests = counts.adults + counts.children;
  const parts: string[] = [];
  if (guests > 0) parts.push(t(m.guestsLabel.guest, { count: num(guests) }));
  if (counts.infants > 0) parts.push(t(m.guestsLabel.infant, { count: num(counts.infants) }));
  if (counts.pets > 0) parts.push(t(m.guestsLabel.pet, { count: num(counts.pets) }));
  const join = getLocaleCode() === 'fa' ? '، ' : ', ';
  return parts.length ? parts.join(join) : m.guestsLabel.ask;
}

function CounterRow({
  label,
  hint,
  hintLink,
  value,
  min,
  disabledPlus,
  onChange,
}: {
  label: string;
  hint?: string;
  hintLink?: { label: string; href: string };
  value: number;
  min: number;
  disabledPlus?: boolean;
  onChange: (n: number) => void;
}) {
  const { isFa } = useI18n();
  return (
    <div className="guest-counter">
      <div>
        <strong>{label}</strong>
        {hint && <span className="guest-counter__hint muted">{hint}</span>}
        {hintLink && (
          <a className="guest-counter__link" href={hintLink.href} target="_blank" rel="noopener noreferrer">
            {hintLink.label}
          </a>
        )}
      </div>
      <div className="guest-counter__controls">
        <button
          type="button"
          className="guest-counter__btn"
          disabled={value <= min}
          onClick={() => onChange(value - 1)}
          aria-label={isFa ? `کاهش ${label}` : `Decrease ${label}`}
        >
          −
        </button>
        <span className="guest-counter__value">{num(value)}</span>
        <button
          type="button"
          className="guest-counter__btn"
          disabled={disabledPlus}
          onClick={() => onChange(value + 1)}
          aria-label={isFa ? `افزایش ${label}` : `Increase ${label}`}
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
  const { m } = useI18n();
  const payingGuests = counts.adults + counts.children;
  const atMax = maxGuests != null && payingGuests >= maxGuests;

  const set = (patch: Partial<GuestCounts>) => onChange({ ...counts, ...patch });

  return (
    <>
      <CounterRow
        label={m.search.adults}
        hint={m.search.adultsHint}
        value={counts.adults}
        min={1}
        disabledPlus={atMax}
        onChange={(n) => set({ adults: n })}
      />
      <CounterRow
        label={m.search.children}
        hint={m.search.childrenHint}
        value={counts.children}
        min={0}
        disabledPlus={atMax}
        onChange={(n) => set({ children: n })}
      />
      <CounterRow
        label={m.search.infants}
        hint={m.search.infantsHint}
        value={counts.infants}
        min={0}
        onChange={(n) => set({ infants: n })}
      />
      <CounterRow
        label={m.search.pets}
        hint={m.search.petsHint}
        hintLink={{ label: m.search.serviceAnimalLink, href: m.search.serviceAnimalHref }}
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
