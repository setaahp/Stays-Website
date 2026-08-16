/**
 * Re-export shared anti-enum helper bound to bcrypt for Stays.
 */
import bcrypt from 'bcrypt';
import { passwordsMatchAntiEnum as sharedMatch } from '@integrated-systems/auth-guards';

export const INVALID_CREDENTIALS = 'Invalid credentials';

export async function passwordsMatchAntiEnum(
  password: string,
  storedHash: string | null | undefined,
): Promise<boolean> {
  return sharedMatch(bcrypt, password, storedHash);
}
