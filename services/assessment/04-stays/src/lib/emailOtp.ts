import bcrypt from 'bcrypt';
import { randomInt } from 'node:crypto';
import { pool } from '../db.js';
import { isLocalProductionSimulation, isProductionNodeEnv } from './demoSandbox.js';
import { otpExpirySeconds, otpMaxAttempts } from './sms.js';
import { isSmtpConfigured, sendSmtpMail } from './smtp.js';

const OTP_PURPOSE = 'email_login';
const RESEND_COOLDOWN_MS = 60_000;

const GENERIC_SEND_MESSAGE = 'If an account exists for this email, a code has been sent.';

export type EmailOtpErrorCode =
  | 'INVALID_EMAIL'
  | 'INVALID_CODE'
  | 'EXPIRED_CODE'
  | 'TOO_MANY_ATTEMPTS'
  | 'NO_ACTIVE_CODE'
  | 'OTP_COOLDOWN'
  | 'SMTP_NOT_CONFIGURED'
  | 'ACCOUNT_DEACTIVATED';

export class EmailOtpError extends Error {
  constructor(
    message: string,
    readonly code: EmailOtpErrorCode,
  ) {
    super(message);
    this.name = 'EmailOtpError';
  }
}

export function normalizeLoginEmail(raw: string): string | null {
  const email = raw.trim().toLowerCase();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return null;
  return email;
}

async function sendLoginOtpMail(to: string, code: string): Promise<void> {
  const minutes = Math.max(1, Math.round(otpExpirySeconds() / 60));
  const subject = 'کد ورود — ساباط';
  const text = [
    'سلام،',
    '',
    `کد ورود یکبارمصرف شما: ${code}`,
    `اعتبار: ${minutes} دقیقه`,
    '',
    'اگر این درخواست را شما نکرده‌اید، این ایمیل را نادیده بگیرید.',
  ].join('\n');
  const html = `
    <p>سلام،</p>
    <p>کد ورود یکبارمصرف شما: <strong>${code}</strong></p>
    <p>اعتبار: ${minutes} دقیقه</p>
    <p>اگر این درخواست را شما نکرده‌اید، این ایمیل را نادیده بگیرید.</p>
  `;

  if (!isSmtpConfigured()) {
    if (!isProductionNodeEnv() || isLocalProductionSimulation()) {
      const tag = isLocalProductionSimulation() ? 'local-production' : 'dev only';
      console.warn(`[stays] SMTP not configured — email login OTP (${tag}) → ${to}: ${code}`);
      return;
    }
    throw new EmailOtpError('SMTP is not configured', 'SMTP_NOT_CONFIGURED');
  }

  await sendSmtpMail({ to, subject, text, html });
}

/**
 * Issue a login OTP for an email. Always returns the same public message
 * whether or not the account exists (anti user-enumeration).
 */
export async function issueEmailLoginOtp(emailRaw: string): Promise<{ message: string }> {
  const email = normalizeLoginEmail(emailRaw);
  if (!email) {
    throw new EmailOtpError('Valid email required', 'INVALID_EMAIL');
  }

  const userRow = await pool.query<{ id: number; deactivated_at: string | null }>(
    `SELECT id, deactivated_at FROM stays.users WHERE email = $1 LIMIT 1`,
    [email],
  );
  const user = userRow.rows[0];

  // Unknown email: same response, no side effects beyond cooldown check on empty.
  if (!user || user.deactivated_at) {
    return { message: GENERIC_SEND_MESSAGE };
  }

  const recent = await pool.query<{ created_at: string }>(
    `SELECT created_at FROM stays.otp_codes
     WHERE email = $1 AND purpose = $2 AND consumed_at IS NULL
     ORDER BY created_at DESC LIMIT 1`,
    [email, OTP_PURPOSE],
  );
  const last = recent.rows[0];
  if (last && Date.now() - new Date(last.created_at).getTime() < RESEND_COOLDOWN_MS) {
    throw new EmailOtpError('Please wait before requesting another code', 'OTP_COOLDOWN');
  }

  const code = String(randomInt(100000, 999999));
  const codeHash = await bcrypt.hash(code, 10);
  const maxAttempts = otpMaxAttempts();
  const ttl = otpExpirySeconds();

  await pool.query(
    `UPDATE stays.otp_codes SET consumed_at = NOW()
     WHERE email = $1 AND purpose = $2 AND consumed_at IS NULL`,
    [email, OTP_PURPOSE],
  );

  await pool.query(
    `INSERT INTO stays.otp_codes (email, code_hash, purpose, max_attempts, expires_at)
     VALUES ($1, $2, $3, $4, NOW() + make_interval(secs => $5::double precision))`,
    [email, codeHash, OTP_PURPOSE, maxAttempts, ttl],
  );

  await sendLoginOtpMail(email, code);
  return { message: GENERIC_SEND_MESSAGE };
}

