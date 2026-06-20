/**
 * HQ صفحات React (MUI) را در اسلات legacy با createRoot جدا mount می‌کند
 * تا از خطای removeChild هنگام unmount پرتال‌های MUI در درخت legacy جلوگیری شود.
 */
import { useContext, useEffect, useRef } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { QueryClientProvider } from '@tanstack/react-query';
import { ThemeProvider } from '@integrated-systems/shared-ui';
import { AuthContext } from '../context/AuthContext';
import { queryClient } from '../lib/queryClient';
import { HqImpersonationPage } from '../pages/hq/HqImpersonationPage';
import { HqInternshipRoleAccessPage } from '../pages/hq/HqInternshipRoleAccessPage';
import { HqInternshipRuntimePoliciesPage } from '../pages/hq/HqInternshipRuntimePoliciesPage';
import { HqInternshipUsersManagementPage } from '../pages/hq/HqInternshipUsersManagementPage';
import { HqInternshipResetPage } from '../pages/hq/HqInternshipResetPage';
import { HqInternshipAnalyticsReportPage } from '../pages/hq/HqInternshipAnalyticsReportPage';
import { PermitMonitoringDashboardPage } from '../pages/hq/PermitMonitoringDashboardPage';
import { InternshipPermitVerifyPage } from '../pages/hq/InternshipPermitVerifyPage';
import {
  getLegacyRouteFromHash,
  HQ_ANALYTICS_HASH_ROUTE,
  HQ_IMPERSONATE_HASH_ROUTE,
  HQ_MONITORING_HASH_ROUTE,
  HQ_PERMIT_VERIFY_HASH_ROUTE,
  HQ_RESET_HASH_ROUTE,
  HQ_RUNTIME_HASH_ROUTE,
  HQ_USERS_HASH_ROUTE,
} from '../utils/legacyHashRoute';

const EMBED_ROOT_ID = 'internship-hq-embed-root';
const LEGACY_SESSION_READY_EVENT = 'internship:legacy-session-ready';
const RETRY_MS = 50;
const MAX_RETRIES = 100;

const HQ_ROLE_ACCESS_HASH_ROUTE = 'workflows/hq-role-access';

type EmbedPage = 'runtime' | 'impersonate' | 'role-access' | 'users' | 'reset' | 'analytics' | 'monitoring' | 'permit-verify';

function resolveEmbedPage(route: string): EmbedPage | null {
  if (route === HQ_RUNTIME_HASH_ROUTE) return 'runtime';
  if (route === HQ_IMPERSONATE_HASH_ROUTE) return 'impersonate';
  if (route === HQ_ROLE_ACCESS_HASH_ROUTE) return 'role-access';
  if (route === HQ_USERS_HASH_ROUTE) return 'users';
  if (route === HQ_RESET_HASH_ROUTE) return 'reset';
  if (route === HQ_ANALYTICS_HASH_ROUTE) return 'analytics';
  if (route === HQ_MONITORING_HASH_ROUTE) return 'monitoring';
  if (route === HQ_PERMIT_VERIFY_HASH_ROUTE) return 'permit-verify';
  return null;
}

function legacyUserIsAppManager(): boolean {
  const w = window as unknown as {
    __INTERNSHIP__?: { Store?: { get?: () => { currentUser?: { __isAppManager?: boolean } } } };
  };
  return Boolean(w.__INTERNSHIP__?.Store?.get?.()?.currentUser?.__isAppManager);
}

function AccessDenied() {
  return (
    <div className="rounded-2xl border border-amber-200 bg-amber-50/80 px-4 py-10 text-center">
      <span className="material-symbols-outlined text-4xl text-amber-600 mb-3 block">lock</span>
      <p className="text-[0.95rem] font-bold text-slate-800">دسترسی محدود</p>
      <p className="text-[0.82rem] text-slate-600 mt-2 leading-relaxed">
        این بخش فقط برای مدیر اپ سامانه کارورزی در دسترس است.
      </p>
    </div>
  );
}

function EmbedPageView({ page }: { page: EmbedPage }) {
  if (page === 'users') return <HqInternshipUsersManagementPage />;
  if (page === 'analytics') return <HqInternshipAnalyticsReportPage />;
  if (page === 'monitoring') return <PermitMonitoringDashboardPage />;
  if (page === 'permit-verify') return <InternshipPermitVerifyPage />;
  if (!legacyUserIsAppManager()) return <AccessDenied />;
  if (page === 'runtime') return <HqInternshipRuntimePoliciesPage />;
  if (page === 'role-access') return <HqInternshipRoleAccessPage />;
  if (page === 'reset') return <HqInternshipResetPage />;
  return <HqImpersonationPage />;
}

export function HqEmbedController() {
  const auth = useContext(AuthContext);
  const reactRootRef = useRef<Root | null>(null);
  const hostRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!auth) return undefined;

    let cancelled = false;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;
    let retryCount = 0;

    const unmountRoot = () => {
      if (reactRootRef.current) {
        reactRootRef.current.unmount();
        reactRootRef.current = null;
      }
      hostRef.current = null;
    };

    const scheduleRetry = () => {
      if (cancelled || retryTimer || retryCount >= MAX_RETRIES) return;
      retryCount += 1;
      retryTimer = setTimeout(() => {
        retryTimer = null;
        sync();
      }, RETRY_MS);
    };

    const sync = () => {
      if (cancelled) return;

      const page = resolveEmbedPage(getLegacyRouteFromHash());
      const host = document.getElementById(EMBED_ROOT_ID);

      if (!page) {
        retryCount = 0;
        unmountRoot();
        return;
      }

      if (!host) {
        unmountRoot();
        scheduleRetry();
        return;
      }

      retryCount = 0;

      if (hostRef.current !== host) {
        unmountRoot();
        hostRef.current = host;
        reactRootRef.current = createRoot(host);
      }

      reactRootRef.current?.render(
        <QueryClientProvider client={queryClient}>
          <ThemeProvider storageKey="internship-theme" defaultMode="light">
            <AuthContext.Provider value={auth}>
              <EmbedPageView page={page} />
            </AuthContext.Provider>
          </ThemeProvider>
        </QueryClientProvider>,
      );
    };

    const onResync = () => {
      retryCount = 0;
      sync();
    };

    sync();

    window.addEventListener('hashchange', onResync);
    window.addEventListener(LEGACY_SESSION_READY_EVENT, onResync);

    const observer = new MutationObserver(onResync);
    observer.observe(document.body, { childList: true, subtree: true });

    const legacyStore = (window as unknown as { __INTERNSHIP__?: { Store?: { subscribe?: (fn: () => void) => () => void } } })
      .__INTERNSHIP__?.Store;
    const unsubscribeStore =
      typeof legacyStore?.subscribe === 'function' ? legacyStore.subscribe(onResync) : undefined;

    return () => {
      cancelled = true;
      if (retryTimer) clearTimeout(retryTimer);
      window.removeEventListener('hashchange', onResync);
      window.removeEventListener(LEGACY_SESSION_READY_EVENT, onResync);
      observer.disconnect();
      unsubscribeStore?.();
      unmountRoot();
    };
  }, [auth]);

  return null;
}
