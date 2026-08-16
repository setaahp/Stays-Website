import { Router, Request, Response } from 'express';
import bcrypt from 'bcrypt';
import { passwordsMatchAntiEnum } from '@integrated-systems/auth-guards';
import { User, Role, PersonsContacts, FrontendAccessSection, ImpersonationLog } from '../models';
import { ssoSequelize } from '../config/database';
import { Op, QueryTypes, WhereOptions } from 'sequelize';
import { UserAttributes } from '../models/User';
import { organPathMatches, userRolesMatchAllowedRoles } from '../lib/roleNotation';
import { loadMergedRolesForPerson } from '../lib/personRoles';
import {
  buildPublicAuthConfig,
  isPasswordLoginEnabled,
  PASSWORD_LOGIN_DISABLED_MESSAGE_FA,
} from '../lib/authConfig';
import { enrichAppRolesWithIamTitles } from '../lib/resolveIamRoleDisplayTitle';
import {
  ssoLoginAccountLimiter,
  ssoLoginIpLimiter,
  ssoRefreshIpLimiter,
} from '../middleware/rateLimits';
import { establishSsoSession } from '../lib/establishSsoSession';

const router = Router();

const SSO_INVALID_CREDENTIALS = 'نام کاربری یا رمز عبور اشتباه است.';

/**
 * اگر سشن impersonation فعال است و TTL گذشته باشد، آن را خاتمه می‌دهد و session.user
 * را به کاربر اصلی برمی‌گرداند. خروجی: { expired: boolean }.
 * این تابع روی هر /me و /me/:appName اجرا می‌شود تا فرانت همیشه وضعیت درست را ببیند.
 */
async function expireImpersonationIfNeeded(req: Request): Promise<{ expired: boolean }> {
  const imp = req.session?.impersonation;
  if (!imp) return { expired: false };
  const expiresAt = new Date(imp.expiresAt).getTime();
  if (!Number.isFinite(expiresAt) || expiresAt > Date.now()) return { expired: false };

  try {
    const row = await ImpersonationLog.findByPk(imp.logId);
    if (row && !row.ended_at) {
      await row.update({ ended_at: new Date(), end_reason: 'ttl_expired' });
    }
  } catch (e) {
    console.error('expireImpersonationIfNeeded log update failed:', e);
  }

  req.session.user = {
    row_id: imp.original.row_id,
    id: imp.original.id,
    contact: {},
    username: imp.original.username,
    displayName: imp.original.displayName,
    roles: imp.original.roles,
  };
  req.session.activeRoleByApp = imp.original.activeRoleByApp ? { ...imp.original.activeRoleByApp } : {};
  delete req.session.impersonation;

  await new Promise<void>((resolve) => req.session.save(() => resolve()));
  return { expired: true };
}

/** بستهٔ امن وضعیت impersonation برای انتشار در پاسخ /me. */
function impersonationStatusForResponse(
  session: import('express-session').SessionData,
): null | {
  active: true;
  app: string;
  activeRole: string | null;
  startedAt: string;
  expiresAt: string;
  ttlMinutes: number;
  target: { id: string; username: string; displayName: string; natcode: string; roles: string[] };
  original: { id: string; displayName: string };
} {
  const imp = session.impersonation;
  if (!imp) return null;
  return {
    active: true,
    app: imp.app,
    activeRole: imp.activeRole,
    startedAt: imp.startedAt,
    expiresAt: imp.expiresAt,
    ttlMinutes: imp.ttlMinutes,
    target: {
      id: imp.target.id,
      username: imp.target.username,
      displayName: imp.target.displayName,
      natcode: imp.target.natcode,
      roles: imp.target.roles,
    },
    original: { id: imp.original.id, displayName: imp.original.displayName },
  };
}

function saveSessionPromise(req: Request): Promise<void> {
  return new Promise((resolve, reject) => {
    req.session.save((err) => (err ? reject(err) : resolve()));
  });
}

/** به‌روزرسانی session.user.roles از UPRO + نقش‌های مستقیم (بدون نیاز به لاگین مجدد). */
async function refreshSessionRolesFromUpro(req: Request): Promise<void> {
  const sessionUser = req.session?.user;
  if (!sessionUser?.id) return;
  try {
    const merged = await loadMergedRolesForPerson(String(sessionUser.id));
    if (req.session?.user) {
      req.session.user.roles = merged;
      await saveSessionPromise(req);
    }
  } catch (e) {
    console.error('refreshSessionRolesFromUpro', e);
  }
}

