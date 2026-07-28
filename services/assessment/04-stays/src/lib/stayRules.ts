/**
 * Per-listing stay / booking-window rules (platform defaults as fallback).
 */

import { nightsBetween } from './bookingHelpers.js';
import type { PlatformBookingSettings } from './platformBookingSettings.js';

export type ListingStayRules = {
  minimum_stay: number;
  maximum_stay: number | null;
  advance_notice_days: number;
  allow_same_day_booking: boolean;
  booking_window_days: number | null;
  preparation_time_days: number;
};

export type StayRuleCode =
  | 'MIN_STAY'
  | 'MAX_STAY'
  | 'ADVANCE_NOTICE'
  | 'SAME_DAY_FORBIDDEN'
  | 'OUTSIDE_BOOKING_WINDOW'
  | 'INVALID_DATES';

export type StayRuleViolation = {
  code: StayRuleCode;
  message: string;
};

export type ListingStayRuleFields = {
  minimum_stay?: number | null;
  maximum_stay?: number | null;
  advance_notice_days?: number | null;
  allow_same_day_booking?: boolean | null;
  booking_window_days?: number | null;
  preparation_time_days?: number | null;
};

function todayIso(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function addDaysIso(iso: string, days: number): string {
  const dt = new Date(`${iso}T12:00:00`);
  dt.setDate(dt.getDate() + days);
  return todayIso(dt);
}

function asNullableNum(v: unknown): number | null | undefined {
  if (v === undefined) return undefined;
  if (v === null || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

/** Null / missing listing fields inherit platform defaults. */
export function resolveListingStayRules(
  listing: ListingStayRuleFields | null | undefined,
  platform: PlatformBookingSettings,
): ListingStayRules {
  const l = listing ?? {};
  return {
    minimum_stay:
      l.minimum_stay != null && Number(l.minimum_stay) > 0
        ? Math.floor(Number(l.minimum_stay))
        : platform.minimum_stay,
    maximum_stay:
      l.maximum_stay != null && Number(l.maximum_stay) > 0
        ? Math.floor(Number(l.maximum_stay))
        : platform.maximum_stay,
    advance_notice_days:
      l.advance_notice_days != null && Number(l.advance_notice_days) >= 0
        ? Math.floor(Number(l.advance_notice_days))
        : platform.advance_notice_days,
    allow_same_day_booking:
      l.allow_same_day_booking != null
        ? Boolean(l.allow_same_day_booking)
        : platform.allow_same_day_booking,
    booking_window_days:
      l.booking_window_days != null && Number(l.booking_window_days) > 0
        ? Math.floor(Number(l.booking_window_days))
        : platform.booking_window_days,
    preparation_time_days:
      l.preparation_time_days != null && Number(l.preparation_time_days) >= 0
        ? Math.floor(Number(l.preparation_time_days))
        : 0,
  };
}

export function earliestBookableCheckIn(rules: ListingStayRules, today = todayIso()): string {
  let day = today;
  if (!rules.allow_same_day_booking) day = addDaysIso(today, 1);
  if (rules.advance_notice_days > 0) day = addDaysIso(today, rules.advance_notice_days);
  return day;
}

export function latestBookableCheckIn(rules: ListingStayRules, today = todayIso()): string | null {
  if (rules.booking_window_days == null) return null;
  return addDaysIso(today, rules.booking_window_days);
}

/** Validate check-in / check-out against stay rules (not inventory). */
export function validateStayRules(
  checkIn: string,
  checkOut: string,
  rules: ListingStayRules,
  now = new Date(),
): StayRuleViolation | null {
  const nights = nightsBetween(checkIn, checkOut);
  if (nights < 1) {
    return { code: 'INVALID_DATES', message: 'تاریخ خروج باید بعد از ورود باشد' };
  }

  if (nights < rules.minimum_stay) {
    return {
      code: 'MIN_STAY',
      message: `حداقل اقامت ${rules.minimum_stay} شب است (انتخاب شما: ${nights} شب)`,
    };
  }
  if (rules.maximum_stay != null && nights > rules.maximum_stay) {
    return {
      code: 'MAX_STAY',
      message: `حداکثر اقامت ${rules.maximum_stay} شب است (انتخاب شما: ${nights} شب)`,
    };
  }

  const today = todayIso(now);
  const earliest = earliestBookableCheckIn(rules, today);
  if (checkIn < earliest) {
    if (!rules.allow_same_day_booking && checkIn === today) {
      return {
        code: 'SAME_DAY_FORBIDDEN',
        message: 'رزرو همان‌روز برای این آگهی مجاز نیست',
      };
    }
    return {
      code: 'ADVANCE_NOTICE',
      message:
        rules.advance_notice_days > 0
          ? `ورود باید حداقل ${rules.advance_notice_days} روز جلوتر باشد`
          : 'این تاریخ برای ورود خیلی زود است',
    };
  }

  const latest = latestBookableCheckIn(rules, today);
  if (latest && checkIn > latest) {
    return {
      code: 'OUTSIDE_BOOKING_WINDOW',
      message: `فقط تا ${rules.booking_window_days} روز آینده می‌توان رزرو کرد`,
    };
  }

  return null;
}

/** Normalize PUT body fields (undefined = leave unchanged; null = clear to platform inherit). */
export function parseStayRulePatch(body: Record<string, unknown>): {
  minimum_stay: number | null | undefined;
  maximum_stay: number | null | undefined;
  advance_notice_days: number | null | undefined;
  allow_same_day_booking: boolean | null | undefined;
  booking_window_days: number | null | undefined;
  preparation_time_days: number | null | undefined;
} {
  return {
    minimum_stay:
      'minimum_stay' in body ? asNullableNum(body.minimum_stay) : undefined,
    maximum_stay:
      'maximum_stay' in body ? asNullableNum(body.maximum_stay) : undefined,
    advance_notice_days:
      'advance_notice_days' in body ? asNullableNum(body.advance_notice_days) : undefined,
    allow_same_day_booking:
      'allow_same_day_booking' in body
        ? body.allow_same_day_booking == null
          ? null
          : Boolean(body.allow_same_day_booking)
        : undefined,
    booking_window_days:
      'booking_window_days' in body ? asNullableNum(body.booking_window_days) : undefined,
    preparation_time_days:
      'preparation_time_days' in body ? asNullableNum(body.preparation_time_days) : undefined,
  };
}
