/**
 * راهنماهای HQ را در اسلات‌های legacy نمایش می‌دهد.
 */
import { useEffect, useRef, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { fetchRuntimeInternshipGuides } from '../api/guides';
import type { InternshipGuideItem } from '../api/hqRuntime';
import { InternshipGuideAlerts } from '../components/InternshipGuideAlerts';
import { getLegacyRouteFromHash } from '../utils/legacyHashRoute';
import { guidesForLegacyPage } from '../utils/internshipGuidesRuntime';

const ROOT_CLASS = 'internship-guides-embed-root';
const LEGACY_SESSION_READY_EVENT = 'internship:legacy-session-ready';

function legacyRoleKey(): string {
  const w = window as unknown as {
    __INTERNSHIP__?: { Store?: { get?: () => { currentUser?: { role?: string } } } };
  };
  return String(w.__INTERNSHIP__?.Store?.get?.()?.currentUser?.role || '');
}

export function InternshipGuidesEmbedController() {
  const rootsRef = useRef<Map<HTMLElement, Root>>(new Map());
  const [guides, setGuides] = useState<InternshipGuideItem[]>([]);

  useEffect(() => {
    let cancelled = false;
    void fetchRuntimeInternshipGuides()
      .then((doc) => {
        if (!cancelled) setGuides(doc.guides || []);
      })
      .catch(() => {
        if (!cancelled) setGuides([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const sync = () => {
      const route = getLegacyRouteFromHash();
      const role = legacyRoleKey();
      const visible = guidesForLegacyPage(guides, route, role);
      const hosts = document.querySelectorAll<HTMLElement>(`.${ROOT_CLASS}`);

      const seen = new Set<HTMLElement>();
      hosts.forEach((host) => {
        seen.add(host);
        let root = rootsRef.current.get(host);
        if (!root) {
          root = createRoot(host);
          rootsRef.current.set(host, root);
        }
        root.render(<InternshipGuideAlerts guides={visible} />);
      });

      rootsRef.current.forEach((root, host) => {
        if (!seen.has(host)) {
          root.unmount();
          rootsRef.current.delete(host);
        }
      });
    };

    sync();
    window.addEventListener('hashchange', sync);
    window.addEventListener(LEGACY_SESSION_READY_EVENT, sync);
    const observer = new MutationObserver(sync);
    observer.observe(document.body, { childList: true, subtree: true });

    const legacyStore = (window as unknown as { __INTERNSHIP__?: { Store?: { subscribe?: (fn: () => void) => () => void } } })
      .__INTERNSHIP__?.Store;
    const unsub = typeof legacyStore?.subscribe === 'function' ? legacyStore.subscribe(sync) : undefined;

    return () => {
      window.removeEventListener('hashchange', sync);
      window.removeEventListener(LEGACY_SESSION_READY_EVENT, sync);
      observer.disconnect();
      unsub?.();
      rootsRef.current.forEach((root) => root.unmount());
      rootsRef.current.clear();
    };
  }, [guides]);

  return null;
}