/**
 * GET /api/v1/sso/auth-config
 * تنظیمات عمومی ورود برای mf-sso (بدون احراز هویت).
 */
router.get('/auth-config', (_req: Request, res: Response) => {
  res.json({ ok: true, data: buildPublicAuthConfig() });
});

/**
 * POST /api/v1/sso/login
 * بدن: { cellphone, password }
 * در صورت موفقیت session در Redis ذخیره و کوکی _lsr ارسال می‌شود.
 */
router.post('/login', ssoLoginIpLimiter, ssoLoginAccountLimiter, async (req: Request, res: Response) => {
  if (!isPasswordLoginEnabled()) {
    return res.status(403).json({
      success: false,
      error: PASSWORD_LOGIN_DISABLED_MESSAGE_FA,
      code: 'PASSWORD_LOGIN_DISABLED',
    });
  }

  try {
    const { cellphone, password } = req.body as { cellphone?: string; password?: string };
    if (!cellphone || !password) {
      return res.status(400).json({ success: false, error: 'نام کاربری و رمز عبور الزامی است.' });
    }

    const personContact = await PersonsContacts.findOne({
      where: { type: 'cellphone', value: cellphone, isverif: true, status: 1 },
    });

    const user = personContact
      ? await User.findOne({
          where: { persons_ucid: personContact.rand_id, status: 1 } as WhereOptions<UserAttributes>,
          include: [{ model: Role, as: 'Roles', attributes: ['name'], through: { attributes: [] } }],
        })
      : null;

    // Always bcrypt-compare so missing cellphone vs wrong password are timing-indistinguishable.
    const passwordOk = await passwordsMatchAntiEnum(bcrypt, password, user?.password_hash);
    if (!personContact || !user || !passwordOk) {
      return res.status(401).json({ success: false, error: SSO_INVALID_CREDENTIALS });
    }

    const prRand = String(personContact.rand_id ?? '');
    if (!prRand) {
      return res.status(401).json({ success: false, error: SSO_INVALID_CREDENTIALS });
    }
    const roles = await loadMergedRolesForPerson(prRand);

    const displayName = user.display_name ?? user.persons_ucid;

    try {
      await establishSsoSession(req, {
        row_id: user.id,
        id: user.persons_ucid,
        contact: { [personContact.type as 'cellphone' || 'email']: personContact.value ?? '' },
        username: user.persons_ucid,
        displayName,
        roles,
      });
    } catch (err) {
      console.error('Session save error:', err);
      return res.status(500).json({ success: false, error: 'خطای سرور.' });
    }

    return res.status(201).json({
      success: true,
      user: {
        id: user.persons_ucid,
        contact: { type: personContact.type, value: personContact.value },
        username: user.persons_ucid,
        displayName,
        roles,
      },
    });
  } catch (err) {
    console.error('Login error:', err);
    return res.status(500).json({ success: false, error: 'خطای سرور.' });
  }
});

/**
 * POST /api/v1/sso/refresh
 * اگر session معتبر باشد فقط موفقیت برمی‌گرداند (session در Redis تمدید می‌شود).
 */
router.post('/refresh', ssoRefreshIpLimiter, (req: Request, res: Response) => {
  if (req.session?.user) {
    return res.status(200).json({ success: true });
  }
  return res.status(401).json({ success: false, error: 'سشن معتبر یافت نشد.' });
});

/**
 * POST /api/v1/sso/logout
 * session از Redis حذف و کوکی پاک می‌شود.
 */
router.post('/logout', (req: Request, res: Response) => {
  req.session.destroy((err) => {
    if (err) {
      console.error('Logout session destroy error:', err);
      return res.status(500).json({ success: false, error: 'خطای سرور.' });
    }
    res.clearCookie('_lsr', { path: '/', httpOnly: true });
    return res.status(200).json({ success: true });
  });
});

/**
 * GET /api/v1/sso/me
 * اطلاعات کاربر جاری از session (Redis) برمی‌گردد. در صورت فعال‌بودن جانشینی،
 * session.user همان کاربر هدف است و یک کلید impersonation هم در پاسخ افزوده می‌شود.
 */
router.get('/me', async (req: Request, res: Response) => {
  if (!req.session?.user?.username?.length) {
    return res.status(401).json({ success: false, error: 'سشن معتبر یافت نشد.' });
  }
  await expireImpersonationIfNeeded(req);
  const imp = impersonationStatusForResponse(req.session);
  return res.status(200).json({ ...req.session.user, impersonation: imp });
});


