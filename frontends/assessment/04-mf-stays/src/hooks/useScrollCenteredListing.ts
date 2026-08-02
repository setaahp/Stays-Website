import { useEffect, useRef, useState, type RefObject } from 'react';

/** Vertical center band — cards whose midpoint falls here compete for highlight. */
const CENTER_BAND = 0.35;

/**
 * Highlights the listing card closest to the vertical center of the viewport
 * while scrolling. Uses IntersectionObserver (center band) plus rAF-throttled
 * scroll updates so the active marker tracks continuously.
 */
export function useScrollCenteredListing(
  listRef: RefObject<HTMLElement | null>,
  listingIds: number[],
  enabled: boolean,
): number | null {
  const [centeredId, setCenteredId] = useState<number | null>(null);
  const inBandRef = useRef<Map<Element, HTMLElement>>(new Map());
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    if (!enabled) {
      inBandRef.current.clear();
      setCenteredId(null);
      return;
    }

    const root = listRef.current;
    if (!root) return;

    const pickMostCentered = () => {
      const viewportCenter = window.innerHeight / 2;
      let bestId: number | null = null;
      let bestDist = Infinity;

      for (const el of inBandRef.current.values()) {
        const rect = el.getBoundingClientRect();
        const cardCenter = rect.top + rect.height / 2;
        const dist = Math.abs(cardCenter - viewportCenter);
        if (dist < bestDist) {
          bestDist = dist;
          const id = Number(el.dataset.listingId);
          if (!Number.isNaN(id)) bestId = id;
        }
      }

      setCenteredId((prev) => (prev === bestId ? prev : bestId));
    };

    const schedulePick = () => {
      if (rafRef.current != null) return;
      rafRef.current = requestAnimationFrame(() => {
        rafRef.current = null;
        pickMostCentered();
      });
    };

    const margin = `${CENTER_BAND * 100}%`;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const el = entry.target as HTMLElement;
          if (entry.isIntersecting) inBandRef.current.set(el, el);
          else inBandRef.current.delete(el);
        }
        schedulePick();
      },
      {
        root: null,
        rootMargin: `-${margin} 0px -${margin} 0px`,
        threshold: [0, 0.25, 0.5, 0.75, 1],
      },
    );

    const cards = root.querySelectorAll<HTMLElement>('[data-listing-id]');
    cards.forEach((el) => observer.observe(el));

    window.addEventListener('scroll', schedulePick, { passive: true });
    window.addEventListener('resize', schedulePick, { passive: true });
    schedulePick();

    return () => {
      observer.disconnect();
      inBandRef.current.clear();
      window.removeEventListener('scroll', schedulePick);
      window.removeEventListener('resize', schedulePick);
      if (rafRef.current != null) cancelAnimationFrame(rafRef.current);
    };
  }, [listRef, enabled, listingIds.join(',')]);

  return centeredId;
}
