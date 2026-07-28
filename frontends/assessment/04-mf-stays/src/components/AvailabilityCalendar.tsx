/**
 * Compatibility facade — all calendar UI goes through the new BookingCalendar engine.
 * Prefer importing from `../bookingCalendar` in new code.
 */

import { useMemo } from 'react';
import {
  BookingCalendar,
  dualMonthBounds,
  emptyAvailabilityModel,
  monthBounds,
  rangeRole,
  type AvailabilityModel,
  type DayStatus as EngineDayStatus,
} from '../bookingCalendar';

/** @deprecated Use Engine DayStatus from bookingCalendar */
export type DayStatus = EngineDayStatus | 'reserved' | 'outside';
export type AvailabilityMap = Record<
  string,
  'available' | 'blocked' | 'pending' | 'confirmed' | 'reserved'
>;

type Props = {
  year: number;
  month: number;
  months?: 1 | 2;
  days?: AvailabilityMap;
  model?: AvailabilityModel;
  onMonthChange?: (year: number, month: number) => void;
  selectable?: boolean;
  variant?: 'host' | 'guest' | 'search';
  showLegend?: boolean;
  checkIn?: string;
  checkOut?: string;
  onSelectDate?: (date: string) => void;
  canSelectDate?: (iso: string, status: DayStatus) => boolean;
  compact?: boolean;
  mini?: boolean;
  instantDates?: string[];
  priceByDate?: Record<string, number>;
  pickedDates?: string[];
  focusDate?: string | null;
  dragSelectedDates?: string[];
  onPointerDownDay?: (iso: string, e: React.PointerEvent) => void;
  onPointerEnterDay?: (iso: string, e: React.PointerEvent) => void;
  onPointerUpDay?: (iso: string, e: React.PointerEvent) => void;
};

/** Build a minimal model from a legacy day map (search / host tools). */
function modelFromDaysMap(days: AvailabilityMap): AvailabilityModel {
  const base = emptyAvailabilityModel();
  const confirmed: AvailabilityModel['bookings'] = [];
  const pending: AvailabilityModel['bookings'] = [];
  const holds: AvailabilityModel['holds'] = [];
  const blockedDates: string[] = [];

  for (const [iso, status] of Object.entries(days)) {
    if (status === 'blocked') blockedDates.push(iso);
    else if (status === 'confirmed') {
      confirmed.push({ checkIn: iso, checkOut: nextDay(iso), status: 'confirmed' });
    } else if (status === 'pending') {
      pending.push({ checkIn: iso, checkOut: nextDay(iso), status: 'pending' });
    } else if (status === 'reserved') {
      holds.push({ checkIn: iso, checkOut: nextDay(iso) });
    }
  }

  return {
    ...base,
    bookings: [...confirmed, ...pending],
    myPending: pending,
    holds,
    blockedDates,
    settings: { ...base.settings, lockPendingBookings: true },
  };
}

function nextDay(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, m - 1, d + 1);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
}

export function AvailabilityCalendar({
  year,
  month,
  months,
  days,
  model: modelProp,
  onMonthChange,
  selectable = false,
  variant = 'host',
  showLegend,
  checkIn,
  checkOut,
  onSelectDate,
  compact = false,
  mini = false,
  instantDates,
  priceByDate,
  pickedDates,
  focusDate,
  dragSelectedDates,
  onPointerDownDay,
  onPointerEnterDay,
  onPointerUpDay,
}: Props) {
  const model = useMemo(() => {
    if (modelProp) return modelProp;
    if (days && Object.keys(days).length) return modelFromDaysMap(days);
    return emptyAvailabilityModel();
  }, [modelProp, days]);

  return (
    <BookingCalendar
      year={year}
      month={month}
      months={months}
      model={model}
      checkIn={checkIn}
      checkOut={checkOut}
      onMonthChange={onMonthChange}
      onSelectDate={onSelectDate}
      selectable={selectable}
      showLegend={showLegend}
      variant={variant === 'search' ? 'search' : variant}
      compact={compact}
      mini={mini}
      allowInspectUnavailable={variant === 'host'}
      instantDates={instantDates}
      priceByDate={priceByDate}
      pickedDates={pickedDates}
      focusDate={focusDate}
      dragSelectedDates={dragSelectedDates}
      onPointerDownDay={onPointerDownDay}
      onPointerEnterDay={onPointerEnterDay}
      onPointerUpDay={onPointerUpDay}
    />
  );
}

/** @deprecated Prefer jalaliToIso */
export function toIso(y: number, m: number, d: number) {
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

export { rangeRole, monthBounds, dualMonthBounds };
