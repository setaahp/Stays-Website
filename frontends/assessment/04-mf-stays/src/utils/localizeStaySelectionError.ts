import type { SelectResult } from '../bookingCalendar';

type Messages = {
  detail: {
    minNightsError: string;
    maxNightsError: string;
    dateConflictError: string;
    invalidCheckoutError: string;
    checkInUnavailable: string;
  };
};

/** Map calendar selection error codes to locale strings (Airbnb-style min-stay copy). */
export function localizeStaySelectionError(
  result: Pick<SelectResult, 'error' | 'errorCode' | 'errorMeta'>,
  m: Messages,
  t: (template: string, vars?: Record<string, string>) => string,
): string | null {
  if (!result.error && !result.errorCode) return null;
  const count = String(result.errorMeta?.count ?? '');
  switch (result.errorCode) {
    case 'MIN_STAY':
      return t(m.detail.minNightsError, { count });
    case 'MAX_STAY':
      return t(m.detail.maxNightsError, { count });
    case 'DATE_CONFLICT':
      return m.detail.dateConflictError;
    case 'INVALID_DATES':
      return m.detail.invalidCheckoutError;
    case 'CHECKIN_UNAVAILABLE':
      return m.detail.checkInUnavailable;
    default:
      return result.error ?? null;
  }
}
