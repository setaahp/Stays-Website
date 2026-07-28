import { jalaliDualMonthIsoBounds, jalaliMonthIsoBounds } from '../utils/jalaali';

/** Gregorian ISO bounds for a Jalali month (availability fetch). */
export function monthBounds(year: number, month: number) {
  return jalaliMonthIsoBounds(year, month);
}

export function dualMonthBounds(year: number, month: number) {
  return jalaliDualMonthIsoBounds(year, month);
}
