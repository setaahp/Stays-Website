import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import {
  ACTIVE_ROLE_URL,
  APP_NAME,
  AUTH_LOGOUT_URL,
  AUTH_ME_URL,
  LOGIN_PATH,
  VISIBLE_SECTIONS_URL,
} from '../api/config';
import { getOrganNamesByPaths } from '../api/baseEntity';
import {
  clearInternshipSessionSnapshot,
  fetchInternshipSessionOrSnapshot,
  publishInternshipSessionSnapshot,
  type InternshipSessionPayload,
} from '../api/sessionSnapshot';
import { orgPathFromNotation, roleKeyFromNotation } from '../roles';
import { getInternshipRoleDisplayParts } from '../utils/internshipRoleDisplay';
import { fetchRoleTitlesBySpecs, isWeakEnglishRoleTitle } from '../utils/roleTitleResolver';
import { getFlowCatalog, type InternshipFlowCatalogDto } from '../api/internship';
import { env } from '../env';
import { syncInternshipAfterActiveRoleChange } from '../legacy/internshipRoleSwitchSync';

export interface VisibleSection {
  id: number;
  section_key: string;
  path_full: string | null;
  label?: string | null;
}

interface SessionUser {
  id: number | string;
  username?: string;
  displayName?: string;
  roles?: string[];
  activeRole?: string | null;
}

export interface ImpersonationState {
  active: true;
  app: string;
  activeRole: string | null;
  expiresAt: string;
  target: { id: string; displayName: string; natcode: string; roles: string[] };
  original: { id: string; displayName: string };
}

interface RefreshSessionOptions {
  force?: boolean;
}

interface AuthContextType {
  user: SessionUser | null;
  loading: boolean;
  visibleSections: VisibleSection[] | null;
  appRoles: string[];
  activeRole: string | null;
  /** کلید نقش پایهٔ فعال (manager/region_expert/...) */
  activeRoleKey: string | null;
  effectiveRoles: string[];
  impersonation: ImpersonationState | null;
  getRoleDisplayLabel: (roleNotation: string) => string;
  getRoleDisplayParts: (roleNotation: string) => { title: string; organName: string };
  roleTitleBySpec: Record<string, string>;
  /** فلو منتشرشده — reviewStages و iamRoleBindings از flow-runtime */
  flowCatalog: InternshipFlowCatalogDto | null;
  refreshSession: (options?: RefreshSessionOptions) => Promise<void>;
  setActiveRole: (role: string | null) => Promise<void>;
  logout: () => Promise<void>;
  hasComponentAccess: (routeSpaPath: string, componentTechnicalName: string) => boolean;
}

export const AuthContext = createContext<AuthContextType | null>(null);

