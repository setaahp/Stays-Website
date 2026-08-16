import { useEffect, useState } from 'react';

/** Boolean open/collapsed state persisted in localStorage (default collapsed). */
export function usePersistedOpen(storageKey: string, defaultOpen = false): [boolean, () => void] {
  const [open, setOpen] = useState(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw === '1' || raw === 'true') return true;
      if (raw === '0' || raw === 'false') return false;
    } catch {
      /* ignore */
    }
    return defaultOpen;
  });

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, open ? '1' : '0');
    } catch {
      /* ignore */
    }
  }, [storageKey, open]);

  return [open, () => setOpen((v) => !v)];
}
