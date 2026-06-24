import { useEffect, useMemo, useState, type MouseEvent } from 'react';
import { en } from '../i18n/en';
import { compareIso, normalizeIso, todayLocalIso, toIsoDate } from '../utils/dates';

export type DayStatus = 'available' | 'blocked' | 'pending' | 'confirmed' | 'reserved' | 'past' | 'outside';
export type AvailabilityMap = Record<string, 'available' | 'blocked' | 'pending' | 'confirmed' | 'reserved'>;

type MonthRef = { year: number; month: number };

type Props = {
  year: number;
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

const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export function toIso(y: number, m: number, d: number) {
  return toIsoDate(y, m, d);
}
function nextMonth(year: number, month: number): MonthRef {
  if (month >= 12) return { year: year + 1, month: 1 };
  return { year, month: month + 1 };
}

function prevMonth(year: number, month: number): MonthRef {
  if (month <= 1) return { year: year - 1, month: 12 };
  return { year, month: month - 1 };
}

function buildMonthGrid(year: number, month: number, days: AvailabilityMap, today: string) {
  const first = new Date(year, month - 1, 1);
  const startPad = first.getDay();
  const daysInMonth = new Date(year, month, 0).getDate();
  const grid: Array<{ iso: string; day: number; status: DayStatus } | null> = [];

  for (let i = 0; i < startPad; i++) grid.push(null);
  for (let d = 1; d <= daysInMonth; d++) {
    const iso = toIso(year, month, d);
    let status: DayStatus = days[iso] ?? 'available';
    if (compareIso(iso, today) < 0) status = 'past';
    grid.push({ iso, day: d, status });  }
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

export function AvailabilityCalendar({  year,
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
  const legend = showLegend ?? variant === 'host';  const [hoverDate, setHoverDate] = useState<string | null>(null);

  useEffect(() => {
    if (checkOut) setHoverDate(null);
  }, [checkOut]);

  useEffect(() => {
    if (!checkIn) setHoverDate(null);
  }, [checkIn]);
  const monthList = useMemo((): MonthRef[] => {
    const first: MonthRef = { year, month };
    if (months === 1) return [first];
    return [first, nextMonth(year, month)];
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
      'avail-calendar__day',      `avail-calendar__day--${status}`,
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
    const hoverHandlers =
      selectable && checkIn && !checkOut
        ? { onMouseEnter: () => handleDayHover(cell.iso) }
        : {};
    if (!selectable) {
      return (
        <span key={cell.iso} className={className} aria-label={`${cell.day}, ${cell.status}`}>
          {cell.day}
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
          {cell.day}
        </button>
      );
    }

    if (disabled && (bookedDisplay || cell.status === 'blocked' || cell.status === 'past')) {
      return (
        <span key={cell.iso} className={className} aria-label={`${cell.day}, ${cell.status}`}>
          {cell.day}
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
        {cell.day}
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
            const p = prevMonth(year, month);
            onMonthChange?.(p.year, p.month);
          }}
          aria-label="Previous month"
        >
          ‹
        </button>
        <div className="avail-calendar__titles">
          {monthList.map((m) => (
            <strong key={`${m.year}-${m.month}`}>
              {MONTH_NAMES[m.month - 1]} {m.year}
            </strong>
          ))}
        </div>
        <button
          type="button"
          className="avail-calendar__nav"
          onClick={() => {
            const n = nextMonth(year, month);
            onMonthChange?.(n.year, n.month);
          }}
          aria-label="Next month"
        >
          ›
        </button>
      </div>

      <div
        className={months === 2 ? 'avail-calendar__months' : 'avail-calendar__months avail-calendar__months--single'}
        onMouseLeave={selectable && checkIn && !checkOut ? handleGridMouseLeave : undefined}
      >
        {monthList.map((m) => {
          const cells = buildMonthGrid(m.year, m.month, days, today);
          return (
            <div key={`${m.year}-${m.month}`} className="avail-calendar__month">
              <div className="avail-calendar__weekdays">
                {WEEKDAYS.map((w, i) => (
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

export function monthBounds(year: number, month: number) {
  const from = toIso(year, month, 1);
  const last = new Date(year, month, 0).getDate();
  const to = toIso(year, month, last);
  return { from, to };
}

export function dualMonthBounds(year: number, month: number) {
  const from = toIso(year, month, 1);
  const second = nextMonth(year, month);
  const last = new Date(second.year, second.month, 0).getDate();
  const to = toIso(second.year, second.month, last);
  return { from, to };
}
