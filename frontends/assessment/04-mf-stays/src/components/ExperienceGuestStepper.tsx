import { useI18n } from '../i18n/LocaleContext';
import type { GuestCounts } from './GuestCountsPicker';

type Props = {
  counts: GuestCounts;
  onChange: (counts: GuestCounts) => void;
  maxGuests?: number;
  showChildren: boolean;
  onToggleChildren: () => void;
};

function Stepper({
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
        {hint ? <span className="guest-counter__hint muted">{hint}</span> : null}
      </div>
      <div className="guest-counter__controls">
        <button
          type="button"
          className="guest-counter__btn"
          disabled={value <= min}
          onClick={() => onChange(value - 1)}
          aria-label={`− ${label}`}
        >
          −
        </button>
        <span className="guest-counter__value">{value}</span>
        <button
          type="button"
          className="guest-counter__btn"
          disabled={disabledPlus}
          onClick={() => onChange(value + 1)}
          aria-label={`+ ${label}`}
        >
          +
        </button>
      </div>
    </div>
  );
}

/** Adults + optional children — experience Show-dates modal only. */
export function ExperienceGuestStepper({
  counts,
  onChange,
  maxGuests,
  showChildren,
  onToggleChildren,
}: Props) {
  const { m } = useI18n();
  const paying = counts.adults + (showChildren ? counts.children : 0);
  const atMax = maxGuests != null && paying >= maxGuests;

  return (
    <div className="exp-guest-stepper">
      <Stepper
        label={m.search.adults}
        hint={m.search.adultsHint}
        value={counts.adults}
        min={1}
        disabledPlus={atMax}
        onChange={(n) => onChange({ ...counts, adults: n })}
      />
      {showChildren ? (
        <>
          <Stepper
            label={m.search.children}
            hint={m.search.childrenHint}
            value={counts.children}
            min={0}
            disabledPlus={atMax}
            onChange={(n) => onChange({ ...counts, children: n })}
          />
          <button type="button" className="zw-detail-link-btn" onClick={onToggleChildren}>
            {m.detail.hideChildren}
          </button>
        </>
      ) : (
        <button type="button" className="zw-detail-link-btn" onClick={onToggleChildren}>
          {m.detail.addChildren}
        </button>
      )}
    </div>
  );
}
