/** Airbnb-style check-in / check-out selection — pure functions. */

import { compareIso, normalizeIso } from '../../utils/dates';
import {
  buildNightIndex,
  explainCheckInRuleFailure,
  explainRangeFailure,
  isCheckInAllowed,
  isCheckoutAllowed,
  isRangeValid,
  mergeSettings,
} from './occupancy';
import type { AvailabilityModel, RangeRole, SelectResult, SelectionState } from './types';
import type { StayRuleFailure } from './occupancy';

function modelIndex(model: AvailabilityModel) {
  return {
    index: buildNightIndex(model),
    settings: mergeSettings(model.settings),
    availableFrom: model.availableFrom,
  };
}

function ruleMeta(err: StayRuleFailure): { count?: number } | undefined {
  if ((err.code === 'MIN_STAY' || err.code === 'MAX_STAY') && err.count != null) {
    return { count: err.count };
  }
  return undefined;
}

/**
 * Click handler for date cells.
 * 1) No selection or complete range → new check-in
 * 2) Check-in only → check-out if valid, else new check-in
 */
export function selectDateRange(
  date: string,
  selection: SelectionState,
  model: AvailabilityModel,
): SelectResult {
  const picked = normalizeIso(date);
  const start = selection.checkIn ? normalizeIso(selection.checkIn) : '';
  const end = selection.checkOut ? normalizeIso(selection.checkOut) : '';
  const { index, settings, availableFrom } = modelIndex(model);

  if (!start || (start && end)) {
    const ruleErr = explainCheckInRuleFailure(picked, settings);
    if (ruleErr) {
      return {
        checkIn: start,
        checkOut: end,
        completed: false,
        error: ruleErr.message,
        errorCode: ruleErr.code,
        errorMeta: ruleMeta(ruleErr),
      };
    }
    if (!isCheckInAllowed(picked, index, settings, availableFrom)) {
      return {
        checkIn: start,
        checkOut: end,
        completed: false,
        error: 'این تاریخ برای ورود در دسترس نیست',
        errorCode: 'CHECKIN_UNAVAILABLE',
      };
    }
    return { checkIn: picked, checkOut: '', completed: false };
  }

  if (compareIso(picked, start) <= 0) {
    const ruleErr = explainCheckInRuleFailure(picked, settings);
    if (ruleErr) {
      return {
        checkIn: start,
        checkOut: '',
        completed: false,
        error: ruleErr.message,
        errorCode: ruleErr.code,
        errorMeta: ruleMeta(ruleErr),
      };
    }
    if (!isCheckInAllowed(picked, index, settings, availableFrom)) {
      return {
        checkIn: start,
        checkOut: '',
        completed: false,
        error: 'این تاریخ برای ورود در دسترس نیست',
        errorCode: 'CHECKIN_UNAVAILABLE',
      };
    }
    return { checkIn: picked, checkOut: '', completed: false };
  }

  const rangeErr = explainRangeFailure(start, picked, index, settings, availableFrom);
  if (rangeErr) {
    return {
      checkIn: start,
      checkOut: '',
      completed: false,
      error: rangeErr.message,
      errorCode: rangeErr.code,
      errorMeta: ruleMeta(rangeErr),
    };
  }

  if (!isCheckoutAllowed(start, picked, index, settings, availableFrom)) {
    return {
      checkIn: start,
      checkOut: '',
      completed: false,
      error: 'بازه انتخابی با شب‌های رزروشده تداخل دارد',
      errorCode: 'DATE_CONFLICT',
    };
  }

  return { checkIn: start, checkOut: picked, completed: true };
}

export function canSelectDate(
  iso: string,
  selection: SelectionState,
  model: AvailabilityModel,
): boolean {
  const day = normalizeIso(iso);
  const start = selection.checkIn ? normalizeIso(selection.checkIn) : '';
  const end = selection.checkOut ? normalizeIso(selection.checkOut) : '';
  const { index, settings, availableFrom } = modelIndex(model);

  if (!start || (start && end)) {
    return isCheckInAllowed(day, index, settings, availableFrom);
  }

  if (compareIso(day, start) <= 0) {
    return isCheckInAllowed(day, index, settings, availableFrom);
  }

  return isCheckoutAllowed(start, day, index, settings, availableFrom);
}

/** Inclusive visual range for Airbnb-style highlight (both endpoints painted). */
export function resolveRangeEnd(
  checkIn?: string,
  checkOut?: string,
  hoverDate?: string | null,
): string | null {
  const start = checkIn ? normalizeIso(checkIn) : '';
  if (!start) return null;
  if (checkOut) return normalizeIso(checkOut);
  if (hoverDate && compareIso(hoverDate, start) > 0) return normalizeIso(hoverDate);
  return null;
}

export function rangeRole(
  iso: string,
  checkIn?: string,
  checkOut?: string,
  hoverDate?: string | null,
): RangeRole {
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

/** Hover preview only when check-in is set and check-out is not. */
export function hoverPreviewAllowed(
  hoverIso: string,
  selection: SelectionState,
  model: AvailabilityModel,
): boolean {
  const start = selection.checkIn ? normalizeIso(selection.checkIn) : '';
  if (!start || selection.checkOut) return false;
  const hover = normalizeIso(hoverIso);
  if (compareIso(hover, start) <= 0) return false;
  return isRangeValid(
    start,
    hover,
    buildNightIndex(model),
    mergeSettings(model.settings),
    model.availableFrom,
  );
}