/** Gateway نقش فعال را در session.activeRoleByApp ذخیره می‌کند؛ نسخهٔ قدیمی در user.shadow.activeRoleByApp بود */
function getMergedActiveRoleByApp(session: import('express-session').SessionData & { activeRoleByApp?: Record<string, string> }): Record<string, string> {
  const shadowMap = session.user?.shadow?.activeRoleByApp;
  const rootMap = session.activeRoleByApp;
  return {
    ...(shadowMap && typeof shadowMap === 'object' ? shadowMap : {}),
    ...(rootMap && typeof rootMap === 'object' ? rootMap : {}),
  };
}

/** بخش دوم برنچ = اسکوپ اپ (مثلاً apps.<scope>.roles.xxx → scope) */
function getBranchScope(roleNotation: string): string {
  const branch = roleNotation.split('@')[0] || '';
  const parts = branch.split('.');
  return parts[1] ?? '';
}

/**
 * نقش‌های سشن را به نقش‌های مرتبط با یک اپ فیلتر می‌کند (همان منطق /me/:app و visible-sections).
 */
async function filterSessionRolesForApp(
  allRoles: string[],
  appName: string,
): Promise<string[]> {
  if (appName === 'workflow') {
    return allRoles.filter((r) => Boolean(r && r.includes('@') && getBranchScope(r) === 'workflow'));
  }

  let filteredRoles: string[] = allRoles;
  try {
    const result = await getAppRoles(appName);
    if (result) {
      const appRoleNames = Array.isArray(result.roles)
        ? result.roles.map((roleRow) => (typeof roleRow?.name === 'string' ? roleRow.name.split('@')[0] : '')).filter((n) => n.length > 0)
        : [];

      filteredRoles = allRoles.filter((r) => appRoleNames.includes(r.split('@')[0]));
    }
  } catch (err) {
    console.error('SSO filterSessionRolesForApp error:', err);
  }
  return filteredRoles;
}

async function getAppRoles(appName: string) {
  const rows = await ssoSequelize.query<{ related_roles: string[] | null }>(
    'SELECT related_roles FROM iam_apps WHERE name = :name LIMIT 1',
    { replacements: { name: appName }, type: QueryTypes.SELECT }
  );

  const appRow = Array.isArray(rows) ? rows[0] : null;
  const roleNames = Array.isArray(appRow?.related_roles)
    ? Array.from(new Set(appRow.related_roles.map((r) => String(r).trim()).filter(Boolean)))
    : [];

  if (!roleNames.length) {
    return { app: appName, roles: [] };
  }

  const roles = await Role.findAll({
    where: { name: { [Op.in]: roleNames } },
    order: [['name', 'ASC']],
  });
  const existingNames = new Set(roles.map((r) => r.name));
  const missingIamRows = roleNames
    .filter((name) => !existingNames.has(name))
    .map((name, index) => ({
      id: -1 - index,
      name,
      title: null as string | null,
      description: 'iam_apps.related_roles',
    }));

  return {
    app: appName,
    roles: [
      ...roles.map((r) => ({
        id: r.id,
        name: r.name,
        title: r.title,
        description: r.description,
      })),
      ...missingIamRows,
    ],
  };

}

/**
 * GET /api/v1/sso/app-roles/:appName
 * نام اپ را می‌گیرد و لیست نقش‌های مرتبط با آن را برمی‌گرداند.
 * - برای سایر اپ‌ها: نقش‌های ذکر شده در فیلد related_roles جدول iam_apps.
 * - title از roles.title (فارسی) یا iam_role_names (بر اساس branch نقش) پر می‌شود.
 * خروجی: { app: string, roles: { id, name, title, description }[] }
 */
router.get('/app-roles/:appName', async (req: Request, res: Response) => {
  try {
    const appName = String(req.params.appName ?? '').trim();
    if (!appName) {
      return res.status(400).json({ error: 'Bad Request', message: 'نام اپ الزامی است.' });
    }

    const result = await getAppRoles(appName);
    const roles = await enrichAppRolesWithIamTitles(result.roles ?? []);
    return res.json({ ...result, roles, data: roles });
  } catch (err) {
    console.error('Get app-roles error:', err);
    return res.status(500).json({ error: 'Internal Server Error', message: 'خطا در دریافت نقش‌های مرتبط با اپ.' });
  }
});



