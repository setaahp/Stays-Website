import bcrypt from 'bcrypt';
import { randomInt } from 'node:crypto';
import { pool } from '../db.js';
import { isProductionNodeEnv } from './demoSandbox.js';
import {
  isSmsConfigured,
  otpExpirySeconds,
  otpMaxAttempts,
  sendPhoneOtpSms,
} from './sms.js';
import { formatIranPhoneLocal, isValidIranMobile, normalizeIranPhone } from './phoneIran.js';

const OTP_PURPOSE = 'phone_verification';
const RESEND_COOLDOWN_MS = 60_000;

function otpTtlSeconds(): number {
  return otpExpirySeconds();
}

export async function issuePhoneOtp(userId: number, phoneRaw: string): Promise<void> {
  if (!isValidIranMobile(phoneRaw)) {
    throw new PhoneOtpError('Invalid phone number', 'INVALID_PHONE');
  }
  const normalized = normalizeIranPhone(phoneRaw)!;
  const localPhone = formatIranPhoneLocal(normalized);

  const recent = await pool.query<{ created_at: string }>(
    `SELECT created_at FROM stays.otp_codes
     WHERE phone = $1 AND purpose = $2 AND consumed_at IS NULL
     ORDER BY created_at DESC LIMIT 1`,
    [localPhone, OTP_PURPOSE],
  );
  const last = recent.rows[0];
  if (last && Date.now() - new Date(last.created_at).getTime() < RESEND_COOLDOWN_MS) {
    throw new PhoneOtpError('Please wait before requesting another code', 'OTP_COOLDOWN');
  }

  if (!isSmsConfigured() && isProductionNodeEnv()) {
    throw new PhoneOtpError('SMS is not configured', 'SMS_NOT_CONFIGURED');
  }

  const code = String(randomInt(100000, 999999));
  const codeHash = await bcrypt.hash(code, 10);
  const maxAttempts = otpMaxAttempts();
  const ttl = otpTtlSeconds();

  await pool.query(
    `UPDATE stays.otp_codes SET consumed_at = NOW()
     WHERE phone = $1 AND purpose = $2 AND consumed_at IS NULL`,
    [localPhone, OTP_PURPOSE],
  );

  await pool.query(
    `INSERT INTO stays.otp_codes (phone, code_hash, purpose, max_attempts, expires_at)
     VALUES ($1, $2, $3, $4, NOW() + make_interval(secs => $5::double precision))`,
    [localPhone, codeHash, OTP_PURPOSE, maxAttempts, ttl],
  );

  await pool.query(`UPDATE stays.users SET phone = $2 WHERE id = $1`, [userId, localPhone]);

  await sendPhoneOtpSms(localPhone, code);
}

export type VerifyPhoneOtpResult =
  | { ok: true; userId: number; phone: string }
  | { ok: false; code: PhoneOtpErrorCode };

export type PhoneOtpErrorCode =
  | 'INVALID_PHONE'
  | 'INVALID_CODE'
  | 'EXPIRED_CODE'
  | 'TOO_MANY_ATTEMPTS'
  | 'NO_ACTIVE_CODE';

export class PhoneOtpError extends Error {
  constructor(
    message: string,
    readonly code: PhoneOtpErrorCode | 'OTP_COOLDOWN' | 'SMS_NOT_CONFIGURED',
  ) {
    super(message);
    this.name = 'PhoneOtpError';
  }
}

export async function verifyPhoneOtp(
  userId: number,
  phoneRaw: string,
  codeRaw: string,
): Promise<VerifyPhoneOtpResult> {
  if (!isValidIranMobile(phoneRaw)) {
    return { ok: false, code: 'INVALID_PHONE' };
  }
  const code = codeRaw.replace(/\D/g, '').trim();
  if (code.length !== 6) {
    return { ok: false, code: 'INVALID_CODE' };
  }

  const localPhone = formatIranPhoneLocal(normalizeIranPhone(phoneRaw)!);
  const row = await pool.query<{
    id: number;
    code_hash: string;
    attempts: number;
    max_attempts: number;
    expires_at: string;
  }>(
    `SELECT id, code_hash, attempts, max_attempts, expires_at
     FROM stays.otp_codes
     WHERE phone = $1 AND purpose = $2 AND consumed_at IS NULL
     ORDER BY created_at DESC
     LIMIT 1`,
    [localPhone, OTP_PURPOSE],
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
    `UPDATE stays.users SET phone = $2, phone_verified = true WHERE id = $1`,
    [userId, localPhone],
  );

  return { ok: true, userId, phone: localPhone };
}
