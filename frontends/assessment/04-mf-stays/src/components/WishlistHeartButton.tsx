import { useState, type MouseEvent } from 'react';

const HEART_PATH =
  'M16 28c-0.5 0-1-.2-1.4-.6C9.2 22.2 4 17.4 4 12.2 4 8.6 6.8 6 10.2 6c2 0 3.8 1 4.8 2.5C16 7 17.8 6 19.8 6 23.2 6 26 8.6 26 12.2c0 5.2-5.2 10-10.6 15.2-.4.4-.9.6-1.4.6z';

/** Shared heart glyph — white outline; red fill when active. */
export function WishlistHeartIcon({ filled, size = 24 }: { filled: boolean; size?: number }) {
  return (
    <svg
      viewBox="0 0 32 32"
      width={size}
      height={size}
      aria-hidden
      className="wishlist-heart__svg"
    >
      <path
        className="wishlist-heart__path"
        d={HEART_PATH}
        fill={filled ? '#FF385C' : 'rgba(0,0,0,0.5)'}
        stroke="#fff"
        strokeWidth="2.25"
        strokeLinejoin="round"
      />
    </svg>
  );
}

type WishlistHeartButtonProps = {
  active: boolean;
  onToggle: () => void;
  'aria-label': string;
  className?: string;
};

/**
 * Listing-card wishlist control — Airbnb-style:
 * ~24px heart, top-end of image (~12px), white stroke + drop-shadow, no circle bg; fills red when on.
 */
export function WishlistHeartButton({
  active,
  onToggle,
  'aria-label': ariaLabel,
  className = '',
}: WishlistHeartButtonProps) {
  const [pop, setPop] = useState(false);

  const onClick = (e: MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!active) {
      setPop(true);
      window.setTimeout(() => setPop(false), 280);
    }
    onToggle();
  };

  return (
    <button
      type="button"
      className={`wishlist-heart${active ? ' is-on' : ''}${pop ? ' is-pop' : ''}${className ? ` ${className}` : ''}`}
      aria-label={ariaLabel}
      aria-pressed={active}
      onClick={onClick}
    >
      <WishlistHeartIcon filled={active} size={24} />
    </button>
  );
}
