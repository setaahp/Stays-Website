/**
 * Rate limits for sensitive base-entity endpoints.
 * Login body uses `natcode` — account limiter keys on that field.
 */
import {
  WINDOW_15M,
  makeAccountLimiter,
  makeIpLimiter,
} from '@integrated-systems/auth-guards';

export const loginIpLimiter = makeIpLimiter('be_login_ip', {
  windowMs: WINDOW_15M,
  max: 20,
  okField: 'success',
});

/** Per-account: groups by natcode across source IPs (max 5 / 15 min). */
export const loginAccountLimiter = makeAccountLimiter(
  'be_login_account',
  ['natcode'],
  {
    windowMs: WINDOW_15M,
    max: 5,
    okField: 'success',
  },
);
