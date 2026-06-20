/** فنی‌حرفه‌ای (۱۲) و کاردانش (۱۵) */
export const VOCATIONAL_STAGETYPE_IDS = [12, 15] as const;

export function organPathFromRoleNotation(roleNotation: string): string | null {
  const full = String(roleNotation || '').trim();
  const at = full.indexOf('@');
  if (at < 0) return null;
  const path = full
    .slice(at + 1)
    .trim()
    .replace(/\u200c/g, '')
    .replace(/\s+/g, '');
  return path || null;
}

export function roleBranchFromNotation(roleNotation: string): string {
  return String(roleNotation || '').split('@')[0]?.trim() ?? '';
}

/** نقش‌های عمومی UPRO در سطح مدرسه — فقط این‌ها به stagetype محدود می‌شوند. */
export function isSchoolScopedGeneralRole(roleNotation: string): boolean {
  const br = roleBranchFromNotation(roleNotation).toLowerCase();
  return br.startsWith('roles.admin') || br.startsWith('roles.student');
}

export function isInternshipRelevantRoleNotation(roleNotation: string): boolean {
  const full = String(roleNotation || '').trim();
  if (!full.includes('@')) return false;
  const br = roleBranchFromNotation(full).toLowerCase();
  if (br.startsWith('roles.admin') || br.startsWith('roles.student')) return true;
  if (br.includes('internship.roles') || br.includes('apps.internship')) return true;
  return false;
}

/** roles.student@path — بدون roles.student خالص (پیش‌ثبت‌نام والد) */
export function isGeneralStudentRoleNotation(roleNotation: string): boolean {
  const full = String(roleNotation || '').trim();
  if (!full.includes('@')) return false;
  return roleBranchFromNotation(full).toLowerCase() === 'roles.student';
}
