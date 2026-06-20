/** اگر `anyOfRoles` خالی/undefined باشد، محدودیتی نیست؛ وگرنه حداقل یکی باید در `userRoles` باشد (نوتیشن کامل IAM). */
export function matchAnyOfRoles(userRoles: string[] | undefined, anyOfRoles: string[] | undefined): boolean {
  if (!anyOfRoles?.length) return true;
  if (!userRoles?.length) return false;
  const set = new Set(userRoles);
  return anyOfRoles.some((r) => set.has(r));
}
