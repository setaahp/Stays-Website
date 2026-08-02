import { useEffect, useMemo, useState, type KeyboardEvent, type MouseEvent } from 'react';
import { IconChevronLeft, IconChevronRight } from '../../design-system/icons';
import { useI18n } from '../../i18n/LocaleContext';
import { compareIso, todayLocalIso } from '../../utils/dates';
import {
  formatJalaliMonthTitle,
  JALALI_WEEKDAYS_SHORT,
  jalaliMonthLength,
  jalaliToIso,
  jalaliWeekdayIndex,
  nextJalaliMonth,
  prevJalaliMonth,
} from '../../utils/jalaali';
import {
  buildNightIndex,
  canSelectDate,
  emptyAvailabilityModel,
  getDayStatus,
  hoverPreviewAllowed,
  mergeSettings,
  rangeRole,
  selectDateRange,
  type AvailabilityModel,
  type DayStatus,
} from '../engine';
import { useCalendarMonths } from '../hooks/useCalendarMonths';
import { CalendarDayCell } from './CalendarDayCell';

type MonthRef = { year: number; month: number };

export type BookingCalendarProps = {
  year: number;
  month: number;
  /** Force month count; otherwise responsive. */
  months?: 1 | 2;
  model?: AvailabilityModel;
  checkIn?: string;
  checkOut?: string;
  onMonthChange?: (year: number, month: number) => void;
  onSelectDate?: (date: string) => void;
  /** Controlled selection handler — receives engine result. */
  onSelectionChange?: (next: { checkIn: string; checkOut: string; completed: boolean; error?: string }) => void;
  selectable?: boolean;
  showLegend?: boolean;
  variant?: 'guest' | 'host' | 'search';
  compact?: boolean;
  mini?: boolean;
  /** Host tools: allow clicking blocked/confirmed for inspection. */
  allowInspectUnavailable?: boolean;
  /** Host markers: selective instant nights */
  instantDates?: string[];
  /** Host markers: custom night prices */
  priceByDate?: Record<string, number>;
  /** Host markers: multi-select for batch price */
  pickedDates?: string[];
  /** Currently focused / last-tapped day */
  focusDate?: string | null;
  /** Dates highlighted during drag-select */
  dragSelectedDates?: string[];
  onPointerDownDay?: (iso: string, e: React.PointerEvent) => void;
  onPointerEnterDay?: (iso: string, e: React.PointerEvent) => void;
  onPointerUpDay?: (iso: string, e: React.PointerEvent) => void;
};

function buildJalaliMonthGrid(year: number, month: number) {
  const startPad = jalaliWeekdayIndex(year, month, 1);
  const daysInMonth = jalaliMonthLength(year, month);
  const grid: Array<{ iso: string; day: number } | null> = [];
  for (let i = 0; i < startPad; i++) grid.push(null);
  for (let d = 1; d <= daysInMonth; d++) {
    grid.push({ iso: jalaliToIso(year, month, d), day: d });
  }
  return grid;
}

function shortPriceLabel(n: number): string {
  if (!Number.isFinite(n) || n <= 0) return '';
  if (n >= 1_000_000) {
    const v = n / 1_000_000;
    return `${v % 1 === 0 ? v.toFixed(0) : v.toFixed(1)}م`;
  }
  if (n >= 1000) return `${Math.round(n / 1000)}ه`;
  return String(Math.round(n));
}

