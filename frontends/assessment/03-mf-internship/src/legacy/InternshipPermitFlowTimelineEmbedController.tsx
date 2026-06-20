/**
 * تایم‌لاین غنی گردش کار مجوز را در اسلات‌های legacy (مدال جزئیات) mount می‌کند.
 * createRoot جدا از درخت اصلی است؛ AuthContext و ThemeProvider را دستی inject می‌کنیم.
 */
import { useContext, useEffect, useRef } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { ThemeProvider } from '@integrated-systems/shared-ui';
import { AuthContext } from '../context/AuthContext';
import { InternshipPermitFlowTimelineEmbed } from '../components/InternshipPermitFlowTimelineEmbed';

const ROOT_CLASS = 'internship-permit-flow-timeline-embed';

function readInstanceId(host: HTMLElement): string {
  return String(host.dataset.flowInstanceId || host.getAttribute('data-flow-instance-id') || '').trim();
}

export function InternshipPermitFlowTimelineEmbedController() {
  const auth = useContext(AuthContext);
  const rootsRef = useRef<Map<HTMLElement, Root>>(new Map());

  useEffect(() => {
    if (!auth) return undefined;

    const sync = () => {
      const hosts = document.querySelectorAll<HTMLElement>(`.${ROOT_CLASS}`);
      const seen = new Set<HTMLElement>();

      hosts.forEach((host) => {
        seen.add(host);
        const instanceId = readInstanceId(host);
        let root = rootsRef.current.get(host);
        if (!root) {
          root = createRoot(host);
          rootsRef.current.set(host, root);
        }
        root.render(
          <ThemeProvider storageKey="internship-theme" defaultMode="light">
            <AuthContext.Provider value={auth}>
              <InternshipPermitFlowTimelineEmbed instanceId={instanceId} />
            </AuthContext.Provider>
          </ThemeProvider>,
        );
      });

      rootsRef.current.forEach((root, host) => {
        if (!seen.has(host)) {
          root.unmount();
          rootsRef.current.delete(host);
        }
      });
    };

    sync();
    const observer = new MutationObserver(sync);
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['data-flow-instance-id'],
    });

    return () => {
      observer.disconnect();
      rootsRef.current.forEach((root) => root.unmount());
      rootsRef.current.clear();
    };
  }, [auth]);

  return null;
}