export type VerifyEmailLoginOtpResult =
  | {
      ok: true;
      user: {
        id: number;
        email: string;
        username: string | null;
        full_name: string;
        is_host: boolean;
        is_admin: boolean;
      };
    }
  | { ok: false; code: EmailOtpErrorCode };

export async function verifyEmailLoginOtp(
  emailRaw: string,
  codeRaw: string,
): Promise<VerifyEmailLoginOtpResult> {
  const email = normalizeLoginEmail(emailRaw);
  if (!email) {
    return { ok: false, code: 'INVALID_EMAIL' };
  }

  const code = codeRaw.replace(/\D/g, '').trim();
  if (code.length !== 6) {
    return { ok: false, code: 'INVALID_CODE' };
  }

  const userRow = await pool.query<{
    id: number;
    email: string;
    username: string | null;
    full_name: string;
    is_host: boolean;
    is_admin: boolean;
    deactivated_at: string | null;
  }>(
    `SELECT id, email, username, full_name, is_host, is_admin, deactivated_at
     FROM stays.users WHERE email = $1 LIMIT 1`,
    [email],
  );
  const user = userRow.rows[0];
  if (!user) {
    return { ok: false, code: 'INVALID_CODE' };
  }
  if (user.deactivated_at) {
    return { ok: false, code: 'ACCOUNT_DEACTIVATED' };
  }

  const row = await pool.query<{
    id: number;
    code_hash: string;
    attempts: number;
    max_attempts: number;
    expires_at: string;
  }>(
    `SELECT id, code_hash, attempts, max_attempts, expires_at
     FROM stays.otp_codes
     WHERE email = $1 AND purpose = $2 AND consumed_at IS NULL
     ORDER BY created_at DESC
     LIMIT 1`,
    [email, OTP_PURPOSE],
  );
  const otp = row.rows[0];
  if (!otp) return { ok: false, code: 'NO_ACTIVE_CODE' };
  if (new Date(otp.expires_at).getTime() < Date.now()) {
    return { ok: false, code: 'EXPIRED_CODE' };
  }
  if (otp.attempts >= otp.max_attempts) {
    return { ok: false, code: 'TOO_MANY_ATTEMPTS' };
  }

  const match = await bcrypt.compare(code, otp.code_hash);
  if (!match) {
    await pool.query(`UPDATE stays.otp_codes SET attempts = attempts + 1 WHERE id = $1`, [otp.id]);
    return { ok: false, code: 'INVALID_CODE' };
  }

  await pool.query(`UPDATE stays.otp_codes SET consumed_at = NOW() WHERE id = $1`, [otp.id]);
  await pool.query(
    `UPDATE stays.users
     SET email_verified = true,
         email_verified_at = COALESCE(email_verified_at, NOW())
     WHERE id = $1`,
    [user.id],
  );

  return {
    ok: true,
    user: {
      id: user.id,
      email: user.email,
      username: user.username,
      full_name: user.full_name,
      is_host: user.is_host,
      is_admin: Boolean(user.is_admin),
    },
  };
}
