import { ReactElement, useLayoutEffect } from 'react';
import { matchPath, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { DefaultIndexRedirect } from './routeAccess';
import { PageTabsConfig, PageTabsLayout } from './PageTabsLayout';

export type PageTabsRoutesProps = {
  pages: PageTabsConfig[];
  layout: ReactElement;
};

function fullRoutePattern(pagePathPattern: string, routePath: string) {
  return `${pagePathPattern}${routePath}`;
}

/**
 * آیا مسیر فعلی با حداقل یک روت ثبت‌شده (مثلاً پس از فیلتر نقش) تطبیق دارد؟
 * روت ایندکس `/` را همیشه مجاز می‌دانیم تا حلقهٔ ریدایرکت پیش نیاید.
 */
export function pathnameMatchesAllowedRoutes(pages: PageTabsConfig[], pathname: string): boolean {
  const normalized = pathname.replace(/\/+$/, '') || '/';
  if (normalized === '/' || normalized === '') return true;

  for (const page of pages) {
    const pageBase = (page.path_pattern || '').replace(/\/+$/, '') || '';
    const hasActiveRoute = (page.routes ?? []).some((r) => r.path && !r.disabled);
    /** لینک منو معمولاً فقط `path_pattern` است (مثلاً `/workdesk`) اما روت واقعی `/workdesk/inbox` است — پایهٔ صفحه را مجاز بدان تا `PageTabsLayout` به اولین تب هدایت کند. */
    if (pageBase && hasActiveRoute && normalized === pageBase) return true;

    for (const route of page.routes ?? []) {
      if (route.disabled) continue;
      const pattern = fullRoutePattern(page.path_pattern, route.path);
      if (matchPath({ path: pattern, end: true }, pathname)) return true;
    }
  }
  return false;
}

/**
 * پس از تغییر نقش (یا فیلتر روت‌ها)، اگر مسیر فعلی دیگر وجود نداشته باشد به `/` می‌رود
 * تا `DefaultIndexRedirect` اولین مسیر مجاز را انتخاب کند.
 */
function RedirectWhenCurrentPathNotAllowed({ pages }: { pages: PageTabsConfig[] }) {
  const location = useLocation();
  const navigate = useNavigate();

  useLayoutEffect(() => {
    if (pages.length === 0) return;
    if (!pathnameMatchesAllowedRoutes(pages, location.pathname)) {
      navigate('/', { replace: true });
    }
  }, [pages, location.pathname, navigate]);

  return null;
}

export function PageTabsRoutes({ pages, layout }: PageTabsRoutesProps) {
  const firstPage = pages.find((p) => p.routes.some((r) => r.path && !r.disabled));
  const firstRoute = firstPage?.routes.find((r) => r.path && !r.disabled);
  const defaultIndexRedirect =
    firstPage && firstRoute
      ? `${firstPage.path_pattern}${firstRoute.path}`.replace(/\/{2,}/g, '/')
      : '/';

  return (
    <>
      <RedirectWhenCurrentPathNotAllowed pages={pages} />
      <Routes>
      <Route path="/" element={layout}>
        <Route index element={<DefaultIndexRedirect fallbackIfEmptyNav={defaultIndexRedirect} />} />
        {pages.map((page) => {
          if (page.routes.length === 0) return null;
          return (
            <Route key={page.name} path={page.path_pattern} element={<PageTabsLayout page={page} />}>
              {page.routes.map((route) => (
                <Route
                  key={`${page.name}-${route.name || route.path}`}
                  path={`${page.path_pattern}${route.path}`}
                  element={route.element as ReactElement}
                />
              ))}
            </Route>
          );
        })}
      </Route>
    </Routes>
    </>
  );
}
