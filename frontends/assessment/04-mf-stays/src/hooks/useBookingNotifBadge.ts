import { useEffect, useState } from 'react';
import { staysApi } from '../api/client';
import { STAYS_NOTIFICATIONS_CHANGED } from '../constants/events';
import { useAuth } from '../context/AuthContext';

/** Unread host booking alerts (request + instant) for red badges. */
export function useBookingNotifBadge() {
  const { user } = useAuth();
  const [count, setCount] = useState(0);

  useEffect(() => {
    if (!user?.is_host) {
      setCount(0);
      return;
    }
    const refresh = () => {
      staysApi
        .myNotifications({ unread: true, type: 'booking' })
        .then((r) => setCount(r.data?.length ?? 0))
        .catch(() => setCount(0));
    };
    refresh();
    const timer = window.setInterval(refresh, 8_000);
    const onVisible = () => {
      if (document.visibilityState === 'visible') refresh();
    };
    window.addEventListener(STAYS_NOTIFICATIONS_CHANGED, refresh);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener(STAYS_NOTIFICATIONS_CHANGED, refresh);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [user?.id, user?.is_host]);

  return count;
}
