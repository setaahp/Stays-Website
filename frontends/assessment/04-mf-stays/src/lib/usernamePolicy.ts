/** Client-side mirror of stays API username rules (services/.../lib/username.ts). */

export const USERNAME_MAX_LENGTH = 40;

const USERNAME_CHAR_RE = /^[a-z0-9_\u0600-\u06FF]+$/i;

export type UsernamePolicyCode = 'USERNAME_REQUIRED' | 'USERNAME_INVALID';

export type UsernamePolicyMessages = {
  required: string;
  invalid: string;
};

/**
 * Strict validation for signup username (matches backend normalizeRequiredUsername).
 */
export function validateUsername(
  raw: string,
  messages: UsernamePolicyMessages,
): { ok: true; username: string } | { ok: false; code: UsernamePolicyCode; message: string } {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { ok: false, code: 'USERNAME_REQUIRED', message: messages.required };
  }
  if (trimmed.length > USERNAME_MAX_LENGTH) {
    return { ok: false, code: 'USERNAME_INVALID', message: messages.invalid };
  }
  if (!USERNAME_CHAR_RE.test(trimmed)) {
    return { ok: false, code: 'USERNAME_INVALID', message: messages.invalid };
  }
  if (trimmed.startsWith('_') || trimmed.endsWith('_')) {
    return { ok: false, code: 'USERNAME_INVALID', message: messages.invalid };
  }
  return { ok: true, username: trimmed.toLowerCase() };
}

export function looksLikeEmail(value: string): boolean {
  const v = value.trim();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
}
