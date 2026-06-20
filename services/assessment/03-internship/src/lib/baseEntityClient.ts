import type { AuthenticatedRequest } from '../middleware/auth.js';
import { isSchoolOrgPath, orgPathFromRoleNotation } from './orgPath.js';

const BASE_ENTITY_SERVICE = (process.env.BASE_ENTITY_URL || 'http://localhost:4001').replace(/\/+$/, '');

function str(v: unknown): string {
  return String(v ?? '').trim();
}

function gatewayHeaders(req: AuthenticatedRequest): Record<string, string> {
  const h: Record<string, string> = { 'Content-Type': 'application/json' };
  const uid = str(req.headers['x-user-id'] ?? req.user?.id);
  if (uid) h['X-User-Id'] = uid;
  const roles = str(req.headers['x-user-roles']);
  if (roles) h['X-User-Roles'] = roles;
  const active = str(req.headers['x-active-role'] ?? req.user?.activeRole);
  if (active) h['X-Active-Role'] = active;
  const auth = str(req.headers.authorization);
  if (auth) h.authorization = auth;
  const cookie = str(req.headers.cookie);
  if (cookie) h.cookie = cookie;
  return h;
}

function baseEntityAbsoluteUrl(apiPath: string): string {
  const p = apiPath.startsWith('/') ? apiPath : `/${apiPath}`;
  return `${BASE_ENTITY_SERVICE}/api/v1/base-entity${p}`;
}

async function baseEntityJson<T>(
  req: AuthenticatedRequest,
  path: string,
): Promise<{ res: globalThis.Response; json: T }> {
  const url = baseEntityAbsoluteUrl(path);
  const res = await fetch(url, { method: 'GET', headers: gatewayHeaders(req) });
  const json = (await res.json().catch(() => ({}))) as T;
  return { res, json };
}

/** کد واحد (local_id) مدرسه از نقش فعال (مسیر سطح مدرسه) */
export async function resolveSchoolLocalIdForUser(
  req: AuthenticatedRequest,
): Promise<{ orgPath: string; schoolLocalId: string } | null> {
  const activeRole = str(req.user?.activeRole ?? req.headers['x-active-role']);
  const orgPath = orgPathFromRoleNotation(activeRole);
  if (!orgPath) return null;

  if (!isSchoolOrgPath(orgPath)) {
    return { orgPath, schoolLocalId: '' };
  }

  const qs = encodeURIComponent(orgPath);
  const { res, json } = await baseEntityJson<{ ok?: boolean; data?: Record<string, string> }>(
    req,
    `/organs/local-ids-by-paths?paths=${qs}`,
  );
  if (!res.ok || !json?.data || typeof json.data !== 'object') return null;

  const schoolLocalId = str(json.data[orgPath]);
  if (!schoolLocalId) return { orgPath, schoolLocalId: '' };
  return { orgPath, schoolLocalId };
}

/** جزئیات organ (شامل sida2) برای مسیرهای داده‌شده */
export async function fetchOrganDetailsByPathsMap(
  req: AuthenticatedRequest,
  paths: string[],
): Promise<Record<string, Record<string, unknown>>> {
  const unique = [...new Set(paths.map((p) => str(p)).filter(Boolean))];
  const out: Record<string, Record<string, unknown>> = {};
  const chunkSize = 32;
  for (let i = 0; i < unique.length; i += chunkSize) {
    const chunk = unique.slice(i, i + chunkSize);
    try {
      const qs = chunk.map((p) => encodeURIComponent(p)).join(',');
      const { res, json } = await baseEntityJson<{ ok?: boolean; data?: Record<string, Record<string, unknown>> }>(
        req,
        `/organs/details-by-paths?paths=${qs}`,
      );
      if (res.ok && json?.data && typeof json.data === 'object') {
        Object.assign(out, json.data);
      }
    } catch {
      /* optional */
    }
  }
  return out;
}
