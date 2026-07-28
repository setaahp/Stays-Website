import { useEffect, useState } from 'react';

/** Desktop: 2 months; mobile: 1 month. */
export function useCalendarMonths(force?: 1 | 2): 1 | 2 {
  const [months, setMonths] = useState<1 | 2>(() => {
    if (force) return force;
    if (typeof window === 'undefined') return 2;
    return window.matchMedia('(max-width: 720px)').matches ? 1 : 2;
  });

  useEffect(() => {
    if (force) {
      setMonths(force);
      return;
    }
    const mq = window.matchMedia('(max-width: 720px)');
    const apply = () => setMonths(mq.matches ? 1 : 2);
    apply();
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [force]);

  return months;
}
