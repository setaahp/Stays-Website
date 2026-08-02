/** Block booking your own listing — backend also enforces SELF_BOOK. */
export function assertNotSelfBook(
  listingHostId: number,
  userId: number,
  message: string,
): { ok: true } | { ok: false; error: string } {
  if (listingHostId === userId) {
    return { ok: false, error: message };
  }
  return { ok: true };
}
