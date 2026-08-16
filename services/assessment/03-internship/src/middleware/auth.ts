import type { NextFunction, Request, Response } from 'express';
import { verifiedGatewayUserFromHeaders } from '@integrated-systems/gateway-internal-auth';
import { orgPathFromRoleNotation, orgPathTier } from '../lib/orgPath.js';

export interface AuthenticatedRequest extends Request {
  user?: {
    id: string;
    roles: string[];
    activeRole: string | null;
    role?: {
      branch?: string;
      orgPath?: string[];
      level?: 'school' | 'district' | 'province' | 'hq';
    };
  };
}

export function asyncRoute(
  handler: (req: AuthenticatedRequest, res: Response, next: NextFunction) => Promise<unknown>,
) {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(handler(req as AuthenticatedRequest, res, next)).catch(next);
  };
}

function str(v: unknown): string {
  return String(v ?? '').trim();
}

/**
 * نقش مؤثر: اول X-Active-Role از Gateway (نقش انتخاب‌شده در سوییچر اپ)،
 * سپس عمیق‌ترین مسیر سازمانی (مدرسه قبل از ستاد/استان).
 */
function pickEffectiveRole(req: AuthenticatedRequest, roles: string[]): string {
  if (roles.length === 0) return '';

  const activeHeader = str(req.headers['x-active-role']);
  if (activeHeader && roles.includes(activeHeader)) return activeHeader;

  if (roles.length === 1) return roles[0]!;

  const withOrg = roles.filter((r) => r.includes('@'));
  if (withOrg.length === 0) return roles[0]!;

  const byDepth = [...withOrg].sort((a, b) => {
    const pa = orgPathFromRoleNotation(a);
    const pb = orgPathFromRoleNotation(b);
    return pb.length - pa.length;
  });

  const schoolLevel = byDepth.find((r) => orgPathTier(orgPathFromRoleNotation(r)) === 'school');
  if (schoolLevel) return schoolLevel;

  const internshipBranch = byDepth.find((r) => {
    const b = r.split('@')[0]?.toLowerCase() || '';
    return b.includes('internship') || b.includes('manager');
  });
  if (internshipBranch) return internshipBranch;

  return byDepth[0] || roles[0]!;
}

function inferLevelFromActiveRole(
  activeRole: string,
  allRoles: string[],
): 'school' | 'district' | 'province' | 'hq' {
  const path = orgPathFromRoleNotation(activeRole);
  const tier = orgPathTier(path);
  if (tier === 'school') return 'school';
  if (tier === 'region') return 'district';
  if (tier === 'province') return 'province';
  if (tier === 'hq') return 'hq';

  const lower = allRoles.map((r) => r.toLowerCase());
  if (lower.some((r) => r.includes('hq') || r.includes('app-manager') || r.includes('staff'))) return 'hq';
  if (lower.some((r) => r.includes('province'))) return 'province';
  if (lower.some((r) => r.includes('region') || r.includes('district'))) return 'district';
  return 'school';
}

/**
 * هویت فقط با assertion امضاشدهٔ Gateway (X-Gateway-Sig).
 * هدرهای خام X-User-* بدون امضا رد می‌شوند.
 */
export function userFromGatewayHeaders(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const verified = verifiedGatewayUserFromHeaders(
    req.headers as Record<string, string | string[] | undefined>,
  );
  if (!verified) {
    return res.status(401).json({
      ok: false,
      message: 'درخواست باید از Gateway با assertion معتبر ارسال شود.',
    });
  }

  const roles = verified.roles;
  const activeRole = pickEffectiveRole(req, roles);
  const orgPath = activeRole.includes('@') ? [orgPathFromRoleNotation(activeRole)] : undefined;

  req.user = {
    id: verified.id,
    roles,
    activeRole: activeRole || null,
    role: {
      branch: activeRole,
      orgPath,
      level: inferLevelFromActiveRole(activeRole, roles),
    },
  };
  next();
}
