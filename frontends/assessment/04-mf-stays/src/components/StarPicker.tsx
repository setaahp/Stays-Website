import { useState } from 'react';
import { IconStar } from '../design-system/icons';

type Props = {
  value: number;
  onChange: (n: number) => void;
  disabled?: boolean;
  label: string;
};

/** Interactive 1–5 star rating with hover bulk-fill preview. */
export function StarPicker({ value, onChange, disabled, label }: Props) {
  const [hoverRating, setHoverRating] = useState<number | null>(null);
  const displayRating = hoverRating ?? value;

  return (
    <div
      className="zw-guest-review__stars"
      role="group"
      aria-label={label}
      onMouseLeave={() => setHoverRating(null)}
    >
      {[1, 2, 3, 4, 5].map((n) => {
        const isOn = displayRating >= n;
        return (
          <button
            key={n}
            type="button"
            className={`zw-guest-review__star${isOn ? ' is-on' : ''}`}
            aria-label={`${n}`}
            aria-pressed={value >= n}
            disabled={disabled}
            onMouseEnter={() => {
              if (!disabled) setHoverRating(n);
            }}
            onFocus={() => {
              if (!disabled) setHoverRating(n);
            }}
            onBlur={() => setHoverRating(null)}
            onClick={() => onChange(n)}
          >
            <IconStar size={22} filled={isOn} strokeLinejoin="round" />
          </button>
        );
      })}
    </div>
  );
}
