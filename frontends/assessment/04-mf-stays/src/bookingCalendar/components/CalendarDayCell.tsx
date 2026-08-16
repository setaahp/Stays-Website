import type { PointerEvent } from 'react';
import type { DayStatus, RangeRole } from '../engine/types';
import { IconStar } from '../../design-system/icons';
import { toPersianDigits } from '../../utils/jalaali';

type Props = {
  iso: string;
  day: number;
  status: DayStatus;
  range: RangeRole;
  selectable: boolean;
  disabled: boolean;
  preview: boolean;
  instant?: boolean;
  priceLabel?: string | null;
  picked?: boolean;
  focused?: boolean;
  /** Drag-select highlight (block range) */
  dragSelected?: boolean;
  onSelect?: (iso: string) => void;
  onHover?: (iso: string | null) => void;
  onPointerDownDay?: (iso: string, e: PointerEvent) => void;
  onPointerEnterDay?: (iso: string, e: PointerEvent) => void;
  onPointerUpDay?: (iso: string, e: PointerEvent) => void;
  labelFa?: string;
};

function statusLabel(status: DayStatus): string {
  switch (status) {
    case 'confirmed':
      return 'رزرو قطعی';
    case 'waiting_payment':
      return 'در انتظار پرداخت';
    case 'pending':
      return 'در انتظار تأیید';
    case 'hold':
      return 'موقتاً نگه‌داشته';
    case 'blocked':
      return 'مسدود';
    case 'past':
      return 'گذشته';
    case 'disabled':
      return 'غیرفعال';
    case 'today':
      return 'امروز';
    default:
      return 'آزاد';
  }
}

export function CalendarDayCell({
  iso,
  day,
  status,
  range,
  selectable,
  disabled,
  preview,
  instant = false,
  priceLabel = null,
  picked = false,
  focused = false,
  dragSelected = false,
  onSelect,
  onHover,
  onPointerDownDay,
  onPointerEnterDay,
  onPointerUpDay,
  labelFa,
}: Props) {
  const label = labelFa ?? toPersianDigits(day);
  const className = [
    'bc-day',
    `bc-day--${status}`,
    range === 'start' ? 'bc-day--range-start' : '',
    range === 'end' ? 'bc-day--range-end' : '',
    range === 'middle' ? 'bc-day--range-middle' : '',
    preview ? 'bc-day--preview' : '',
    disabled ? 'bc-day--disabled' : '',
    instant ? 'bc-day--instant' : '',
    priceLabel ? 'bc-day--has-price' : '',
    picked ? 'bc-day--picked' : '',
    focused ? 'bc-day--focused' : '',
    dragSelected ? 'bc-day--drag-selected' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const extras = [
    instant ? 'رزرو آنی' : '',
    priceLabel ? `قیمت ${priceLabel}` : '',
    picked ? 'انتخاب‌شده' : '',
    focused ? 'فعال' : '',
  ]
    .filter(Boolean)
    .join('، ');
  const aria = `${day}، ${statusLabel(status)}${extras ? `، ${extras}` : ''}${range === 'start' ? '، ورود' : ''}${range === 'end' ? '، خروج' : ''}`;

  const inner = (
    <>
      <span className="bc-day__num">{label}</span>
      {priceLabel ? <span className="bc-day__price">{priceLabel}</span> : null}
      {instant ? (
        <span className="bc-day__instant-mark" aria-hidden title="رزرو آنی">
          <IconStar size={10} filled />
        </span>
      ) : null}
    </>
  );

  const pointerProps = {
    onPointerDown: (e: PointerEvent) => onPointerDownDay?.(iso, e),
    onPointerEnter: (e: PointerEvent) => {
      onPointerEnterDay?.(iso, e);
      onHover?.(iso);
    },
    onPointerUp: (e: PointerEvent) => onPointerUpDay?.(iso, e),
  };

  if (!selectable || (disabled && !range && status !== 'confirmed' && status !== 'pending' && status !== 'waiting_payment' && status !== 'hold')) {
    // Still allow pointer on booked for host inspect if handlers provided
    if (onPointerDownDay || onSelect) {
      return (
        <button
          type="button"
          className={className}
          aria-label={aria}
          onClick={() => onSelect?.(iso)}
          {...pointerProps}
        >
          {inner}
        </button>
      );
    }
    return (
      <span className={className} aria-label={aria} aria-disabled="true">
        {inner}
      </span>
    );
  }

  return (
    <button
      type="button"
      className={className}
      disabled={disabled && !onSelect}
      aria-label={aria}
      aria-pressed={range === 'start' || range === 'end' || range === 'middle' || picked || instant || focused || dragSelected}
      onClick={() => onSelect?.(iso)}
      onMouseEnter={() => onHover?.(iso)}
      onFocus={() => onHover?.(iso)}
      onBlur={() => onHover?.(null)}
      {...pointerProps}
    >
      {inner}
    </button>
  );
}
