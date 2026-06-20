import { Op, WhereOptions } from 'sequelize';
import { IrOrgans, PersonOrganProfiles, Role, User } from '../models';
import type { UserAttributes } from '../models/User';

/** اولین مسیر از or_path (در upro ممکن است آرایه یا رشتهٔ "{IR2O2,O8}" باشد). */
export function firstPathFromOrPath(orPath: unknown): string {
  if (Array.isArray(orPath) && orPath.length > 0) return String(orPath[0]).trim();
  if (typeof orPath === 'string') {
    const trimmed = orPath.replace(/^\s*\{|\}\s*$/g, '').trim();
    const first = trimmed.split(',')[0]?.trim() ?? '';
    return first;
  }
  return '';
}

/**
 * نقش‌های `branch@path` از upro.person_organ_profiles + نقش‌های مستقیم user_roles
 * — همان منطقی که در /login و /me/:app برای ساخت لیست نقش‌های سشن استفاده می‌شود.
 */
export async function loadMergedRolesForPerson(personsUcid: string): Promise<string[]> {
  const user = await User.findOne({
    where: { persons_ucid: personsUcid, status: 1 } as WhereOptions<UserAttributes>,
    include: [{ model: Role, as: 'Roles', attributes: ['name'], through: { attributes: [] } }],
  });
  if (!user) return [];

  const personOrganProfilesList = await PersonOrganProfiles.findAll({
    where: {
      pr_rand_id: personsUcid,
      status: 1,
      start_date: { [Op.lte]: new Date() },
      end_date: {
        [Op.or]: [{ [Op.gte]: new Date() }, { [Op.is]: null }],
      },
    },
    include: [{ model: IrOrgans, as: 'IrOrgans', attributes: ['name', 'local_id'] }],
  });

  const profileRoleStrings = personOrganProfilesList
    .map((p) => {
      const branch = String(p.branch || '').trim();
      const path = firstPathFromOrPath(p.or_path);
      if (!branch || !path) return null;
      return `${branch}@${path}`;
    })
    .filter((r): r is string => r != null);

  const userWithRoles = user as typeof user & { Roles?: Role[] };
  const directRoleNames =
    userWithRoles.Roles?.map((r) => r.name).filter((n): n is string => Boolean(n)) ?? [];

  return [...new Set([...profileRoleStrings, ...directRoleNames])];
}

function hasRolesStudentBranch(roles: string[]): boolean {
  return roles.some((r) => String(r).split('@')[0]?.trim() === 'roles.student');
}

/**
 * پورتال پیش‌ثبت‌نام: هر شخص احرازشده بتواند پوستهٔ والد (داشبورد فرزندان) را ببیند.
 * base-entity/persons و children معمولاً فقط با `roles.student` از Gateway عبور می‌کنند.
 */
export function ensureParentStudentRole(roles: string[]): string[] {
  const list = roles.map((r) => String(r || '').trim()).filter(Boolean);
  if (hasRolesStudentBranch(list)) return list;
  return ['roles.student', ...list];
}