/** استعلام سشن و نقش‌ها برای یک اپ خاص — فقط roleهای مرتبط با آن اپ را برمی‌گرداند */
router.get(`/me/:appName`, async (req, res) => {
  const sessionUser = req.session?.user;
  if (!sessionUser) {
    res.status(401).json({ ok: false, error: 'Unauthorized', message: 'سشن یافت نشد. وارد شوید.' });
    return;
  }

  const appName = String(req.params.appName ?? '').trim();
  if (!appName) {
    res.status(400).json({ ok: false, error: 'Bad Request', message: 'نام اپ الزامی است.' });
    return;
  }

  try {
    await expireImpersonationIfNeeded(req);
    await refreshSessionRolesFromUpro(req);

    const allRoles: string[] = Array.isArray(req.session?.user?.roles) ? req.session!.user!.roles! : [];
    const filteredRoles = await filterSessionRolesForApp(allRoles, appName);

    const activeRoleByApp = getMergedActiveRoleByApp(req.session);

    let activeRole =
      activeRoleByApp[appName] && filteredRoles.includes(activeRoleByApp[appName])
        ? activeRoleByApp[appName]
        : null;

    const orgPath =
      activeRole && activeRole.includes('@') ? [activeRole.split('@')[1]] : [];

    const u = req.session!.user!;
    const responseBody: Record<string, unknown> = {
      ok: true,
      user: {
        id: u.id,
        username: u.username,
        displayName: u.displayName,
        roles: filteredRoles,
        activeRole,
        orgPath,
      },
      impersonation: impersonationStatusForResponse(req.session),
    };
    res.json(responseBody);
  } catch (err) {
    console.error(`GET /me/${appName} failed:`, err);
    res.status(500).json({
      ok: false,
      error: 'Internal Server Error',
      message: 'خطا در دریافت سشن کاربر برای این اپ.',
    });
  }
});



/** بخش‌های فرانت قابل مشاهده برای کاربر لاگین‌شده بر اساس نقش‌ها و spec ایمپورت‌شده در IAM */
router.get(`/me/:appName/visible-sections`, async (req, res) => {
  const sessionUser = req.session?.user;
  if (!sessionUser) {
    res.status(401).json({ ok: false, error: 'Unauthorized', message: 'سشن یافت نشد. وارد شوید.', sections: [] });
    return;
  }

  const appName = String(req.params.appName ?? '').trim();
  if (!appName) {
    res.status(400).json({ ok: false, error: 'Bad Request', message: 'نام اپ الزامی است.', sections: [] });
    return;
  }

  await expireImpersonationIfNeeded(req);
  await refreshSessionRolesFromUpro(req);

  const allRoles: string[] = Array.isArray(req.session?.user?.roles) ? req.session!.user!.roles! : [];
  const filteredRoles = await filterSessionRolesForApp(allRoles, appName);

  try {
    // const iamUrl = getIamUrl().replace(/\/+$/, '');
    // const sectionsResp = await fetch(
    //   `${iamUrl}/api/v1/iam/frontend-spec/sections?frontend_slug=${encodeURIComponent(appName)}`
    // );
    // if (!sectionsResp.ok) {
    //   res.json({ ok: true, sections: [] });
    //   return;
    // }
    // const sectionsJson = (await sectionsResp.json().catch(() => null)) as {
    //   data?: Array<{ id: number; frontend_slug: string; section_key: string; path_full: string | null; label: string | null; sort_order: number; allowed_roles: string[] }>;
    // } | null;
    const frontendSlug = typeof req.query.frontend_slug === 'string' ? req.query.frontend_slug.trim() : appName;
    const where = frontendSlug ? { frontend_slug: frontendSlug } : {};
    const list = await FrontendAccessSection.findAll({
      where,
      order: [['frontend_slug', 'ASC'], ['sort_order', 'ASC'], ['section_key', 'ASC']],
    });
    const sectionsJson = {
      data: list.map((r) => ({
        id: r.id,
        frontend_slug: r.frontend_slug,
        section_key: r.section_key,
        path_full: r.path_full,
        label: r.label,
        sort_order: r.sort_order,
        allowed_roles: Array.isArray((r as any).allowed_roles) ? (r as any).allowed_roles : [],
        created_at: r.created_at,
        updated_at: r.updated_at,
      })),
      total: list.length,
    };
    const allSections = Array.isArray(sectionsJson?.data) ? sectionsJson!.data! : [];

    const activeRoleByApp = getMergedActiveRoleByApp(req.session);
    let activeRoleForFilter =
      activeRoleByApp[appName] && filteredRoles.includes(activeRoleByApp[appName])
        ? activeRoleByApp[appName]
        : null;
    /** فقط نقش فعال سوییچر — در غیر این صورت همهٔ نقش‌های اپ (سازگاری قدیمی) */
    const rolesForVisibility =
      activeRoleForFilter ? [activeRoleForFilter] : filteredRoles;

    const visible = allSections.filter((s) => {
      const allowed = Array.isArray(s.allowed_roles) ? s.allowed_roles : [];
      if (allowed.length === 0) return false;
      return userRolesMatchAllowedRoles(rolesForVisibility, allowed);
    }).map((s) => ({
      id: s.id,
      section_key: s.section_key,
      path_full: s.path_full,
      label: s.label,
      allowed_roles: s.allowed_roles
    }));

    let activeRole = activeRoleForFilter;
    const orgPath =
      activeRole && activeRole.includes('@') ? [activeRole.split('@')[1]] : [];

    const user = {
      id: sessionUser.id,
      username: sessionUser.username,
      displayName: sessionUser.displayName,
      roles: filteredRoles,
      activeRole,
      orgPath,
    };
    res.json({ ok: true, sections: visible, user, impersonation: impersonationStatusForResponse(req.session) });
  } catch (err) {
    console.error('Gateway visible-sections IAM fetch error:', err);
    res.json({ ok: true, sections: [] });
  }
});

