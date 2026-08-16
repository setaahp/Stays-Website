import { createProxyMiddleware } from 'http-proxy-middleware';
import type { RequestHandler } from 'express';
import type { ClientRequest } from 'http';
import {
  CLIENT_FORGEABLE_USER_HEADERS,
  HEADER_ACTIVE_ROLE,
  HEADER_GATEWAY_SIG,
  HEADER_GATEWAY_TS,
  HEADER_USER_ID,
  HEADER_USER_ROLES,
  getGatewayInternalSecret,
  signGatewayUserAssertion,
} from '@integrated-systems/gateway-internal-auth';
import { getTargetForPath, getApiPrefix } from '../config/services';

const WORKSPACE_ID_HEADER = 'x-workspace-id';

function stripClientUserHeaders(proxyReq: ClientRequest): void {
  for (const h of CLIENT_FORGEABLE_USER_HEADERS) {
    proxyReq.removeHeader(h);
  }
}

function attachSignedGatewayUser(
  proxyReq: ClientRequest,
  input: { userId: string; roles: string; activeRole?: string },
): void {
  const secret = getGatewayInternalSecret();
  if (!secret) {
    console.error(
      '[gateway] GATEWAY_INTERNAL_SECRET/SESSION_SECRET missing or weak — refusing to forward X-User-* headers',
    );
    return;
  }
  const { ts, sig } = signGatewayUserAssertion({
    userId: input.userId,
    roles: input.roles,
    activeRole: input.activeRole,
    secret,
  });
  proxyReq.setHeader(HEADER_USER_ID, input.userId);
  proxyReq.setHeader(HEADER_USER_ROLES, input.roles);
  if (input.activeRole) proxyReq.setHeader(HEADER_ACTIVE_ROLE, input.activeRole);
  proxyReq.setHeader(HEADER_GATEWAY_TS, ts);
  proxyReq.setHeader(HEADER_GATEWAY_SIG, sig);
}

function resolveActiveRoleByApp(
  session: { activeRoleByApp?: Record<string, string> } | undefined,
  app: string | null,
  allRoles: string[],
): string | null {
  if (!app) return null;
  const active = session?.activeRoleByApp?.[app];
  return active && allRoles.includes(active) ? active : null;
}

function pathIsFlowRuntime(pathStr: string): boolean {
  return pathStr.includes('/flow-runtime');
}

/** همان ورک‌اسپیس انتخاب‌شده در Workflow Studio باید به این سرویس‌ها برسد تا بک‌اند بتواند به flow-runtime همان را بفرستد. */
function pathUsesSessionFlowWorkspace(pathStr: string): boolean {
  return pathIsFlowRuntime(pathStr);
}

function resolveAppFromApiPath(pathStr: string): string | null {
  if (pathStr.includes('/workflow')) return 'workflow';
  return null;
}

function resolveAppFromReferer(referer: string): string | null {
  if (referer.includes('/workflow')) return 'workflow';
  return null;
}

function getIncomingWorkspaceId(req: import('express').Request): string | undefined {
  const raw = req.headers[WORKSPACE_ID_HEADER];
  const s = Array.isArray(raw) ? raw[0] : raw;
  if (typeof s !== 'string') return undefined;
  const t = s.trim();
  return t.length > 0 ? t : undefined;
}

/**
 * پروکسی /api/v1/* به سرویس مربوطه. در صورت وجود req.user، هدرهای X-User-Id و X-User-Roles به درخواست پشت‌سر اضافه می‌شوند.
 * همچنین X-Username از سشن SSO (همان شناسهٔ رشته‌ای در جداول دسترسی مثل idp_specs) تا سرویس‌ها عدد userId را به‌اشتباه username نگیرند.
 */
const apiPrefix = getApiPrefix();

