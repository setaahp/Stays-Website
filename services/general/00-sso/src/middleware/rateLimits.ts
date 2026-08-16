import {
  WINDOW_15M,
  makeAccountLimiter,
  makeIpLimiter,
} from '@integrated-systems/auth-guards';

const faMsg = 'تعداد درخواست‌ها زیاد است. لطفاً بعداً تلاش کنید.';

export const ssoLoginIpLimiter = makeIpLimiter('sso_login_ip', {
  windowMs: WINDOW_15M,
  max: 20,
  okField: 'success',
  errorMessage: faMsg,
});

export const ssoLoginAccountLimiter = makeAccountLimiter(
  'sso_login_account',
  ['cellphone', 'username', 'login'],
  {
    windowMs: WINDOW_15M,
    max: 5,
    okField: 'success',
    errorMessage: faMsg,
  },
);

export const ssoRefreshIpLimiter = makeIpLimiter('sso_refresh_ip', {
  windowMs: WINDOW_15M,
  max: 60,
  okField: 'success',
  errorMessage: faMsg,
});
