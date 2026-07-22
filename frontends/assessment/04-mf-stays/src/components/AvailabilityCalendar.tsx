import { useEffect, useMemo, useState, type MouseEvent } from 'react';
import { en } from '../i18n/en';
import { compareIso, normalizeIso, todayLocalIso } from '../utils/dates';
import {
  formatJalaliMonthTitle,
  JALALI_WEEKDAYS_SHORT,
  jalaliDualMonthIsoBounds,
  jalaliMonthIsoBounds,
  jalaliMonthLength,
  jalaliToIso,
  jalaliWeekdayIndex,
  nextJalaliMonth,
  prevJalaliMonth,
  toPersianDigits,
} from '../utils/jalaali';

export type DayStatus = 'available' | 'blocked' | 'pending' | 'confirmed' | 'reserved' | 'past' | 'outside';
export type AvailabilityMap = Record<string, 'available' | 'blocked' | 'pending' | 'confirmed' | 'reserved'>;

type MonthRef = { year: number; month: number };

type Props = {
  /** Jalali year */
  year: number;
  /** Jalali month 1–12 */
  month: number;
  months?: 1 | 2;
  days: AvailabilityMap;
  onMonthChange?: (year: number, month: number) => void;
  selectable?: boolean;
  variant?: 'host' | 'guest';
  showLegend?: boolean;
  checkIn?: string;
  checkOut?: string;
  onSelectDate?: (date: string) => void;
  /** When set, overrides default disabled rules (e.g. allow checkout on turnover days). */
  canSelectDate?: (iso: string, status: DayStatus) => boolean;
  compact?: boolean;
  mini?: boolean;
};

/** @deprecated Prefer jalaliToIso — kept for callers that still import `toIso`. */
export function toIso(y: number, m: number, d: number) {
  return jalaliToIso(y, m, d);
}

function buildJalaliMonthGrid(year: number, month: number, days: AvailabilityMap, today: string) {
  const startPad = jalaliWeekdayIndex(year, month, 1);
  const daysInMonth = jalaliMonthLength(year, month);
  const grid: Array<{ iso: string; day: number; status: DayStatus } | null> = [];

  for (let i = 0; i < startPad; i++) grid.push(null);
  for (let d = 1; d <= daysInMonth; d++) {
    const iso = jalaliToIso(year, month, d);
    let status: DayStatus = days[iso] ?? 'available';
    if (compareIso(iso, today) < 0) status = 'past';
    grid.push({ iso, day: d, status });
  }
  return grid;
}

function resolveRangeEnd(checkIn?: string, checkOut?: string, hoverDate?: string | null): string | null {
  const start = checkIn ? normalizeIso(checkIn) : '';
  if (!start) return null;
  if (checkOut) return normalizeIso(checkOut);
  if (hoverDate && compareIso(hoverDate, start) > 0) return normalizeIso(hoverDate);
  return null;
}

/** Inclusive visual range: check-in through check-out (both endpoints highlighted). */
export function rangeRole(
  iso: string,
  checkIn?: string,
  checkOut?: string,
  hoverDate?: string | null,
) {
  const day = normalizeIso(iso);
  if (!checkIn) return null;
  const start = normalizeIso(checkIn);
  const end = resolveRangeEnd(checkIn, checkOut, hoverDate);
  if (!end) return day === start ? 'start' : null;
  if (compareIso(day, start) < 0 || compareIso(day, end) > 0) return null;
  if (day === start && day === end) return 'start';
  if (day === start) return 'start';
  if (day === end) return 'end';
  return 'middle';
}