/**
 * POST /api/v1/sso/active-role
 * تنظیم نقش فعال برای یک اپ (سوییچ نقش). قبل از اعتبارسنجی نقش‌ها از UPRO تازه می‌شوند (همان /me/:app).
 */
router.post('/active-role', async (req: Request, res: Response) => {
  const sessionUser = req.session?.user;
  if (!sessionUser) {
    res.status(401).json({ ok: false, error: 'Unauthorized', message: 'سشن یافت نشد. وارد شوید.' });
    return;
  }
  const app = typeof req.body?.app === 'string' ? req.body.app.trim() : '';
  const role = typeof req.body?.role === 'string' ? req.body.role.trim() : '';
  if (!app) {
    res.status(400).json({ ok: false, error: 'Bad Request', message: 'پارامتر app الزامی است.' });
    return;
  }

  await expireImpersonationIfNeeded(req);
  await refreshSessionRolesFromUpro(req);

  if (!role) {
    if (req.session!.activeRoleByApp) {
      delete req.session!.activeRoleByApp[app];
    }
    try {
      await saveSessionPromise(req);
      res.json({ ok: true, activeRole: null });
    } catch (err) {
      console.error('Session save error (active-role clear):', err);
      res.status(500).json({ ok: false, message: 'خطای ذخیره سشن.' });
    }
    return;
  }

  const allRoles: string[] = Array.isArray(req.session?.user?.roles) ? req.session!.user!.roles! : [];
  if (!allRoles.includes(role)) {
    res.status(400).json({ ok: false, error: 'Bad Request', message: 'نقش انتخاب‌شده معتبر نیست.' });
    return;
  }

  if (!req.session!.activeRoleByApp) req.session!.activeRoleByApp = {};
  req.session!.activeRoleByApp[app] = role;
  try {
    await saveSessionPromise(req);
    res.json({ ok: true, activeRole: role });
  } catch (err) {
    console.error('Session save error (active-role):', err);
    res.status(500).json({ ok: false, message: 'خطای ذخیره سشن.' });
  }
});

/** GET /api/v1/sso/active-role?app=... — خواندن نقش فعال فعلی برای یک اپ */
router.get('/active-role', async (req: Request, res: Response) => {
  const sessionUser = req.session?.user;
  if (!sessionUser) {
    res.status(401).json({ ok: false, error: 'Unauthorized' });
    return;
  }
  const app = typeof req.query?.app === 'string' ? req.query.app.trim() : '';
  if (!app) {
    res.status(400).json({ ok: false, error: 'Bad Request' });
    return;
  }
  await expireImpersonationIfNeeded(req);
  const activeRoleByApp = getMergedActiveRoleByApp(req.session);
  res.json({ ok: true, activeRole: activeRoleByApp[app] ?? null });
});

export default router;
