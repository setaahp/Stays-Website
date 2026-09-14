export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 128;

export type PasswordPolicyCode =
  | 'PASSWORD_TOO_SHORT'
  | 'PASSWORD_TOO_LONG'
  | 'PASSWORD_NEEDS_LETTER'
  | 'PASSWORD_NEEDS_DIGIT';

export type PasswordPolicyResult =
  | { ok: true }
  | { ok: false; code: PasswordPolicyCode; message: string };

export function validatePassword(password: string): PasswordPolicyResult {
  if (password.length < PASSWORD_MIN_LENGTH) {
    return {
      ok: false,
      code: 'PASSWORD_TOO_SHORT',
      message: `Password must be at least ${PASSWORD_MIN_LENGTH} characters`,
    };
  }
  if (password.length > PASSWORD_MAX_LENGTH) {
    return {
      ok: false,
      code: 'PASSWORD_TOO_LONG',
      message: `Password must be at most ${PASSWORD_MAX_LENGTH} characters`,
    };
  }
  if (!/[a-zA-Z]/.test(password)) {
    return {
      ok: false,
      code: 'PASSWORD_NEEDS_LETTER',
      message: 'Password must include at least one letter',
    };
  }
  if (!/\d/.test(password)) {
    return {
      ok: false,
      code: 'PASSWORD_NEEDS_DIGIT',
      message: 'Password must include at least one number',
    };
  }
  return { ok: true };
}
