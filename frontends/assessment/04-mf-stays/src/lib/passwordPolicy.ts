/** Client-side mirror of stays API password rules (services/assessment/04-stays/src/lib/passwordPolicy.ts). */

export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 128;

export type PasswordPolicyCode =
  | 'PASSWORD_TOO_SHORT'
  | 'PASSWORD_TOO_LONG'
  | 'PASSWORD_NEEDS_LETTER'
  | 'PASSWORD_NEEDS_DIGIT';

export type PasswordPolicyMessages = {
  tooShort: string;
  tooLong: string;
  needsLetter: string;
  needsDigit: string;
};

export function validatePassword(
  password: string,
  messages: PasswordPolicyMessages,
): { ok: true } | { ok: false; code: PasswordPolicyCode; message: string } {
  if (password.length < PASSWORD_MIN_LENGTH) {
    return { ok: false, code: 'PASSWORD_TOO_SHORT', message: messages.tooShort };
  }
  if (password.length > PASSWORD_MAX_LENGTH) {
    return { ok: false, code: 'PASSWORD_TOO_LONG', message: messages.tooLong };
  }
  if (!/[a-zA-Z]/.test(password)) {
    return { ok: false, code: 'PASSWORD_NEEDS_LETTER', message: messages.needsLetter };
  }
  if (!/\d/.test(password)) {
    return { ok: false, code: 'PASSWORD_NEEDS_DIGIT', message: messages.needsDigit };
  }
  return { ok: true };
}