let refreshSessionInflight: Promise<void> | null = null;
let visibleSectionsInflight: Promise<void> | null = null;
let visibleSectionsLoaded = false;

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [visibleSections, setVisibleSections] = useState<VisibleSection[] | null>(null);
  const [appRoles, setAppRoles] = useState<string[]>([]);
  const [activeRole, setActiveRoleState] = useState<string | null>(null);
  const [impersonation, setImpersonation] = useState<ImpersonationState | null>(null);
  const [organNameByPath, setOrganNameByPath] = useState<Record<string, string>>({});
  const [roleTitleBySpec, setRoleTitleBySpec] = useState<Record<string, string>>({});
  const [flowCatalog, setFlowCatalog] = useState<InternshipFlowCatalogDto | null>(null);

  const fetchVisibleSections = useCallback(async (force = false) => {
    if (!force && visibleSectionsLoaded) return;
    if (visibleSectionsInflight && !force) return visibleSectionsInflight;

    visibleSectionsInflight = (async () => {
      try {
        const res = await fetch(VISIBLE_SECTIONS_URL, { credentials: 'include', cache: 'no-store' });
        const json = await res.json().catch(() => null);
        if (res.ok && json?.ok && Array.isArray(json.sections)) setVisibleSections(json.sections);
        else setVisibleSections([]);
        visibleSectionsLoaded = true;
      } catch {
        setVisibleSections([]);
        visibleSectionsLoaded = true;
      } finally {
        visibleSectionsInflight = null;
      }
    })();

    return visibleSectionsInflight;
  }, []);

  const applySessionPayload = useCallback(
    async (json: InternshipSessionPayload) => {
      if (!json?.ok || !json.user) {
        setUser(null);
        setVisibleSections(null);
        setAppRoles([]);
        setActiveRoleState(null);
        setOrganNameByPath({});
        setRoleTitleBySpec({});
        setFlowCatalog(null);
        setImpersonation(null);
        visibleSectionsLoaded = false;
        return;
      }

      publishInternshipSessionSnapshot(json);
      const u = json.user as SessionUser;
      setUser(u);
      const roles = Array.isArray(u.roles) ? u.roles : [];
      setAppRoles(roles);
      setActiveRoleState(u.activeRole ?? null);

      const roleSpecs = roles
        .map((r) => String(r || '').split('@')[0]?.trim() || '')
        .filter(Boolean);
      const titles = await fetchRoleTitlesBySpecs(roleSpecs);
      if (Object.keys(titles).length > 0) {
        setRoleTitleBySpec((prev) => ({ ...prev, ...titles }));
      }

      const paths = roles.map(orgPathFromNotation).filter(Boolean) as string[];
      if (paths.length) {
        const names = await getOrganNamesByPaths(paths);
        setOrganNameByPath((prev) => ({ ...prev, ...names }));
      }

      await fetchVisibleSections();

      const impRaw = json.impersonation;
      if (impRaw && typeof impRaw === 'object' && (impRaw as { active?: unknown }).active === true) {
        setImpersonation(impRaw as ImpersonationState);
      } else {
        setImpersonation(null);
      }
    },
    [fetchVisibleSections],
  );

  const refreshSession = useCallback(
    async (options?: RefreshSessionOptions) => {
      if (refreshSessionInflight && !options?.force) return refreshSessionInflight;

      refreshSessionInflight = (async () => {
        try {
          if (options?.force) {
            clearInternshipSessionSnapshot();
            visibleSectionsLoaded = false;
          }

          const flowCatalogPromise = getFlowCatalog().catch(() => null);

          if (!options?.force) {
            try {
              const [session, flowCatalogRes] = await Promise.all([
                fetchInternshipSessionOrSnapshot(AUTH_ME_URL),
                flowCatalogPromise,
              ]);
              setFlowCatalog(flowCatalogRes?.data ?? null);
              await applySessionPayload(session.payload);
              return;
            } catch {
              /* fall through to hard refresh */
            }
          }

          const [res, flowCatalogRes] = await Promise.all([
            fetch(AUTH_ME_URL, { credentials: 'include', cache: 'no-store' }),
            flowCatalogPromise,
          ]);
          setFlowCatalog(flowCatalogRes?.data ?? null);
          const json = (await res.json().catch(() => null)) as InternshipSessionPayload | null;
          if (res.ok && json?.ok && json.user) {
            await applySessionPayload(json);
          } else {
            setUser(null);
            setVisibleSections(null);
            setAppRoles([]);
            setActiveRoleState(null);
            setOrganNameByPath({});
            setRoleTitleBySpec({});
            setFlowCatalog(null);
            setImpersonation(null);
            visibleSectionsLoaded = false;
          }
        } finally {
          setLoading(false);
        }
      })().finally(() => {
        refreshSessionInflight = null;
      });

      return refreshSessionInflight;
    },
    [applySessionPayload],
  );

  useEffect(() => {
    refreshSession().catch(() => setLoading(false));
  }, [refreshSession]);

  const setActiveRole = useCallback(
    async (role: string | null) => {
      try {
        const res = await fetch(ACTIVE_ROLE_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ app: APP_NAME, role }),
        });
        if (res.ok) {
          setActiveRoleState(role);
          setUser((prev) => (prev ? { ...prev, activeRole: role } : prev));
          await refreshSession({ force: true });
          await syncInternshipAfterActiveRoleChange();
        }
      } catch {
        /* noop */
      }
    },
    [refreshSession],
  );

  const logout = useCallback(async () => {
    await fetch(AUTH_LOGOUT_URL, { method: 'POST', credentials: 'include' }).catch(() => undefined);
    window.location.href = LOGIN_PATH;
  }, []);

  const hasComponentAccess = useCallback(
    (_routeSpaPath: string, _componentTechnicalName: string) => {
      if (env.SECTIONS_FILTER_DISABLED) return true;
      const secs = visibleSections;
      if (!secs?.length) return true;
      return true;
    },
    [visibleSections],
  );

  const activeRoleKey = activeRole ? roleKeyFromNotation(activeRole) : null;

  const getRoleDisplayParts = useCallback(
    (notation: string) => {
      const parts = getInternshipRoleDisplayParts(notation);
      const spec = String(notation || '').split('@')[0]?.trim() || '';
      const dynamicTitle = spec ? roleTitleBySpec[spec] : undefined;
      const raw = parts.organName?.trim();
      const mapped = raw ? organNameByPath[raw] ?? organNameByPath[raw.replace(/^ir2o2/i, 'IR2O2')] : undefined;
      const useDynamic =
        dynamicTitle && !isWeakEnglishRoleTitle(dynamicTitle) ? dynamicTitle : undefined;
      const titled = useDynamic ? { ...parts, title: useDynamic } : parts;
      return mapped ? { ...titled, organName: mapped } : titled;
    },
    [organNameByPath, roleTitleBySpec],
  );

  const getRoleDisplayLabel = useCallback(
    (notation: string) => {
      const { title, organName } = getRoleDisplayParts(notation);
      return organName ? `${title} — ${organName}` : title;
    },
    [getRoleDisplayParts],
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        visibleSections,
        appRoles,
        activeRole,
        activeRoleKey,
        effectiveRoles: activeRole ? [activeRole] : appRoles,
        impersonation,
        getRoleDisplayLabel,
        getRoleDisplayParts,
        roleTitleBySpec,
        flowCatalog,
        refreshSession,
        setActiveRole,
        logout,
        hasComponentAccess,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
