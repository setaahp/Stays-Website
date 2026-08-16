/**
 * Rate limits for sensitive Stays endpoints — factory from @integrated-systems/auth-guards.
 */
import type { Request } from 'express';
import {
  WINDOW_15M,
  makeAccountLimiter,
  makeIpLimiter,
  makeRateLimiter,
  requestIp,
} from '@integrated-systems/auth-guards';

/** Login: per-IP — blocks credential stuffing from one source. */
export const loginIpLimiter = makeIpLimiter('login_ip', {
  windowMs: WINDOW_15M,
  max: 20,
  okField: 'ok',
});

/** Login: per-account — 5 attempts / 15 min across IPs. */
export const loginAccountLimiter = makeAccountLimiter(
  'login_account',
  ['login', 'email', 'cellphone', 'username'],
  { windowMs: WINDOW_15M, max: 5, okField: 'ok' },
);

/** Register: per-IP */
export const registerIpLimiter = makeIpLimiter('register_ip', {
  windowMs: WINDOW_15M,
  max: 10,
  okField: 'ok',
});

/** Token refresh: per-IP */
export const refreshIpLimiter = makeIpLimiter('refresh_ip', {
  windowMs: WINDOW_15M,
  max: 60,
  okField: 'ok',
});

/** Password change: per-IP + per-user when authenticated */
export const passwordIpLimiter = makeIpLimiter('password_ip', {
  windowMs: WINDOW_15M,
  max: 10,
  okField: 'ok',
});

export const passwordUserLimiter = makeRateLimiter('password_user', {
  windowMs: WINDOW_15M,
  max: 5,
  okField: 'ok',
  keyGenerator: (req) => {
    const uid = (req as Request & { authUser?: { id?: number } }).authUser?.id;
    return uid != null ? `pwd:user:${uid}` : `pwd:ip:${requestIp(req)}`;
  },
});

/** Demo/OTP-style verify: per-user */
export const verifyUserLimiter = makeRateLimiter('verify_user', {
  windowMs: WINDOW_15M,
  max: 10,
  okField: 'ok',
  keyGenerator: (req) => {
    const uid = (req as Request & { authUser?: { id?: number } }).authUser?.id;
    return uid != null ? `verify:user:${uid}` : `verify:ip:${requestIp(req)}`;
  },
});

/** Payment start (checkout / pay / zarinpal request): per-user + per-IP */
export const paymentUserLimiter = makeRateLimiter('payment_user', {
  windowMs: WINDOW_15M,
  max: 30,
  okField: 'ok',
  keyGenerator: (req) => {
    const uid = (req as Request & { authUser?: { id?: number } }).authUser?.id;
    return uid != null ? `pay:user:${uid}` : `pay:ip:${requestIp(req)}`;
  },
});

export const paymentIpLimiter = makeIpLimiter('payment_ip', {
  windowMs: WINDOW_15M,
  max: 60,
  okField: 'ok',
});

/** Admin role change: strict */
export const adminActionLimiter = makeRateLimiter('admin_action', {
  windowMs: WINDOW_15M,
  max: 20,
  okField: 'ok',
  keyGenerator: (req) => {
    const uid = (req as Request & { authUser?: { id?: number } }).authUser?.id;
    return uid != null ? `admin:user:${uid}` : `admin:ip:${requestIp(req)}`;
  },
});
