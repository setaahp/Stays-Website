import { createHash, randomBytes } from 'node:crypto';
import { pool } from '../db.js';
import { isLocalProductionSimulation, isProductionNodeEnv } from './demoSandbox.js';
import { isSmtpConfigured, sendSmtpMail } from './smtp.js';
import { staysPublicAppUrl } from './stripe.js';

const DEFAULT_EXPIRY_HOURS = 24;

function tokenExpiryHours(): number {
  const raw = Number(process.env.EMAIL_VERIFICATION_TOKEN_EXPIRY_HOURS ?? DEFAULT_EXPIRY_HOURS);
  return Number.isFinite(raw) && raw > 0 ? raw : DEFAULT_EXPIRY_HOURS;
}

function hashToken(raw: string): string {
  return createHash('sha256').update(raw).digest('hex');
}

function verificationLink(rawToken: string): string {
  const base = staysPublicAppUrl().replace(/\/$/, '');
  return `${base}/verify-email?token=${encodeURIComponent(rawToken)}`;
}

export async function issueEmailVerificationToken(userId: number): Promise<string> {
  const raw = randomBytes(32).toString('hex');
  const tokenHash = hashToken(raw);
  const hours = tokenExpiryHours();
  await pool.query(
    `UPDATE stays.email_verification_tokens
     SET consumed_at = NOW()
     WHERE user_id = $1 AND consumed_at IS NULL`,
    [userId],
  );
  await pool.query(
    `INSERT INTO stays.email_verification_tokens (user_id, token_hash, expires_at)
     VALUES ($1, $2, NOW() + make_interval(hours => $3::int))`,
    [userId, tokenHash, hours],
  );
  return raw;
}

export async function sendEmailVerification(userId: number, email: string): Promise<void> {
  const normalized = email.trim().toLowerCase();
  if (!normalized) return;

  const rawToken = await issueEmailVerificationToken(userId);
  const link = verificationLink(rawToken);
  const hours = tokenExpiryHours();

  const subject = 'تأیید ایمیل — ساباط';
  const text = [
    'سلام،',
    '',
    'برای تأیید ایمیل حساب ساباط روی لینک زیر کلیک کنید:',
    link,
    '',
    `این لینک تا ${hours} ساعت معتبر است.`,
    '',
    'اگر این درخواست را شما نکرده‌اید، این ایمیل را نادیده بگیرید.',
  ].join('\n');
  const html = `
    <p>سلام،</p>
    <p>برای تأیید ایمیل حساب ساباط روی لینک زیر کلیک کنید:</p>
    <p><a href="${link}">تأیید ایمیل</a></p>
    <p>این لینک تا ${hours} ساعت معتبر است.</p>
    <p>اگر این درخواست را شما نکرده‌اید، این ایمیل را نادیده بگیرید.</p>
  `;

  if (!isSmtpConfigured()) {
    if (!isProductionNodeEnv() || isLocalProductionSimulation()) {
      const tag = isLocalProductionSimulation() ? 'local-production' : 'dev only';
      console.warn(`[stays] SMTP not configured — email verification link (${tag}): ${link}`);
      return;
    }
    throw new Error('SMTP is not configured');
  }

  await sendSmtpMail({ to: normalized, subject, text, html });
}

export type VerifyEmailResult =
  | { ok: true; userId: number }
  | { ok: false; code: 'INVALID_TOKEN' | 'EXPIRED_TOKEN' | 'ALREADY_VERIFIED' };

export async function verifyEmailToken(rawToken: string): Promise<VerifyEmailResult> {
  const trimmed = rawToken.trim();
  if (!trimmed) return { ok: false, code: 'INVALID_TOKEN' };

  const tokenHash = hashToken(trimmed);
  const row = await pool.query<{
    id: number;
    user_id: number;
    expires_at: string;
    consumed_at: string | null;
    email_verified: boolean;
  }>(
    `SELECT t.id, t.user_id, t.expires_at, t.consumed_at, u.email_verified
     FROM stays.email_verification_tokens t
     JOIN stays.users u ON u.id = t.user_id
     WHERE t.token_hash = $1`,
    [tokenHash],
  );
  const token = row.rows[0];
  if (!token) return { ok: false, code: 'INVALID_TOKEN' };
  if (token.consumed_at) {
    return token.email_verified ? { ok: false, code: 'ALREADY_VERIFIED' } : { ok: false, code: 'INVALID_TOKEN' };
  }
  if (new Date(token.expires_at).getTime() < Date.now()) {
    return { ok: false, code: 'EXPIRED_TOKEN' };
  }

  await pool.query(
    `UPDATE stays.users
     SET email_verified = true, email_verified_at = NOW()
     WHERE id = $1`,
    [token.user_id],
  );
  await pool.query(
    `UPDATE stays.email_verification_tokens SET consumed_at = NOW() WHERE id = $1`,
    [token.id],
  );

  return { ok: true, userId: token.user_id };
}