export function BookingCalendar({
  year,
  month,
  months: monthsProp,
  model: modelProp,
  checkIn = '',
  checkOut = '',
  onMonthChange,
  onSelectDate,
  onSelectionChange,
  selectable = false,
  showLegend,
  variant = 'guest',
  compact = false,
  mini = false,
  allowInspectUnavailable = false,
  instantDates,
  priceByDate,
  pickedDates,
  focusDate,
  dragSelectedDates,
  onPointerDownDay,
  onPointerEnterDay,
  onPointerUpDay,
}: BookingCalendarProps) {
  const { m } = useI18n();
  const months = useCalendarMonths(monthsProp);
  const today = todayLocalIso();
  const model = modelProp ?? emptyAvailabilityModel();
  const settings = mergeSettings(model.settings);
  const index = useMemo(() => buildNightIndex(model), [model]);
  const selection = useMemo(() => ({ checkIn, checkOut }), [checkIn, checkOut]);
  const [hoverDate, setHoverDate] = useState<string | null>(null);
  const legend = showLegend ?? variant === 'host';
  const instantSet = useMemo(() => new Set((instantDates ?? []).map((d) => d.slice(0, 10))), [instantDates]);
  const pickedSet = useMemo(() => new Set((pickedDates ?? []).map((d) => d.slice(0, 10))), [pickedDates]);
  const dragSet = useMemo(
    () => new Set((dragSelectedDates ?? []).map((d) => d.slice(0, 10))),
    [dragSelectedDates],
  );
  const focusIso = focusDate ? focusDate.slice(0, 10) : null;
  const prices = priceByDate ?? {};

  useEffect(() => {
    if (checkOut || !checkIn) setHoverDate(null);
  }, [checkIn, checkOut]);

  const monthList = useMemo((): MonthRef[] => {
    const first: MonthRef = { year, month };
    if (months === 1) return [first];
    const n = nextJalaliMonth(year, month);
    return [first, { year: n.year, month: n.month }];
  }, [year, month, months]);

  const dayStatus = (iso: string): DayStatus =>
    getDayStatus(iso, index, settings, model.availableFrom, today);

  const isDisabled = (iso: string, status: DayStatus) => {
    if (!selectable) return true;
    if (allowInspectUnavailable) return false;
    if (status === 'past' || status === 'outside') return true;
    // Selected range stays clickable to restart
    const role = rangeRole(iso, checkIn, checkOut, null);
    if (role && checkIn && checkOut) return false;
    return !canSelectDate(iso, selection, model);
  };

  const handleSelect = (iso: string) => {
    if (onSelectionChange) {
      onSelectionChange(selectDateRange(iso, selection, model));
      return;
    }
    onSelectDate?.(iso);
  };

  const handleHover = (iso: string | null) => {
    if (!selectable || !checkIn || checkOut) {
      setHoverDate(null);
      return;
    }
    if (!iso) {
      setHoverDate(null);
      return;
    }
    if (hoverPreviewAllowed(iso, selection, model)) setHoverDate(iso);
    else setHoverDate(null);
  };

  const handleGridLeave = (e: MouseEvent<HTMLDivElement>) => {
    const related = e.relatedTarget as Node | null;
    if (!e.currentTarget.contains(related)) setHoverDate(null);
  };

  const onKeyNav = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!selectable || !onMonthChange) return;
    if (e.key === 'PageDown') {
      e.preventDefault();
      const n = nextJalaliMonth(year, month);
      onMonthChange(n.year, n.month);
    } else if (e.key === 'PageUp') {
      e.preventDefault();
      const p = prevJalaliMonth(year, month);
      onMonthChange(p.year, p.month);
    }
  };

  const rootClass = [
    'bc-calendar',
    'avail-calendar', // legacy layout hooks in sabat.css / styles.css
    compact ? 'bc-calendar--compact avail-calendar--compact' : '',
    mini ? 'bc-calendar--mini avail-calendar--mini' : '',
    months === 2 ? 'bc-calendar--dual avail-calendar--dual' : '',
    `bc-calendar--${variant}`,
    variant === 'guest' ? 'avail-calendar--guest' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div
      className={rootClass}
      role="application"
      aria-label="تقویم رزرو"
      onKeyDown={onKeyNav}
    >
      <div className="bc-calendar__head">
        {/*
          Calendar root is direction:rtl — first flex item sits on the RIGHT.
          RTL mirror of LTR: right control = earlier month, left control = later month.
        */}
        <button
          type="button"
          className="bc-calendar__nav bc-calendar__nav--prev"
          onClick={() => {
            const p = prevJalaliMonth(year, month);
            onMonthChange?.(p.year, p.month);
          }}
          aria-label="ماه قبل"
        >
          <IconChevronRight size={18} />
        </button>
        <div className="bc-calendar__titles">
          {monthList.map((mm) => (
            <strong key={`${mm.year}-${mm.month}`}>{formatJalaliMonthTitle(mm.year, mm.month)}</strong>
          ))}
        </div>
        <button
          type="button"
          className="bc-calendar__nav bc-calendar__nav--next"
          onClick={() => {
            const n = nextJalaliMonth(year, month);
            onMonthChange?.(n.year, n.month);
          }}
          aria-label="ماه بعد"
        >
          <IconChevronLeft size={18} />
        </button>
      </div>

      <div
        className={
          months === 2
            ? 'bc-calendar__months'
            : 'bc-calendar__months bc-calendar__months--single'
        }
        onMouseLeave={selectable && checkIn && !checkOut ? handleGridLeave : undefined}
      >
        {monthList.map((mm) => {
          const cells = buildJalaliMonthGrid(mm.year, mm.month);
          return (
            <div key={`${mm.year}-${mm.month}`} className="bc-calendar__month" role="grid" aria-label={formatJalaliMonthTitle(mm.year, mm.month)}>
              <div className="bc-calendar__weekdays" role="row">
                {JALALI_WEEKDAYS_SHORT.map((w, i) => (
                  <span key={`${mm.month}-${i}`} role="columnheader">
                    {w}
                  </span>
                ))}
              </div>
              <div className="bc-calendar__grid" role="rowgroup">
                {cells.map((cell, i) => {
                  if (!cell) {
                    return (
                      <span
                        key={`e-${mm.month}-${i}`}
                        className="bc-day bc-day--outside"
                        aria-hidden
                      />
                    );
                  }
                  const status = dayStatus(cell.iso);
                  const role = rangeRole(cell.iso, checkIn, checkOut, hoverDate);
                  const preview =
                    Boolean(hoverDate) &&
                    !checkOut &&
                    Boolean(checkIn) &&
                    role !== null &&
                    compareIso(cell.iso, checkIn) > 0;
                  const disabled = isDisabled(cell.iso, status);
                  const priceVal = prices[cell.iso];
                  return (
                    <CalendarDayCell
                      key={cell.iso}
                      iso={cell.iso}
                      day={cell.day}
                      status={status}
                      range={role}
                      selectable={selectable}
                      disabled={disabled}
                      preview={preview}
                      instant={instantSet.has(cell.iso)}
                      priceLabel={priceVal != null ? shortPriceLabel(Number(priceVal)) : null}
                      picked={pickedSet.has(cell.iso)}
                      focused={focusIso === cell.iso}
                      dragSelected={dragSet.has(cell.iso)}
                      onSelect={handleSelect}
                      onHover={handleHover}
                      onPointerDownDay={onPointerDownDay}
                      onPointerEnterDay={onPointerEnterDay}
                      onPointerUpDay={onPointerUpDay}
                    />
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {legend && (
        <div className="bc-calendar__legend" aria-hidden={false}>
          <span>
            <i className="bc-dot bc-dot--available" /> {m.calendar.available}
          </span>
          <span>
            <i className="bc-dot bc-dot--pending" /> {m.calendar.pending}
            <i className="bc-dot bc-dot--waiting_payment" /> در انتظار پرداخت
          </span>
          <span>
            <i className="bc-dot bc-dot--confirmed" /> {m.calendar.confirmed}
          </span>
          <span>
            <i className="bc-dot bc-dot--blocked" /> {m.calendar.blocked}
          </span>
          {(instantDates?.length ?? 0) > 0 && (
            <span>
              <i className="bc-dot bc-dot--instant" /> {m.calendar.instantNight}
            </span>
          )}
          {Object.keys(prices).length > 0 && (
            <span>
              <i className="bc-dot bc-dot--priced" /> {m.calendar.customPrice}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