export function AvailabilityCalendar({
  year,
  month,
  months = 1,
  days,
  onMonthChange,
  selectable = false,
  variant = 'host',
  showLegend,
  checkIn,
  checkOut,
  onSelectDate,
  canSelectDate,
  compact = false,
  mini = false,
}: Props) {
  const today = todayLocalIso();
  const legend = showLegend ?? variant === 'host';
  const [hoverDate, setHoverDate] = useState<string | null>(null);

  useEffect(() => {
    if (checkOut) setHoverDate(null);
  }, [checkOut]);

  useEffect(() => {
    if (!checkIn) setHoverDate(null);
  }, [checkIn]);

  const monthList = useMemo((): MonthRef[] => {
    const first: MonthRef = { year, month };
    if (months === 1) return [first];
    const n = nextJalaliMonth(year, month);
    return [first, { year: n.year, month: n.month }];
  }, [year, month, months]);

  const isConfirmed = (status: DayStatus) => status === 'confirmed';
  const isReserved = (status: DayStatus) => status === 'reserved';
  const isMyPending = (status: DayStatus) => status === 'pending';

  const isDisabled = (status: DayStatus, iso: string) => {
    if (!selectable || status === 'past') return true;
    const inCurrentRange = rangeRole(iso, checkIn, checkOut, null) !== null;
    if (checkIn && checkOut && inCurrentRange) return false;
    if (canSelectDate) return !canSelectDate(iso, status);
    return (
      status === 'blocked' ||
      isConfirmed(status) ||
      isReserved(status) ||
      isMyPending(status)
    );
  };

  const isBookedStyle = (status: DayStatus, iso: string) => {
    const range = rangeRole(iso, checkIn, checkOut, hoverDate);
    if (range === 'start' || range === 'end' || range === 'middle') return false;
    return isConfirmed(status) || isReserved(status) || isMyPending(status);
  };

  const dayClass = (status: DayStatus, iso: string) => {
    const range = rangeRole(iso, checkIn, checkOut, hoverDate);
    return [
      'avail-calendar__day',
      `avail-calendar__day--${status}`,
      isBookedStyle(status, iso) ? 'avail-calendar__day--booked' : '',
      range === 'start' ? 'avail-calendar__day--range-start' : '',
      range === 'end' ? 'avail-calendar__day--range-end' : '',
      range === 'middle' ? 'avail-calendar__day--range-middle' : '',
    ]
      .filter(Boolean)
      .join(' ');
  };

  const handleDayHover = (iso: string) => {
    if (!selectable || !checkIn || checkOut) return;
    const start = normalizeIso(checkIn);
    if (compareIso(iso, start) > 0) setHoverDate(normalizeIso(iso));
  };

  const handleGridMouseLeave = (e: MouseEvent<HTMLDivElement>) => {
    const related = e.relatedTarget as Node | null;
    if (!e.currentTarget.contains(related)) setHoverDate(null);
  };

  const renderDay = (cell: { iso: string; day: number; status: DayStatus }) => {
    const range = rangeRole(cell.iso, checkIn, checkOut, hoverDate);
    const inRange = range !== null;
    const disabled = isDisabled(cell.status, cell.iso);
    const bookedDisplay = isBookedStyle(cell.status, cell.iso);
    const className = dayClass(cell.status, cell.iso);
    const label = toPersianDigits(cell.day);
    const hoverHandlers =
      selectable && checkIn && !checkOut
        ? { onMouseEnter: () => handleDayHover(cell.iso) }
        : {};
    if (!selectable) {
      return (
        <span key={cell.iso} className={className} aria-label={`${cell.day}, ${cell.status}`}>
          {label}
        </span>
      );
    }

    if (inRange) {
      return (
        <button
          key={cell.iso}
          type="button"
          disabled={disabled}
          className={className}
          onClick={() => onSelectDate?.(cell.iso)}
          {...hoverHandlers}
        >
          {label}
        </button>
      );
    }

    if (disabled && (bookedDisplay || cell.status === 'blocked' || cell.status === 'past')) {
      return (
        <span key={cell.iso} className={className} aria-label={`${cell.day}, ${cell.status}`}>
          {label}
        </span>
      );
    }

    return (
      <button
        key={cell.iso}
        type="button"
        disabled={disabled}
        className={className}
        onClick={() => onSelectDate?.(cell.iso)}
        {...hoverHandlers}
      >
        {label}
      </button>
    );
  };

  const rootClass = [
    'avail-calendar',
    compact ? 'avail-calendar--compact' : '',
    mini ? 'avail-calendar--mini' : '',
    months === 2 ? 'avail-calendar--dual' : '',
    variant === 'guest' ? 'avail-calendar--guest' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={rootClass}>
      <div className="avail-calendar__head">
        <button
          type="button"
          className="avail-calendar__nav"
          onClick={() => {
            const p = prevJalaliMonth(year, month);
            onMonthChange?.(p.year, p.month);
          }}
          aria-label="ماه قبل"
        >
          ‹
        </button>
        <div className="avail-calendar__titles">
          {monthList.map((m) => (
            <strong key={`${m.year}-${m.month}`}>{formatJalaliMonthTitle(m.year, m.month)}</strong>
          ))}
        </div>
        <button
          type="button"
          className="avail-calendar__nav"
          onClick={() => {
            const n = nextJalaliMonth(year, month);
            onMonthChange?.(n.year, n.month);
          }}
          aria-label="ماه بعد"
        >
          ›
        </button>
      </div>

      <div
        className={months === 2 ? 'avail-calendar__months' : 'avail-calendar__months avail-calendar__months--single'}
        onMouseLeave={selectable && checkIn && !checkOut ? handleGridMouseLeave : undefined}
      >
        {monthList.map((m) => {
          const cells = buildJalaliMonthGrid(m.year, m.month, days, today);
          return (
            <div key={`${m.year}-${m.month}`} className="avail-calendar__month">
              <div className="avail-calendar__weekdays">
                {JALALI_WEEKDAYS_SHORT.map((w, i) => (
                  <span key={`${m.month}-${i}`}>{w}</span>
                ))}
              </div>
              <div className="avail-calendar__grid">
                {cells.map((cell, i) =>
                  cell ? (
                    renderDay(cell)
                  ) : (
                    <span key={`empty-${m.month}-${i}`} className="avail-calendar__day avail-calendar__day--outside" />
                  ),
                )}
              </div>
            </div>
          );
        })}
      </div>
      {legend && (
        <div className="avail-calendar__legend">
          <span>
            <i className="dot dot--available" /> {en.calendar.available}
          </span>
          <span>
            <i className="dot dot--pending" /> {en.calendar.pending}
          </span>
          <span>
            <i className="dot dot--confirmed" /> {en.calendar.confirmed}
          </span>
          <span>
            <i className="dot dot--reserved" /> {en.calendar.reserved}
          </span>
          <span>
            <i className="dot dot--blocked" /> {en.calendar.blocked}
          </span>
        </div>
      )}
    </div>
  );
}

/** Gregorian ISO bounds for a Jalali month (availability fetch). */
export function monthBounds(year: number, month: number) {
  return jalaliMonthIsoBounds(year, month);
}

export function dualMonthBounds(year: number, month: number) {
  return jalaliDualMonthIsoBounds(year, month);
}
