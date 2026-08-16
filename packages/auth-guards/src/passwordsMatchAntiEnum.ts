/**
 * Constant-time-ish credential check to prevent user enumeration via response timing.
 * Always runs bcrypt.compare against a real hash (dummy when the account is missing).
 *
 * Inject bcrypt or bcryptjs — both expose hash/compare with the same shape.
 */
export type BcryptLike = {
  hash(data: string, saltOrRounds: string | number): Promise<string>;
  compare(data: string, encrypted: string): Promise<boolean>;
};

const dummyByImpl = new WeakMap<object, Promise<string>>();

function dummyHashFor(bcrypt: BcryptLike, plain = '__auth_guards_timing_dummy__'): Promise<string> {
  const key = bcrypt as object;
  let pending = dummyByImpl.get(key);
  if (!pending) {
    pending = bcrypt.hash(plain, 10);
    dummyByImpl.set(key, pending);
  }
  return pending;
}

/**
 * Returns true only when `storedHash` is a real user hash and password matches.
 * When `storedHash` is null/empty, still runs bcrypt against a dummy hash.
 */
export async function passwordsMatchAntiEnum(
  bcrypt: BcryptLike,
  password: string,
  storedHash: string | null | undefined,
): Promise<boolean> {
  const hash =
    typeof storedHash === 'string' && storedHash.length > 0
      ? storedHash
      : await dummyHashFor(bcrypt);
  const match = await bcrypt.compare(password, hash);
  return Boolean(storedHash) && match;
}