export const apiProxy: RequestHandler = createProxyMiddleware({
  changeOrigin: true,
  xfwd: true,
  pathRewrite: (path) => {
    // مسیر دریافتی ممکن است بدون /api/v1 باشد (مثلاً /idp-portal/...)؛ در هر صورت خروجی باید /api/v1/...
    const p = path.startsWith(apiPrefix) ? path : apiPrefix + (path.startsWith('/') ? path : '/' + path);
    return p;
  },
  router: (req) => {
    const path = (req.url || req.path || '').split('?')[0];
    const target = getTargetForPath(path);
    return target;
  },
  on: {
    proxyReq(proxyReq: ClientRequest, req: import('express').Request) {
      // Never forward client-supplied identity headers — only Gateway-signed assertions.
      stripClientUserHeaders(proxyReq);

      const incomingHost = req.headers.host;
      if (incomingHost && !proxyReq.getHeader('X-Forwarded-Host')) {
        proxyReq.setHeader('X-Forwarded-Host', String(incomingHost));
      }
      const user = (req as import('express').Request & { user?: { userId: number; roles: string[] } }).user;
      if (user) {
        const sessionUser = req.session?.user;
        const loginUsername =
          sessionUser && typeof sessionUser.username === 'string' ? sessionUser.username.trim().toLowerCase() : '';
        if (loginUsername) {
          proxyReq.setHeader('X-Username', loginUsername);
        }
        const referer = (req.headers.referer || req.headers.Referer || '') as string;
        const session = (req as import('express').Request & {
          session?: {
            activeRoleByApp?: Record<string, string>;
            user?: { id?: string | number; roles?: string[] };
            impersonation?: {
              app?: string;
              activeRole?: string | null;
              target?: { roles?: string[] };
              original?: { id?: string | number; username?: string; roles?: string[] };
              reason?: string;
              expiresAt?: string;
            };
          };
        }).session;
        let rolesToSend = user.roles.join(',');
        let proxyUserId = user.userId;
        /**
         * نقش فعال هر اپ را از سشن بفرست (مثل exam-centers).
         * در جانشینی «والد» activeRole خالی است — هرگز به یک نقش پرسنلی تنگ نکنید.
         */
        const pathStr = (req.url || req.path || '').split('?')[0];
        const appFromPath = resolveAppFromApiPath(pathStr);
        const appFromReferer = resolveAppFromReferer(referer);
        const app = appFromPath ?? appFromReferer;
        const activeForApp = resolveActiveRoleByApp(session, app, user.roles);
        if (activeForApp) {
          rolesToSend = activeForApp;
        }
        attachSignedGatewayUser(proxyReq, {
          userId: String(proxyUserId),
          roles: rolesToSend,
          activeRole: activeForApp || undefined,
        });

        /**
         * در حالت جانشینی سشن، session.user همان کاربر هدف است (پس X-User-Id/X-User-Roles
         * به‌درستی هدف را به سرویس‌ها معرفی می‌کند). برای ممیزی، هدرهای کاربر اصلی را هم اضافه می‌کنیم
         * تا سرویس‌ها بدانند درخواست از حالت تست/پایلوت آمده است.
         */
        const impersonation = session?.impersonation;
        if (impersonation?.original) {
          if (impersonation.original.id != null) {
            proxyReq.setHeader('X-Impersonated-By', String(impersonation.original.id));
          }
          if (impersonation.original.username) {
            proxyReq.setHeader('X-Impersonated-By-Username', String(impersonation.original.username));
          }
          if (impersonation.reason) {
            proxyReq.setHeader('X-Impersonation-Reason', String(impersonation.reason));
          }
          if (impersonation.expiresAt) {
            proxyReq.setHeader('X-Impersonation-Expires-At', String(impersonation.expiresAt));
          }
        }

      }

      /** flow-runtime، پیش‌ثبت‌نام و مراکز آزمون: اگر هدر نبود، از سشن استودیو (بک‌اند همان را به flow-runtime پاس می‌دهد). */
      const fullPath = ((req as import('express').Request).originalUrl || req.url || '').split('?')[0];
      if (pathUsesSessionFlowWorkspace(fullPath) && !getIncomingWorkspaceId(req)) {
        const sess = (req as import('express').Request & { session?: { flowWorkspaceId?: string } }).session;
        const fromSession = sess?.flowWorkspaceId?.trim();
        if (fromSession) {
          proxyReq.setHeader('X-Workspace-Id', fromSession);
        }
      }

      // بعد از express.json() استریم بدنه مصرف شده؛ برای پروکسی باید بدنه را دوباره بنویسیم تا سرویس مقصد آن را دریافت کند
      const body = (req as import('express').Request & { body?: unknown }).body;
      if (body !== undefined && body !== null && ['POST', 'PUT', 'PATCH'].includes(req.method || '')) {
        const bodyData = typeof body === 'string' ? body : JSON.stringify(body);
        const buf = Buffer.from(bodyData, 'utf8');
        proxyReq.setHeader('Content-Length', buf.length);
        proxyReq.write(buf);
      }
    },
    error(err: NodeJS.ErrnoException, req, res) {
      const msg = err.code === 'ECONNREFUSED'
        ? `اتصال به سرویس برقرار نشد (${err.code}). احتمالاً سرویس مقصد روشن نیست.`
        : err.message || err.code || String(err);
      console.error('Proxy error:', msg, req.method, req.url);
      (res as import('express').Response).status(502).json({
        error: 'Bad Gateway',
        message: 'سرویس در دسترس نیست.',
      });
    },
  },
});

export function getApiProxyPath(): string {
  return `${getApiPrefix()}/*`;
}
